/**
 * Storage for remote play, behind one small interface with two implementations: Upstash Redis
 * (`upstashStore.ts`) and in-memory (`memoryStore.ts`, for tests and local runs).
 *
 * Every key a game owns carries the game's remaining lifetime, so expiry needs no cleanup job
 * (PRD, Expiry). Clip bytes are only written or deleted inside `commit` and `remove`, in the same
 * atomic step as the game document.
 */
import type { RemoteEvent, RemoteGame } from '../types';

export interface Commit {
  /** The new document. Its `id` names the game. */
  game: RemoteGame;
  /** Version the stored document must have for the write to happen. 0 means "must not exist yet". */
  expectedV: number;
  /** Remaining lifetime, applied to the document and to every clip the game keeps. */
  ttlMs: number;
  storeClip: { id: string; bytes: Uint8Array } | null;
  deleteClips: string[];
  /** Clips the game still holds (besides `storeClip`), whose lifetime is refreshed. */
  keepClips: string[];
}

export interface GameStore {
  getGame(id: string): Promise<RemoteGame | null>;
  /** Compare-and-set. False when the stored version is not `expectedV`; nothing was written. */
  commit(write: Commit): Promise<boolean>;
  /** Delete the document and the listed clips, if the stored version is still `expectedV`. */
  remove(id: string, expectedV: number, clipIds: string[]): Promise<boolean>;
  getClip(gameId: string, clipId: string): Promise<Uint8Array | null>;
  /** Count one use of `key` in a window of `windowSec` seconds; returns the count so far. */
  hit(key: string, windowSec: number): Promise<number>;
  /** Add one to each named counter for the given UTC day (`yyyy-mm-dd`). */
  count(day: string, events: readonly (RemoteEvent | ClientEvent)[]): Promise<void>;
}

/** Counters a browser may report (PRD: `mic_blocked` only in v1). */
export const CLIENT_EVENTS = ['mic_blocked'] as const;
export type ClientEvent = (typeof CLIENT_EVENTS)[number];

/** Key names, shared so both stores and the deletion proof agree. */
export const keys = {
  game: (id: string) => `rp:g:${id}`,
  clip: (gameId: string, clipId: string) => `rp:c:${gameId}:${clipId}`,
  rate: (key: string) => `rp:rl:${key}`,
  counters: (day: string) => `rp:m:${day}`,
};

/** Daily counters are kept 90 days. */
export const COUNTER_TTL_SEC = 90 * 24 * 60 * 60;
