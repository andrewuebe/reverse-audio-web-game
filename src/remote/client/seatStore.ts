/**
 * What this device remembers about remote play, in `localStorage` under `backwords:remote:v1`:
 * per game the seat token, seat, names, pending idempotency keys and the typed guess; device-wide
 * the remembered name and whether the upload notice was seen. It also backs Home's "Your games".
 *
 * Safe to import during SSR: storage is only looked up when a method runs. Missing, blocked or
 * corrupt storage never throws; the store then works in memory for the life of the page.
 * Methods that write (`ensureToken`, `pendingKey`, …) make ids and read the clock, so call them
 * from event handlers and effects, never during render. For React, read through
 * `subscribe`/`getSnapshot`/`getServerSnapshot` (see `storeHooks.ts`).
 */
import { cleanName, isId, otherSeat, type GameView, type Seat } from '../types';
import { newId } from './ids';

export const REMOTE_STORAGE_KEY = 'backwords:remote:v1';

/** Entries untouched for this long are dropped on the next write. Games live 7 days at most. */
export const STALE_ENTRY_MS = 30 * 24 * 60 * 60 * 1000;

const MAX_GUESS_LENGTH = 80;

export type PendingKind = 'create' | 'attempt' | 'original';

export interface StoredGame {
  /** This device's seat token for the game. Made here; the server only ever sees it in headers. */
  token: string;
  /** The seat this device last held. Null until a write is accepted (a visitor who only listened). */
  seat: Seat | null;
  friendName?: string;
  myName?: string;
  /** Epoch ms of the last send, seat change or first save. Orders "Your games". */
  updatedAt: number;
  /** Idempotency keys of writes whose outcome is not yet known, by `kind:round`. */
  pending?: Readonly<Record<string, string>>;
  /** The device-only typed guess, by round number (PRD RV6). Never sent to the server. */
  guesses?: Readonly<Record<string, string>>;
}

export interface DeviceState {
  games: Readonly<Record<string, StoredGame>>;
  /** The name last used on a send screen ("From: Ana"). */
  name?: string;
  /** True once the upload notice (PRD P1) has been shown on this device. */
  noticeSeen: boolean;
}

/** One row of Home's "Your games". */
export interface GameListEntry {
  gameId: string;
  seat: Seat;
  friendName: string | null;
  myName: string | null;
  updatedAt: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface SeatStore {
  /** `useSyncExternalStore` trio. The snapshot is the same object until something changes. */
  subscribe(listener: () => void): () => void;
  getSnapshot(): DeviceState;
  getServerSnapshot(): DeviceState;

  getGame(gameId: string): StoredGame | undefined;
  /** The stored token, or undefined. Never makes one, so it is safe for a visitor who only listens. */
  tokenOf(gameId: string): string | undefined;
  /** The stored token, making and saving one first if needed. Call before any write. */
  ensureToken(gameId: string): string;
  /**
   * Copy seat and names from a view into the entry (only if this device has one for the game).
   * A view with `you: null` leaves the stored seat alone, which is how a moved seat is noticed.
   * `touch` also moves the game to the top of "Your games".
   */
  recordView(view: GameView, options?: { touch?: boolean }): void;
  /**
   * The idempotency key for a write. The first call makes and saves one; until `clearPending`,
   * later calls return the same key with `reused: true` (a retry after a lost response).
   */
  pendingKey(gameId: string, kind: PendingKind, round: number): { key: string; reused: boolean };
  /** Forget the key once the server has given a definite answer. */
  clearPending(gameId: string, kind: PendingKind, round: number): void;
  /** Forget a game: "Your games" remove, an expired link, or after End game. */
  removeGame(gameId: string): void;

  setName(name: string): void;
  setNoticeSeen(): void;
  /** Save (or with empty text, clear) the typed guess for a round. Older rounds' guesses are dropped. */
  setGuess(gameId: string, round: number, text: string): void;
  getGuess(gameId: string, round: number): string | undefined;
  /** "Your games", most recent first. In React use `useYourGames()` instead. */
  listGames(): GameListEntry[];
}

export const EMPTY_DEVICE_STATE: DeviceState = Object.freeze({ games: Object.freeze({}), noticeSeen: false });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringMap(value: unknown, keep: (key: string, entry: string) => boolean): Record<string, string> | undefined {
  if (!isRecord(value)) return undefined;
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === 'string' && keep(key, entry)) out[key] = entry;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function parseGame(value: unknown): StoredGame | null {
  if (!isRecord(value) || !isId(value.token)) return null;
  const game: StoredGame = {
    token: value.token,
    seat: value.seat === 1 || value.seat === 2 ? value.seat : null,
    updatedAt: typeof value.updatedAt === 'number' && Number.isFinite(value.updatedAt) ? value.updatedAt : 0,
  };
  const friendName = cleanName(value.friendName);
  if (friendName) game.friendName = friendName;
  const myName = cleanName(value.myName);
  if (myName) game.myName = myName;
  const pending = stringMap(value.pending, (key, entry) => /^(create|attempt|original):\d{1,9}$/.test(key) && isId(entry));
  if (pending) game.pending = pending;
  const guesses = stringMap(value.guesses, (key, entry) => /^\d{1,9}$/.test(key) && entry.length <= MAX_GUESS_LENGTH);
  if (guesses) game.guesses = guesses;
  return game;
}

/** Read stored JSON, keeping only what is well-formed. Anything else becomes the empty state. */
export function parseDeviceState(raw: string | null | undefined): DeviceState {
  if (!raw) return EMPTY_DEVICE_STATE;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return EMPTY_DEVICE_STATE;
  }
  if (!isRecord(value)) return EMPTY_DEVICE_STATE;
  const games: Record<string, StoredGame> = {};
  if (isRecord(value.games)) {
    for (const [gameId, entry] of Object.entries(value.games)) {
      const game = isId(gameId) ? parseGame(entry) : null;
      if (game) games[gameId] = game;
    }
  }
  const state: DeviceState = { games, noticeSeen: value.noticeSeen === true };
  const name = cleanName(value.name);
  if (name) state.name = name;
  return state;
}

/** "Your games": games where this device holds (or last held) a seat, most recent first. */
export function listGames(state: DeviceState): GameListEntry[] {
  const list: GameListEntry[] = [];
  for (const [gameId, game] of Object.entries(state.games)) {
    if (game.seat === null) continue;
    list.push({
      gameId,
      seat: game.seat,
      friendName: game.friendName ?? null,
      myName: game.myName ?? null,
      updatedAt: game.updatedAt,
    });
  }
  return list.sort((a, b) => b.updatedAt - a.updatedAt || (a.gameId < b.gameId ? -1 : 1));
}

function browserStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export interface SeatStoreOptions {
  /** Looked up on every use. Return null when there is no storage. Defaults to `localStorage`. */
  storage?: () => StorageLike | null;
  now?: () => number;
  makeId?: () => string;
}

export function createSeatStore(options: SeatStoreOptions = {}): SeatStore {
  const storage = options.storage ?? browserStorage;
  const now = options.now ?? Date.now;
  const makeId = options.makeId ?? newId;
  const listeners = new Set<() => void>();

  let state: DeviceState = EMPTY_DEVICE_STATE;
  let lastRaw: string | null | undefined;
  let loaded = false;
  /** True once a read or write has failed: from then on memory is the truth for this page. */
  let memoryOnly = false;
  let unhookStorage: (() => void) | null = null;

  /** Bring `state` up to date with storage. Returns true when it changed. */
  function load(): boolean {
    if (memoryOnly) return false;
    let raw: string | null;
    try {
      const store = storage();
      if (!store) {
        loaded = true;
        return false;
      }
      raw = store.getItem(REMOTE_STORAGE_KEY);
    } catch {
      memoryOnly = true;
      loaded = true;
      return false;
    }
    const first = !loaded;
    loaded = true;
    if (!first && raw === lastRaw) return false;
    lastRaw = raw;
    state = parseDeviceState(raw);
    return true;
  }

  function current(): DeviceState {
    if (!loaded) load();
    return state;
  }

  function emit(): void {
    for (const listener of Array.from(listeners)) listener();
  }

  /** Apply a change on top of what storage holds now (another tab may have written), then save. */
  function update(change: (state: DeviceState) => DeviceState): void {
    load();
    const before = state;
    const changed = change(before);
    if (changed === before) return;

    const cutoff = now() - STALE_ENTRY_MS;
    const games: Record<string, StoredGame> = {};
    for (const [gameId, game] of Object.entries(changed.games)) {
      if (game.updatedAt >= cutoff) games[gameId] = game;
    }
    state = { ...changed, games };

    try {
      const store = storage();
      if (store) {
        const raw = JSON.stringify(state);
        store.setItem(REMOTE_STORAGE_KEY, raw);
        lastRaw = raw;
      }
    } catch {
      memoryOnly = true;
    }
    emit();
  }

  function updateGame(gameId: string, change: (game: StoredGame) => StoredGame): void {
    update((before) => {
      const game = before.games[gameId];
      if (!game) return before;
      const next = change(game);
      return next === game ? before : { ...before, games: { ...before.games, [gameId]: next } };
    });
  }

  function hookStorageEvents(): void {
    if (unhookStorage || typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== REMOTE_STORAGE_KEY) return;
      if (load()) emit();
    };
    window.addEventListener('storage', onStorage);
    unhookStorage = () => window.removeEventListener('storage', onStorage);
  }

  const pendingName = (kind: PendingKind, round: number) => `${kind}:${round}`;

  const api: SeatStore = {
    subscribe(listener) {
      listeners.add(listener);
      hookStorageEvents();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && unhookStorage) {
          unhookStorage();
          unhookStorage = null;
        }
      };
    },
    getSnapshot: current,
    getServerSnapshot: () => EMPTY_DEVICE_STATE,

    getGame: (gameId) => current().games[gameId],
    tokenOf: (gameId) => current().games[gameId]?.token,

    ensureToken(gameId) {
      const existing = api.tokenOf(gameId);
      if (existing) return existing;
      const token = makeId();
      update((before) =>
        before.games[gameId]
          ? before
          : { ...before, games: { ...before.games, [gameId]: { token, seat: null, updatedAt: now() } } },
      );
      // Another tab may have saved a token between the check and the write; use the stored one.
      return current().games[gameId]?.token ?? token;
    },

    recordView(view, { touch = false } = {}) {
      updateGame(view.id, (game) => {
        const next: StoredGame = { ...game };
        if (view.you !== null) {
          next.seat = view.you;
          const myName = view.names[view.you] ?? undefined;
          const friendName = view.names[otherSeat(view.you)] ?? undefined;
          if (myName) next.myName = myName;
          if (friendName) next.friendName = friendName;
        }
        const same =
          next.seat === game.seat && next.myName === game.myName && next.friendName === game.friendName;
        if (same && !touch) return game;
        // A seat this device did not hold before is news for "Your games" too.
        if (touch || next.seat !== game.seat) next.updatedAt = now();
        return next;
      });
    },

    pendingKey(gameId, kind, round) {
      const name = pendingName(kind, round);
      const existing = current().games[gameId]?.pending?.[name];
      if (existing) return { key: existing, reused: true };
      const key = makeId();
      api.ensureToken(gameId);
      updateGame(gameId, (game) => ({ ...game, pending: { ...game.pending, [name]: key } }));
      const stored = current().games[gameId]?.pending?.[name] ?? key;
      return { key: stored, reused: stored !== key };
    },

    clearPending(gameId, kind, round) {
      const name = pendingName(kind, round);
      updateGame(gameId, (game) => {
        if (!game.pending || !(name in game.pending)) return game;
        const pending = { ...game.pending };
        delete pending[name];
        const next: StoredGame = { ...game, pending };
        if (Object.keys(pending).length === 0) delete next.pending;
        return next;
      });
    },

    removeGame(gameId) {
      update((before) => {
        if (!before.games[gameId]) return before;
        const games = { ...before.games };
        delete games[gameId];
        return { ...before, games };
      });
    },

    setName(name) {
      const cleaned = cleanName(name);
      update((before) => {
        if (before.name === cleaned) return before;
        const next: DeviceState = { ...before };
        if (cleaned) next.name = cleaned;
        else delete next.name;
        return next;
      });
    },

    setNoticeSeen() {
      update((before) => (before.noticeSeen ? before : { ...before, noticeSeen: true }));
    },

    setGuess(gameId, round, text) {
      const guess = text.trim().slice(0, MAX_GUESS_LENGTH);
      if (guess && !current().games[gameId]) api.ensureToken(gameId);
      updateGame(gameId, (game) => {
        if ((game.guesses?.[String(round)] ?? '') === guess) return game;
        // A game holds two rounds at most, so only this round's and the one before are worth keeping.
        const guesses: Record<string, string> = {};
        for (const [n, value] of Object.entries(game.guesses ?? {})) {
          if (Number(n) >= round - 1 && Number(n) !== round) guesses[n] = value;
        }
        if (guess) guesses[String(round)] = guess;
        const next: StoredGame = { ...game, guesses };
        if (Object.keys(guesses).length === 0) delete next.guesses;
        return next;
      });
    },

    getGuess: (gameId, round) => current().games[gameId]?.guesses?.[String(round)],

    listGames: () => listGames(current()),
  };
  return api;
}

/** The app's store, on `window.localStorage`. */
export const seatStore: SeatStore = createSeatStore();
