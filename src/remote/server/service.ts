/**
 * Remote play backend, independent of HTTP: each function takes plain inputs and returns a
 * status plus a JSON body or clip bytes. The route handlers under `src/app/api/remote/` only
 * parse requests and call these. All game rules live in `../rules.ts`; this layer adds token
 * hashing, input checks, the compare-and-set retry loop, rate limits and counters.
 *
 * Tokens, ids and IP addresses are never logged, and only hashes of tokens and IPs are stored.
 */
import { createHash, randomBytes } from 'node:crypto';
import {
  canReadClip,
  clipIds,
  createGame,
  deleteGame,
  isExpired,
  moveSeat,
  seatOf,
  submitAttempt,
  submitOriginal,
  viewFor,
  type Lifetimes,
} from '../rules';
import {
  MAX_CLIP_BYTES,
  cleanName,
  cleanPrompt,
  isId,
  type GameView,
  type RemoteGame,
  type RuleError,
  type RuleResult,
  type Seat,
  type WriteOutcome,
} from '../types';
import { validateWav } from '../wav';
import { CLIENT_EVENTS, type ClientEvent, type GameStore } from './store';

export interface Deps {
  store: GameStore;
  now: number;
  /** Caller's address, used only as a hashed rate-limit key that expires within the hour. */
  ip: string;
  /** Shortened lifetimes for a preview deployment (`lifetimes.ts`). Omitted: the PRD's 7 days and 48 hours. */
  lifetimes?: Lifetimes;
}

export type ServiceError =
  | RuleError
  | 'bad-request'
  | 'bad-clip'
  | 'too-large'
  | 'id-taken'
  | 'unavailable';

export type ServiceResult =
  | { status: 200 | 201; body: { view: GameView; seat?: Seat } | { ok: true } }
  | { status: 204 }
  | { status: 200; clip: Uint8Array }
  | { status: number; body: { error: ServiceError; detail?: string; view?: GameView } };

const HOUR_SEC = 60 * 60;

/** Per-address limits: [bucket name, max uses, window in seconds]. */
export const LIMITS = {
  create: ['create', 20, HOUR_SEC],
  write: ['write', 120, HOUR_SEC],
  clip: ['clip', 600, 10 * 60],
  seat: ['seat', 20, HOUR_SEC],
  event: ['event', 30, 60],
} as const;

const STATUS: Record<RuleError, number> = {
  gone: 404,
  'not-a-player': 403,
  stale: 409,
  'own-sound': 409,
  'served-first': 409,
  'seat-open': 409,
  'holds-other-seat': 409,
  'rate-limited': 429,
};

const MAX_CAS_TRIES = 4;

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}

function newId(): string {
  return randomBytes(16).toString('base64url');
}

function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

function error(status: number, code: ServiceError, extra: { detail?: string; view?: GameView } = {}): ServiceResult {
  return { status, body: { error: code, ...extra } };
}

const GONE = error(404, 'gone');
const BAD_REQUEST = error(400, 'bad-request');

async function limited(deps: Deps, limit: readonly [string, number, number]): Promise<boolean> {
  const [bucket, max, windowSec] = limit;
  const who = createHash('sha256').update(deps.ip).digest('base64url').slice(0, 16);
  return (await deps.store.hit(`${bucket}:${who}`, windowSec)) > max;
}

/** Check an upload. Returns an error result, or null when the clip is acceptable. */
function checkClip(bytes: Uint8Array): ServiceResult | null {
  if (bytes.byteLength > MAX_CLIP_BYTES) return error(413, 'too-large');
  const wav = validateWav(bytes);
  if (!wav.ok) return wav.error === 'too-large' ? error(413, 'too-large') : error(400, 'bad-clip', { detail: wav.error });
  return null;
}

async function loadGame(deps: Deps, id: string): Promise<RemoteGame | null> {
  const game = await deps.store.getGame(id);
  return game && !isExpired(game, deps.now) ? game : null;
}

function ruleFailure(deps: Deps, game: RemoteGame, tokenHash: string, code: RuleError): ServiceResult {
  // On a conflict the caller needs fresh state anyway; send it with the refusal.
  const view = STATUS[code] === 409 ? viewFor(game, tokenHash, deps.now) : undefined;
  return error(STATUS[code], code, view ? { view } : {});
}

/**
 * Read, apply a rule, and compare-and-set; if another write got in between, read again and
 * re-apply. The rule decides everything, so a lost race ends in the rule's own answer.
 */
async function write(
  deps: Deps,
  id: string,
  tokenHash: string,
  clip: { id: string; bytes: Uint8Array } | null,
  apply: (game: RemoteGame) => RuleResult<WriteOutcome>,
): Promise<ServiceResult> {
  for (let tries = 0; tries < MAX_CAS_TRIES; tries++) {
    const game = await loadGame(deps, id);
    if (!game) return GONE;
    const result = apply(game);
    if (!result.ok) return ruleFailure(deps, game, tokenHash, result.error);
    if (result.duplicate) {
      return { status: 200, body: { view: viewFor(game, tokenHash, deps.now), seat: result.seat } };
    }
    const next = result.game;
    const stored = await deps.store.commit({
      game: next,
      expectedV: game.v,
      ttlMs: next.expiresAt - deps.now,
      storeClip: clip && result.storeClip === clip.id ? clip : null,
      deleteClips: result.deleteClips,
      keepClips: clipIds(next).filter((clipId) => clipId !== result.storeClip),
    });
    if (stored) {
      await deps.store.count(utcDay(deps.now), result.events);
      return { status: 200, body: { view: viewFor(next, tokenHash, deps.now), seat: result.seat } };
    }
  }
  return error(409, 'stale');
}

export interface WriteMeta {
  token: unknown;
  key: unknown;
  round?: unknown;
  name?: unknown;
  promptText?: unknown;
}

/** `POST /games`: seat 1 uploads sound 1. The device chooses the game id, so a retry is safe. */
export async function createRemoteGame(
  deps: Deps,
  id: unknown,
  meta: WriteMeta,
  bytes: Uint8Array,
): Promise<ServiceResult> {
  if (!isId(id) || !isId(meta.token) || !isId(meta.key)) return BAD_REQUEST;
  const bad = checkClip(bytes);
  if (bad) return bad;
  if (await limited(deps, LIMITS.create)) return error(429, 'rate-limited');

  const tokenHash = hashToken(meta.token);
  const clipId = newId();
  const created = createGame(
    {
      id,
      now: deps.now,
      tokenHash,
      clipId,
      key: meta.key,
      name: cleanName(meta.name),
      promptText: cleanPrompt(meta.promptText),
    },
    deps.lifetimes,
  );
  const stored = await deps.store.commit({
    game: created.game,
    expectedV: 0,
    ttlMs: created.game.expiresAt - deps.now,
    storeClip: { id: clipId, bytes },
    deleteClips: [],
    keepClips: [],
  });
  if (stored) {
    await deps.store.count(utcDay(deps.now), created.events);
    return { status: 201, body: { view: viewFor(created.game, tokenHash, deps.now), seat: 1 } };
  }

  // The id exists. If it is this same request arriving again, answer as if it had just succeeded.
  const existing = await loadGame(deps, id);
  if (existing && seatOf(existing, tokenHash) === 1 && existing.seats[1].lastKey === meta.key) {
    return { status: 200, body: { view: viewFor(existing, tokenHash, deps.now), seat: 1 } };
  }
  return error(409, 'id-taken');
}

/** `GET /games/[id]?v=N`: the caller's view. 204 when the caller already has version N. */
export async function getRemoteGame(
  deps: Deps,
  id: unknown,
  token: unknown,
  knownV: number | null,
): Promise<ServiceResult> {
  if (!isId(id)) return GONE;
  const game = await loadGame(deps, id);
  if (!game) return GONE;
  if (knownV !== null && knownV === game.v) return { status: 204 };
  const tokenHash = isId(token) ? hashToken(token) : null;
  return { status: 200, body: { view: viewFor(game, tokenHash, deps.now) } };
}

function roundOf(value: unknown): number | null {
  const n = typeof value === 'string' && /^\d{1,9}$/.test(value) ? Number(value) : value;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 ? n : null;
}

async function submit(
  deps: Deps,
  id: unknown,
  meta: WriteMeta,
  bytes: Uint8Array,
  kind: 'attempt' | 'original',
): Promise<ServiceResult> {
  const round = roundOf(meta.round);
  if (!isId(meta.token) || !isId(meta.key) || round === null) return BAD_REQUEST;
  if (!isId(id)) return GONE;
  const bad = checkClip(bytes);
  if (bad) return bad;
  if (await limited(deps, LIMITS.write)) return error(429, 'rate-limited');

  const tokenHash = hashToken(meta.token);
  const clip = { id: newId(), bytes };
  const name = cleanName(meta.name);
  const { key } = meta;
  return write(deps, id, tokenHash, clip, (game) =>
    kind === 'attempt'
      ? submitAttempt(game, { now: deps.now, tokenHash, round, clipId: clip.id, key, name }, deps.lifetimes)
      : submitOriginal(
          game,
          { now: deps.now, tokenHash, round, clipId: clip.id, key, name, promptText: cleanPrompt(meta.promptText) },
          deps.lifetimes,
        ),
  );
}

/** `POST /games/[id]/attempt`: the copier's take. Claims seat 2 if it is open. */
export function submitRemoteAttempt(deps: Deps, id: unknown, meta: WriteMeta, bytes: Uint8Array) {
  return submit(deps, id, meta, bytes, 'attempt');
}

/** `POST /games/[id]/original`: the next sound, from either seat, while none is in play. */
export function submitRemoteOriginal(deps: Deps, id: unknown, meta: WriteMeta, bytes: Uint8Array) {
  return submit(deps, id, meta, bytes, 'original');
}

/** `GET /games/[id]/clips/[clipId]`: one clip's WAV bytes. */
export async function getRemoteClip(deps: Deps, id: unknown, clipId: unknown, token: unknown): Promise<ServiceResult> {
  if (!isId(id) || !isId(clipId)) return GONE;
  if (await limited(deps, LIMITS.clip)) return error(429, 'rate-limited');
  const game = await loadGame(deps, id);
  if (!game) return GONE;
  const tokenHash = isId(token) ? hashToken(token) : null;
  // Same answer whether the clip is missing or not yours, so ids cannot be probed.
  if (!canReadClip(game, tokenHash, clipId, deps.now)) return GONE;
  const clip = await deps.store.getClip(id, clipId);
  return clip ? { status: 200, clip } : GONE;
}

/** `POST /games/[id]/seat`: "That's me, on a new browser". */
export async function moveRemoteSeat(
  deps: Deps,
  id: unknown,
  input: { seat: unknown; token: unknown },
): Promise<ServiceResult> {
  if (!isId(input.token) || (input.seat !== 1 && input.seat !== 2)) return BAD_REQUEST;
  if (!isId(id)) return GONE;
  if (await limited(deps, LIMITS.seat)) return error(429, 'rate-limited');
  const tokenHash = hashToken(input.token);
  const seat: Seat = input.seat;
  return write(deps, id, tokenHash, null, (game) => moveSeat(game, { now: deps.now, seat, tokenHash }));
}

/** `DELETE /games/[id]`: either player ends the game; the document and all audio go at once. */
export async function deleteRemoteGame(deps: Deps, id: unknown, token: unknown): Promise<ServiceResult> {
  if (!isId(id)) return GONE;
  if (!isId(token)) return error(403, 'not-a-player');
  const tokenHash = hashToken(token);
  for (let tries = 0; tries < MAX_CAS_TRIES; tries++) {
    const game = await loadGame(deps, id);
    if (!game) return GONE;
    const result = deleteGame(game, { now: deps.now, tokenHash });
    if (!result.ok) return error(STATUS[result.error], result.error);
    if (await deps.store.remove(id, game.v, result.deleteClips)) return { status: 200, body: { ok: true } };
  }
  return error(409, 'stale');
}

/** `POST /events`: one anonymous counter from a fixed list. Carries no ids, names or audio. */
export async function recordClientEvent(deps: Deps, event: unknown): Promise<ServiceResult> {
  if (typeof event !== 'string' || !(CLIENT_EVENTS as readonly string[]).includes(event)) return BAD_REQUEST;
  if (await limited(deps, LIMITS.event)) return error(429, 'rate-limited');
  await deps.store.count(utcDay(deps.now), [event as ClientEvent]);
  return { status: 200, body: { ok: true } };
}
