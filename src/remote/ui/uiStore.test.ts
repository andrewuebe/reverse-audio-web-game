import { describe, expect, it } from 'vitest';
import { EMPTY_UI_STATE, REMOTE_UI_KEY, createUiStore, parseUiState } from './uiStore';

const A = 'AAAAAAAAAAAAAAAAAAAAAA';
const B = 'BBBBBBBBBBBBBBBBBBBBBB';
const DAY = 24 * 60 * 60 * 1000;

function memory(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(REMOTE_UI_KEY, initial);
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe('parseUiState', () => {
  it('returns the empty state for missing or broken JSON', () => {
    expect(parseUiState(null)).toBe(EMPTY_UI_STATE);
    expect(parseUiState('{nope')).toBe(EMPTY_UI_STATE);
    expect(parseUiState('[1]')).toBe(EMPTY_UI_STATE);
  });

  it('keeps well-formed entries and drops the rest', () => {
    const raw = JSON.stringify({
      [A]: { seen: 2, revealed: 3, t: 5 },
      [B]: { seen: -1, revealed: 'x', t: 'y' },
      short: { seen: 1, revealed: 1, t: 1 },
    });
    expect(parseUiState(raw)).toEqual({ [A]: { seen: 2, revealed: 3, t: 5 }, [B]: { seen: 0, revealed: 0, t: 0 } });
  });
});

describe('createUiStore', () => {
  it('raises marks, never lowers them, and saves', () => {
    const storage = memory();
    const store = createUiStore({ storage: () => storage, now: () => 1000 });
    store.markSeen(A, 2);
    store.markSeen(A, 1);
    store.markRevealed(A, 3);
    expect(store.getSnapshot()[A]).toEqual({ seen: 2, revealed: 3, t: 1000 });
    expect(parseUiState(storage.data.get(REMOTE_UI_KEY))).toEqual(store.getSnapshot());
  });

  it('reads what an earlier visit stored', () => {
    const storage = memory(JSON.stringify({ [A]: { seen: 4, revealed: 0, t: 10 } }));
    expect(createUiStore({ storage: () => storage }).getSnapshot()[A]?.seen).toBe(4);
  });

  it('notifies subscribers only on a change and keeps the snapshot stable between changes', () => {
    const storage = memory();
    const store = createUiStore({ storage: () => storage, now: () => 1 });
    let calls = 0;
    const off = store.subscribe(() => calls++);
    store.markSeen(A, 1);
    store.markSeen(A, 1);
    expect(calls).toBe(1);
    expect(store.getSnapshot()).toBe(store.getSnapshot());
    off();
    store.markSeen(A, 2);
    expect(calls).toBe(1);
  });

  it('ignores bad ids and rounds', () => {
    const store = createUiStore({ storage: () => memory() });
    store.markSeen('nope', 1);
    store.markSeen(A, 0);
    store.markSeen(A, 1.5);
    expect(store.getSnapshot()).toEqual({});
  });

  it('forgets a game and drops stale entries on the next write', () => {
    let now = 0;
    const storage = memory();
    const store = createUiStore({ storage: () => storage, now: () => now });
    store.markSeen(A, 1);
    now = 31 * DAY;
    store.markSeen(B, 1);
    expect(Object.keys(store.getSnapshot())).toEqual([B]);
    store.forget(B);
    expect(store.getSnapshot()).toEqual({});
  });

  it('works in memory when storage is missing or throws', () => {
    const none = createUiStore({ storage: () => null });
    none.markSeen(A, 1);
    expect(none.getSnapshot()[A]?.seen).toBe(1);

    const broken = createUiStore({
      storage: () => ({
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('blocked');
        },
      }),
    });
    broken.markRevealed(A, 2);
    expect(broken.getSnapshot()[A]?.revealed).toBe(2);
  });

  it('gives the server an empty snapshot', () => {
    expect(createUiStore({ storage: () => memory() }).getServerSnapshot()).toBe(EMPTY_UI_STATE);
  });
});
