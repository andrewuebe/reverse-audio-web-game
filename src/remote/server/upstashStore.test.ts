import { describe, expect, it } from 'vitest';
import type { RemoteGame } from '../types';
import { UpstashStore, upstashConfig } from './upstashStore';

/**
 * These check the requests the store sends, against a recorded fake. They do not run the Lua
 * scripts: that needs a real database (see docs/remote-play/SETUP.md).
 */
function fake(replies: unknown[]) {
  const calls: { url: string; auth: string | null; body: unknown }[] = [];
  const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      auth: new Headers(init?.headers).get('Authorization'),
      body: JSON.parse(String(init?.body)),
    });
    return Response.json(replies.shift() ?? { result: null });
  }) as typeof fetch;
  return { calls, store: new UpstashStore('https://example.upstash.io/', 'secret', fetcher) };
}

const game = { id: 'g', v: 3, expiresAt: 0 } as RemoteGame;

describe('UpstashStore', () => {
  it('sends a commit as one script call with keys in the order the script reads them', async () => {
    const { calls, store } = fake([{ result: 1 }]);
    const stored = await store.commit({
      game,
      expectedV: 2,
      ttlMs: 5000.7,
      storeClip: { id: 'new', bytes: new Uint8Array([1, 2, 3]) },
      deleteClips: ['old1', 'old2'],
      keepClips: ['keep'],
    });
    expect(stored).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://example.upstash.io');
    expect(calls[0].auth).toBe('Bearer secret');
    const [command, script, keyCount, ...rest] = calls[0].body as (string | number)[];
    expect(command).toBe('EVAL');
    expect(String(script)).toContain("redis.call('HSET', KEYS[1]");
    expect(keyCount).toBe(5);
    expect(rest).toEqual([
      'rp:g:g',
      'rp:c:g:new',
      'rp:c:g:old1',
      'rp:c:g:old2',
      'rp:c:g:keep',
      2,
      3,
      JSON.stringify(game),
      5000,
      'AQID',
      2,
    ]);
  });

  it('reports a lost compare-and-set, and sends no clip when there is none', async () => {
    const { calls, store } = fake([{ result: 0 }]);
    const stored = await store.commit({ game, expectedV: 2, ttlMs: 10, storeClip: null, deleteClips: [], keepClips: [] });
    expect(stored).toBe(false);
    const body = calls[0].body as (string | number)[];
    expect(body.slice(2)).toEqual([1, 'rp:g:g', 2, 3, JSON.stringify(game), 10, '', 0]);
  });

  it('reads a game and a clip back', async () => {
    const { store } = fake([{ result: JSON.stringify(game) }, { result: null }, { result: 'AQID' }, { result: null }]);
    expect(await store.getGame('g')).toEqual(game);
    expect(await store.getGame('missing')).toBeNull();
    expect(await store.getClip('g', 'c')).toEqual(new Uint8Array([1, 2, 3]));
    expect(await store.getClip('g', 'missing')).toBeNull();
  });

  it('removes the document and clips in one script call', async () => {
    const { calls, store } = fake([{ result: 1 }]);
    expect(await store.remove('g', 4, ['a', 'b'])).toBe(true);
    expect((calls[0].body as (string | number)[]).slice(2)).toEqual([3, 'rp:g:g', 'rp:c:g:a', 'rp:c:g:b', 4]);
  });

  it('counts through one pipeline call and sets the counter lifetime', async () => {
    const { calls, store } = fake([[{ result: 1 }, { result: 1 }, { result: 1 }]]);
    await store.count('2027-01-10', ['created', 'replied']);
    expect(calls[0].url).toBe('https://example.upstash.io/pipeline');
    expect(calls[0].body).toEqual([
      ['HINCRBY', 'rp:m:2027-01-10', 'created', 1],
      ['HINCRBY', 'rp:m:2027-01-10', 'replied', 1],
      ['EXPIRE', 'rp:m:2027-01-10', 7776000],
    ]);
    await store.count('2027-01-10', []);
    expect(calls).toHaveLength(1);
  });

  it('throws on an error reply without repeating its text', async () => {
    const { store } = fake([{ error: 'ERR something with rp:g:secret-id in it' }]);
    await expect(store.getGame('g')).rejects.toThrow(/^Upstash command failed$/);
  });
});

describe('upstashConfig', () => {
  it('reads either naming and needs both values', () => {
    expect(upstashConfig({ UPSTASH_REDIS_REST_URL: 'u', UPSTASH_REDIS_REST_TOKEN: 't' } as never)).toEqual({ url: 'u', token: 't' });
    expect(upstashConfig({ KV_REST_API_URL: 'u2', KV_REST_API_TOKEN: 't2' } as never)).toEqual({ url: 'u2', token: 't2' });
    expect(upstashConfig({ KV_REST_API_URL: 'u2' } as never)).toBeNull();
    expect(upstashConfig({} as never)).toBeNull();
  });
});
