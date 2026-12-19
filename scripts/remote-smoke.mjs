// Plays one scripted remote play game through the real API (22 checks) and deletes it afterwards.
// Usage: node scripts/remote-smoke.mjs https://host [--expiry <seconds>]   (see docs/remote-play/SETUP.md)
//
// --expiry <seconds> is for a preview deployment that has REMOTE_TTL_OVERRIDE_SEC set to the same
// number. After the scripted game it creates one more game, waits that long plus a margin, and
// checks the game and its clip both answer 404 (5 more checks).
import { randomBytes } from 'node:crypto';
const USAGE = 'Usage: node scripts/remote-smoke.mjs https://host [--expiry <seconds>]';
const args = process.argv.slice(2);
let EXPIRY = null;
const flag = args.indexOf('--expiry');
if (flag !== -1) {
  const value = args[flag + 1] ?? '';
  EXPIRY = /^[1-9]\d{0,5}$/.test(value) ? Number(value) : NaN;
  args.splice(flag, 2);
}
if (args.length !== 1 || args[0].startsWith('--') || Number.isNaN(EXPIRY)) { console.error(USAGE); process.exit(2); }
const BASE = args[0].replace(/\/+$/, '') + '/api/remote';
// With the override set, "days left" after the first copy follows the short lifetime, not 48 hours.
const PLAY_DAYS = EXPIRY === null ? 2 : Math.min(2, Math.max(1, Math.ceil(EXPIRY / 86400)));
const EXPIRY_MARGIN_SEC = 5;
const id = () => randomBytes(16).toString('base64url');
function wav(sec = 1, rate = 24000) {
  const n = Math.round(sec * rate), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 15) * 9000), 44 + i * 2);
  return b;
}
async function call(method, path, { token, key, round, game, name, body, json } = {}) {
  const headers = {};
  if (token) headers['x-bw-token'] = token;
  if (key) headers['x-bw-key'] = key;
  if (round) headers['x-bw-round'] = String(round);
  if (game) headers['x-bw-game'] = game;
  if (name) headers['x-bw-name'] = encodeURIComponent(name);
  if (json) headers['content-type'] = 'application/json';
  const res = await fetch(BASE + path, { method, headers, body: json ? JSON.stringify(json) : body });
  const type = res.headers.get('content-type') ?? '';
  const data = type.includes('json') ? await res.json() : (await res.arrayBuffer()).byteLength;
  return { status: res.status, cache: res.headers.get('cache-control'), type, data, date: Date.parse(res.headers.get('date') ?? '') || Date.now() };
}
let fails = 0;
const check = (label, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fails++; console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };

const G = id(), ANA = id(), BEN = id(), CAT = id();
let r = await call('POST', '/games', { game: G, token: ANA, key: id(), name: 'Ána', body: wav() });
check('create', [r.status, r.data.view?.you, r.data.view?.names[1], r.cache], [201, 1, 'Ána', 'no-store']);
const o1 = r.data.view.rounds[0].original;
r = await call('GET', `/games/${G}`);
check('visitor view', [r.status, r.data.view.you, r.data.view.seat2Open, r.data.view.v], [200, null, true, 1]);
r = await call('GET', `/games/${G}?v=1`, { token: ANA });
check('204 unchanged', r.status, 204);
r = await call('GET', `/games/${G}/clips/${o1}`);
check('visitor hears sound 1', [r.status, r.type, r.data, r.cache], [200, 'audio/wav', wav().length, 'no-store']);
r = await call('POST', `/games/${G}/attempt`, { token: ANA, key: id(), round: 1, body: wav() });
check('own sound refused', [r.status, r.data.error], [409, 'own-sound']);
const benKey = id();
r = await call('POST', `/games/${G}/attempt`, { token: BEN, key: benKey, round: 1, name: 'Ben', body: wav(0.5) });
check('copy claims seat 2', [r.status, r.data.seat, r.data.view.phase, r.data.view.daysLeft], [200, 2, 'open', PLAY_DAYS]);
r = await call('POST', `/games/${G}/attempt`, { token: BEN, key: benKey, round: 1, body: wav(0.5) });
check('retry is a duplicate', [r.status, r.data.view.v], [200, 2]);
r = await call('GET', `/games/${G}/clips/${o1}`);
check('stranger cannot hear now', r.status, 404);
r = await call('GET', `/games/${G}`, { token: CAT });
check('stranger sees names only', [r.data.view.you, r.data.view.rounds.length, r.data.view.names], [null, 0, { 1: 'Ána', 2: 'Ben' }]);
const both = await Promise.all([
  call('POST', `/games/${G}/original`, { token: BEN, key: id(), round: 2, body: wav() }),
  call('POST', `/games/${G}/original`, { token: ANA, key: id(), round: 2, body: wav() }),
]);
check('both serve at once: one wins', both.map((x) => x.status).sort(), [200, 409]);
const loser = both.find((x) => x.status === 409);
check('loser told served-first with fresh view', [loser.data.error, loser.data.view.round, loser.data.view.phase], ['served-first', 2, 'copy']);
const copier = loser.data.view.you === 1 ? ANA : BEN;
r = await call('POST', `/games/${G}/attempt`, { token: copier, key: id(), round: 2, body: wav() });
check('round 2 copy drops round 1', [r.status, r.data.view.rounds.map((x) => x.n)], [200, [2]]);
r = await call('GET', `/games/${G}/clips/${o1}`, { token: ANA });
check('round 1 audio is gone', r.status, 404);
const SAFARI = id();
r = await call('POST', `/games/${G}/seat`, { token: SAFARI, json: { seat: 2 } });
check('seat move', [r.status, r.data.view.you], [200, 2]);
r = await call('GET', `/games/${G}`, { token: BEN });
check('old browser is now a stranger', r.data.view.you, null);
r = await call('POST', '/games', { game: id(), token: ANA, key: id(), body: Buffer.from('<html>') });
check('junk upload refused', [r.status, r.data.error], [400, 'bad-clip']);
r = await call('POST', '/games', { game: id(), token: ANA, key: id(), body: Buffer.alloc(700 * 1024) });
check('oversized upload refused', [r.status, r.data.error], [413, 'too-large']);
r = await call('POST', '/events', { json: { e: 'mic_blocked' } });
check('allowed event', r.status, 200);
r = await call('POST', '/events', { json: { e: 'other' } });
check('unknown event refused', r.status, 400);
r = await call('DELETE', `/games/${G}`, { token: CAT });
check('stranger cannot delete', r.status, 403);
r = await call('DELETE', `/games/${G}`, { token: ANA });
check('player deletes', r.status, 200);
r = await call('GET', `/games/${G}`, { token: ANA });
check('gone after delete', [r.status, r.data.error], [404, 'gone']);

if (EXPIRY !== null) {
  // One more game, left alone until its lifetime runs out. Nothing deletes it: only the database's own expiry can.
  const X = id(), DEE = id();
  r = await call('POST', '/games', { game: X, token: DEE, key: id(), body: wav() });
  check('expiry: create', r.status, 201);
  const clip = r.data.view?.rounds[0].original;
  // Time left as the server sees it, so a wrong clock on this machine does not matter.
  const leftSec = r.status === 201 ? (r.data.view.expiresAt - r.date) / 1000 : NaN;
  const overrideActive = leftSec > 0 && leftSec <= EXPIRY + 2;
  check(`expiry: game is set to last ${EXPIRY} s`, overrideActive, true);
  if (!overrideActive) {
    console.log(`     The server gave this game about ${Math.round(leftSec)} s. REMOTE_TTL_OVERRIDE_SEC is not ${EXPIRY} on this deployment`);
    console.log('     (not set, not redeployed since it was set, or this is production, where it is ignored). Not waiting.');
    if (r.status === 201) await call('DELETE', `/games/${X}`, { token: DEE });
  } else {
    r = await call('GET', `/games/${X}/clips/${clip}`, { token: DEE });
    check('expiry: clip plays before expiry', [r.status, r.type], [200, 'audio/wav']);
    const waitSec = Math.ceil(leftSec) + EXPIRY_MARGIN_SEC;
    console.log(`     waiting ${waitSec} s for the game to expire...`);
    await new Promise((resolve) => setTimeout(resolve, waitSec * 1000));
    r = await call('GET', `/games/${X}`, { token: DEE });
    check('expiry: game is gone', [r.status, r.data.error], [404, 'gone']);
    r = await call('GET', `/games/${X}/clips/${clip}`, { token: DEE });
    check('expiry: clip is gone', [r.status, r.data.error], [404, 'gone']);
  }
}
console.log(fails === 0 ? 'ALL PASSED' : `${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
