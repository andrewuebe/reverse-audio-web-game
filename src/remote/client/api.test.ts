import { describe, expect, it } from 'vitest';
import { validateWav } from '../wav';
import { createRemoteApi, isAmbiguousFailure, type FetchLike, type RemoteApi, type WriteResult } from './api';
import { newId } from './ids';
import { TEST_BASE_URL, createTestServer, toneWav } from './testServer';

function world() {
  const server = createTestServer();
  const api = createRemoteApi({ fetch: server.fetch, baseUrl: TEST_BASE_URL });
  return { server, api };
}

function viewOf(result: WriteResult) {
  if (!result.ok) throw new Error(`expected success, got ${result.status} ${result.error}`);
  return result.view;
}

async function started(api: RemoteApi) {
  const gameId = newId();
  const ana = newId();
  const created = await api.createGame({ gameId, token: ana, key: newId(), wav: toneWav(), name: 'Ána', promptText: 'purple banana' });
  return { gameId, ana, view: viewOf(created) };
}

function stub(respond: (url: string, init?: RequestInit) => Response | Promise<Response>): RemoteApi {
  const fetch: FetchLike = async (url, init) => respond(url, init);
  return createRemoteApi({ fetch, baseUrl: TEST_BASE_URL });
}

describe('against the real route handlers', () => {
  it('plays a whole game: create, listen, copy, serve at once, move a seat, end', async () => {
    const { api } = world();
    const { gameId, ana, view } = await started(api);
    expect(view).toMatchObject({ id: gameId, v: 1, you: 1, phase: 'copy', seat2Open: true, daysLeft: 7 });
    expect(view.names[1]).toBe('Ána');
    expect(view.rounds[0].promptText).toBe('purple banana');
    const sound1 = view.rounds[0].original;

    // A visitor with no token sees the invite and can hear sound 1.
    const visitor = await api.getView(gameId);
    expect(visitor).toMatchObject({ ok: true, unchanged: false, view: { you: null, seat2Open: true } });
    if (visitor.ok && !visitor.unchanged) expect(visitor.view.rounds[0].promptText).toBeUndefined();
    const heard = await api.fetchClip(gameId, sound1);
    expect(heard.ok && validateWav(heard.bytes).ok).toBe(true);
    if (heard.ok) expect(heard.bytes).toEqual(toneWav());

    expect(await api.getView(gameId, { token: ana, knownV: 1 })).toEqual({ ok: true, unchanged: true });
    expect(await api.getView(gameId, { token: ana, knownV: 0 })).toMatchObject({ ok: true, unchanged: false });

    // A player cannot copy their own sound; the conflict carries a fresh view.
    const own = await api.submitAttempt({ gameId, token: ana, key: newId(), round: 1, wav: toneWav() });
    expect(own).toMatchObject({ ok: false, error: 'own-sound', status: 409, view: { v: 1, you: 1 } });

    const ben = newId();
    const benKey = newId();
    const copy = await api.submitAttempt({ gameId, token: ben, key: benKey, round: 1, wav: toneWav(0.5), name: 'Ben' });
    expect(copy).toMatchObject({ ok: true, seat: 2, view: { v: 2, you: 2, phase: 'open', seat2Open: false, daysLeft: 2 } });
    expect(viewOf(copy).rounds[0].promptText).toBe('purple banana');

    // The same request again (its answer was lost) is recognised and changes nothing.
    const again = await api.submitAttempt({ gameId, token: ben, key: benKey, round: 1, wav: toneWav(0.5) });
    expect(again).toMatchObject({ ok: true, seat: 2, view: { v: 2 } });

    // A stranger now sees only the names and cannot hear anything.
    const stranger = await api.getView(gameId, { token: newId() });
    expect(stranger).toMatchObject({ ok: true, view: { you: null, rounds: [], names: { 1: 'Ána', 2: 'Ben' } } });
    expect(await api.fetchClip(gameId, sound1)).toMatchObject({ ok: false, error: 'gone', status: 404 });

    // Both serve at once: one wins, the other is told with the new state.
    const both = await Promise.all([
      api.submitOriginal({ gameId, token: ben, key: newId(), round: 2, wav: toneWav() }),
      api.submitOriginal({ gameId, token: ana, key: newId(), round: 2, wav: toneWav(), promptText: 'second idea' }),
    ]);
    const loser = both.find((r) => !r.ok);
    expect(both.filter((r) => r.ok)).toHaveLength(1);
    expect(loser).toMatchObject({ ok: false, error: 'served-first', status: 409, view: { round: 2, phase: 'copy' } });

    // Seat 2 moves to a new browser; the old one becomes a stranger.
    const safari = newId();
    expect(await api.moveSeat(gameId, 2, safari)).toMatchObject({ ok: true, seat: 2, view: { you: 2 } });
    expect(await api.getView(gameId, { token: ben })).toMatchObject({ ok: true, view: { you: null } });
    expect(await api.moveSeat(gameId, 1, safari)).toMatchObject({ ok: false, error: 'holds-other-seat', status: 409 });

    expect(await api.deleteGame(gameId, newId())).toMatchObject({ ok: false, error: 'not-a-player', status: 403 });
    expect(await api.deleteGame(gameId, ana)).toEqual({ ok: true });
    expect(await api.getView(gameId, { token: ana })).toMatchObject({ ok: false, error: 'gone', status: 404 });
    expect(await api.deleteGame(gameId, ana)).toMatchObject({ ok: false, error: 'gone' });
  });

  it('recognises a retried create and refuses a taken id', async () => {
    const { api } = world();
    const gameId = newId();
    const token = newId();
    const key = newId();
    expect(await api.createGame({ gameId, token, key, wav: toneWav() })).toMatchObject({ ok: true, seat: 1 });
    expect(await api.createGame({ gameId, token, key, wav: toneWav() })).toMatchObject({ ok: true, seat: 1, view: { v: 1 } });
    expect(await api.createGame({ gameId, token: newId(), key: newId(), wav: toneWav() })).toMatchObject({
      ok: false,
      error: 'id-taken',
      status: 409,
    });
  });

  it('reports refused uploads and bad requests by code', async () => {
    const { api } = world();
    const junk = new TextEncoder().encode('<html>');
    expect(await api.createGame({ gameId: newId(), token: newId(), key: newId(), wav: junk })).toMatchObject({
      ok: false,
      error: 'bad-clip',
      status: 400,
      detail: 'not-wav',
    });
    expect(
      await api.createGame({ gameId: newId(), token: newId(), key: newId(), wav: new Uint8Array(700 * 1024) }),
    ).toMatchObject({ ok: false, error: 'too-large', status: 413 });
    expect(await api.createGame({ gameId: 'short', token: newId(), key: newId(), wav: toneWav() })).toMatchObject({
      ok: false,
      error: 'bad-request',
      status: 400,
    });
    expect(await api.getView('nope')).toMatchObject({ ok: false, error: 'gone' });
  });

  it('accepts a WAV given as an ArrayBuffer or as a view on a larger buffer', async () => {
    const { api } = world();
    const wav = toneWav();
    const padded = new Uint8Array(wav.byteLength + 64);
    padded.set(wav, 32);
    const view = padded.subarray(32, 32 + wav.byteLength);
    expect(await api.createGame({ gameId: newId(), token: newId(), key: newId(), wav: view })).toMatchObject({ ok: true });
    const copy = new Uint8Array(wav.byteLength);
    copy.set(wav);
    expect(await api.createGame({ gameId: newId(), token: newId(), key: newId(), wav: copy.buffer })).toMatchObject({ ok: true });
  });

  it('records allowed events only', async () => {
    const { api, server } = world();
    expect(await api.recordEvent('mic_blocked')).toEqual({ ok: true });
    expect(await api.recordEvent('other' as 'mic_blocked')).toMatchObject({ ok: false, error: 'bad-request' });
    expect(server.calls).toEqual(['POST /events', 'POST /events']);
  });
});

describe('the request', () => {
  it('sends metadata in x-bw headers with the name and prompt URI-encoded, and never caches', async () => {
    const seen: { url: string; init?: RequestInit }[] = [];
    const api = stub((url, init) => {
      seen.push({ url, init });
      return Response.json({ error: 'unavailable' }, { status: 503 });
    });
    await api.submitOriginal({ gameId: 'G', token: 'T', key: 'K', round: 4, wav: toneWav(), name: 'Zoë ☺', promptText: 'crème brûlée' });
    await api.getView('G', { token: 'T', knownV: 7 });
    await api.moveSeat('G', 2, 'T');

    const [write, read, seat] = seen;
    expect(write.url).toBe(`${TEST_BASE_URL}/games/G/original`);
    expect(write.init).toMatchObject({ method: 'POST', cache: 'no-store' });
    expect(write.init?.headers).toEqual({
      'x-bw-token': 'T',
      'x-bw-key': 'K',
      'x-bw-round': '4',
      'x-bw-name': encodeURIComponent('Zoë ☺'),
      'x-bw-prompt': encodeURIComponent('crème brûlée'),
      'content-type': 'audio/wav',
    });
    expect((write.init?.body as ArrayBuffer).byteLength).toBe(toneWav().byteLength);
    expect(read.url).toBe(`${TEST_BASE_URL}/games/G?v=7`);
    expect(read.init?.headers).toEqual({ 'x-bw-token': 'T' });
    expect(seat.init?.body).toBe('{"seat":2}');
  });
});

describe('failures that are not the server speaking', () => {
  it('a rejected fetch is `network`', async () => {
    const api = createRemoteApi({ fetch: () => Promise.reject(new TypeError('offline')), baseUrl: TEST_BASE_URL });
    expect(await api.getView('G')).toEqual({ ok: false, error: 'network', status: 0 });
    expect(await api.fetchClip('G', 'C')).toEqual({ ok: false, error: 'network', status: 0 });
    expect(await api.deleteGame('G', 'T')).toEqual({ ok: false, error: 'network', status: 0 });
  });

  it('a request over the time limit is aborted and reported as `network`', async () => {
    const hanging: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    const api = createRemoteApi({ fetch: hanging, baseUrl: TEST_BASE_URL, timeoutMs: 10 });
    expect(await api.getView('G')).toEqual({ ok: false, error: 'network', status: 0 });
  });

  it('an unreadable response is `bad-response` with its status', async () => {
    const html = stub(() => new Response('<html>oops</html>', { status: 500, headers: { 'content-type': 'text/html' } }));
    expect(await html.getView('G')).toEqual({ ok: false, error: 'bad-response', status: 500 });
    const odd = stub(() => Response.json({ error: 'brand-new-code' }, { status: 418 }));
    expect(await odd.createGame({ gameId: 'G', token: 'T', key: 'K', wav: toneWav() })).toEqual({
      ok: false,
      error: 'bad-response',
      status: 418,
    });
    const shapeless = stub(() => Response.json({ view: { nope: true } }));
    expect(await shapeless.getView('G')).toEqual({ ok: false, error: 'bad-response', status: 200 });
    const notAudio = stub(() => Response.json({ ok: true }));
    expect(await notAudio.fetchClip('G', 'C')).toEqual({ ok: false, error: 'bad-response', status: 200 });
  });

  it('the server being unconfigured or down is `unavailable`', async () => {
    const api = stub(() => Response.json({ error: 'unavailable', detail: 'not-configured' }, { status: 503 }));
    expect(await api.getView('G')).toEqual({ ok: false, error: 'unavailable', status: 503, detail: 'not-configured' });
  });

  it('knows which failures leave the outcome of a write unknown', () => {
    expect(['network', 'unavailable', 'bad-response'].map((e) => isAmbiguousFailure(e as 'network'))).toEqual([true, true, true]);
    expect(isAmbiguousFailure('stale')).toBe(false);
    expect(isAmbiguousFailure('rate-limited')).toBe(false);
  });
});
