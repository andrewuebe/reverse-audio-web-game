import { describe, expect, it } from 'vitest';
import {
  canReadClip,
  clipIds,
  createGame,
  deleteGame,
  moveSeat,
  seatOf,
  submitAttempt,
  submitOriginal,
  viewFor,
} from './rules';
import {
  INVITE_TTL_MS,
  MAX_SEAT_MOVES,
  PLAY_TTL_MS,
  SEAT_MOVE_WINDOW_MS,
  cleanName,
  cleanPrompt,
  isId,
  type RemoteGame,
  type RuleResult,
  type WriteOutcome,
} from './types';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const T0 = 1_800_000_000_000;
const ANA = 'hash-ana';
const BEN = 'hash-ben';

function accepted(result: RuleResult<WriteOutcome>): WriteOutcome {
  if (!result.ok) throw new Error(`expected the write to be accepted, got ${result.error}`);
  return result;
}

function rejected(result: RuleResult<unknown>): string {
  if (result.ok) throw new Error('expected the write to be rejected');
  return result.error;
}

function newGame(): RemoteGame {
  return createGame({
    id: 'game',
    now: T0,
    tokenHash: ANA,
    clipId: 'o1',
    key: 'k-create',
    name: 'Ana',
    promptText: 'purple banana',
  }).game;
}

/** Ana sent sound 1 and Ben copied it: phase `open`, both seats held. */
function answeredGame(): RemoteGame {
  return accepted(
    submitAttempt(newGame(), { now: T0 + HOUR, tokenHash: BEN, round: 1, clipId: 'a1', key: 'k-a1', name: 'Ben' }),
  ).game;
}

describe('createGame', () => {
  it('starts in copy with seat 2 open and a 7-day life', () => {
    const out = createGame({ id: 'game', now: T0, tokenHash: ANA, clipId: 'o1', key: 'k' });
    expect(out.game).toMatchObject({ v: 1, round: 1, phase: 'copy', expiresAt: T0 + INVITE_TTL_MS });
    expect(out.game.seats[2].tokenHash).toBeNull();
    expect(out.game.seats[1].name).toBeUndefined();
    expect(out.storeClip).toBe('o1');
    expect(out.events).toEqual(['created']);
    expect(seatOf(out.game, ANA)).toBe(1);
  });
});

describe('submitAttempt', () => {
  it('claims seat 2 on the first accepted copy and sets the 48-hour life', () => {
    const out = accepted(
      submitAttempt(newGame(), { now: T0 + HOUR, tokenHash: BEN, round: 1, clipId: 'a1', key: 'k-a1', name: 'Ben' }),
    );
    expect(out.seat).toBe(2);
    expect(out.game).toMatchObject({ v: 2, phase: 'open', round: 1, expiresAt: T0 + HOUR + PLAY_TTL_MS });
    expect(out.game.seats[2]).toMatchObject({ tokenHash: BEN, name: 'Ben' });
    expect(out.game.rounds).toHaveLength(1);
    expect(out.game.rounds[0]).toMatchObject({ attempt: 'a1', attemptAt: T0 + HOUR });
    expect(out.storeClip).toBe('a1');
    expect(out.deleteClips).toEqual([]);
    expect(out.events).toEqual(['replied', 'reply_1h_to_24h']);
  });

  it.each([
    [30 * 60 * 1000, 'reply_under_1h'],
    [5 * HOUR, 'reply_1h_to_24h'],
    [36 * HOUR, 'reply_1d_to_2d'],
    [5 * DAY, 'reply_over_2d'],
  ])('buckets the first reply time (%i ms)', (elapsed, bucket) => {
    const out = accepted(
      submitAttempt(newGame(), { now: T0 + elapsed, tokenHash: BEN, round: 1, clipId: 'a1', key: 'k' }),
    );
    expect(out.events).toEqual(['replied', bucket]);
  });

  it('treats a retry with the same key as already done, including the retry of a seat claim', () => {
    const game = answeredGame();
    const retry = accepted(
      submitAttempt(game, { now: T0 + HOUR + 5, tokenHash: BEN, round: 1, clipId: 'a1-retry', key: 'k-a1' }),
    );
    expect(retry.duplicate).toBe(true);
    expect(retry.seat).toBe(2);
    expect(retry.game).toBe(game);
    expect(retry.storeClip).toBeNull();
    expect(retry.events).toEqual([]);
  });

  it('does not let the sender copy their own sound', () => {
    expect(rejected(submitAttempt(newGame(), { now: T0 + 1, tokenHash: ANA, round: 1, clipId: 'x', key: 'k' }))).toBe(
      'own-sound',
    );
  });

  it('rejects a third browser once both seats are held', () => {
    expect(
      rejected(submitAttempt(answeredGame(), { now: T0 + 2 * HOUR, tokenHash: 'hash-cat', round: 1, clipId: 'x', key: 'k' })),
    ).toBe('not-a-player');
  });

  it('accepts only one copy per round', () => {
    const second = submitAttempt(answeredGame(), { now: T0 + 2 * HOUR, tokenHash: BEN, round: 1, clipId: 'x', key: 'k-new' });
    expect(rejected(second)).toBe('stale');
  });

  it('rejects a copy aimed at a round that is not the one in play', () => {
    expect(rejected(submitAttempt(newGame(), { now: T0 + 1, tokenHash: BEN, round: 2, clipId: 'x', key: 'k' }))).toBe(
      'stale',
    );
  });

  it('rejects everything once the game has expired', () => {
    const late = T0 + INVITE_TTL_MS;
    expect(rejected(submitAttempt(newGame(), { now: late, tokenHash: BEN, round: 1, clipId: 'x', key: 'k' }))).toBe('gone');
    expect(rejected(submitOriginal(newGame(), { now: late, tokenHash: ANA, round: 2, clipId: 'x', key: 'k' }))).toBe('gone');
    expect(rejected(moveSeat(newGame(), { now: late, seat: 1, tokenHash: 'h' }))).toBe('gone');
    expect(rejected(deleteGame(newGame(), { now: late, tokenHash: ANA }))).toBe('gone');
  });
});

describe('submitOriginal', () => {
  it('lets the copier send one back', () => {
    const out = accepted(
      submitOriginal(answeredGame(), {
        now: T0 + 2 * HOUR,
        tokenHash: BEN,
        round: 2,
        clipId: 'o2',
        key: 'k-o2',
        promptText: 'green teapot',
      }),
    );
    expect(out.game).toMatchObject({ v: 3, phase: 'copy', round: 2, expiresAt: T0 + 2 * HOUR + PLAY_TTL_MS });
    expect(out.game.rounds.map((r) => r.n)).toEqual([1, 2]);
    expect(out.game.rounds[1]).toMatchObject({ sender: 2, original: 'o2', promptText: 'green teapot' });
    expect(out.deleteClips).toEqual([]);
    expect(out.events).toEqual(['served_back']);
  });

  it('lets the other player send another when the copier has not (the stall rule)', () => {
    const out = accepted(
      submitOriginal(answeredGame(), { now: T0 + 2 * HOUR, tokenHash: ANA, round: 2, clipId: 'o2', key: 'k-o2' }),
    );
    expect(out.game.rounds[1].sender).toBe(1);
    expect(out.events).toEqual(['stall_rescued', 'sender_returned']);
  });

  it('tells the slower player the other sound got in first when both send at once', () => {
    const afterBen = accepted(
      submitOriginal(answeredGame(), { now: T0 + 2 * HOUR, tokenHash: BEN, round: 2, clipId: 'o2', key: 'k-ben' }),
    ).game;
    const ana = submitOriginal(afterBen, { now: T0 + 2 * HOUR + 1, tokenHash: ANA, round: 2, clipId: 'o2b', key: 'k-ana' });
    expect(rejected(ana)).toBe('served-first');
  });

  it('treats a retry with the same key as already done', () => {
    const afterBen = accepted(
      submitOriginal(answeredGame(), { now: T0 + 2 * HOUR, tokenHash: BEN, round: 2, clipId: 'o2', key: 'k-ben' }),
    ).game;
    const retry = accepted(
      submitOriginal(afterBen, { now: T0 + 2 * HOUR + 9, tokenHash: BEN, round: 2, clipId: 'o2', key: 'k-ben' }),
    );
    expect(retry.duplicate).toBe(true);
    expect(retry.game).toBe(afterBen);
  });

  it('rejects a new sound while one is still in play, and from a browser with no seat', () => {
    expect(rejected(submitOriginal(newGame(), { now: T0 + 1, tokenHash: ANA, round: 2, clipId: 'x', key: 'k' }))).toBe(
      'stale',
    );
    expect(
      rejected(submitOriginal(answeredGame(), { now: T0 + 2 * HOUR, tokenHash: 'hash-cat', round: 2, clipId: 'x', key: 'k' })),
    ).toBe('not-a-player');
    expect(
      rejected(submitOriginal(answeredGame(), { now: T0 + 2 * HOUR, tokenHash: BEN, round: 5, clipId: 'x', key: 'k' })),
    ).toBe('stale');
  });
});

describe('a three-round game', () => {
  it('never holds more than two rounds or four clips, and deletes the older round with the newer copy', () => {
    let game = newGame();
    let now = T0;
    const events: string[] = [];
    const step = (result: RuleResult<WriteOutcome>): WriteOutcome => {
      const out = accepted(result);
      game = out.game;
      events.push(...out.events);
      expect(game.rounds.length).toBeLessThanOrEqual(2);
      expect(clipIds(game).length).toBeLessThanOrEqual(4);
      return out;
    };
    const tick = () => (now += HOUR);

    step(submitAttempt(game, { now: tick(), tokenHash: BEN, round: 1, clipId: 'a1', key: 'k1' }));
    step(submitOriginal(game, { now: tick(), tokenHash: BEN, round: 2, clipId: 'o2', key: 'k2' }));
    expect(clipIds(game)).toEqual(['o1', 'a1', 'o2']);

    const second = step(submitAttempt(game, { now: tick(), tokenHash: ANA, round: 2, clipId: 'a2', key: 'k3' }));
    expect(second.deleteClips).toEqual(['o1', 'a1']);
    expect(clipIds(game)).toEqual(['o2', 'a2']);

    step(submitOriginal(game, { now: tick(), tokenHash: ANA, round: 3, clipId: 'o3', key: 'k4' }));
    const third = step(submitAttempt(game, { now: tick(), tokenHash: BEN, round: 3, clipId: 'a3', key: 'k5' }));
    expect(third.deleteClips).toEqual(['o2', 'a2']);
    expect(clipIds(game)).toEqual(['o3', 'a3']);

    expect(game).toMatchObject({ v: 6, round: 3, phase: 'open', expiresAt: now + PLAY_TTL_MS });
    expect(events).toEqual(['replied', 'reply_1h_to_24h', 'served_back', 'sender_returned', 'reached_3']);
  });
});

describe('moveSeat', () => {
  it('moves a held seat to a new browser without extending the game', () => {
    const game = answeredGame();
    const out = accepted(moveSeat(game, { now: T0 + 3 * HOUR, seat: 2, tokenHash: 'hash-ben-safari' }));
    expect(out.game.v).toBe(game.v + 1);
    expect(out.game.expiresAt).toBe(game.expiresAt);
    expect(out.game.seats[2].name).toBe('Ben');
    expect(seatOf(out.game, 'hash-ben-safari')).toBe(2);
    expect(seatOf(out.game, BEN)).toBeNull();
    expect(out.events).toEqual(['seat_moved']);
  });

  it('lets the sender continue on another browser while seat 2 is still open', () => {
    const out = accepted(moveSeat(newGame(), { now: T0 + 1, seat: 1, tokenHash: 'hash-ana-2' }));
    expect(seatOf(out.game, 'hash-ana-2')).toBe(1);
  });

  it('cannot move a seat nobody holds yet', () => {
    expect(rejected(moveSeat(newGame(), { now: T0 + 1, seat: 2, tokenHash: 'h' }))).toBe('seat-open');
  });

  it('does not let one browser hold both seats, and is a no-op for the browser that already has the seat', () => {
    const game = answeredGame();
    expect(rejected(moveSeat(game, { now: T0 + 3 * HOUR, seat: 2, tokenHash: ANA }))).toBe('holds-other-seat');
    const same = accepted(moveSeat(game, { now: T0 + 3 * HOUR, seat: 2, tokenHash: BEN }));
    expect(same.duplicate).toBe(true);
    expect(same.game).toBe(game);
  });

  it('allows three moves per seat per day, then again once the window has passed', () => {
    let game = answeredGame();
    const start = T0 + 3 * HOUR;
    for (let i = 0; i < MAX_SEAT_MOVES; i++) {
      game = accepted(moveSeat(game, { now: start + i, seat: 2, tokenHash: `hash-b${i}` })).game;
    }
    expect(rejected(moveSeat(game, { now: start + 10, seat: 2, tokenHash: 'hash-b-more' }))).toBe('rate-limited');
    // The other seat has its own allowance.
    accepted(moveSeat(game, { now: start + 10, seat: 1, tokenHash: 'hash-a-new' }));
    // A later copy keeps the game alive past the window; the allowance has reset by then.
    const alive = { ...game, expiresAt: start + 10 * DAY };
    const later = accepted(moveSeat(alive, { now: start + SEAT_MOVE_WINDOW_MS + 5, seat: 2, tokenHash: 'hash-b-later' }));
    expect(later.game.seats[2].moves).toEqual([start + SEAT_MOVE_WINDOW_MS + 5]);
  });
});

describe('deleteGame', () => {
  it('lets either player delete, and returns every clip to remove', () => {
    const game = accepted(
      submitOriginal(answeredGame(), { now: T0 + 2 * HOUR, tokenHash: BEN, round: 2, clipId: 'o2', key: 'k' }),
    ).game;
    expect(deleteGame(game, { now: T0 + 3 * HOUR, tokenHash: ANA })).toEqual({ ok: true, deleteClips: ['o1', 'a1', 'o2'] });
    expect(deleteGame(game, { now: T0 + 3 * HOUR, tokenHash: BEN }).ok).toBe(true);
    expect(rejected(deleteGame(game, { now: T0 + 3 * HOUR, tokenHash: 'hash-cat' }))).toBe('not-a-player');
  });
});

describe('canReadClip', () => {
  it('lets anyone with the link hear sound 1 while seat 2 is open, and nothing else', () => {
    const game = newGame();
    expect(canReadClip(game, null, 'o1', T0 + 1)).toBe(true);
    expect(canReadClip(game, 'hash-cat', 'o1', T0 + 1)).toBe(true);
    expect(canReadClip(game, null, 'nope', T0 + 1)).toBe(false);
    expect(canReadClip(game, ANA, 'o1', T0 + INVITE_TTL_MS)).toBe(false);
  });

  it('lets only the two players hear clips once the game has two players', () => {
    const game = answeredGame();
    expect(canReadClip(game, null, 'o1', T0 + 2 * HOUR)).toBe(false);
    expect(canReadClip(game, 'hash-cat', 'a1', T0 + 2 * HOUR)).toBe(false);
    expect(canReadClip(game, ANA, 'a1', T0 + 2 * HOUR)).toBe(true);
    expect(canReadClip(game, BEN, 'o1', T0 + 2 * HOUR)).toBe(true);
  });
});

describe('viewFor', () => {
  it('shows a visitor the invite without the phrase text', () => {
    const view = viewFor(newGame(), null, T0 + HOUR);
    expect(view).toMatchObject({ you: null, seat2Open: true, phase: 'copy', toCopy: 2, daysLeft: 7 });
    expect(view.names).toEqual({ 1: 'Ana', 2: null });
    expect(view.rounds).toEqual([{ n: 1, sender: 1, original: 'o1', sentAt: T0 }]);
  });

  it('shows the sender their own phrase text', () => {
    expect(viewFor(newGame(), ANA, T0 + 1).rounds[0].promptText).toBe('purple banana');
  });

  it('gives the copier the phrase text only once their copy is in', () => {
    const served = accepted(
      submitOriginal(answeredGame(), {
        now: T0 + 2 * HOUR,
        tokenHash: BEN,
        round: 2,
        clipId: 'o2',
        key: 'k',
        promptText: 'green teapot',
      }),
    ).game;
    const before = viewFor(served, ANA, T0 + 3 * HOUR);
    expect(before.toCopy).toBe(1);
    expect(before.rounds[1].promptText).toBeUndefined();
    expect(before.rounds[0].promptText).toBe('purple banana');

    const copied = accepted(
      submitAttempt(served, { now: T0 + 3 * HOUR, tokenHash: ANA, round: 2, clipId: 'a2', key: 'k2' }),
    ).game;
    const after = viewFor(copied, ANA, T0 + 3 * HOUR);
    expect(after.toCopy).toBeNull();
    expect(after.rounds).toHaveLength(1);
    expect(after.rounds[0]).toMatchObject({ n: 2, attempt: 'a2', promptText: 'green teapot' });
  });

  it('shows a stranger to a two-player game only the names', () => {
    const view = viewFor(answeredGame(), 'hash-cat', T0 + 2 * HOUR);
    expect(view).toMatchObject({ you: null, seat2Open: false, rounds: [] });
    expect(view.names).toEqual({ 1: 'Ana', 2: 'Ben' });
  });

  it('rounds the time left up to whole days and never shows zero', () => {
    const game = answeredGame();
    expect(viewFor(game, BEN, T0 + HOUR).daysLeft).toBe(2);
    expect(viewFor(game, BEN, T0 + HOUR + 25 * HOUR).daysLeft).toBe(1);
    expect(viewFor(game, BEN, game.expiresAt - 1).daysLeft).toBe(1);
  });

  it('uses the lifetimes it is handed, and the view follows the stored expiry', () => {
    const short = { inviteMs: 90_000, playMs: 30_000 };
    const create = { id: 'game', now: T0, tokenHash: ANA, clipId: 'o1', key: 'k-create' };
    expect(createGame(create).game.expiresAt).toBe(T0 + INVITE_TTL_MS);

    const invited = createGame(create, short).game;
    expect(invited.expiresAt).toBe(T0 + 90_000);
    expect(viewFor(invited, ANA, T0)).toMatchObject({ expiresAt: T0 + 90_000, daysLeft: 1 });

    const copied = accepted(
      submitAttempt(invited, { now: T0 + 1000, tokenHash: BEN, round: 1, clipId: 'a1', key: 'k-a1' }, short),
    ).game;
    expect(copied.expiresAt).toBe(T0 + 1000 + 30_000);

    const served = accepted(
      submitOriginal(copied, { now: T0 + 2000, tokenHash: BEN, round: 2, clipId: 'o2', key: 'k-o2' }, short),
    ).game;
    expect(served.expiresAt).toBe(T0 + 2000 + 30_000);
    expect(viewFor(served, ANA, T0 + 2000)).toMatchObject({ expiresAt: served.expiresAt, daysLeft: 1 });
    expect(rejected(submitAttempt(served, { now: served.expiresAt, tokenHash: ANA, round: 2, clipId: 'a2', key: 'k-a2' }, short))).toBe('gone');

    // A seat move keeps whatever expiry the game already has.
    const moved = accepted(moveSeat(served, { now: T0 + 3000, seat: 1, tokenHash: 'hash-ana-2' })).game;
    expect(moved.expiresAt).toBe(served.expiresAt);
  });

  it('never leaks token hashes or idempotency keys', () => {
    const text = JSON.stringify(viewFor(answeredGame(), BEN, T0 + 2 * HOUR));
    expect(text).not.toContain(ANA);
    expect(text).not.toContain(BEN);
    expect(text).not.toContain('k-a1');
  });
});

describe('ids and text', () => {
  it('accepts only 22-character base64url ids', () => {
    expect(isId('AbCdEfGhIjKlMnOpQrSt_-')).toBe(true);
    expect(isId('short')).toBe(false);
    expect(isId('AbCdEfGhIjKlMnOpQrSt_-x')).toBe(false);
    expect(isId('AbCdEfGhIjKlMnOpQrSt/+')).toBe(false);
    expect(isId(42)).toBe(false);
  });

  it('cleans names and phrases', () => {
    expect(cleanName('  Ana \n Maria  ')).toBe('Ana Maria');
    expect(cleanName('x'.repeat(40))).toHaveLength(16);
    expect(cleanName('   ')).toBeUndefined();
    expect(cleanName('\u0000\u0007')).toBeUndefined();
    expect(cleanName(undefined)).toBeUndefined();
    expect(cleanName('<b>Ben</b>')).toBe('<b>Ben</b>');
    expect(cleanPrompt('y'.repeat(200))).toHaveLength(80);
  });
});
