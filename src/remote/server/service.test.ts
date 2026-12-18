import { describe, expect, it } from 'vitest';
import { encodeWav } from '@/audio/processing';
import { INVITE_TTL_MS, PLAY_TTL_MS, type GameView, type Seat } from '../types';
import { MemoryStore } from './memoryStore';
import {
  LIMITS,
  createRemoteGame,
  deleteRemoteGame,
  getRemoteClip,
  getRemoteGame,
  hashToken,
  moveRemoteSeat,
  recordClientEvent,
  submitRemoteAttempt,
  submitRemoteOriginal,
  type Deps,
  type ServiceResult,
} from './service';
import type { Commit, GameStore } from './store';

const HOUR = 60 * 60 * 1000;
const T0 = Date.UTC(2027, 0, 10, 12);
const DAY_KEY = '2027-01-10';

/** A 22-character id made from a short label, so tests stay readable. */
function id(label: string): string {
  return label.padEnd(22, '_');
}

const GAME = id('game');
const ANA = id('ana');
const BEN = id('ben');
const CAT = id('cat');

function wav(seconds = 1): Uint8Array {
  const samples = new Float32Array(Math.round(seconds * 24000));
  for (let i = 0; i < samples.length; i++) samples[i] = Math.sin(i / 20) * 0.4;
  return new Uint8Array(encodeWav(samples, 24000));
}

function world() {
  const clock = { now: T0 };
  const store = new MemoryStore(() => clock.now);
  const deps = (ip = '203.0.113.7'): Deps => ({ store, now: clock.now, ip });
  return { clock, store, deps };
}

function viewOf(result: ServiceResult): GameView {
  if (!('body' in result) || !('view' in result.body) || !result.body.view) {
    throw new Error(`expected a view, got ${JSON.stringify(result)}`);
  }
  return result.body.view;
}

function seatOfResult(result: ServiceResult): Seat | undefined {
  return 'body' in result && 'seat' in result.body ? result.body.seat : undefined;
}

function errorOf(result: ServiceResult): string {
  if (!('body' in result) || !('error' in result.body)) throw new Error(`expected an error, got ${JSON.stringify(result)}`);
  return `${result.status} ${result.body.error}`;
}

let keyCounter = 0;
function key(): string {
  keyCounter += 1;
  return id(`k${keyCounter}`);
}

async function started(w = world()) {
  const created = await createRemoteGame(w.deps(), GAME, { token: ANA, key: key(), name: ' Ana ', promptText: 'purple banana' }, wav());
  return { ...w, view: viewOf(created) };
}

async function answered() {
  const w = await started();
  w.clock.now += HOUR;
  const result = await submitRemoteAttempt(w.deps(), GAME, { token: BEN, key: key(), round: '1', name: 'Ben' }, wav());
  return { ...w, view: viewOf(result) };
}

describe('create', () => {
  it('stores one document and one clip, both with the 7-day life', async () => {
    const w = world();
    const result = await createRemoteGame(w.deps(), GAME, { token: ANA, key: key(), name: ' Ana ' }, wav());
    expect(result.status).toBe(201);
    const view = viewOf(result);
    expect(view).toMatchObject({ id: GAME, v: 1, you: 1, phase: 'copy', seat2Open: true, daysLeft: 7 });
    expect(view.names[1]).toBe('Ana');
    expect(w.store.liveKeys('rp:g:')).toEqual([`rp:g:${GAME}`]);
    expect(w.store.liveKeys('rp:c:')).toEqual([`rp:c:${GAME}:${view.rounds[0].original}`]);
    expect(w.store.counters(DAY_KEY)).toEqual({ created: 1 });

    w.clock.now += INVITE_TTL_MS;
    expect(w.store.liveKeys('rp:g:')).toEqual([]);
    expect(w.store.liveKeys('rp:c:')).toEqual([]);
    expect(errorOf(await getRemoteGame(w.deps(), GAME, ANA, null))).toBe('404 gone');
  });

  it('never stores the token itself', async () => {
    const w = await started();
    const text = JSON.stringify(await w.store.getGame(GAME));
    expect(text).not.toContain(ANA);
    expect(text).toContain(hashToken(ANA));
  });

  it('answers a retry of the same request as a success, and refuses a different request for the same id', async () => {
    const w = world();
    const meta = { token: ANA, key: key() };
    expect((await createRemoteGame(w.deps(), GAME, meta, wav())).status).toBe(201);
    const retry = await createRemoteGame(w.deps(), GAME, meta, wav());
    expect(retry.status).toBe(200);
    expect(viewOf(retry).v).toBe(1);
    expect(w.store.liveKeys('rp:c:')).toHaveLength(1);
    expect(errorOf(await createRemoteGame(w.deps(), GAME, { token: CAT, key: key() }, wav()))).toBe('409 id-taken');
  });

  it('rejects bad ids, bad audio and oversized uploads without storing anything', async () => {
    const w = world();
    const meta = { token: ANA, key: key() };
    expect(errorOf(await createRemoteGame(w.deps(), 'short', meta, wav()))).toBe('400 bad-request');
    expect(errorOf(await createRemoteGame(w.deps(), GAME, { token: 'nope', key: meta.key }, wav()))).toBe('400 bad-request');
    const junk = await createRemoteGame(w.deps(), GAME, meta, new TextEncoder().encode('not audio at all'));
    expect(errorOf(junk)).toBe('400 bad-clip');
    expect(errorOf(await createRemoteGame(w.deps(), GAME, meta, wav(9)))).toBe('400 bad-clip');
    expect(errorOf(await createRemoteGame(w.deps(), GAME, meta, new Uint8Array(600 * 1024)))).toBe('413 too-large');
    expect(w.store.liveKeys('rp:g:')).toEqual([]);
    expect(w.store.liveKeys('rp:c:')).toEqual([]);
  });
});

describe('reading', () => {
  it('changes nothing: no seat, no version bump, no extra life', async () => {
    const w = await started();
    const before = JSON.stringify(await w.store.getGame(GAME));
    w.clock.now += HOUR;
    const visitor = viewOf(await getRemoteGame(w.deps(), GAME, null, null));
    expect(visitor).toMatchObject({ you: null, seat2Open: true });
    expect(visitor.rounds[0].promptText).toBeUndefined();
    await getRemoteGame(w.deps(), GAME, CAT, null);
    await getRemoteClip(w.deps(), GAME, visitor.rounds[0].original, null);
    expect(JSON.stringify(await w.store.getGame(GAME))).toBe(before);
  });

  it('answers 204 when the caller already has this version', async () => {
    const w = await started();
    expect((await getRemoteGame(w.deps(), GAME, ANA, 1)).status).toBe(204);
    expect((await getRemoteGame(w.deps(), GAME, ANA, 0)).status).toBe(200);
  });

  it('serves sound 1 to anyone while seat 2 is open, then only to the two players', async () => {
    const w = await started();
    const clipId = w.view.rounds[0].original;
    const open = await getRemoteClip(w.deps(), GAME, clipId, null);
    expect('clip' in open && open.clip.byteLength).toBe(wav().byteLength);

    w.clock.now += HOUR;
    await submitRemoteAttempt(w.deps(), GAME, { token: BEN, key: key(), round: 1 }, wav());
    expect(errorOf(await getRemoteClip(w.deps(), GAME, clipId, null))).toBe('404 gone');
    expect(errorOf(await getRemoteClip(w.deps(), GAME, clipId, CAT))).toBe('404 gone');
    expect((await getRemoteClip(w.deps(), GAME, clipId, BEN)).status).toBe(200);
    expect(errorOf(await getRemoteClip(w.deps(), GAME, id('unknown-clip'), ANA))).toBe('404 gone');
  });
});

describe('a three-round game', () => {
  it('keeps at most four clips, deletes the older round with the newer copy, and leaves nothing after expiry', async () => {
    const w = await started();
    const clipKeys = () => w.store.liveKeys('rp:c:');
    const step = async (run: () => Promise<ServiceResult>) => {
      w.clock.now += HOUR;
      const result = await run();
      expect(result.status).toBe(200);
      expect(clipKeys().length).toBeLessThanOrEqual(4);
      return viewOf(result);
    };

    const afterCopy1 = await step(() => submitRemoteAttempt(w.deps(), GAME, { token: BEN, key: key(), round: 1, name: 'Ben' }, wav()));
    expect(afterCopy1).toMatchObject({ you: 2, phase: 'open', seat2Open: false });
    expect(afterCopy1.rounds[0].promptText).toBe('purple banana');
    expect(clipKeys()).toHaveLength(2);

    await step(() => submitRemoteOriginal(w.deps(), GAME, { token: BEN, key: key(), round: 2 }, wav()));
    expect(clipKeys()).toHaveLength(3);

    const afterCopy2 = await step(() => submitRemoteAttempt(w.deps(), GAME, { token: ANA, key: key(), round: 2 }, wav()));
    expect(afterCopy2.rounds.map((r) => r.n)).toEqual([2]);
    expect(clipKeys()).toHaveLength(2);
    const round1Clips = [afterCopy1.rounds[0].original, afterCopy1.rounds[0].attempt!];
    for (const clipId of round1Clips) {
      expect(errorOf(await getRemoteClip(w.deps(), GAME, clipId, ANA))).toBe('404 gone');
    }

    await step(() => submitRemoteOriginal(w.deps(), GAME, { token: ANA, key: key(), round: 3 }, wav()));
    const end = await step(() => submitRemoteAttempt(w.deps(), GAME, { token: BEN, key: key(), round: 3 }, wav()));
    expect(end).toMatchObject({ v: 6, round: 3, phase: 'open', daysLeft: 2 });
    expect(clipKeys()).toHaveLength(2);

    expect(w.store.counters(DAY_KEY)).toEqual({
      created: 1,
      replied: 1,
      reply_1h_to_24h: 1,
      served_back: 1,
      sender_returned: 1,
      reached_3: 1,
    });

    // Every clip the game still holds lives exactly as long as the game.
    w.clock.now += PLAY_TTL_MS - 1;
    expect(clipKeys()).toHaveLength(2);
    w.clock.now += 1;
    expect(w.store.liveKeys('rp:g:')).toEqual([]);
    expect(clipKeys()).toEqual([]);
  });

  it('refreshes the life of the clips it keeps, so the older round outlives its first deadline', async () => {
    const w = await answered();
    w.clock.now += 40 * HOUR;
    await submitRemoteOriginal(w.deps(), GAME, { token: BEN, key: key(), round: 2 }, wav());
    w.clock.now += 40 * HOUR; // 80 h after the first copy; round 1's clips were due at 48 h
    expect(w.store.liveKeys('rp:c:')).toHaveLength(3);
  });
});

describe('writes', () => {
  it('answers a retried copy without storing a second clip', async () => {
    const w = await started();
    const meta = { token: BEN, key: key(), round: 1 };
    const first = await submitRemoteAttempt(w.deps(), GAME, meta, wav());
    const retry = await submitRemoteAttempt(w.deps(), GAME, meta, wav());
    expect(seatOfResult(first)).toBe(2);
    expect(seatOfResult(retry)).toBe(2);
    expect(viewOf(retry).v).toBe(viewOf(first).v);
    expect(w.store.liveKeys('rp:c:')).toHaveLength(2);
    expect(w.store.counters(DAY_KEY).replied).toBe(1);
  });

  it('sends fresh state with a conflict', async () => {
    const w = await answered();
    await submitRemoteOriginal(w.deps(), GAME, { token: BEN, key: key(), round: 2 }, wav());
    const late = await submitRemoteOriginal(w.deps(), GAME, { token: ANA, key: key(), round: 2 }, wav());
    expect(errorOf(late)).toBe('409 served-first');
    expect(viewOf(late)).toMatchObject({ you: 1, phase: 'copy', round: 2, toCopy: 1 });
    expect(w.store.liveKeys('rp:c:')).toHaveLength(3);
  });

  it('refuses strangers, own-sound copies and malformed writes', async () => {
    const w = await answered();
    expect(errorOf(await submitRemoteOriginal(w.deps(), GAME, { token: CAT, key: key(), round: 2 }, wav()))).toBe(
      '403 not-a-player',
    );
    expect(errorOf(await submitRemoteAttempt(w.deps(), GAME, { token: BEN, key: key(), round: 'two' }, wav()))).toBe(
      '400 bad-request',
    );
    expect(errorOf(await submitRemoteAttempt(w.deps(), id('other-game'), { token: BEN, key: key(), round: 1 }, wav()))).toBe(
      '404 gone',
    );
    const fresh = await started();
    expect(errorOf(await submitRemoteAttempt(fresh.deps(), GAME, { token: ANA, key: key(), round: 1 }, wav()))).toBe(
      '409 own-sound',
    );
  });

  it('re-reads and re-applies the rule when another write lands between its read and its write', async () => {
    const w = await answered();
    // Ben's serve slips in just before Ana's commit: her first commit fails, the retry sees `copy`.
    let raced = false;
    const racing: GameStore = Object.create(w.store, {
      commit: {
        value: async (write: Commit) => {
          if (!raced) {
            raced = true;
            await submitRemoteOriginal(w.deps(), GAME, { token: BEN, key: key(), round: 2 }, wav());
          }
          return w.store.commit(write);
        },
      },
    });
    const ana = await submitRemoteOriginal({ ...w.deps(), store: racing }, GAME, { token: ANA, key: key(), round: 2 }, wav());
    expect(errorOf(ana)).toBe('409 served-first');
    const game = await w.store.getGame(GAME);
    expect(game).toMatchObject({ v: 3, round: 2 });
    expect(game!.rounds[1].sender).toBe(2);
    expect(w.store.liveKeys('rp:c:')).toHaveLength(3);
  });
});

describe('seat moves', () => {
  it('moves a seat to a new browser; the old browser becomes a stranger and can take it back', async () => {
    const w = await answered();
    const newBen = id('ben-safari');
    const moved = await moveRemoteSeat(w.deps(), GAME, { seat: 2, token: newBen });
    expect(viewOf(moved)).toMatchObject({ you: 2 });
    expect(viewOf(await getRemoteGame(w.deps(), GAME, BEN, null))).toMatchObject({ you: null, rounds: [] });
    expect(viewOf(await moveRemoteSeat(w.deps(), GAME, { seat: 2, token: BEN }))).toMatchObject({ you: 2 });
    expect(w.store.counters(DAY_KEY).seat_moved).toBe(2);
  });

  it('applies the per-seat daily cap and input checks', async () => {
    const w = await answered();
    for (let i = 0; i < 3; i++) {
      expect((await moveRemoteSeat(w.deps(), GAME, { seat: 2, token: id(`b${i}`) })).status).toBe(200);
    }
    expect(errorOf(await moveRemoteSeat(w.deps(), GAME, { seat: 2, token: id('b-more') }))).toBe('429 rate-limited');
    expect(errorOf(await moveRemoteSeat(w.deps(), GAME, { seat: 3, token: CAT }))).toBe('400 bad-request');
    expect(errorOf(await moveRemoteSeat(w.deps(), GAME, { seat: 1, token: null }))).toBe('400 bad-request');
    expect(errorOf(await moveRemoteSeat(w.deps(), GAME, { seat: 1, token: id('b2') }))).toBe('409 holds-other-seat');
  });

  it('does not extend the game', async () => {
    const w = await answered();
    const before = (await w.store.getGame(GAME))!.expiresAt;
    w.clock.now += 10 * HOUR;
    await moveRemoteSeat(w.deps(), GAME, { seat: 1, token: id('ana-2') });
    expect((await w.store.getGame(GAME))!.expiresAt).toBe(before);
    w.clock.now = before;
    expect(w.store.liveKeys('rp:')).toEqual(w.store.liveKeys('rp:rl:').concat(w.store.liveKeys('rp:m:')).sort());
  });
});

describe('delete', () => {
  it('lets either player remove the game and all audio at once', async () => {
    const w = await answered();
    const clipId = w.view.rounds[0].original;
    expect(errorOf(await deleteRemoteGame(w.deps(), GAME, CAT))).toBe('403 not-a-player');
    expect(errorOf(await deleteRemoteGame(w.deps(), GAME, null))).toBe('403 not-a-player');
    expect((await deleteRemoteGame(w.deps(), GAME, BEN)).status).toBe(200);
    expect(w.store.liveKeys('rp:g:')).toEqual([]);
    expect(w.store.liveKeys('rp:c:')).toEqual([]);
    expect(errorOf(await getRemoteGame(w.deps(), GAME, ANA, null))).toBe('404 gone');
    expect(errorOf(await getRemoteClip(w.deps(), GAME, clipId, ANA))).toBe('404 gone');
    expect(errorOf(await deleteRemoteGame(w.deps(), GAME, ANA))).toBe('404 gone');
  });
});

describe('limits and counters', () => {
  it('caps creates per address per hour, separately for each address', async () => {
    const w = world();
    const [, max] = LIMITS.create;
    for (let i = 0; i < max; i++) {
      expect((await createRemoteGame(w.deps(), id(`g${i}`), { token: ANA, key: key() }, wav(0.3))).status).toBe(201);
    }
    expect(errorOf(await createRemoteGame(w.deps(), id('g-over'), { token: ANA, key: key() }, wav(0.3)))).toBe(
      '429 rate-limited',
    );
    expect((await createRemoteGame(w.deps('198.51.100.9'), id('g-other'), { token: ANA, key: key() }, wav(0.3))).status).toBe(201);
    w.clock.now += HOUR;
    expect((await createRemoteGame(w.deps(), id('g-later'), { token: ANA, key: key() }, wav(0.3))).status).toBe(201);
  });

  it('never stores an address in a key', async () => {
    const w = await started();
    expect(w.store.liveKeys('rp:rl:').join(' ')).not.toContain('203.0.113.7');
  });

  it('counts only allowlisted client events', async () => {
    const w = world();
    expect((await recordClientEvent(w.deps(), 'mic_blocked')).status).toBe(200);
    expect(errorOf(await recordClientEvent(w.deps(), 'anything_else'))).toBe('400 bad-request');
    expect(errorOf(await recordClientEvent(w.deps(), { e: 'mic_blocked' }))).toBe('400 bad-request');
    expect(w.store.counters(DAY_KEY)).toEqual({ mic_blocked: 1 });
  });
});
