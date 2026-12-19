/**
 * Deletion proof (PRD, Lifetime and deletion: L1, L4, L5 and the QA line), run through the service
 * layer against `MemoryStore` with a clock the test controls.
 *
 * After every step of a three-round game the game's stored keys are listed and checked: never more
 * than four clips, and the older round's clips gone in the very step that accepts the newer round's
 * copy. Then: zero keys and a 404 on a clip that used to play, once the lifetime runs out and, in a
 * second game, after "End game and delete". Reads, clip downloads and seat moves must not extend
 * the lifetime.
 *
 * The same proof runs with the real lifetimes and with shortened ones (`lifetimes.ts`). The same
 * steps against a real database are in `scripts/remote-smoke.mjs --expiry` (docs/remote-play/SETUP.md).
 */
import { describe, expect, it } from 'vitest';
import { encodeWav } from '@/audio/processing';
import { DEFAULT_LIFETIMES, type Lifetimes } from '../rules';
import type { GameView } from '../types';
import { MemoryStore } from './memoryStore';
import {
  createRemoteGame,
  deleteRemoteGame,
  getRemoteClip,
  getRemoteGame,
  moveRemoteSeat,
  submitRemoteAttempt,
  submitRemoteOriginal,
  type Deps,
  type ServiceResult,
} from './service';
import { keys } from './store';

const T0 = Date.UTC(2027, 0, 10, 12);
const MAX_CLIPS = 4;

function id(label: string): string {
  return label.padEnd(22, '_');
}

const ANA = id('ana');
const BEN = id('ben');
const CAT = id('cat');

function wav(seconds = 1): Uint8Array {
  const samples = new Float32Array(Math.round(seconds * 24000));
  for (let i = 0; i < samples.length; i++) samples[i] = Math.sin(i / 20) * 0.4;
  return new Uint8Array(encodeWav(samples, 24000));
}

function viewOf(result: ServiceResult): GameView {
  if (!('body' in result) || !('view' in result.body) || !result.body.view) {
    throw new Error(`expected a view, got ${JSON.stringify(result)}`);
  }
  return result.body.view;
}

/** One game in its own store, with helpers that look at what is actually stored for it. */
function world(gameId: string, lifetimes: Lifetimes) {
  const clock = { now: T0 };
  const store = new MemoryStore(() => clock.now);
  const deps = (): Deps => ({ store, now: clock.now, ip: '203.0.113.7', lifetimes });
  let keyCounter = 0;
  const key = () => id(`k${++keyCounter}`);
  const clipPrefix = keys.clip(gameId, '');

  /** Clip ids stored for this game right now. */
  const storedClips = () => store.liveKeys(clipPrefix).map((full) => full.slice(clipPrefix.length));
  /** Every key this game owns right now: its document and its clips. */
  const storedKeys = () => [...store.liveKeys(keys.game(gameId)), ...store.liveKeys(clipPrefix)];
  /** The stored document's expiry, read from the store without going through the service. */
  const storedExpiry = async () => (await store.getGame(gameId))?.expiresAt;
  const clipStatus = async (clipId: string, token: string | null) =>
    (await getRemoteClip(deps(), gameId, clipId, token)).status;

  /** The check made after every step: one document, the expected clips, and never more than four. */
  const expectStored = (label: string, clips: string[]) => {
    const found = storedClips();
    expect(found.length, `${label}: clip count`).toBeLessThanOrEqual(MAX_CLIPS);
    expect(found, `${label}: clips`).toEqual([...clips].sort());
    expect(store.liveKeys(keys.game(gameId)), `${label}: document`).toEqual([keys.game(gameId)]);
  };

  const expectNothingLeft = async (label: string, clipId: string) => {
    expect(storedKeys(), `${label}: keys`).toEqual([]);
    for (const token of [ANA, BEN, null]) {
      expect(await clipStatus(clipId, token), `${label}: clip read`).toBe(404);
    }
    expect((await getRemoteGame(deps(), gameId, ANA, null)).status, `${label}: game read`).toBe(404);
  };

  return { clock, store, deps, key, storedClips, storedKeys, storedExpiry, clipStatus, expectStored, expectNothingLeft };
}

/**
 * Three rounds, checked after every step. Returns the two clips of round 3, the only ones left.
 *
 *   round 1: Ana sends, Ben copies      round 2: Ben sends, Ana copies      round 3: Ana sends, Ben copies
 */
async function playThreeRounds(w: ReturnType<typeof world>, gameId: string, stepMs: number) {
  let mostClips = 0;
  const step = (label: string, clips: string[]) => {
    w.expectStored(label, clips);
    mostClips = Math.max(mostClips, w.storedClips().length);
  };

  let view = viewOf(await createRemoteGame(w.deps(), gameId, { token: ANA, key: w.key(), name: 'Ana' }, wav()));
  const o1 = view.rounds[0].original;
  step('sound 1 sent', [o1]);

  w.clock.now += stepMs;
  view = viewOf(await submitRemoteAttempt(w.deps(), gameId, { token: BEN, key: w.key(), round: 1, name: 'Ben' }, wav(0.6)));
  const a1 = view.rounds[0].attempt!;
  step('copy 1 accepted', [o1, a1]);

  w.clock.now += stepMs;
  view = viewOf(await submitRemoteOriginal(w.deps(), gameId, { token: BEN, key: w.key(), round: 2 }, wav()));
  const o2 = view.rounds[1].original;
  step('sound 2 sent', [o1, a1, o2]);
  // Round 1 is still playable until round 2's copy is accepted.
  expect(await w.clipStatus(o1, ANA)).toBe(200);
  expect(await w.clipStatus(a1, BEN)).toBe(200);

  w.clock.now += stepMs;
  view = viewOf(await submitRemoteAttempt(w.deps(), gameId, { token: ANA, key: w.key(), round: 2 }, wav(0.6)));
  const a2 = view.rounds[0].attempt!;
  // The step that accepted copy 2 is the step that removed round 1: nothing ran in between.
  step('copy 2 accepted', [o2, a2]);
  expect(view.rounds.map((round) => round.n)).toEqual([2]);
  for (const gone of [o1, a1]) {
    expect(w.storedClips()).not.toContain(gone);
    expect(await w.clipStatus(gone, ANA)).toBe(404);
    expect(await w.clipStatus(gone, BEN)).toBe(404);
  }

  w.clock.now += stepMs;
  view = viewOf(await submitRemoteOriginal(w.deps(), gameId, { token: ANA, key: w.key(), round: 3 }, wav()));
  const o3 = view.rounds[1].original;
  step('sound 3 sent', [o2, a2, o3]);

  w.clock.now += stepMs;
  view = viewOf(await submitRemoteAttempt(w.deps(), gameId, { token: BEN, key: w.key(), round: 3 }, wav(0.6)));
  const a3 = view.rounds[0].attempt!;
  step('copy 3 accepted', [o3, a3]);
  for (const gone of [o2, a2]) {
    expect(w.storedClips()).not.toContain(gone);
    expect(await w.clipStatus(gone, ANA)).toBe(404);
  }

  expect(new Set([o1, a1, o2, a2, o3, a3]).size).toBe(6);
  // Two finished clips of the older round plus the new sound is the most a game ever holds.
  expect(mostClips).toBe(3);
  return { o3, a3, view };
}

const CASES: [string, Lifetimes, number][] = [
  ['the real lifetimes (7 days, 48 hours)', DEFAULT_LIFETIMES, 60 * 60 * 1000],
  ['a 60-second override', { inviteMs: 60_000, playMs: 60_000 }, 5_000],
];

describe.each(CASES)('deletion proof with %s', (_name, lifetimes, stepMs) => {
  it('three rounds never hold more than four clips, and everything is gone when the lifetime runs out', async () => {
    const GAME = id('game-expiry');
    const w = world(GAME, lifetimes);
    const { o3, a3, view } = await playThreeRounds(w, GAME, stepMs);

    const lastWrite = w.clock.now;
    const expiresAt = lastWrite + lifetimes.playMs;
    expect(view.expiresAt).toBe(expiresAt);
    expect(await w.storedExpiry()).toBe(expiresAt);

    // Halfway through the lifetime: state reads, clip downloads and a seat move, from everyone.
    w.clock.now = lastWrite + lifetimes.playMs / 2;
    for (const token of [ANA, BEN, CAT, null]) {
      expect(viewOf(await getRemoteGame(w.deps(), GAME, token, null)).expiresAt).toBe(expiresAt);
    }
    expect((await getRemoteGame(w.deps(), GAME, ANA, view.v)).status).toBe(204);
    for (const clip of [o3, a3]) {
      expect(await w.clipStatus(clip, ANA)).toBe(200);
      expect(await w.clipStatus(clip, BEN)).toBe(200);
    }
    const BEN_NEW = id('ben-new');
    const moved = viewOf(await moveRemoteSeat(w.deps(), GAME, { seat: 2, token: BEN_NEW }));
    expect(moved).toMatchObject({ you: 2, expiresAt });
    w.expectStored('after reads, downloads and a seat move', [o3, a3]);
    expect(await w.storedExpiry()).toBe(expiresAt);

    // One millisecond before the end, the same again: still there, still the same end.
    w.clock.now = expiresAt - 1;
    expect(viewOf(await getRemoteGame(w.deps(), GAME, ANA, null)).expiresAt).toBe(expiresAt);
    expect(await w.clipStatus(o3, ANA)).toBe(200);
    expect(await w.clipStatus(a3, BEN_NEW)).toBe(200);
    w.expectStored('one millisecond before expiry', [o3, a3]);

    // The lifetime set by the last accepted recording runs out. None of the above moved it.
    w.clock.now = expiresAt;
    await w.expectNothingLeft('at expiry', o3);
    expect(await w.clipStatus(a3, BEN_NEW)).toBe(404);

    // Nothing can bring it back.
    const late = await submitRemoteOriginal(w.deps(), GAME, { token: ANA, key: w.key(), round: 4 }, wav());
    expect(late.status).toBe(404);
    expect((await moveRemoteSeat(w.deps(), GAME, { seat: 1, token: id('ana-new') })).status).toBe(404);
    expect(w.storedKeys()).toEqual([]);
  });

  it('a second game is gone the moment a player ends it', async () => {
    const GAME = id('game-delete');
    const w = world(GAME, lifetimes);
    const { o3, a3 } = await playThreeRounds(w, GAME, stepMs);

    // One more sound, so the game holds its most (three clips) when it is ended.
    w.clock.now += stepMs;
    const served = viewOf(await submitRemoteOriginal(w.deps(), GAME, { token: BEN, key: w.key(), round: 4 }, wav()));
    const o4 = served.rounds[1].original;
    w.expectStored('sound 4 sent', [o3, a3, o4]);
    for (const clip of [o3, a3, o4]) expect(await w.clipStatus(clip, ANA)).toBe(200);

    // A stranger cannot end it, and trying changes nothing.
    expect((await deleteRemoteGame(w.deps(), GAME, CAT)).status).toBe(403);
    w.expectStored('after a refused delete', [o3, a3, o4]);

    expect((await deleteRemoteGame(w.deps(), GAME, ANA)).status).toBe(200);
    // Same instant, no clock movement: the document and every clip went in that one step.
    await w.expectNothingLeft('after End game', o3);
    for (const clip of [a3, o4]) expect(await w.clipStatus(clip, BEN)).toBe(404);
    expect((await deleteRemoteGame(w.deps(), GAME, BEN)).status).toBe(404);
  });

  it('an invite nobody answers is gone after the invite lifetime, however often it is opened', async () => {
    const GAME = id('game-invite');
    const w = world(GAME, lifetimes);
    const view = viewOf(await createRemoteGame(w.deps(), GAME, { token: ANA, key: w.key() }, wav()));
    const o1 = view.rounds[0].original;
    const expiresAt = T0 + lifetimes.inviteMs;
    expect(view.expiresAt).toBe(expiresAt);

    for (const fraction of [0.25, 0.5, 0.75]) {
      w.clock.now = T0 + lifetimes.inviteMs * fraction;
      expect(viewOf(await getRemoteGame(w.deps(), GAME, null, null)).expiresAt).toBe(expiresAt);
      expect(await w.clipStatus(o1, null)).toBe(200);
      expect(await w.clipStatus(o1, ANA)).toBe(200);
    }
    expect(viewOf(await moveRemoteSeat(w.deps(), GAME, { seat: 1, token: id('ana-new') })).expiresAt).toBe(expiresAt);
    expect(await w.storedExpiry()).toBe(expiresAt);

    w.clock.now = expiresAt - 1;
    w.expectStored('one millisecond before the invite expires', [o1]);
    expect(await w.clipStatus(o1, null)).toBe(200);

    w.clock.now = expiresAt;
    await w.expectNothingLeft('invite expired', o1);
  });
});
