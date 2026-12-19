import { describe, expect, it } from 'vitest';
import type { GameView } from '../types';
import type { ClipBytesResult } from './api';
import { clipIdsOf, createClipCache } from './clipCache';

interface FakeClip {
  text: string;
}

/** A cache over a scripted server. Fetches wait until `release()` so races can be staged. */
function world() {
  const fetched: string[] = [];
  const waiting: (() => void)[] = [];
  let hold = false;
  let failure: ClipBytesResult | null = null;
  const cache = createClipCache<FakeClip>({
    async fetchClip(gameId, clipId, token) {
      fetched.push(`${gameId}/${clipId}/${token ?? '-'}`);
      if (hold) await new Promise<void>((resolve) => waiting.push(resolve));
      if (failure) return failure;
      return { ok: true, bytes: new TextEncoder().encode(clipId) };
    },
    decode(bytes) {
      const text = new TextDecoder().decode(bytes);
      return text.startsWith('bad') ? null : { text };
    },
  });
  return {
    cache,
    fetched,
    holdFetches: () => {
      hold = true;
    },
    release: () => {
      hold = false;
      waiting.splice(0).forEach((resolve) => resolve());
    },
    failWith: (result: ClipBytesResult | null) => {
      failure = result;
    },
  };
}

describe('clip cache', () => {
  it('fetches once, then serves from memory', async () => {
    const { cache, fetched } = world();
    expect(cache.peek('g', 'a')).toBeUndefined();
    const first = await cache.get('g', 'a', 'tok');
    const second = await cache.get('g', 'a', 'tok');
    expect(first).toEqual({ ok: true, clip: { text: 'a' } });
    expect(second.ok && first.ok && second.clip).toBe(first.ok && first.clip);
    expect(cache.peek('g', 'a')).toEqual({ text: 'a' });
    expect(fetched).toEqual(['g/a/tok']);
  });

  it('shares one download between concurrent callers', async () => {
    const { cache, fetched, holdFetches, release } = world();
    holdFetches();
    const both = [cache.get('g', 'a'), cache.get('g', 'a'), cache.get('g', 'b')];
    release();
    const [one, two, other] = await Promise.all(both);
    expect(one).toEqual({ ok: true, clip: { text: 'a' } });
    expect(two).toEqual(one);
    expect(other).toEqual({ ok: true, clip: { text: 'b' } });
    expect(fetched).toEqual(['g/a/-', 'g/b/-']);
  });

  it('keeps games apart', async () => {
    const { cache, fetched } = world();
    await cache.get('g1', 'a');
    await cache.get('g2', 'a');
    expect(fetched).toHaveLength(2);
    cache.dropGame('g1');
    expect(cache.peek('g1', 'a')).toBeUndefined();
    expect(cache.peek('g2', 'a')).toEqual({ text: 'a' });
  });

  it('does not remember failures', async () => {
    const { cache, fetched, failWith } = world();
    failWith({ ok: false, error: 'network', status: 0 });
    expect(await cache.get('g', 'a')).toEqual({ ok: false, error: 'network', status: 0 });
    failWith({ ok: false, error: 'gone', status: 404 });
    expect(await cache.get('g', 'a')).toMatchObject({ ok: false, error: 'gone' });
    failWith(null);
    expect(await cache.get('g', 'a')).toEqual({ ok: true, clip: { text: 'a' } });
    expect(fetched).toHaveLength(3);
  });

  it('reports undecodable bytes as bad-clip and a throwing fetch as network', async () => {
    const { cache } = world();
    expect(await cache.get('g', 'bad1')).toMatchObject({ ok: false, error: 'bad-clip' });
    expect(cache.peek('g', 'bad1')).toBeUndefined();

    const throwing = createClipCache<FakeClip>({
      fetchClip: () => Promise.reject(new Error('boom')),
      decode: () => null,
    });
    expect(await throwing.get('g', 'a')).toEqual({ ok: false, error: 'network', status: 0 });
  });

  it('serves a seeded clip without a download', async () => {
    const { cache, fetched } = world();
    const mine = { text: 'my own take' };
    cache.seed('g', 'a', mine);
    expect(await cache.get('g', 'a')).toEqual({ ok: true, clip: mine });
    expect(fetched).toEqual([]);
  });

  it('prefers a clip seeded while the same clip was downloading', async () => {
    const { cache, holdFetches, release } = world();
    holdFetches();
    const pending = cache.get('g', 'a');
    const mine = { text: 'seeded' };
    cache.seed('g', 'a', mine);
    release();
    expect(await pending).toEqual({ ok: true, clip: mine });
    expect(cache.peek('g', 'a')).toBe(mine);
  });

  it('drops clips of rounds no longer in the view, including ones still downloading', async () => {
    const { cache, fetched, holdFetches, release } = world();
    await cache.get('g', 'old1');
    await cache.get('g', 'keep');
    holdFetches();
    const late = cache.get('g', 'old2');
    cache.retain('g', ['keep', 'new']);
    release();

    // The caller still gets its clip, but the cache does not hold on to it.
    expect(await late).toEqual({ ok: true, clip: { text: 'old2' } });
    expect(cache.peek('g', 'old1')).toBeUndefined();
    expect(cache.peek('g', 'old2')).toBeUndefined();
    expect(cache.peek('g', 'keep')).toEqual({ text: 'keep' });
    await cache.get('g', 'old2');
    expect(fetched.filter((f) => f.startsWith('g/old2'))).toHaveLength(2);
  });
});

describe('clipIdsOf', () => {
  it('lists every clip a view refers to', () => {
    const view = {
      rounds: [
        { n: 2, sender: 1, original: 'o2', sentAt: 0, attempt: 'a2', attemptAt: 1 },
        { n: 3, sender: 2, original: 'o3', sentAt: 2 },
      ],
    } as GameView;
    expect(clipIdsOf(view)).toEqual(['o2', 'a2', 'o3']);
    expect(clipIdsOf({ rounds: [] } as unknown as GameView)).toEqual([]);
  });
});
