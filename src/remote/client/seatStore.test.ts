import { describe, expect, it, vi } from 'vitest';
import { isId, type GameView, type Seat } from '../types';
import {
  EMPTY_DEVICE_STATE,
  REMOTE_STORAGE_KEY,
  STALE_ENTRY_MS,
  createSeatStore,
  listGames,
  parseDeviceState,
  type StorageLike,
} from './seatStore';
import { memoryStorage } from './testServer';

function id(label: string): string {
  return label.padEnd(22, '_');
}

const GAME = id('game');
const OTHER = id('other');

function world(initial: Record<string, string> = {}) {
  const storage = memoryStorage(initial);
  const clock = { now: 1_000_000 };
  let made = 0;
  const open = () =>
    createSeatStore({ storage: () => storage, now: () => clock.now, makeId: () => id(`id${(made += 1)}`) });
  return { storage, clock, store: open(), open };
}

function view(gameId: string, you: Seat | null, names: [string | null, string | null] = ['Ana', 'Ben']): GameView {
  return {
    id: gameId,
    v: 2,
    you,
    phase: 'open',
    round: 1,
    seat2Open: false,
    names: { 1: names[0], 2: names[1] },
    toCopy: null,
    expiresAt: 0,
    daysLeft: 2,
    rounds: [],
  };
}

function saved(storage: { data: Map<string, string> }) {
  return JSON.parse(storage.data.get(REMOTE_STORAGE_KEY) ?? 'null');
}

describe('tokens', () => {
  it('makes a token once per game and saves it under the versioned key', () => {
    const { store, storage, open } = world();
    expect(store.tokenOf(GAME)).toBeUndefined();
    expect(storage.data.size).toBe(0);

    const token = store.ensureToken(GAME);
    expect(isId(token)).toBe(true);
    expect(store.ensureToken(GAME)).toBe(token);
    expect(saved(storage).games[GAME]).toEqual({ token, seat: null, updatedAt: 1_000_000 });
    // A second page load reads the same token back.
    expect(open().tokenOf(GAME)).toBe(token);
  });

  it('uses the real id maker by default', () => {
    const storage = memoryStorage();
    const store = createSeatStore({ storage: () => storage });
    expect(isId(store.ensureToken(GAME))).toBe(true);
    expect(store.ensureToken(OTHER)).not.toBe(store.ensureToken(GAME));
  });
});

describe('pending idempotency keys', () => {
  it('returns the same key until the write is settled', () => {
    const { store, open } = world();
    const first = store.pendingKey(GAME, 'attempt', 1);
    expect(first.reused).toBe(false);
    expect(isId(first.key)).toBe(true);
    // The response was lost and the page reloaded: the retry carries the same key.
    expect(open().pendingKey(GAME, 'attempt', 1)).toEqual({ key: first.key, reused: true });
    expect(store.pendingKey(GAME, 'original', 2).key).not.toBe(first.key);
    expect(store.pendingKey(GAME, 'attempt', 2).key).not.toBe(first.key);

    store.clearPending(GAME, 'attempt', 1);
    const next = store.pendingKey(GAME, 'attempt', 1);
    expect(next.reused).toBe(false);
    expect(next.key).not.toBe(first.key);
  });

  it('saves a token along with the first key', () => {
    const { store } = world();
    store.pendingKey(GAME, 'create', 1);
    expect(store.tokenOf(GAME)).toBeDefined();
    store.clearPending(GAME, 'create', 1);
    expect(store.getGame(GAME)?.pending).toBeUndefined();
  });
});

describe('views and "Your games"', () => {
  it('lists only games where this device holds a seat, most recent first', () => {
    const { store, clock } = world();
    store.ensureToken(GAME);
    expect(store.listGames()).toEqual([]);

    store.recordView(view(GAME, 2), { touch: true });
    clock.now += 5000;
    store.ensureToken(OTHER);
    store.recordView(view(OTHER, 1, ['Me', null]), { touch: true });

    expect(store.listGames()).toEqual([
      { gameId: OTHER, seat: 1, friendName: null, myName: 'Me', updatedAt: 1_005_000 },
      { gameId: GAME, seat: 2, friendName: 'Ana', myName: 'Ben', updatedAt: 1_000_000 },
    ]);

    clock.now += 5000;
    store.recordView(view(GAME, 2), { touch: true });
    expect(store.listGames().map((g) => g.gameId)).toEqual([GAME, OTHER]);

    store.removeGame(GAME);
    expect(store.listGames().map((g) => g.gameId)).toEqual([OTHER]);
    expect(store.tokenOf(GAME)).toBeUndefined();
  });

  it('ignores views of games this device has no entry for', () => {
    const { store, storage } = world();
    store.recordView(view(GAME, null));
    expect(storage.data.size).toBe(0);
    expect(store.getSnapshot()).toBe(EMPTY_DEVICE_STATE);
  });

  it('keeps the last seat when a view says this browser holds none, and does not rewrite for no change', () => {
    const { store, storage, clock } = world();
    store.ensureToken(GAME);
    store.recordView(view(GAME, 1), { touch: true });
    const before = store.getSnapshot();
    const setItem = vi.spyOn(storage, 'setItem');

    clock.now += 60_000;
    store.recordView(view(GAME, 1));
    store.recordView(view(GAME, null));
    expect(setItem).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toBe(before);
    expect(store.getGame(GAME)).toMatchObject({ seat: 1, updatedAt: 1_000_000 });

    // A late name does update the entry, without moving the game up the list.
    store.recordView(view(GAME, 1, ['Ana', 'Benny']));
    expect(store.getGame(GAME)).toMatchObject({ friendName: 'Benny', updatedAt: 1_000_000 });
  });
});

describe('device-wide values and guesses', () => {
  it('remembers the name and the upload notice', () => {
    const { store, open } = world();
    expect(store.getSnapshot()).toMatchObject({ noticeSeen: false });
    store.setName('  Ana\u0007  ');
    store.setNoticeSeen();
    expect(open().getSnapshot()).toMatchObject({ name: 'Ana', noticeSeen: true });
    store.setName('   ');
    expect(store.getSnapshot().name).toBeUndefined();
  });

  it('keeps the typed guess per round, on the device only', () => {
    const { store, open } = world();
    store.setGuess(GAME, 3, '  purple banana ');
    expect(store.getGuess(GAME, 3)).toBe('purple banana');
    expect(open().getGuess(GAME, 3)).toBe('purple banana');
    expect(store.getGuess(GAME, 4)).toBeUndefined();

    store.setGuess(GAME, 4, 'green apple');
    store.setGuess(GAME, 5, 'x'.repeat(200));
    // Round 3 is no longer in the game by the time round 5 is guessed.
    expect(store.getGame(GAME)?.guesses).toEqual({ 4: 'green apple', 5: 'x'.repeat(80) });

    store.setGuess(GAME, 5, '');
    store.setGuess(GAME, 4, '');
    expect(store.getGame(GAME)?.guesses).toBeUndefined();
  });
});

describe('subscribe', () => {
  it('gives a stable snapshot and tells listeners about each change', () => {
    const { store } = world();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    const first = store.getSnapshot();
    expect(store.getSnapshot()).toBe(first);
    expect(store.getServerSnapshot()).toBe(EMPTY_DEVICE_STATE);

    store.setNoticeSeen();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).not.toBe(first);
    store.setNoticeSeen();
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    store.setName('Ana');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('builds on what another tab saved in the meantime', () => {
    const { store, open } = world();
    store.ensureToken(GAME);
    const otherTab = open();
    otherTab.ensureToken(OTHER);
    store.setNoticeSeen();
    expect(Object.keys(open().getSnapshot().games).sort()).toEqual([GAME, OTHER].sort());
    // Both tabs asking for the same game's token end up with one token.
    expect(otherTab.ensureToken(GAME)).toBe(store.ensureToken(GAME));
  });
});

describe('missing, blocked and corrupt storage', () => {
  it('works in memory when there is no storage (SSR, private mode)', () => {
    const store = createSeatStore({ storage: () => null });
    const token = store.ensureToken(GAME);
    expect(store.tokenOf(GAME)).toBe(token);
    expect(store.pendingKey(GAME, 'attempt', 1).reused).toBe(false);
    expect(store.pendingKey(GAME, 'attempt', 1).reused).toBe(true);
  });

  it('works in memory when storage throws', () => {
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const lookupThrows = createSeatStore({
      storage: () => {
        throw new Error('SecurityError');
      },
    });
    for (const store of [createSeatStore({ storage: () => throwing }), lookupThrows]) {
      expect(store.getSnapshot()).toBe(EMPTY_DEVICE_STATE);
      const token = store.ensureToken(GAME);
      store.recordView(view(GAME, 1), { touch: true });
      expect(store.tokenOf(GAME)).toBe(token);
      expect(store.listGames()).toHaveLength(1);
    }
  });

  it('keeps what it has in memory when a write fails part-way through a session', () => {
    const storage = memoryStorage();
    const store = createSeatStore({ storage: () => storage });
    const token = store.ensureToken(GAME);
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    store.recordView(view(GAME, 2), { touch: true });
    store.setNoticeSeen();
    expect(store.getGame(GAME)).toMatchObject({ token, seat: 2 });
    expect(store.getSnapshot().noticeSeen).toBe(true);
  });

  it('treats corrupt JSON as empty and drops malformed entries', () => {
    expect(parseDeviceState('{not json')).toBe(EMPTY_DEVICE_STATE);
    expect(parseDeviceState('[1,2]')).toBe(EMPTY_DEVICE_STATE);
    expect(parseDeviceState(null)).toBe(EMPTY_DEVICE_STATE);

    const raw = JSON.stringify({
      name: 42,
      noticeSeen: 'yes',
      games: {
        [GAME]: {
          token: id('tok'),
          seat: 7,
          updatedAt: 'soon',
          friendName: 'x'.repeat(40),
          pending: { 'attempt:1': id('key'), 'attempt:x': id('key'), 'original:2': 'short' },
          guesses: { 1: 'ok', two: 'no', 3: 5 },
        },
        [OTHER]: { token: 'not-an-id', seat: 1 },
        tooShort: { token: id('tok'), seat: 1 },
        [id('array')]: [],
      },
    });
    expect(parseDeviceState(raw)).toEqual({
      noticeSeen: false,
      games: {
        [GAME]: {
          token: id('tok'),
          seat: null,
          updatedAt: 0,
          friendName: 'x'.repeat(16),
          pending: { 'attempt:1': id('key') },
          guesses: { 1: 'ok' },
        },
      },
    });

    const { store } = world({ [REMOTE_STORAGE_KEY]: '{not json' });
    expect(store.getSnapshot()).toBe(EMPTY_DEVICE_STATE);
    expect(isId(store.ensureToken(GAME))).toBe(true);
  });

  it('drops entries untouched for a month on the next write', () => {
    const { store, clock } = world();
    store.ensureToken(GAME);
    clock.now += STALE_ENTRY_MS + 1;
    store.ensureToken(OTHER);
    expect(Object.keys(store.getSnapshot().games)).toEqual([OTHER]);
  });
});

describe('listGames', () => {
  it('is a pure function of the snapshot', () => {
    expect(listGames(EMPTY_DEVICE_STATE)).toEqual([]);
  });
});
