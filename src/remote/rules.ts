/**
 * Remote play rules: every state change and every "who may see what" decision, as pure functions.
 * The server runs these inside one compare-and-set write; nothing here reads a clock, storage or
 * the network. Spec: docs/remote-play/PRD.md (state machine, ID1 to ID6, L1 to L5, SB2, SB3).
 *
 *   create ─► copy ── copier's attempt ─► open ── either seat's original ─► copy …
 *
 * Tokens are made on the device and only their hash reaches these functions, so a retried write
 * carries the same hash and key and is recognised as a duplicate.
 */
import {
  INVITE_TTL_MS,
  MAX_SEAT_MOVES,
  PLAY_TTL_MS,
  SEAT_MOVE_WINDOW_MS,
  otherSeat,
  type GameView,
  type RemoteEvent,
  type RemoteGame,
  type Round,
  type RoundView,
  type RuleError,
  type RuleResult,
  type Seat,
  type WriteOutcome,
} from './types';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * The two lifetimes of PRD L1. Passed in rather than read here so this module stays pure; the
 * server may hand in shorter ones on a preview deployment (see `server/lifetimes.ts`).
 */
export interface Lifetimes {
  /** How long a first invite nobody has answered is kept. */
  inviteMs: number;
  /** The game's life after each accepted recording, from the first accepted copy on. */
  playMs: number;
}

export const DEFAULT_LIFETIMES: Lifetimes = { inviteMs: INVITE_TTL_MS, playMs: PLAY_TTL_MS };

function fail(error: RuleError): { ok: false; error: RuleError } {
  return { ok: false, error };
}

export function isExpired(game: RemoteGame, now: number): boolean {
  return now >= game.expiresAt;
}

/** The seat this token hash holds, or null. */
export function seatOf(game: RemoteGame, tokenHash: string | null | undefined): Seat | null {
  if (!tokenHash) return null;
  if (game.seats[1].tokenHash === tokenHash) return 1;
  if (game.seats[2].tokenHash === tokenHash) return 2;
  return null;
}

export function currentRound(game: RemoteGame): Round {
  return game.rounds[game.rounds.length - 1];
}

/** Every clip id the game holds (for delete, and for the "never more than four" check). */
export function clipIds(game: RemoteGame): string[] {
  const ids: string[] = [];
  for (const round of game.rounds) {
    ids.push(round.original);
    if (round.attempt) ids.push(round.attempt);
  }
  return ids;
}

function duplicateOutcome(game: RemoteGame, seat: Seat): { ok: true } & WriteOutcome {
  return { ok: true, game, seat, duplicate: true, storeClip: null, deleteClips: [], events: [] };
}

export interface CreateInput {
  id: string;
  now: number;
  tokenHash: string;
  clipId: string;
  key: string;
  name?: string;
  promptText?: string;
}

/** Seat 1 sends sound 1. The game starts in `copy` with seat 2 unclaimed. */
export function createGame(input: CreateInput, lifetimes: Lifetimes = DEFAULT_LIFETIMES): WriteOutcome {
  const round: Round = { n: 1, sender: 1, original: input.clipId, sentAt: input.now };
  if (input.promptText) round.promptText = input.promptText;
  const game: RemoteGame = {
    id: input.id,
    v: 1,
    createdAt: input.now,
    expiresAt: input.now + lifetimes.inviteMs,
    seats: {
      1: { tokenHash: input.tokenHash, lastKey: input.key, ...(input.name ? { name: input.name } : {}) },
      2: { tokenHash: null },
    },
    round: 1,
    phase: 'copy',
    rounds: [round],
  };
  return { game, seat: 1, duplicate: false, storeClip: input.clipId, deleteClips: [], events: ['created'] };
}

export interface AttemptInput {
  now: number;
  /** Hash of the caller's device token. A caller with no seat claims seat 2 with it, if seat 2 is open. */
  tokenHash: string;
  /** The round the caller believes they are copying. */
  round: number;
  clipId: string;
  key: string;
  name?: string;
}

function replyBucket(elapsedMs: number): RemoteEvent {
  if (elapsedMs < HOUR_MS) return 'reply_under_1h';
  if (elapsedMs < DAY_MS) return 'reply_1h_to_24h';
  if (elapsedMs < 2 * DAY_MS) return 'reply_1d_to_2d';
  return 'reply_over_2d';
}

/**
 * The copier's take is accepted: `copy → open`. Claims seat 2 if it was open, deletes the older
 * round (PRD L4) and sets the 48-hour life (PRD L1).
 */
export function submitAttempt(
  game: RemoteGame,
  input: AttemptInput,
  lifetimes: Lifetimes = DEFAULT_LIFETIMES,
): RuleResult<WriteOutcome> {
  if (isExpired(game, input.now)) return fail('gone');

  const held = seatOf(game, input.tokenHash);
  const claiming = held === null && game.seats[2].tokenHash === null;
  if (held === null && !claiming) return fail('not-a-player');
  const seat: Seat = held ?? 2;

  if (!claiming && game.seats[seat].lastKey === input.key) return duplicateOutcome(game, seat);

  const current = currentRound(game);
  if (game.phase !== 'copy' || input.round !== game.round) return fail('stale');
  if (current.sender === seat) return fail('own-sound');

  const older = game.rounds.slice(0, -1);
  const deleteClips: string[] = [];
  for (const round of older) {
    deleteClips.push(round.original);
    if (round.attempt) deleteClips.push(round.attempt);
  }

  const events: RemoteEvent[] = [];
  if (current.n === 1) events.push('replied', replyBucket(input.now - current.sentAt));
  const senderReturned = seat === 1 && !game.senderReturned;
  if (senderReturned) events.push('sender_returned');

  const seatRecord = { ...game.seats[seat], tokenHash: input.tokenHash, lastKey: input.key };
  if (input.name) seatRecord.name = input.name;

  const next: RemoteGame = {
    ...game,
    v: game.v + 1,
    expiresAt: input.now + lifetimes.playMs,
    seats: { ...game.seats, [seat]: seatRecord },
    phase: 'open',
    rounds: [{ ...current, attempt: input.clipId, attemptAt: input.now }],
  };
  if (senderReturned) next.senderReturned = true;

  return { ok: true, game: next, seat, duplicate: false, storeClip: input.clipId, deleteClips, events };
}

export interface OriginalInput {
  now: number;
  tokenHash: string;
  /** The round number the caller is starting: the latest round they saw, plus one. */
  round: number;
  clipId: string;
  key: string;
  name?: string;
  promptText?: string;
}

/** Either seat sends the next sound while none is in play: `open → copy` (PRD SB2). */
export function submitOriginal(
  game: RemoteGame,
  input: OriginalInput,
  lifetimes: Lifetimes = DEFAULT_LIFETIMES,
): RuleResult<WriteOutcome> {
  if (isExpired(game, input.now)) return fail('gone');

  const seat = seatOf(game, input.tokenHash);
  if (seat === null) return fail('not-a-player');
  if (game.seats[seat].lastKey === input.key) return duplicateOutcome(game, seat);

  const current = currentRound(game);
  if (game.phase === 'copy') {
    // The other seat's sound for this same round got in first (PRD SB3).
    if (input.round === game.round && current.sender !== seat) return fail('served-first');
    return fail('stale');
  }
  if (input.round !== game.round + 1) return fail('stale');

  const round: Round = { n: input.round, sender: seat, original: input.clipId, sentAt: input.now };
  if (input.promptText) round.promptText = input.promptText;

  const events: RemoteEvent[] = [];
  if (round.n === 2 && seat === 2) events.push('served_back');
  if (round.n === 3) events.push('reached_3');
  // The seat that sent the last sound sends again because the copier never did.
  if (current.sender === seat) events.push('stall_rescued');
  const senderReturned = seat === 1 && !game.senderReturned;
  if (senderReturned) events.push('sender_returned');

  const seatRecord = { ...game.seats[seat], lastKey: input.key };
  if (input.name) seatRecord.name = input.name;

  const next: RemoteGame = {
    ...game,
    v: game.v + 1,
    expiresAt: input.now + lifetimes.playMs,
    seats: { ...game.seats, [seat]: seatRecord },
    round: round.n,
    phase: 'copy',
    rounds: [...game.rounds, round],
  };
  if (senderReturned) next.senderReturned = true;

  return { ok: true, game: next, seat, duplicate: false, storeClip: input.clipId, deleteClips: [], events };
}

export interface SeatMoveInput {
  now: number;
  seat: Seat;
  /** Hash of the token made by the browser that is taking the seat. */
  tokenHash: string;
}

/**
 * "That's me, on a new browser" (PRD ID4, ID5): the seat's token becomes this browser's.
 * The previous browser's token stops matching, which is how it learns the game moved.
 * Does not extend the game's life.
 */
export function moveSeat(game: RemoteGame, input: SeatMoveInput): RuleResult<WriteOutcome> {
  if (isExpired(game, input.now)) return fail('gone');

  const target = game.seats[input.seat];
  if (target.tokenHash === null) return fail('seat-open');

  const held = seatOf(game, input.tokenHash);
  if (held === input.seat) return duplicateOutcome(game, input.seat);
  if (held !== null) return fail('holds-other-seat');

  const recent = (target.moves ?? []).filter((at) => input.now - at < SEAT_MOVE_WINDOW_MS);
  if (recent.length >= MAX_SEAT_MOVES) return fail('rate-limited');

  const next: RemoteGame = {
    ...game,
    v: game.v + 1,
    seats: {
      ...game.seats,
      [input.seat]: { ...target, tokenHash: input.tokenHash, moves: [...recent, input.now] },
    },
  };
  return {
    ok: true,
    game: next,
    seat: input.seat,
    duplicate: false,
    storeClip: null,
    deleteClips: [],
    events: ['seat_moved'],
  };
}

/** Either player may end the game (PRD L5). Returns the clip ids to delete with the document. */
export function deleteGame(
  game: RemoteGame,
  input: { now: number; tokenHash: string },
): RuleResult<{ deleteClips: string[] }> {
  if (isExpired(game, input.now)) return fail('gone');
  if (seatOf(game, input.tokenHash) === null) return fail('not-a-player');
  return { ok: true, deleteClips: clipIds(game) };
}

/**
 * May this caller fetch this clip? A player may fetch any clip the game holds. A caller with no
 * seat may fetch only sound 1, and only while seat 2 is open (the invited friend's first listen).
 */
export function canReadClip(
  game: RemoteGame,
  tokenHash: string | null | undefined,
  clipId: string,
  now: number,
): boolean {
  if (isExpired(game, now)) return false;
  if (!clipIds(game).includes(clipId)) return false;
  if (seatOf(game, tokenHash) !== null) return true;
  const first = game.rounds[0];
  return game.seats[2].tokenHash === null && first.n === 1 && first.original === clipId;
}

function roundView(round: Round, viewer: Seat | null): RoundView {
  const view: RoundView = { n: round.n, sender: round.sender, original: round.original, sentAt: round.sentAt };
  if (round.attempt) {
    view.attempt = round.attempt;
    view.attemptAt = round.attemptAt;
  }
  // The phrase text is the one thing the server can withhold from a copier (the audio cannot be:
  // reversing is its own inverse). The sender always sees it; anyone else only once a copy exists.
  const mayReadPrompt = viewer !== null && (viewer === round.sender || round.attempt !== undefined);
  if (round.promptText && mayReadPrompt) view.promptText = round.promptText;
  return view;
}

/**
 * The view for one caller. A browser with no seat sees the invite (sound 1 only) while seat 2 is
 * open, and only the two names once the game has two players.
 */
export function viewFor(game: RemoteGame, tokenHash: string | null | undefined, now: number): GameView {
  const you = seatOf(game, tokenHash);
  const seat2Open = game.seats[2].tokenHash === null;
  const current = currentRound(game);

  let rounds: RoundView[] = [];
  if (you !== null) rounds = game.rounds.map((round) => roundView(round, you));
  else if (seat2Open) rounds = [roundView(game.rounds[0], null)];

  return {
    id: game.id,
    v: game.v,
    you,
    phase: game.phase,
    round: game.round,
    seat2Open,
    names: { 1: game.seats[1].name ?? null, 2: game.seats[2].name ?? null },
    toCopy: game.phase === 'copy' ? otherSeat(current.sender) : null,
    expiresAt: game.expiresAt,
    daysLeft: Math.max(1, Math.ceil((game.expiresAt - now) / DAY_MS)),
    rounds,
  };
}
