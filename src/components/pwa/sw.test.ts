import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { REMOTE_SHELL, isApiPath, isRemotePath, selectCacheUrls } from './cacheUrls';

/**
 * Runs the real public/sw.js (plain JS, no build step) against a fake worker
 * scope, so its fetch rules are tested as shipped rather than through a copy.
 * Also pins the helpers sw.js duplicates from cacheUrls.ts to the TS originals.
 */

const ORIGIN = 'https://backtalk.test';
const SOURCE = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8');

interface FakeResponse {
  body: string;
  ok: boolean;
  type: string;
  redirected: boolean;
  clone(): FakeResponse;
}

interface FakeRequest {
  url: string;
  method: string;
  mode: string;
  headers: Headers;
}

type Listener = (event: Record<string, unknown>) => void;

interface SwInternals {
  VERSION: string;
  CACHE: string;
  REMOTE_SHELL: string;
  isApiPath(pathname: string): boolean;
  isRemotePath(pathname: string): boolean;
}

function response(body: string, init: Partial<FakeResponse> = {}): FakeResponse {
  const res: FakeResponse = {
    body,
    ok: true,
    type: 'basic',
    redirected: false,
    clone: () => res,
    ...init,
  };
  return res;
}

function absolute(input: string | FakeRequest): string {
  return new URL(typeof input === 'string' ? input : input.url, ORIGIN).href;
}

function withoutSearch(href: string): string {
  const url = new URL(href);
  url.search = '';
  return url.href;
}

class FakeCache {
  readonly entries = new Map<string, FakeResponse>();

  constructor(private readonly fetcher: (input: string | FakeRequest) => Promise<FakeResponse>) {}

  async match(input: string | FakeRequest, options?: { ignoreSearch?: boolean }) {
    const key = absolute(input);
    if (!options?.ignoreSearch) return this.entries.get(key);
    for (const [k, v] of this.entries) {
      if (withoutSearch(k) === withoutSearch(key)) return v;
    }
    return undefined;
  }

  async put(input: string | FakeRequest, res: FakeResponse) {
    this.entries.set(absolute(input), res);
  }

  async add(input: string) {
    const res = await this.fetcher(input);
    if (!res.ok) throw new TypeError('bad response');
    await this.put(input, res);
  }

  paths(): string[] {
    return [...this.entries.keys()].map((k) => k.slice(ORIGIN.length)).sort();
  }
}

function loadWorker() {
  const listeners = new Map<string, Listener>();
  const stores = new Map<string, FakeCache>();
  const fetched: string[] = [];
  const net = {
    online: true,
    /** Path → response; anything else is a 404. */
    routes: new Map<string, FakeResponse>(),
  };

  const fetcher = async (input: string | FakeRequest): Promise<FakeResponse> => {
    const url = new URL(absolute(input));
    fetched.push(url.pathname + url.search);
    if (!net.online) throw new TypeError('Failed to fetch');
    return net.routes.get(url.pathname) ?? response('not found', { ok: false });
  };

  const caches = {
    open: async (name: string) => {
      let cache = stores.get(name);
      if (!cache) {
        cache = new FakeCache(fetcher);
        stores.set(name, cache);
      }
      return cache;
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };

  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined },
  };

  const factory = new Function(
    'self',
    'caches',
    'fetch',
    'Response',
    `${SOURCE}\nreturn { VERSION, CACHE, REMOTE_SHELL, isApiPath, isRemotePath };`,
  );
  const internals = factory(self, caches, fetcher, {
    error: () => response('error', { ok: false, type: 'error' }),
  }) as SwInternals;

  /** Dispatches an event and waits for respondWith / waitUntil work to settle. */
  async function dispatch(type: string, init: Record<string, unknown> = {}) {
    const pending: Promise<unknown>[] = [];
    let responded: Promise<FakeResponse> | undefined;
    listeners.get(type)?.({
      ...init,
      waitUntil: (p: Promise<unknown>) => pending.push(p),
      respondWith: (p: Promise<FakeResponse>) => {
        responded = p;
      },
    });
    const result = responded ? await responded.then((r) => r, () => 'network-error' as const) : undefined;
    await Promise.all(pending);
    await new Promise((r) => setTimeout(r, 0));
    return { handled: responded !== undefined, result };
  }

  function request(path: string, init: Partial<FakeRequest> & { header?: string } = {}) {
    const headers = new Headers();
    if (init.header) headers.set(init.header, '1');
    return dispatch('fetch', {
      request: { url: `${ORIGIN}${path}`, method: 'GET', mode: 'cors', headers, ...init },
    });
  }

  const navigate = (path: string) => request(path, { mode: 'navigate' });
  const cache = () => caches.open(internals.CACHE);

  return { internals, net, fetched, stores, caches, cache, dispatch, request, navigate };
}

describe('public/sw.js', () => {
  let sw: ReturnType<typeof loadWorker>;

  beforeEach(() => {
    sw = loadWorker();
    sw.net.routes.set('/', response('home'));
    sw.net.routes.set('/r', response('remote shell'));
    sw.net.routes.set('/r/abc', response('remote shell (abc)'));
    sw.net.routes.set('/r/xyz', response('remote shell (xyz)'));
    sw.net.routes.set('/_next/static/chunks/app.js', response('chunk'));
    sw.net.routes.set('/api/games/abc', response('{"v":1}'));
    sw.net.routes.set('/api/games/abc/clips/1.wav', response('RIFF'));
  });

  it('is cache version 3 and removes older caches on activate', async () => {
    expect(sw.internals.VERSION).toBe('v3');
    expect(sw.internals.CACHE).toBe('backtalk-v3');
    await sw.caches.open('backtalk-v1');
    await sw.caches.open('backtalk-v2');
    await sw.caches.open('someone-elses-cache');
    await sw.cache();
    await sw.dispatch('activate');
    expect([...sw.stores.keys()].sort()).toEqual(['backtalk-v3', 'someone-elses-cache']);
  });

  it('keeps its copied path rules in step with cacheUrls.ts', () => {
    expect(sw.internals.REMOTE_SHELL).toBe(REMOTE_SHELL);
    const paths = [
      '/', '/api', '/api/', '/api/games/x', '/api/games/x/clips/1.wav', '/apiary', '/API/x',
      '/r', '/r/', '/r/abc', '/r/abc/def', '/rules', '/R/abc', '/x/r/abc', '/x/api/y',
    ];
    for (const p of paths) {
      expect([p, sw.internals.isApiPath(p)]).toEqual([p, isApiPath(p)]);
      expect([p, sw.internals.isRemotePath(p)]).toEqual([p, isRemotePath(p)]);
    }
  });

  it('precaches "/" and the remote shell on install, tolerating a missing route', async () => {
    sw.net.routes.delete('/r');
    await sw.dispatch('install');
    expect((await sw.cache()).paths()).toEqual(['/']);

    sw = loadWorker();
    sw.net.routes.set('/', response('home'));
    sw.net.routes.set('/r', response('remote shell'));
    await sw.dispatch('install');
    expect((await sw.cache()).paths()).toEqual(['/', '/r']);
  });

  describe('/api/', () => {
    it.each([
      ['GET', 'cors', '/api/games/abc'],
      ['GET', 'cors', '/api/games/abc/clips/1.wav'],
      ['GET', 'navigate', '/api/games/abc'],
      ['POST', 'cors', '/api/games/abc/submit'],
      ['DELETE', 'cors', '/api/games/abc'],
      ['HEAD', 'cors', '/api/games/abc'],
    ])('%s (%s) %s is not handled, fetched or cached', async (method, mode, path) => {
      const { handled } = await sw.request(path, { method, mode });
      expect(handled).toBe(false);
      expect(sw.fetched).toEqual([]);
      expect((await sw.cache()).paths()).toEqual([]);
    });

    it('is dropped from CACHE_URLS messages', async () => {
      await sw.dispatch('message', {
        data: {
          type: 'CACHE_URLS',
          urls: [`${ORIGIN}/api/games/abc`, `${ORIGIN}/api/games/abc/clips/1.wav`, `${ORIGIN}/`],
        },
      });
      expect(sw.fetched).toEqual(['/']);
      expect((await sw.cache()).paths()).toEqual(['/']);
    });
  });

  describe('/r navigations', () => {
    it('online: serves the network response and stores only the /r shell', async () => {
      const first = await sw.navigate('/r/abc');
      expect(first.result).toMatchObject({ body: 'remote shell (abc)' });
      expect(sw.fetched).toEqual(['/r/abc', '/r']);
      expect((await sw.cache()).paths()).toEqual(['/r']);

      const bare = await sw.navigate('/r');
      expect(bare.result).toMatchObject({ body: 'remote shell' });
      expect((await sw.cache()).paths()).toEqual(['/r']);
    });

    it('online: picks up a new deploy (network wins over the cached shell)', async () => {
      await sw.navigate('/r/abc');
      sw.net.routes.set('/r', response('remote shell v2'));
      sw.net.routes.set('/r/abc', response('remote shell v2 (abc)'));
      const next = await sw.navigate('/r/abc');
      expect(next.result).toMatchObject({ body: 'remote shell v2 (abc)' });
      expect(await (await sw.cache()).match('/r')).toMatchObject({ body: 'remote shell v2' });
    });

    it('offline: serves the one shell for /r and any /r/<id>', async () => {
      await sw.dispatch('install');
      sw.net.online = false;
      for (const path of ['/r', '/r/abc', '/r/never-visited', '/r/a/b?x=1']) {
        expect((await sw.navigate(path)).result).toMatchObject({ body: 'remote shell' });
      }
    });

    it('offline without a shell: fails instead of showing the home page', async () => {
      sw.net.routes.delete('/r');
      await sw.dispatch('install');
      sw.net.online = false;
      expect((await sw.navigate('/r/abc')).result).toBe('network-error');
    });

    it('does not store an error page or a redirected response as the shell', async () => {
      sw.net.routes.set('/r', response('moved', { redirected: true }));
      await sw.navigate('/r');
      await sw.navigate('/r/abc');
      sw.net.routes.set('/r', response('boom', { ok: false }));
      await sw.navigate('/r');
      expect((await sw.cache()).paths()).toEqual([]);
    });

    it('leaves RSC requests for /r pages to the network', async () => {
      expect((await sw.request('/r/abc', { header: 'RSC' })).handled).toBe(false);
      expect((await sw.request('/r/abc', { header: 'Next-Router-Prefetch' })).handled).toBe(false);
    });

    it('collapses a remote page in CACHE_URLS to the shell', async () => {
      await sw.dispatch('message', {
        data: { type: 'CACHE_URLS', urls: [`${ORIGIN}/r/abc`, `${ORIGIN}/r/xyz#top`] },
      });
      expect(sw.fetched).toEqual(['/r']);
      expect((await sw.cache()).paths()).toEqual(['/r']);
    });
  });

  describe('existing behaviour', () => {
    it('"/" is network-first, cached, and served offline (also for unknown pages)', async () => {
      expect((await sw.navigate('/')).result).toMatchObject({ body: 'home' });
      sw.net.routes.set('/', response('home v2'));
      expect((await sw.navigate('/')).result).toMatchObject({ body: 'home v2' });
      sw.net.online = false;
      expect((await sw.navigate('/?mode=chain')).result).toMatchObject({ body: 'home v2' });
      expect((await sw.navigate('/somewhere')).result).toMatchObject({ body: 'home v2' });
    });

    it('static assets are cache-first', async () => {
      await sw.request('/_next/static/chunks/app.js');
      await sw.request('/_next/static/chunks/app.js');
      expect(sw.fetched).toEqual(['/_next/static/chunks/app.js']);
      sw.net.online = false;
      expect((await sw.request('/_next/static/chunks/app.js')).result).toMatchObject({ body: 'chunk' });
    });

    it('ignores non-GET, cross-origin, range and /sw.js requests', async () => {
      expect((await sw.request('/', { method: 'POST' })).handled).toBe(false);
      expect((await sw.request('/sw.js')).handled).toBe(false);
      expect((await sw.request('/a.wav', { header: 'range' })).handled).toBe(false);
      expect((await sw.request('/x', { url: 'https://elsewhere.test/x' })).handled).toBe(false);
    });
  });

  it('caches exactly what the page helper selects (page and worker agree)', async () => {
    const candidates = [
      `${ORIGIN}/r/abc`,
      `${ORIGIN}/`,
      `${ORIGIN}/_next/static/chunks/app.js#x`,
      `${ORIGIN}/api/games/abc`,
      `${ORIGIN}/api/games/abc/clips/1.wav`,
      `${ORIGIN}/sw.js`,
      'https://fonts.example.com/font.woff2',
    ];
    const selected = selectCacheUrls(candidates, ORIGIN);
    await sw.dispatch('message', { data: { type: 'CACHE_URLS', urls: candidates } });
    const fromRaw = (await sw.cache()).paths();

    sw = loadWorker();
    sw.net.routes.set('/', response('home'));
    sw.net.routes.set('/r', response('remote shell'));
    sw.net.routes.set('/_next/static/chunks/app.js', response('chunk'));
    await sw.dispatch('message', { data: { type: 'CACHE_URLS', urls: selected } });

    expect((await sw.cache()).paths()).toEqual(fromRaw);
    expect(fromRaw).toEqual(selected.map((u) => u.slice(ORIGIN.length)).sort());
  });
});
