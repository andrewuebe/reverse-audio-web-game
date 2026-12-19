/**
 * Typed client for `/api/remote` (wire protocol: `src/remote/server/http.ts` and `service.ts`).
 * Metadata travels in `x-bw-*` headers and the body is the WAV. Nothing here throws for an
 * expected failure: every call resolves to `{ ok: true, … }` or an `ApiFailure` with a code.
 *
 * This module stores nothing and makes no ids. The caller passes the token and idempotency key
 * (see `seatStore.ts`), so a retry after a lost response carries the same ones.
 */
import type { ServiceError } from '../server/service';
import type { ClientEvent } from '../server/store';
import type { GameView, Seat } from '../types';

/**
 * Every failure code a call can end in. The server's codes, plus two made here:
 * `network` (no response: offline, timed out or aborted) and `bad-response` (a response this
 * client cannot read, such as an HTML error page).
 */
export type ApiErrorCode = ServiceError | 'network' | 'bad-response';

export interface ApiFailure {
  ok: false;
  error: ApiErrorCode;
  /** HTTP status; 0 when there was no response. */
  status: number;
  /** Extra detail from the server, e.g. the WAV problem behind `bad-clip`. */
  detail?: string;
  /** Fresh state, sent with every 409 conflict (`stale`, `served-first`, `own-sound`, …). */
  view?: GameView;
}

export type ApiResult<T> = ({ ok: true } & T) | ApiFailure;

/** An accepted write: the caller's new view and the seat they hold. */
export type WriteResult = ApiResult<{ view: GameView; seat: Seat }>;
/** `unchanged` is true when the server answered 204 to `knownV`. A missing game is `error: 'gone'`. */
export type ViewResult = { ok: true; unchanged: true } | { ok: true; unchanged: false; view: GameView } | ApiFailure;
export type ClipBytesResult = ApiResult<{ bytes: Uint8Array }>;
export type DoneResult = ApiResult<object>;

export type ClipBody = ArrayBuffer | Uint8Array;

export interface CreateGameInput {
  /** Chosen by the device, so a retried create is recognised. */
  gameId: string;
  token: string;
  key: string;
  wav: ClipBody;
  name?: string;
  promptText?: string;
}

export interface SubmitAttemptInput {
  gameId: string;
  token: string;
  key: string;
  /** The round being copied (`view.round`). */
  round: number;
  wav: ClipBody;
  name?: string;
}

export interface SubmitOriginalInput {
  gameId: string;
  token: string;
  key: string;
  /** The round being started (`view.round + 1` while the phase is `open`). */
  round: number;
  wav: ClipBody;
  name?: string;
  promptText?: string;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface RemoteApiOptions {
  /** Defaults to the global `fetch`, looked up at call time. */
  fetch?: FetchLike;
  /** Defaults to `/api/remote`. */
  baseUrl?: string;
  /** A call that takes longer ends as `network`. Default 20 s; 0 turns the limit off. */
  timeoutMs?: number;
}

export interface RemoteApi {
  /** `POST /games`: upload sound 1 and create the game. */
  createGame(input: CreateGameInput): Promise<WriteResult>;
  /** `GET /games/[id]?v=N`: the caller's view. Changes nothing on the server. */
  getView(gameId: string, options?: { token?: string | null; knownV?: number | null }): Promise<ViewResult>;
  /** `POST /games/[id]/attempt`: the copier's take. Claims seat 2 for `token` if it is open. */
  submitAttempt(input: SubmitAttemptInput): Promise<WriteResult>;
  /** `POST /games/[id]/original`: the next sound, from either seat, while none is in play. */
  submitOriginal(input: SubmitOriginalInput): Promise<WriteResult>;
  /** `GET /games/[id]/clips/[clipId]`: one clip's WAV bytes. A clip you may not hear is `gone`. */
  fetchClip(gameId: string, clipId: string, token?: string | null): Promise<ClipBytesResult>;
  /** `POST /games/[id]/seat`: move `seat` to the browser that holds `token`. */
  moveSeat(gameId: string, seat: Seat, token: string): Promise<WriteResult>;
  /** `DELETE /games/[id]`: end the game and delete its audio now. */
  deleteGame(gameId: string, token: string): Promise<DoneResult>;
  /** `POST /events`: add one to an anonymous counter. */
  recordEvent(event: ClientEvent): Promise<DoneResult>;
}

const DEFAULT_TIMEOUT_MS = 20_000;

/** Listed as a record so a code added to `ServiceError` fails the build here until it is known. */
const SERVER_CODES: Record<ServiceError, true> = {
  gone: true,
  'not-a-player': true,
  stale: true,
  'own-sound': true,
  'served-first': true,
  'seat-open': true,
  'holds-other-seat': true,
  'rate-limited': true,
  'bad-request': true,
  'bad-clip': true,
  'too-large': true,
  'id-taken': true,
  unavailable: true,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isView(value: unknown): value is GameView {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.v === 'number' &&
    Array.isArray(value.rounds) &&
    isRecord(value.names)
  );
}

function isSeat(value: unknown): value is Seat {
  return value === 1 || value === 2;
}

/**
 * True for failures that leave it unknown whether the server accepted the write, so the same
 * idempotency key must be kept for the retry. Every other failure is a definite refusal.
 */
export function isAmbiguousFailure(error: ApiErrorCode): boolean {
  return error === 'network' || error === 'unavailable' || error === 'bad-response';
}

/** A copy in a plain `ArrayBuffer`, which every `fetch` accepts as a body. */
function bodyOf(wav: ClipBody): ArrayBuffer {
  const source = wav instanceof Uint8Array ? wav : new Uint8Array(wav);
  const copy = new Uint8Array(source.byteLength);
  copy.set(source);
  return copy.buffer;
}

interface Exchange {
  status: number;
  json?: unknown;
  bytes?: Uint8Array;
}

interface WriteHeaders {
  token?: string | null;
  key?: string;
  round?: number;
  game?: string;
  name?: string;
  promptText?: string;
}

function headersOf(meta: WriteHeaders): Record<string, string> {
  const headers: Record<string, string> = {};
  if (meta.token) headers['x-bw-token'] = meta.token;
  if (meta.key) headers['x-bw-key'] = meta.key;
  if (meta.round !== undefined) headers['x-bw-round'] = String(meta.round);
  if (meta.game) headers['x-bw-game'] = meta.game;
  if (meta.name) headers['x-bw-name'] = encodeURIComponent(meta.name);
  if (meta.promptText) headers['x-bw-prompt'] = encodeURIComponent(meta.promptText);
  return headers;
}

export function createRemoteApi(options: RemoteApiOptions = {}): RemoteApi {
  const baseUrl = (options.baseUrl ?? '/api/remote').replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const doFetch: FetchLike = options.fetch ?? ((input, init) => globalThis.fetch(input, init));

  /** One request and its whole body. Null when no usable response arrived. */
  async function exchange(
    method: string,
    path: string,
    headers: Record<string, string>,
    body?: BodyInit,
  ): Promise<Exchange | null> {
    const controller = typeof AbortController === 'undefined' ? null : new AbortController();
    const timer = controller && timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const response = await doFetch(baseUrl + path, {
        method,
        headers,
        body,
        cache: 'no-store',
        signal: controller?.signal,
      });
      const type = response.headers.get('content-type') ?? '';
      if (response.status === 204) return { status: 204 };
      if (type.includes('json')) {
        try {
          return { status: response.status, json: await response.json() };
        } catch {
          return { status: response.status };
        }
      }
      if (response.ok && type.startsWith('audio/')) {
        return { status: response.status, bytes: new Uint8Array(await response.arrayBuffer()) };
      }
      return { status: response.status };
    } catch {
      return null;
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  function failure(result: Exchange | null): ApiFailure {
    if (!result) return { ok: false, error: 'network', status: 0 };
    const body = result.json;
    if (isRecord(body) && typeof body.error === 'string' && body.error in SERVER_CODES) {
      const failed: ApiFailure = { ok: false, error: body.error as ServiceError, status: result.status };
      if (typeof body.detail === 'string') failed.detail = body.detail;
      if (isView(body.view)) failed.view = body.view;
      return failed;
    }
    return { ok: false, error: 'bad-response', status: result.status };
  }

  function written(result: Exchange | null): WriteResult {
    const body = result?.json;
    if (result && (result.status === 200 || result.status === 201) && isRecord(body) && isView(body.view)) {
      const seat = isSeat(body.seat) ? body.seat : body.view.you;
      if (seat !== null) return { ok: true, view: body.view, seat };
    }
    return failure(result);
  }

  function done(result: Exchange | null): DoneResult {
    return result && result.status === 200 && isRecord(result.json) && result.json.ok === true
      ? { ok: true }
      : failure(result);
  }

  const game = (gameId: string) => `/games/${encodeURIComponent(gameId)}`;
  const wavHeaders = (meta: WriteHeaders) => ({ ...headersOf(meta), 'content-type': 'audio/wav' });
  const jsonHeaders = (meta: WriteHeaders) => ({ ...headersOf(meta), 'content-type': 'application/json' });

  return {
    async createGame(input) {
      const headers = wavHeaders({
        game: input.gameId,
        token: input.token,
        key: input.key,
        name: input.name,
        promptText: input.promptText,
      });
      return written(await exchange('POST', '/games', headers, bodyOf(input.wav)));
    },

    async getView(gameId, { token, knownV } = {}) {
      const query = typeof knownV === 'number' ? `?v=${knownV}` : '';
      const result = await exchange('GET', game(gameId) + query, headersOf({ token }));
      if (result?.status === 204) return { ok: true, unchanged: true };
      const body = result?.json;
      if (result?.status === 200 && isRecord(body) && isView(body.view)) {
        return { ok: true, unchanged: false, view: body.view };
      }
      return failure(result);
    },

    async submitAttempt(input) {
      const headers = wavHeaders({ token: input.token, key: input.key, round: input.round, name: input.name });
      return written(await exchange('POST', `${game(input.gameId)}/attempt`, headers, bodyOf(input.wav)));
    },

    async submitOriginal(input) {
      const headers = wavHeaders({
        token: input.token,
        key: input.key,
        round: input.round,
        name: input.name,
        promptText: input.promptText,
      });
      return written(await exchange('POST', `${game(input.gameId)}/original`, headers, bodyOf(input.wav)));
    },

    async fetchClip(gameId, clipId, token) {
      const path = `${game(gameId)}/clips/${encodeURIComponent(clipId)}`;
      const result = await exchange('GET', path, headersOf({ token }));
      if (result?.status === 200 && result.bytes) return { ok: true, bytes: result.bytes };
      return failure(result);
    },

    async moveSeat(gameId, seat, token) {
      return written(await exchange('POST', `${game(gameId)}/seat`, jsonHeaders({ token }), JSON.stringify({ seat })));
    },

    async deleteGame(gameId, token) {
      return done(await exchange('DELETE', game(gameId), headersOf({ token })));
    },

    async recordEvent(event) {
      return done(await exchange('POST', '/events', jsonHeaders({}), JSON.stringify({ e: event })));
    },
  };
}

/** The app's API client: same-origin `/api/remote` through the global `fetch`. */
export const remoteApi: RemoteApi = createRemoteApi();
