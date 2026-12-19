/**
 * The engine behind `useRemoteGame`, with no React in it: one session per open game. It loads
 * the caller's view, keeps it fresh (on focus, on becoming visible, on reconnect, and by polling
 * while visible: every 5 s, slowing to 30 s while nothing changes), and runs the writes. The
 * server is authoritative: every response that carries a view, conflicts included, replaces the
 * local one.
 *
 * It is an external store (`subscribe` + `getState`), so React reads it with
 * `useSyncExternalStore` and nothing here runs during render.
 */
import { cleanName, isId, otherSeat, type GameView, type Seat } from '../types';
import { isAmbiguousFailure, remoteApi, type ApiErrorCode, type RemoteApi, type WriteResult } from './api';
import { clipCache, clipIdsOf, type ClipCache, type ClipResult } from './clipCache';
import { clipFromBuffer, encodeClip, type DecodedClip, type EncodeResult } from './codec';
import { seatStore, type PendingKind, type SeatStore } from './seatStore';

export const POLL_MIN_MS = 5_000;
export const POLL_MAX_MS = 30_000;
/** Each poll that finds nothing new waits this much longer than the last. */
const POLL_BACKOFF = 1.5;

export type RemoteGameStatus = 'loading' | 'ready' | 'gone' | 'error';
export type RemoteBusy = 'attempt' | 'original' | 'seat' | 'end';

export interface RemoteGameState {
  /**
   * `loading`: no answer yet. `ready`: `view` is set. `gone`: expired, deleted or never existed.
   * `error`: the first load failed (see `error`); `refresh()` retries. Once a view has loaded, a
   * failed refresh keeps `ready` and only sets `error`.
   */
  status: RemoteGameStatus;
  view: GameView | null;
  /** Why the latest refresh failed, or null if it succeeded. */
  error: ApiErrorCode | null;
  /**
   * True when this browser held a seat and the server no longer recognises it: the seat was
   * moved to another browser (PRD ID4). `moveSeat` takes it back.
   */
  displaced: boolean;
  /** The other player's name when known (kept after `gone` for "Send Ana a fresh sound"). */
  friendName: string | null;
  /** The write in progress, if any. A second write while one runs is refused with `busy`. */
  busy: RemoteBusy | null;
}

/** `busy`: another write is running. `not-ready`: no view has loaded yet. Neither reached the server. */
export type ActionErrorCode = ApiErrorCode | 'busy' | 'not-ready';

export interface ActionFailure {
  ok: false;
  error: ActionErrorCode;
  /** HTTP status; 0 when the request never got an answer or was never sent. */
  status: number;
  /** For `bad-clip`: the WAV problem (`too-short`, `too-long`, …). */
  detail?: string;
  /** The fresh view a conflict carried. Already applied to the session's state. */
  view?: GameView;
}

export type SendResult = { ok: true; view: GameView; seat: Seat } | ActionFailure;
export type EndResult = { ok: true } | ActionFailure;

export interface SendInput {
  /** The forward take, e.g. `RecordingResult.buffer`. */
  buffer: AudioBuffer;
  /** Its reversed twin if already made (`RecordingResult.reversed`); saves recomputing it. */
  reversed?: AudioBuffer;
  /** Display name to save on the seat. Also remembered for this device once accepted. */
  name?: string;
}

export interface SendOriginalInput extends SendInput {
  /** The idea-card phrase, if the sender used one. */
  promptText?: string;
}

export interface SessionEnv {
  isVisible(): boolean;
  /** Call `onChange` on focus, visibility change and reconnect. Returns the unsubscribe. */
  subscribe(onChange: () => void): () => void;
}

/** Everything the engine reaches outside itself. Tests pass fakes; the app uses the defaults. */
export interface EngineDeps {
  api: RemoteApi;
  store: SeatStore;
  cache: ClipCache<DecodedClip>;
  encode(buffer: AudioBuffer): Promise<EncodeResult>;
  toClip(buffer: AudioBuffer, reversed?: AudioBuffer): DecodedClip;
}

export interface SessionDeps extends EngineDeps {
  env: SessionEnv;
}

export interface RemoteGameSession {
  readonly gameId: string;
  subscribe(listener: () => void): () => void;
  getState(): RemoteGameState;
  /** Load now, listen for focus/visibility/reconnect and start polling. Safe to call twice. */
  start(): void;
  /** Stop polling and listening. `start()` resumes. */
  stop(): void;
  /** Fetch the view now. Resolves when the attempt has finished; never rejects. */
  refresh(): Promise<void>;
  /** Upload this browser's copy of the sound in play. Final: one copy per round. Claims seat 2 if open. */
  sendAttempt(input: SendInput): Promise<SendResult>;
  /** Upload the next sound. `served-first` means the other player's got in first (PRD SB3). */
  sendOriginal(input: SendOriginalInput): Promise<SendResult>;
  /** "That's me, on a new browser": move `seat` to this browser. */
  moveSeat(seat: Seat): Promise<SendResult>;
  /** End the game and delete its audio. On success the status becomes `gone`. */
  endGame(): Promise<EndResult>;
  /** A clip of this game, decoded and cached, fetched with this browser's token. */
  loadClip(clipId: string): Promise<ClipResult>;
}

export const LOADING_STATE: RemoteGameState = Object.freeze({
  status: 'loading',
  view: null,
  error: null,
  displaced: false,
  friendName: null,
  busy: null,
});

const browserEnv: SessionEnv = {
  isVisible: () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
  subscribe(onChange) {
    if (typeof window === 'undefined' || typeof document === 'undefined') return () => {};
    window.addEventListener('focus', onChange);
    window.addEventListener('online', onChange);
    window.addEventListener('pageshow', onChange);
    document.addEventListener('visibilitychange', onChange);
    return () => {
      window.removeEventListener('focus', onChange);
      window.removeEventListener('online', onChange);
      window.removeEventListener('pageshow', onChange);
      document.removeEventListener('visibilitychange', onChange);
    };
  },
};

export function defaultEngineDeps(): EngineDeps {
  return { api: remoteApi, store: seatStore, cache: clipCache, encode: encodeClip, toClip: clipFromBuffer };
}

/** Encode a take, turning a refusal (or a thrown error) into the `bad-clip` failure the UI shows. */
export async function encodeForUpload(
  deps: Pick<EngineDeps, 'encode'>,
  buffer: AudioBuffer,
): Promise<{ ok: true; bytes: Uint8Array } | ActionFailure> {
  try {
    const encoded = await deps.encode(buffer);
    if (encoded.ok) return { ok: true, bytes: encoded.bytes };
    return { ok: false, error: 'bad-clip', status: 0, detail: encoded.error };
  } catch {
    return { ok: false, error: 'bad-clip', status: 0, detail: 'encode-failed' };
  }
}

export function createRemoteGameSession(gameId: string, overrides: Partial<SessionDeps> = {}): RemoteGameSession {
  const { api, store, cache, encode, toClip, env } = { ...defaultEngineDeps(), env: browserEnv, ...overrides };
  const listeners = new Set<() => void>();

  let state: RemoteGameState = isId(gameId) ? LOADING_STATE : { ...LOADING_STATE, status: 'gone' };
  let started = false;
  let unsubscribeEnv: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let interval = POLL_MIN_MS;
  let inflight: Promise<void> | null = null;

  function set(patch: Partial<RemoteGameState>): void {
    state = { ...state, ...patch };
    for (const listener of Array.from(listeners)) listener();
  }

  function cancelTimer(): void {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function schedule(): void {
    cancelTimer();
    if (!started || state.status === 'gone' || !env.isVisible()) return;
    timer = setTimeout(() => {
      timer = null;
      void refresh(true);
    }, interval);
  }

  function friendNameFor(view: GameView): string | null {
    if (view.you !== null) return view.names[otherSeat(view.you)];
    if (view.seat2Open) return view.names[1];
    return store.getGame(gameId)?.friendName ?? null;
  }

  function applyView(view: GameView, touch = false): void {
    const current = state.view;
    if (state.status === 'gone') return;
    if (current) {
      // Responses can arrive out of order. Never go back a version, and never let a view fetched
      // before this browser had a token hide the seat a newer response confirmed.
      if (view.v < current.v) return;
      if (view.v === current.v && view.you === null && current.you !== null) return;
    }
    store.recordView(view, { touch });
    cache.retain(gameId, clipIdsOf(view));
    const stored = store.getGame(gameId);
    set({
      status: 'ready',
      view,
      error: null,
      displaced: view.you === null && stored !== undefined && stored.seat !== null,
      friendName: friendNameFor(view),
    });
  }

  function markGone(): void {
    cancelTimer();
    const friendName = state.friendName ?? store.getGame(gameId)?.friendName ?? null;
    store.removeGame(gameId);
    cache.dropGame(gameId);
    set({ status: 'gone', view: null, error: null, displaced: false, friendName });
  }

  /** `timed` marks a poll from the timer: only those slow down when nothing has changed. */
  function refresh(timed = false): Promise<void> {
    if (state.status === 'gone') return Promise.resolve();
    if (inflight) return inflight;
    const knownV = state.view?.v ?? null;
    const run = (async () => {
      const result = await api.getView(gameId, { token: store.tokenOf(gameId), knownV });
      if (result.ok) {
        if (result.unchanged) {
          if (timed) interval = Math.min(POLL_MAX_MS, Math.round(interval * POLL_BACKOFF));
          if (state.error !== null) set({ error: null });
        } else {
          if (result.view.v !== knownV) interval = POLL_MIN_MS;
          applyView(result.view);
        }
      } else if (result.error === 'gone') {
        markGone();
      } else {
        interval = Math.min(POLL_MAX_MS, interval * 2);
        set(state.view ? { error: result.error } : { status: 'error', error: result.error });
      }
    })()
      .catch(() => undefined)
      .finally(() => {
        inflight = null;
        schedule();
      });
    inflight = run;
    return run;
  }

  /** Something happened (the tab came back, a write finished): poll promptly again. */
  function wake(): void {
    interval = POLL_MIN_MS;
    cancelTimer();
    void refresh();
  }

  function onEnvChange(): void {
    if (env.isVisible()) wake();
    else cancelTimer();
  }

  /** Run one write at a time, with `busy` set while it runs. */
  async function exclusive<T extends { ok: true } | ActionFailure>(
    kind: RemoteBusy,
    run: () => Promise<T | ActionFailure>,
  ): Promise<T | ActionFailure> {
    if (state.busy !== null) return { ok: false, error: 'busy', status: 0 };
    if (state.status === 'gone') return { ok: false, error: 'gone', status: 0 };
    set({ busy: kind });
    try {
      return await run();
    } catch {
      return { ok: false, error: 'network', status: 0 };
    } finally {
      set({ busy: null });
      interval = POLL_MIN_MS;
      schedule();
    }
  }

  /** Apply a write's answer to the store, the cache and the state. */
  function settle(
    result: WriteResult,
    pending: { kind: PendingKind; round: number; reused: boolean } | null,
    input: SendInput | null,
    clipIdIn: (view: GameView) => string | undefined,
  ): SendResult {
    if (pending && (result.ok || !isAmbiguousFailure(result.error))) {
      store.clearPending(gameId, pending.kind, pending.round);
    }
    if (!result.ok) {
      if (result.error === 'gone') markGone();
      else if (result.view) applyView(result.view);
      return result;
    }
    applyView(result.view, true);
    if (input) {
      const name = cleanName(input.name);
      if (name) store.setName(name);
      // On a retry the server may have kept the first upload, which can differ from this take;
      // then the clip is fetched when needed instead of trusting the local one.
      const clipId = clipIdIn(result.view);
      if (clipId && pending && !pending.reused) cache.seed(gameId, clipId, toClip(input.buffer, input.reversed));
    }
    return result;
  }

  const NOT_READY: ActionFailure = { ok: false, error: 'not-ready', status: 0 };

  return {
    gameId,

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    getState: () => state,

    start() {
      if (started || state.status === 'gone') return;
      started = true;
      unsubscribeEnv = env.subscribe(onEnvChange);
      wake();
    },

    stop() {
      started = false;
      cancelTimer();
      unsubscribeEnv?.();
      unsubscribeEnv = null;
    },

    refresh: () => refresh(),

    sendAttempt(input) {
      return exclusive<SendResult>('attempt', async () => {
        const view = state.view;
        if (!view) return NOT_READY;
        const encoded = await encodeForUpload({ encode }, input.buffer);
        if (!encoded.ok) return encoded;
        const round = view.round;
        const token = store.ensureToken(gameId);
        const { key, reused } = store.pendingKey(gameId, 'attempt', round);
        const result = await api.submitAttempt({
          gameId,
          token,
          key,
          round,
          wav: encoded.bytes,
          name: cleanName(input.name),
        });
        return settle(
          result,
          { kind: 'attempt', round, reused },
          input,
          (next) => next.rounds.find((r) => r.n === round)?.attempt,
        );
      });
    },

    sendOriginal(input) {
      return exclusive<SendResult>('original', async () => {
        const view = state.view;
        if (!view) return NOT_READY;
        const encoded = await encodeForUpload({ encode }, input.buffer);
        if (!encoded.ok) return encoded;
        // With a sound already in play the server answers `served-first` or `stale` for this round.
        const round = view.phase === 'open' ? view.round + 1 : view.round;
        const token = store.ensureToken(gameId);
        const { key, reused } = store.pendingKey(gameId, 'original', round);
        const result = await api.submitOriginal({
          gameId,
          token,
          key,
          round,
          wav: encoded.bytes,
          name: cleanName(input.name),
          promptText: input.promptText,
        });
        return settle(result, { kind: 'original', round, reused }, input, (next) => {
          const sent = next.rounds.find((r) => r.n === round);
          return sent && sent.sender === next.you ? sent.original : undefined;
        });
      });
    },

    moveSeat(seat) {
      return exclusive<SendResult>('seat', async () => {
        const token = store.ensureToken(gameId);
        return settle(await api.moveSeat(gameId, seat, token), null, null, () => undefined);
      });
    },

    endGame() {
      return exclusive<EndResult>('end', async () => {
        const token = store.tokenOf(gameId);
        if (!token) return { ok: false, error: 'not-a-player', status: 0 };
        const result = await api.deleteGame(gameId, token);
        if (result.ok || result.error === 'gone') {
          markGone();
          return { ok: true };
        }
        return result;
      });
    },

    loadClip: (clipId) => cache.get(gameId, clipId, store.tokenOf(gameId)),
  };
}
