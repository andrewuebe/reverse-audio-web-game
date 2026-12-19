import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameView, Seat } from '../types';
import { createRemoteApi, type RemoteApi, type ViewResult } from './api';
import { createClipCache } from './clipCache';
import { encodeClip, type DecodedClip } from './codec';
import { newId } from './ids';
import { createSeatStore } from './seatStore';
import {
  LOADING_STATE,
  POLL_MAX_MS,
  POLL_MIN_MS,
  createRemoteGameSession,
  type SessionDeps,
  type SessionEnv,
} from './session';
import { startRemoteGame } from './startGame';
import { TEST_BASE_URL, createTestServer, memoryStorage, toneBuffer, type TestServer } from './testServer';

function fakeEnv() {
  let visible = true;
  const handlers = new Set<() => void>();
  const env: SessionEnv = {
    isVisible: () => visible,
    subscribe(onChange) {
      handlers.add(onChange);
      return () => handlers.delete(onChange);
    },
  };
  return {
    env,
    handlers,
    setVisible(next: boolean) {
      visible = next;
      handlers.forEach((handler) => handler());
    },
    focus: () => handlers.forEach((handler) => handler()),
  };
}

/** One browser: its own storage, clip cache and tab, talking to the shared server. */
function browser(server: TestServer) {
  const storage = memoryStorage();
  const api = createRemoteApi({ fetch: server.fetch, baseUrl: TEST_BASE_URL });
  const store = createSeatStore({ storage: () => storage });
  const cache = createClipCache<DecodedClip>({
    fetchClip: api.fetchClip,
    // Stand-in for decodeClip: tests only need to tell fetched clips from seeded ones.
    decode: (bytes) => ({ buffer: { fetchedBytes: bytes.byteLength }, reversed: {} }) as unknown as DecodedClip,
  });
  const tab = fakeEnv();
  const deps: SessionDeps = {
    api,
    store,
    cache,
    encode: encodeClip,
    toClip: (buffer, reversed) => ({ buffer, reversed: reversed ?? buffer }),
    env: tab.env,
  };
  return { storage, api, store, cache, tab, deps, open: (gameId: string) => createRemoteGameSession(gameId, deps) };
}

/** Ana has started a game; Ben has a browser but has not opened the link yet. */
async function invited() {
  const server = createTestServer();
  const ana = browser(server);
  const ben = browser(server);
  const take = toneBuffer(1);
  const start = await startRemoteGame({ buffer: take, name: 'Ana', promptText: 'purple banana' }, ana.deps);
  if (!start.ok) throw new Error(`start failed: ${start.error}`);
  return { server, ana, ben, gameId: start.gameId, take, startView: start.view };
}

/** Ben has copied sound 1, so the game has two players and no sound in play. */
async function answered() {
  const w = await invited();
  const benGame = w.ben.open(w.gameId);
  await benGame.refresh();
  const sent = await benGame.sendAttempt({ buffer: toneBuffer(0.6), name: 'Ben' });
  if (!sent.ok) throw new Error(`attempt failed: ${sent.error}`);
  const anaGame = w.ana.open(w.gameId);
  await anaGame.refresh();
  return { ...w, benGame, anaGame };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('starting a game', () => {
  it('creates it, lists it under "Your games", remembers the name and keeps the take playable', async () => {
    const { ana, gameId, take, startView } = await invited();
    expect(startView).toMatchObject({ id: gameId, v: 1, you: 1, phase: 'copy', seat2Open: true });
    expect(ana.store.listGames()).toMatchObject([{ gameId, seat: 1, myName: 'Ana', friendName: null }]);
    expect(ana.store.getSnapshot().name).toBe('Ana');
    expect(ana.store.getGame(gameId)?.pending).toBeUndefined();
    expect(ana.cache.peek(gameId, startView.rounds[0].original)?.buffer).toBe(take);
  });

  it('retries a create whose answer was lost with the same id, token and key', async () => {
    const server = createTestServer();
    const ana = browser(server);
    server.dropNextResponse();
    const lost = await startRemoteGame({ buffer: toneBuffer(1), name: 'Ana' }, ana.deps);
    expect(lost).toMatchObject({ ok: false, error: 'network' });
    expect(ana.store.listGames()).toEqual([]);
    expect(ana.store.getGame(lost.gameId)?.pending).toHaveProperty('create:1');

    const retried = await startRemoteGame({ buffer: toneBuffer(1), name: 'Ana', gameId: lost.gameId }, ana.deps);
    expect(retried).toMatchObject({ ok: true, gameId: lost.gameId, view: { v: 1, you: 1 } });
    expect(ana.store.listGames()).toHaveLength(1);
    expect(ana.store.getGame(lost.gameId)?.pending).toBeUndefined();
    // The server may hold the first upload, so the local take is not assumed to be the stored clip.
    if (retried.ok) expect(ana.cache.peek(lost.gameId, retried.view.rounds[0].original)).toBeUndefined();
  });

  it('refuses a bad take before anything is stored or sent', async () => {
    const server = createTestServer();
    const ana = browser(server);
    const result = await startRemoteGame({ buffer: toneBuffer(0.05) }, ana.deps);
    expect(result).toMatchObject({ ok: false, error: 'bad-clip', detail: 'too-short', status: 0 });
    expect(server.calls).toEqual([]);
    expect(ana.storage.data.size).toBe(0);
  });

  it('forgets the id after a definite refusal', async () => {
    const server = createTestServer();
    const ana = browser(server);
    const refusing: RemoteApi = {
      ...ana.api,
      createGame: async () => ({ ok: false, error: 'rate-limited', status: 429 }),
    };
    const result = await startRemoteGame({ buffer: toneBuffer(1) }, { ...ana.deps, api: refusing });
    expect(result).toMatchObject({ ok: false, error: 'rate-limited' });
    expect(ana.store.getGame(result.gameId)).toBeUndefined();
  });
});

describe('opening a link', () => {
  it('shows the invite and plays sound 1 without storing anything or changing the server', async () => {
    const { server, ben, gameId, startView } = await invited();
    const game = ben.open(gameId);
    expect(game.getState()).toBe(LOADING_STATE);
    const seen: string[] = [];
    game.subscribe(() => seen.push(game.getState().status));

    await game.refresh();
    expect(game.getState()).toMatchObject({
      status: 'ready',
      error: null,
      displaced: false,
      friendName: 'Ana',
      view: { you: null, seat2Open: true, toCopy: 2, round: 1 },
    });
    expect(seen).toEqual(['ready']);

    const clip = await game.loadClip(startView.rounds[0].original);
    expect(clip.ok).toBe(true);
    expect(ben.storage.data.size).toBe(0);
    expect((await server.store.getGame(gameId))?.v).toBe(1);
  });

  it('is gone at once for an id that cannot exist', async () => {
    const server = createTestServer();
    const game = browser(server).open('not-a-game-id');
    expect(game.getState().status).toBe('gone');
    game.start();
    await game.refresh();
    expect(server.calls).toEqual([]);
  });

  it('reports a failed first load as an error and recovers on refresh', async () => {
    const { server, ben, gameId } = await invited();
    const game = ben.open(gameId);
    server.failNextRequest();
    await game.refresh();
    expect(game.getState()).toMatchObject({ status: 'error', error: 'network', view: null });
    await game.refresh();
    expect(game.getState()).toMatchObject({ status: 'ready', error: null });

    // Once a view is loaded, a failed refresh keeps it and only notes the error.
    server.failNextRequest();
    await game.refresh();
    expect(game.getState()).toMatchObject({ status: 'ready', error: 'network', view: { v: 1 } });
  });
});

describe('copying', () => {
  it('claims seat 2, saves the game on the device and reveals the phrase', async () => {
    const { ben, gameId, benGame, anaGame } = await answered();
    const view = benGame.getState().view as GameView;
    expect(view).toMatchObject({ v: 2, you: 2, phase: 'open', seat2Open: false, daysLeft: 2 });
    expect(view.rounds[0].promptText).toBe('purple banana');
    expect(benGame.getState()).toMatchObject({ busy: null, friendName: 'Ana' });
    expect(ben.store.listGames()).toMatchObject([{ gameId, seat: 2, myName: 'Ben', friendName: 'Ana' }]);
    expect(ben.store.getSnapshot().name).toBe('Ben');
    expect(ben.store.getGame(gameId)?.pending).toBeUndefined();
    // His own take is playable without a download.
    expect(ben.cache.peek(gameId, view.rounds[0].attempt as string)).toBeDefined();

    // Ana's next look shows the copy and Ben's name.
    expect(anaGame.getState()).toMatchObject({ friendName: 'Ben', view: { v: 2, you: 1, phase: 'open' } });
    const copy = await anaGame.loadClip(view.rounds[0].attempt as string);
    expect(copy.ok).toBe(true);
  });

  it('retries a copy whose answer was lost with the same token and key, and it counts once', async () => {
    const { server, ben, gameId } = await invited();
    const game = ben.open(gameId);
    await game.refresh();

    server.dropNextResponse();
    const lost = await game.sendAttempt({ buffer: toneBuffer(0.6), name: 'Ben' });
    expect(lost).toMatchObject({ ok: false, error: 'network', status: 0 });
    const kept = ben.store.getGame(gameId);
    expect(kept?.pending).toHaveProperty('attempt:1');
    expect(game.getState().busy).toBeNull();

    const retried = await game.sendAttempt({ buffer: toneBuffer(0.9), name: 'Ben' });
    expect(retried).toMatchObject({ ok: true, seat: 2, view: { v: 2, you: 2, phase: 'open' } });
    expect(ben.store.getGame(gameId)).toMatchObject({ token: kept?.token, seat: 2 });
    expect(ben.store.getGame(gameId)?.pending).toBeUndefined();
    // The server kept the first upload, so the second take is not passed off as the stored clip.
    if (retried.ok) {
      const attempt = retried.view.rounds[0].attempt as string;
      expect(ben.cache.peek(gameId, attempt)).toBeUndefined();
      const fetched = await game.loadClip(attempt);
      expect(fetched.ok && (fetched.clip.buffer as unknown as { fetchedBytes: number }).fetchedBytes).toBe(44 + 0.6 * 24000 * 2);
    }
  });

  it('applies the fresh view from a conflict', async () => {
    const { ana, gameId, anaGame } = await answered();
    // Ana's tab still thinks round 1 is waiting for a copy; her own copy attempt is refused.
    const stale = ana.open(gameId);
    const refused = await stale.sendAttempt({ buffer: toneBuffer(1) });
    expect(refused).toMatchObject({ ok: false, error: 'not-ready' });

    await stale.refresh();
    const again = await stale.sendAttempt({ buffer: toneBuffer(1) });
    expect(again).toMatchObject({ ok: false, error: 'stale', status: 409, view: { v: 2, phase: 'open' } });
    expect(stale.getState().view).toMatchObject({ v: 2, phase: 'open' });
    expect(ana.store.getGame(gameId)?.pending).toBeUndefined();
    expect(anaGame.getState().busy).toBeNull();
  });

  it('refuses a second write while one is running, and a take that is too short', async () => {
    const { ben, gameId } = await invited();
    const game = ben.open(gameId);
    await game.refresh();
    const busyStates: (string | null)[] = [];
    game.subscribe(() => busyStates.push(game.getState().busy));

    const first = game.sendAttempt({ buffer: toneBuffer(0.6) });
    const second = await game.sendAttempt({ buffer: toneBuffer(0.6) });
    expect(second).toEqual({ ok: false, error: 'busy', status: 0 });
    expect(await first).toMatchObject({ ok: true });
    expect(busyStates[0]).toBe('attempt');
    expect(busyStates[busyStates.length - 1]).toBeNull();

    expect(await game.sendOriginal({ buffer: toneBuffer(0.05) })).toMatchObject({
      ok: false,
      error: 'bad-clip',
      detail: 'too-short',
    });
  });
});

describe('serving', () => {
  it('sends the next sound and seeds it; the other player sees it to copy', async () => {
    const { ben, gameId, benGame, anaGame } = await answered();
    const take = toneBuffer(1.2);
    const reversed = toneBuffer(1.2);
    const sent = await benGame.sendOriginal({ buffer: take, reversed, promptText: 'green apple' });
    expect(sent).toMatchObject({ ok: true, seat: 2, view: { v: 3, round: 2, phase: 'copy', toCopy: 1 } });
    if (!sent.ok) return;
    const round2 = sent.view.rounds.find((r) => r.n === 2);
    expect(ben.cache.peek(gameId, round2?.original as string)).toEqual({ buffer: take, reversed });

    await anaGame.refresh();
    const anaRound2 = anaGame.getState().view?.rounds.find((r) => r.n === 2);
    expect(anaGame.getState().view).toMatchObject({ round: 2, toCopy: 1 });
    expect(anaRound2?.promptText).toBeUndefined();
    expect(anaGame.getState().view?.rounds).toHaveLength(2);
  });

  it('when both serve at once, the loser gets served-first and the winning sound to copy', async () => {
    const { ana, gameId, benGame, anaGame } = await answered();
    const [benSent, anaSent] = await Promise.all([
      benGame.sendOriginal({ buffer: toneBuffer(1) }),
      anaGame.sendOriginal({ buffer: toneBuffer(1) }),
    ]);
    const results = [benSent, anaSent];
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const loserGame = benSent.ok ? anaGame : benGame;
    const loser = benSent.ok ? anaSent : benSent;
    expect(loser).toMatchObject({ ok: false, error: 'served-first', view: { round: 2, phase: 'copy' } });
    const state = loserGame.getState();
    expect(state.view).toMatchObject({ round: 2, phase: 'copy', toCopy: state.view?.you });
    if (!anaSent.ok) expect(ana.store.getGame(gameId)?.pending).toBeUndefined();
  });

  it('drops cached clips of a round the view no longer holds', async () => {
    const { ben, ana, gameId, benGame, anaGame } = await answered();
    const round1 = benGame.getState().view?.rounds[0];
    await benGame.loadClip(round1?.original as string);
    expect(ben.cache.peek(gameId, round1?.original as string)).toBeDefined();

    await benGame.sendOriginal({ buffer: toneBuffer(1) });
    expect(ben.cache.peek(gameId, round1?.original as string)).toBeDefined();
    await anaGame.refresh();
    await anaGame.sendAttempt({ buffer: toneBuffer(1) });
    expect(anaGame.getState().view?.rounds.map((r) => r.n)).toEqual([2]);
    expect(ana.cache.peek(gameId, round1?.original as string)).toBeUndefined();

    await benGame.refresh();
    expect(ben.cache.peek(gameId, round1?.original as string)).toBeUndefined();
    expect(ben.cache.peek(gameId, round1?.attempt as string)).toBeUndefined();
  });
});

describe('seats', () => {
  it('moves a seat to a new browser; the old one learns it was displaced and can take it back', async () => {
    const { server, gameId, anaGame } = await answered();
    const laptop = browser(server);
    const laptopGame = laptop.open(gameId);
    await laptopGame.refresh();
    expect(laptopGame.getState()).toMatchObject({ displaced: false, view: { you: null, rounds: [] } });
    expect(laptopGame.getState().view?.names).toEqual({ 1: 'Ana', 2: 'Ben' });

    const moved = await laptopGame.moveSeat(1);
    expect(moved).toMatchObject({ ok: true, seat: 1, view: { you: 1 } });
    expect(laptop.store.listGames()).toMatchObject([{ gameId, seat: 1, friendName: 'Ben' }]);
    expect(laptopGame.getState().view?.rounds).toHaveLength(1);

    await anaGame.refresh();
    expect(anaGame.getState()).toMatchObject({ status: 'ready', displaced: true, friendName: 'Ben', view: { you: null } });

    expect(await anaGame.moveSeat(1)).toMatchObject({ ok: true, seat: 1 });
    expect(anaGame.getState()).toMatchObject({ displaced: false, view: { you: 1 } });
    expect(await anaGame.moveSeat(2)).toMatchObject({ ok: false, error: 'holds-other-seat' });
  });

  it('cannot move a seat nobody has claimed', async () => {
    const { ben, gameId } = await invited();
    const game = ben.open(gameId);
    await game.refresh();
    expect(await game.moveSeat(2)).toMatchObject({ ok: false, error: 'seat-open', status: 409, view: { seat2Open: true } });
  });
});

describe('ending', () => {
  it('deletes the game; both browsers end up gone with the entry removed and clips dropped', async () => {
    const { ana, ben, gameId, benGame, anaGame } = await answered();
    const clipId = benGame.getState().view?.rounds[0].attempt as string;
    expect(ben.cache.peek(gameId, clipId)).toBeDefined();

    expect(await anaGame.endGame()).toEqual({ ok: true });
    expect(anaGame.getState()).toMatchObject({ status: 'gone', view: null, friendName: 'Ben', busy: null });
    expect(ana.store.listGames()).toEqual([]);

    await benGame.refresh();
    expect(benGame.getState()).toMatchObject({ status: 'gone', view: null, friendName: 'Ana' });
    expect(ben.store.getGame(gameId)).toBeUndefined();
    expect(ben.cache.peek(gameId, clipId)).toBeUndefined();
    expect(await benGame.sendOriginal({ buffer: toneBuffer(1) })).toMatchObject({ ok: false, error: 'gone' });
  });

  it('is refused for a browser that holds no seat', async () => {
    const { server, gameId } = await answered();
    const stranger = browser(server);
    const game = stranger.open(gameId);
    await game.refresh();
    expect(await game.endGame()).toMatchObject({ ok: false, error: 'not-a-player' });
    stranger.store.ensureToken(gameId);
    expect(await game.endGame()).toMatchObject({ ok: false, error: 'not-a-player', status: 403 });
    expect(game.getState().status).toBe('ready');
  });
});

describe('keeping the view fresh', () => {
  /** A scripted API so the poll schedule can be read off the calls. */
  function polled() {
    const server = createTestServer();
    const b = browser(server);
    const gameId = newId();
    const calls: { at: number; knownV: number | null }[] = [];
    let v = 1;
    let failing = false;
    const view = (you: Seat | null): GameView => ({
      id: gameId,
      v,
      you,
      phase: 'copy',
      round: 1,
      seat2Open: true,
      names: { 1: 'Ana', 2: null },
      toCopy: 2,
      expiresAt: 0,
      daysLeft: 7,
      rounds: [],
    });
    const api: RemoteApi = {
      ...b.api,
      async getView(_id, options): Promise<ViewResult> {
        const knownV = options?.knownV ?? null;
        calls.push({ at: Date.now(), knownV });
        if (failing) return { ok: false, error: 'network', status: 0 };
        return knownV === v ? { ok: true, unchanged: true } : { ok: true, unchanged: false, view: view(null) };
      },
    };
    const game = createRemoteGameSession(gameId, { ...b.deps, api });
    return {
      game,
      calls,
      tab: b.tab,
      bump: () => {
        v += 1;
      },
      setFailing: (next: boolean) => {
        failing = next;
      },
      gaps: () => calls.slice(1).map((call, i) => call.at - calls[i].at),
    };
  }

  it('loads on start, then polls every 5 s, slowing to 30 s while nothing changes', async () => {
    vi.useFakeTimers();
    const { game, calls, gaps } = polled();
    game.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toEqual([{ at: Date.now(), knownV: null }]);
    expect(game.getState().status).toBe('ready');

    await vi.advanceTimersByTimeAsync(3 * 60_000);
    expect(gaps().slice(0, 7)).toEqual([5000, 7500, 11250, 16875, 25313, 30000, 30000]);
    expect(Math.max(...gaps())).toBe(POLL_MAX_MS);
    expect(calls[1].knownV).toBe(1);
    game.stop();
  });

  it('goes back to 5 s when the game changes', async () => {
    vi.useFakeTimers();
    const { game, calls, gaps, bump } = polled();
    game.start();
    await vi.advanceTimersByTimeAsync(60_000);
    const before = calls.length;
    bump();
    await vi.advanceTimersByTimeAsync(POLL_MAX_MS);
    expect(game.getState().view?.v).toBe(2);
    await vi.advanceTimersByTimeAsync(POLL_MIN_MS);
    const after = gaps().slice(before);
    expect(after[0]).toBe(POLL_MIN_MS);
    game.stop();
  });

  it('stops while hidden and refetches at once on becoming visible, on focus and on reconnect', async () => {
    vi.useFakeTimers();
    const { game, calls, tab } = polled();
    game.start();
    await vi.advanceTimersByTimeAsync(0);
    tab.setVisible(false);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(calls).toHaveLength(1);

    tab.setVisible(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveLength(2);
    // Focus and visibility often fire together: one fetch, not two.
    tab.focus();
    tab.focus();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(POLL_MIN_MS);
    expect(calls).toHaveLength(4);
    game.stop();
  });

  it('stops for good on stop() and survives start, stop, start', async () => {
    vi.useFakeTimers();
    const { game, calls, tab } = polled();
    game.start();
    game.stop();
    game.start();
    game.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveLength(1);
    expect(tab.handlers.size).toBe(1);
    expect(game.getState().status).toBe('ready');
    await vi.advanceTimersByTimeAsync(POLL_MIN_MS);
    expect(calls).toHaveLength(2);

    game.stop();
    expect(tab.handlers.size).toBe(0);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(calls).toHaveLength(2);
  });

  it('backs off while the network is down and keeps trying', async () => {
    vi.useFakeTimers();
    const { game, calls, gaps, setFailing } = polled();
    setFailing(true);
    game.start();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(game.getState()).toMatchObject({ status: 'error', error: 'network' });
    expect(gaps().slice(0, 3)).toEqual([10_000, 20_000, 30_000]);
    setFailing(false);
    await vi.advanceTimersByTimeAsync(POLL_MAX_MS);
    expect(game.getState()).toMatchObject({ status: 'ready', error: null });
    expect(calls.length).toBeGreaterThan(3);
    game.stop();
  });

  it('never lets an older or seatless answer replace a newer one', async () => {
    const { server, ben, gameId } = await invited();
    const held: (() => void)[] = [];
    let delayNext = false;
    const slow: RemoteApi = {
      ...ben.api,
      async getView(id, options) {
        if (delayNext) {
          delayNext = false;
          await new Promise<void>((resolve) => held.push(resolve));
        }
        return ben.api.getView(id, options);
      },
    };
    const game = createRemoteGameSession(gameId, { ...ben.deps, api: slow });
    await game.refresh();
    // A poll sent before this browser had a token reaches the server after its copy was accepted.
    delayNext = true;
    const poll = game.refresh();
    await vi.waitFor(() => expect(held).toHaveLength(1));
    expect(await game.sendAttempt({ buffer: toneBuffer(0.6) })).toMatchObject({ ok: true, view: { v: 2, you: 2 } });
    held.splice(0).forEach((resolve) => resolve());
    await poll;
    expect(server.calls.filter((call) => call.startsWith('GET')).pop()).toBe(`GET /games/${gameId}?v=1`);
    expect(game.getState().view).toMatchObject({ v: 2, you: 2 });
  });
});
