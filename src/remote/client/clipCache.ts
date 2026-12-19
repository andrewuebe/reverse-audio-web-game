/**
 * In-memory cache of decoded clips, keyed by game and clip id. Two callers asking for the same
 * clip share one download. Nothing is written to disk: a reload fetches again, and audio the
 * server has deleted disappears from the device with the page.
 */
import type { GameView } from '../types';
import { remoteApi, type ApiFailure, type ClipBytesResult } from './api';
import { decodeClip, type DecodedClip } from './codec';

export type ClipResult<T = DecodedClip> = { ok: true; clip: T } | ApiFailure;

export interface ClipCacheDeps<T> {
  fetchClip(gameId: string, clipId: string, token?: string | null): Promise<ClipBytesResult>;
  /** Null when the bytes cannot be played; reported as `bad-clip`. */
  decode(bytes: Uint8Array): T | null;
}

export interface ClipCache<T = DecodedClip> {
  /**
   * The clip, from memory or the server. Concurrent calls share one fetch. A failure is not
   * remembered, so calling again retries. A clip the caller may not hear fails with `gone`.
   */
  get(gameId: string, clipId: string, token?: string | null): Promise<ClipResult<T>>;
  /** The clip if it is already in memory. */
  peek(gameId: string, clipId: string): T | undefined;
  /** Put a clip in without a download: the player's own take, under the id the server gave it. */
  seed(gameId: string, clipId: string, clip: T): void;
  /** Drop every clip of the game that is not in `clipIds` (rounds the view no longer holds). */
  retain(gameId: string, clipIds: readonly string[]): void;
  /** Drop every clip of the game. */
  dropGame(gameId: string): void;
}

/** Every clip id a view refers to. */
export function clipIdsOf(view: GameView): string[] {
  const ids: string[] = [];
  for (const round of view.rounds) {
    ids.push(round.original);
    if (round.attempt) ids.push(round.attempt);
  }
  return ids;
}

export function createClipCache<T>(deps: ClipCacheDeps<T>): ClipCache<T> {
  const clips = new Map<string, Map<string, T>>();
  const inflight = new Map<string, Promise<ClipResult<T>>>();
  const tickets = new Map<string, object>();
  const flightKey = (gameId: string, clipId: string) => `${gameId}/${clipId}`;

  function put(gameId: string, clipId: string, clip: T): void {
    let game = clips.get(gameId);
    if (!game) {
      game = new Map();
      clips.set(gameId, game);
    }
    game.set(clipId, clip);
  }

  function retain(gameId: string, clipIds: readonly string[]): void {
    const keep = new Set(clipIds);
    const game = clips.get(gameId);
    if (game) {
      for (const clipId of Array.from(game.keys())) if (!keep.has(clipId)) game.delete(clipId);
      if (game.size === 0) clips.delete(gameId);
    }
    const prefix = `${gameId}/`;
    for (const key of Array.from(inflight.keys())) {
      if (key.startsWith(prefix) && !keep.has(key.slice(prefix.length))) {
        inflight.delete(key);
        tickets.delete(key);
      }
    }
  }

  return {
    get(gameId, clipId, token) {
      const cached = clips.get(gameId)?.get(clipId);
      if (cached !== undefined) return Promise.resolve({ ok: true, clip: cached });
      const key = flightKey(gameId, clipId);
      const running = inflight.get(key);
      if (running) return running;

      // The ticket marks this download as still wanted; `retain` withdraws it by deleting the entry.
      const ticket = {};
      const flight = (async (): Promise<ClipResult<T>> => {
        let fetched: ClipBytesResult;
        try {
          fetched = await deps.fetchClip(gameId, clipId, token);
        } catch {
          fetched = { ok: false, error: 'network', status: 0 };
        }
        // Dropped (or replaced by a seed) while it was downloading: hand it over, but do not keep it.
        const wanted = tickets.get(key) === ticket;
        if (wanted) {
          inflight.delete(key);
          tickets.delete(key);
        }
        if (!fetched.ok) return fetched;
        const seeded = clips.get(gameId)?.get(clipId);
        if (seeded !== undefined) return { ok: true, clip: seeded };
        const clip = deps.decode(fetched.bytes);
        if (clip === null) return { ok: false, error: 'bad-clip', status: 200, detail: 'undecodable' };
        if (wanted) put(gameId, clipId, clip);
        return { ok: true, clip };
      })();
      inflight.set(key, flight);
      tickets.set(key, ticket);
      return flight;
    },

    peek: (gameId, clipId) => clips.get(gameId)?.get(clipId),

    seed(gameId, clipId, clip) {
      put(gameId, clipId, clip);
    },

    retain,

    dropGame(gameId) {
      retain(gameId, []);
    },
  };
}

/** The app's clip cache, on the app's API client. */
export const clipCache: ClipCache<DecodedClip> = createClipCache<DecodedClip>({
  fetchClip: (gameId, clipId, token) => remoteApi.fetchClip(gameId, clipId, token),
  decode: decodeClip,
});
