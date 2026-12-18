/**
 * Remote play ("Back & Forth") contract: the stored game document, the view a caller is given,
 * and the limits both sides agree on. Spec: docs/remote-play/PRD.md.
 *
 * Nothing here touches the network, storage, the clock or randomness: ids, tokens and `now`
 * are always passed in. The server is authoritative; the client renders `GameView`.
 */

export type Seat = 1 | 2;
export type Phase = 'copy' | 'open';

/** A first invite nobody has answered keeps for 7 days (PRD L1). */
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** From the first accepted copy on, each accepted recording sets the game's life to 48 hours (PRD L1). */
export const PLAY_TTL_MS = 48 * 60 * 60 * 1000;

/** A seat may move to a new browser this many times per `SEAT_MOVE_WINDOW_MS` (PRD ID4). */
export const MAX_SEAT_MOVES = 3;
export const SEAT_MOVE_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Display names: plain text, same cap as local play. */
export const MAX_REMOTE_NAME_LENGTH = 16;
/** The idea-card phrase a sender used, if any. */
export const MAX_PROMPT_LENGTH = 80;

/** Uploads: 16-bit mono PCM WAV only (PRD, Audio). */
export const MAX_CLIP_BYTES = 512 * 1024;
export const UPLOAD_SAMPLE_RATE = 24000;
export const MIN_CLIP_SAMPLE_RATE = 8000;
export const MAX_CLIP_SAMPLE_RATE = 48000;
export const MIN_CLIP_SECONDS = 0.2;
/** The recorder caps at 5 s; the slack covers resampling and encoder rounding. */
export const MAX_CLIP_SECONDS = 5.5;

export interface SeatRecord {
  /** Hash of the device token that holds this seat. `null` while seat 2 is unclaimed. */
  tokenHash: string | null;
  name?: string;
  /** Idempotency key of this seat's last accepted write, so a retry after a lost response is safe. */
  lastKey?: string;
  /** Times (epoch ms) this seat was moved to another browser, within the rate-limit window. */
  moves?: number[];
}

export interface Round {
  n: number;
  sender: Seat;
  /** Clip id of the sender's forward take. */
  original: string;
  sentAt: number;
  /** Clip id of the copier's forward take, once accepted. */
  attempt?: string;
  attemptAt?: number;
  /** Hidden from the copier until their copy exists. */
  promptText?: string;
}

/** The one stored document per game. */
export interface RemoteGame {
  id: string;
  /** Version; every accepted write adds 1. Writes are compare-and-set on it. */
  v: number;
  createdAt: number;
  expiresAt: number;
  seats: Record<Seat, SeatRecord>;
  /** Number of the newest round. */
  round: number;
  /** `copy`: a sound is in play and the other seat copies it. `open`: either seat may send the next. */
  phase: Phase;
  /** At most two, newest last. */
  rounds: Round[];
  /** Set once seat 1 has had a recording accepted after sound 1, so that counter fires once per game. */
  senderReturned?: true;
}

export interface RoundView {
  n: number;
  sender: Seat;
  original: string;
  sentAt: number;
  attempt?: string;
  attemptAt?: number;
  promptText?: string;
}

/** What one caller is allowed to see. `you` is null for a browser that holds neither seat. */
export interface GameView {
  id: string;
  v: number;
  you: Seat | null;
  phase: Phase;
  round: number;
  seat2Open: boolean;
  names: Record<Seat, string | null>;
  /** The seat that should copy the sound in play; null in `open`. */
  toCopy: Seat | null;
  expiresAt: number;
  /** Whole days left, rounded up, for "Keeps for N days" (PRD L2). */
  daysLeft: number;
  /** Empty for a stranger to a game that already has two players. */
  rounds: RoundView[];
}

export type RuleError =
  /** Expired. The store treats it as absent. */
  | 'gone'
  /** The caller holds no seat and none is free for this action. */
  | 'not-a-player'
  /** The game moved on; the caller should refetch. */
  | 'stale'
  /** A player cannot copy their own sound. */
  | 'own-sound'
  /** Both tried to send the next sound; the other seat's was accepted first (PRD SB3). */
  | 'served-first'
  /** Seat 2 has not been claimed, so it cannot be moved. */
  | 'seat-open'
  /** This browser already holds the other seat. */
  | 'holds-other-seat'
  | 'rate-limited';

export type RuleResult<T> = ({ ok: true } & T) | { ok: false; error: RuleError };

/** An accepted write: the new document and the clip keys to write and delete in the same atomic step. */
export interface WriteOutcome {
  game: RemoteGame;
  /** The caller's seat after the write. */
  seat: Seat;
  /** True when this is a retry of a write that was already accepted; nothing changed. */
  duplicate: boolean;
  /** Clip id whose bytes must be stored with this write (none on a duplicate). */
  storeClip: string | null;
  /** Clip ids to delete with this write. */
  deleteClips: string[];
  /** Server-side counters this write earns (PRD, Success metrics). */
  events: RemoteEvent[];
}

export type RemoteEvent =
  | 'created'
  | 'replied'
  | 'served_back'
  | 'sender_returned'
  | 'reached_3'
  | 'stall_rescued'
  | 'seat_moved'
  | 'reply_under_1h'
  | 'reply_1h_to_24h'
  | 'reply_1d_to_2d'
  | 'reply_over_2d';

export function otherSeat(seat: Seat): Seat {
  return seat === 1 ? 2 : 1;
}

const ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;

/** 128 random bits as unpadded base64url: game ids, clip ids, device tokens and idempotency keys. */
export function isId(value: unknown): value is string {
  return typeof value === 'string' && ID_PATTERN.test(value);
}

/** Trim, drop control characters, collapse spaces and cap the length. Returns undefined when nothing is left. */
export function cleanText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = Array.from(value)
    .filter((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      return code >= 32 && code !== 127 && !(code >= 0x80 && code <= 0x9f);
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  const capped = Array.from(cleaned).slice(0, maxLength).join('').trim();
  return capped.length > 0 ? capped : undefined;
}

export function cleanName(value: unknown): string | undefined {
  return cleanText(value, MAX_REMOTE_NAME_LENGTH);
}

export function cleanPrompt(value: unknown): string | undefined {
  return cleanText(value, MAX_PROMPT_LENGTH);
}
