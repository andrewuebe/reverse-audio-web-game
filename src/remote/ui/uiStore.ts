/**
 * What the remote-play screens remember per game on this device, on top of the engine's own
 * `seatStore`: which copy of your sound you have already been shown (RV2), and which of your own
 * reveals you have finished. Kept in `localStorage` under its own key so the engine's stored
 * shape is untouched. Holds round numbers only: no audio, names or guesses.
 *
 * Safe to import during SSR. Missing or blocked storage never throws; the store then works in
 * memory for the life of the page. Methods that write read the clock: call them from event
 * handlers, never during render.
 */
import { isId } from '../types';

export const REMOTE_UI_KEY = 'backwords:remote-ui:v1';

/** Entries untouched for this long are dropped on the next write. Games live 7 days at most. */
const STALE_MS = 30 * 24 * 60 * 60 * 1000;

export interface UiGame {
  /** Highest round of your own sound whose copy you have been shown. */
  seen: number;
  /** Highest round whose copier reveal you have finished (the original has been revealed). */
  revealed: number;
  /** Epoch ms of the last change. */
  t: number;
}

export type UiState = Readonly<Record<string, UiGame>>;

export const EMPTY_UI_STATE: UiState = Object.freeze({});

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function roundNumber(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value < 1e9 ? value : 0;
}

/** Read stored JSON, keeping only what is well-formed. */
export function parseUiState(raw: string | null | undefined): UiState {
  if (!raw) return EMPTY_UI_STATE;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return EMPTY_UI_STATE;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return EMPTY_UI_STATE;
  const out: Record<string, UiGame> = {};
  for (const [gameId, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!isId(gameId) || typeof entry !== 'object' || entry === null) continue;
    const e = entry as Record<string, unknown>;
    out[gameId] = {
      seen: roundNumber(e.seen),
      revealed: roundNumber(e.revealed),
      t: typeof e.t === 'number' && Number.isFinite(e.t) ? e.t : 0,
    };
  }
  return out;
}

export interface UiStore {
  subscribe(listener: () => void): () => void;
  getSnapshot(): UiState;
  getServerSnapshot(): UiState;
  /** The copy of your round-`round` sound has been shown. Never lowers the mark. */
  markSeen(gameId: string, round: number): void;
  /** Your own reveal of round `round` is finished. Never lowers the mark. */
  markRevealed(gameId: string, round: number): void;
  forget(gameId: string): void;
}

export interface UiStoreOptions {
  storage?: () => StorageLike | null;
  now?: () => number;
}

function browserStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function createUiStore(options: UiStoreOptions = {}): UiStore {
  const storage = options.storage ?? browserStorage;
  const now = options.now ?? Date.now;
  const listeners = new Set<() => void>();
  let state: UiState = EMPTY_UI_STATE;
  let loaded = false;
  let memoryOnly = false;

  function load(): void {
    if (memoryOnly) return;
    try {
      const store = storage();
      if (store) state = parseUiState(store.getItem(REMOTE_UI_KEY));
    } catch {
      memoryOnly = true;
    }
    loaded = true;
  }

  function current(): UiState {
    if (!loaded) load();
    return state;
  }

  function update(change: (state: UiState) => UiState): void {
    // Start from what storage holds now: another tab may have written.
    load();
    const next = change(state);
    if (next === state) return;
    const cutoff = now() - STALE_MS;
    const kept: Record<string, UiGame> = {};
    for (const [gameId, game] of Object.entries(next)) if (game.t >= cutoff) kept[gameId] = game;
    state = kept;
    if (!memoryOnly) {
      try {
        storage()?.setItem(REMOTE_UI_KEY, JSON.stringify(state));
      } catch {
        memoryOnly = true;
      }
    }
    for (const listener of Array.from(listeners)) listener();
  }

  function raise(gameId: string, field: 'seen' | 'revealed', round: number): void {
    if (!isId(gameId) || roundNumber(round) === 0) return;
    update((before) => {
      const game = before[gameId] ?? { seen: 0, revealed: 0, t: 0 };
      if (game[field] >= round) return before;
      return { ...before, [gameId]: { ...game, [field]: round, t: now() } };
    });
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: current,
    getServerSnapshot: () => EMPTY_UI_STATE,
    markSeen: (gameId, round) => raise(gameId, 'seen', round),
    markRevealed: (gameId, round) => raise(gameId, 'revealed', round),
    forget(gameId) {
      update((before) => {
        if (!(gameId in before)) return before;
        const next = { ...before };
        delete next[gameId];
        return next;
      });
    },
  };
}

export const uiStore: UiStore = createUiStore();
