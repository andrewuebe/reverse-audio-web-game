# Remote play, round 1: software engineer

Scope: how to build the owner's loop as the app's first backend, small enough to ship, robust enough to survive real chat apps. I take positions; alternatives are named only where I rejected them. Facts about Next.js come from the installed 16.5.1 docs in `node_modules/next/dist/docs/` (cited inline); hosted-storage numbers were checked on the vendors' pages on 2026-12-18 (sources at the end).

## 1. Positions in one screen

1. **Identity = one stable link + a per-device seat token, and the Player 2 seat is claimed by the first *recording submit*, never by a page load.** Recovery for a lost seat is social: the locked-out person "knocks", the other player lets them back in with one tap.
2. **The server is authoritative and tiny:** one JSON document per game, at most four short WAV clips, all in one Redis with a native 48 h TTL. No cron, no database schema, no blob store in v1.
3. **Polling, not push.** The game is asynchronous over hours; poll only while the tab is visible and the player is waiting.
4. **Upload a 24 kHz 16-bit mono WAV of the forward take only.** The client derives the reversed copy with the existing `reverseBuffer`. Max about 240 KB per clip.
5. **Remote play is a separate route (`/r/...`) and a separate state module (`src/remote/`).** It reuses the audio engine and UI primitives. It does not touch `reducer.ts`, `Phase`, `GameFormat` or the clip store, so Classic and Chain cannot regress through it.
6. **One piece of the owner's loop needs a small fix:** "do not keep clips from finished rounds" must mean "keep the previous round until the next one is answered", otherwise Player 1 never hears the copy of their own sound (section 4.3).
7. **`public/sw.js` must change** (bypass `/api/`, bump `VERSION`); as written it would serve stale game state and cache voice clips on the device.

## 2. Identity without accounts

### 2.1 The scheme

| Where | What |
|---|---|
| URL | `https://<host>/r/<gameId>`. `gameId` is 128 random bits, base64url (22 chars), generated on the server. This one URL is the invite, the bookmark, and the "your turn" link. It never changes for the life of the game. No secrets in the query string or path beyond the id. |
| Device (`localStorage`, key `backwords:remote:v1`) | `{ [gameId]: { seat: 1 \| 2, token, friendName?, createdAt } }`. `token` is 128 random bits issued by the server. Sent as `Authorization: Bearer <token>` on API calls. Not a cookie: no CSRF surface, nothing sent on navigations, and Home can list "your games" from it. |
| Server | Per game: `seats[1].tokenHash`, `seats[2].tokenHash \| null` (SHA-256; compared in constant time), optional display names. The raw token is never stored or logged. |

**Seat 1** is issued in the response to "create game" (the upload of the first recording). **Seat 2 is claimed by the first accepted copycat recording**: while `seats[2]` is empty, anyone holding the link may fetch the state and the round-1 clip and may submit an attempt without a token; the first accepted submit atomically sets `seats[2].tokenHash` and returns the token. From then on every clip and every write needs one of the two tokens.

Why claim-on-submit and not claim-on-open or claim-on-"Join" tap: every bad actor in the brief's list (bots, previews, a webview where the mic does not work, a curious third person) opens the link but does not record. Tying the seat to the first real contribution means none of them can burn it.

Why not "the link is the key" (a secret per seat in the URL, no device token): it makes second devices and cleared storage free, but a forwarded link then gives a third person permanent access to both players' voice clips, and Player 1, who never receives a link, still needs a device token. I would rather have one rule for both seats and a recovery path.

### 2.2 Failure cases

| Case | What happens | Status |
|---|---|---|
| Link-preview / unfurl bots | `GET /r/<id>` returns a static shell with generic Open Graph tags; it does no server-side lookup. Bots that run JS reach `GET` state at most. No `GET` mutates anything, extends the TTL, or claims a seat. | Solved by construction |
| In-app browser (Instagram, Messenger, TikTok, Snapchat webviews; storage separate from Safari/Chrome) | Opening and listening is harmless. If the mic is unavailable there, the existing `requestMic()` result (`unsupported` / `denied`) drives a "Open in your browser" screen with a copy-link button; the seat is still free when they arrive in Safari. If the mic works in the webview they simply play there, and returning through the same chat link lands in the same webview storage. A cheap user-agent check shows a one-line "works best in your browser" hint before the first record. iMessage and WhatsApp open the system browser, so they are the easy case. | Solved for first join; a later switch of browser is the "second device" case |
| Same person, second device or browser (includes Player 1 who created the game in the installed PWA and later taps the link in Safari) | No token there. If seat 2 is still open they see the invite view, which is confusing for Player 1 but harmless unless they record a copy of themselves. If the game is full they see "This game already has two players" with a **Knock** button (2.3). | Accepted, with recovery |
| Cleared storage / private browsing | Same as above: token gone, knock to get back. In a private window this repeats every session. | Accepted, with recovery |
| Link forwarded to a third person | Before seat 2 is claimed: they can hear round 1 and could take the seat by recording first (it is an open invite; the intended friend then knocks, and Player 1 decides). After it is claimed: "game is full", no audio, and a "Start your own" button. | Solved after claim; accepted before |
| Player 1 opens their own invite link | Same browser: token found, they see their own waiting view with "Share again". Other browser: see "second device". Home lists the device's remote games so Player 1 returns through the app, not the chat link. | Solved / accepted |
| Both people act at once | Only one seat holds the turn, so real races are retries, two tabs, and two strangers racing for seat 2. All writes go through one compare-and-set on the game's version (3.3): one wins, the other gets `409` plus the fresh state. | Solved |

### 2.3 Recovery for a lost seat

A tokenless visitor to a full game taps **Knock** (a `POST`, so bots cannot trigger it; rate-limited). The server stores `knock: { tokenHash, at }` and returns the candidate token to the knocker's device. The seated player next sees "Someone is trying to join from a new browser. If that is Ben, let them in", with one button. Accepting moves the other seat's `tokenHash` to the knocker's; the old device is signed out of that game. The two players are already in a chat thread, which is the trust channel. This costs one field, two endpoints and one banner. If we must cut further, the fallback is a manual menu item "Friend locked out? Reopen their seat" with no knock.

Not in v1: a self-serve "move to another device" link. A knock covers it.

## 3. Game state and API

### 3.1 State machine

The copier holds the turn through two phases, then the roles swap. One sitting for a player is: hear the result of my last sound, copy theirs, hear the result, send my next sound.

```
create (seat 1 uploads original, round 1)
        ▼
   ┌─ copy ──(copier uploads attempt; claims seat 2 if open)──► reveal ─┐
   │  turn: copier                                              turn: copier
   └──(copier uploads next original; round+1; sender flips)─────────────┘
any state ──48 h with no recording──► gone (keys expire)
any state ──either seat ends the game──► gone (keys deleted)
```

```ts
type Seat = 1 | 2;
interface RemoteGame {
  id: string; v: number;                      // v increments on every write
  createdAt: number; expiresAt: number;       // epoch ms
  seats: Record<Seat, { tokenHash: string | null; name?: string }>;
  round: number;                              // 1-based
  phase: 'copy' | 'reveal';
  sender: Seat;                               // who recorded this round's original
  rounds: Array<{ n: number; original: string; attempt?: string; promptText?: string }>; // clip ids; length ≤ 2
  lastWrite?: { key: string; v: number };     // idempotency
  knock?: { tokenHash: string; at: number };
}
```

All rules live in a pure module (`src/remote/rules.ts`: `apply(game, action, now) → game | RuleError`), unit-tested with Vitest like `reducer.ts`, and run on the server. The client never decides a transition; it renders what the server returns.

### 3.2 Endpoints (Route Handlers under `src/app/api/remote/`)

| Method and path | Auth | Does |
|---|---|---|
| `POST /games` | none | Body: WAV. Meta (name, prompt text) in a small header. Creates the game. `201 { gameId, token, view }` |
| `GET /games/[id]?v=N` | optional | Caller-specific view: `{ v, you, turn, phase, round, names, seat2Open, clips[], expiresAt, knock? }`. `204` if `v` is unchanged. `404` if unknown or expired. |
| `POST /games/[id]/attempt` | seat token, or none while seat 2 is open | Body: WAV. Headers: round, `Idempotency-Key`. `copy → reveal`. May return a new seat-2 token. |
| `POST /games/[id]/original` | seat token | Body: WAV. `reveal → copy` for round+1. |
| `GET /games/[id]/clips/[clipId]` | seat token, or none for the round-1 original while seat 2 is open | The WAV. `Cache-Control: no-store`. |
| `POST /games/[id]/knock`, `POST /games/[id]/admit` | none / seat token | Recovery (2.3). |
| `DELETE /games/[id]` | seat token | Ends the game and deletes all audio now. |

Next.js notes I relied on:
- `route-handlers.md`: a `route.ts` cannot share a segment with a `page.tsx`, hence `/api/remote/...`; with Cache Components (this repo sets `cacheComponents: true`) `GET` handlers follow the page model and stop prerendering as soon as they read `request.headers` or do network I/O, so ours run per request without any config. Type the context with `RouteContext<'/api/remote/games/[id]'>`; `ctx.params` is a Promise.
- `route-segment-config/index.md` and `runtime.md`: `dynamic`, `revalidate` and `fetchCache` exports are removed under Cache Components, and the `runtime` export must be omitted (Edge is deprecated; Node.js is the default). So: no segment config at all, except optionally `maxDuration`.
- `dynamic-routes.md`: page `params` is a Promise and, under Cache Components without `generateStaticParams`, reading it needs a `<Suspense>` boundary. I avoid that: `src/app/r/[[...id]]/page.tsx` renders a client `<RemoteApp />` that reads the id from `window.location`, so the page stays a static shell. `guides/single-page-applications.md` confirms `history.replaceState` is integrated with the router, which lets the creator go from `/r` (recording, no id yet) to `/r/<id>` without a remount that would drop the in-memory take.
- `guides/backend-for-frontend.md`: uploads through a handler should be size-capped and not parsed as `FormData`; rate-limit counters must live in a shared store, not instance memory. Both followed below.
- `guides/background-jobs.md`: `after()` is best-effort. Clip deletion therefore happens inside the same atomic write as the state change, not in `after()`.

### 3.3 Concurrency and idempotency

Read the game, run `rules.apply`, then write with a **compare-and-set on `v`** (a ten-line Lua script: if the stored version equals the expected one, set the game, set or delete clip keys, refresh every key's TTL; else return conflict). On conflict the handler reloads and re-applies once; if the rule now rejects, the client gets `409` with the current view and re-renders. A submit names its round, so "attempt for round 3" can only ever be accepted once. A retry after a lost response carries the same `Idempotency-Key` and gets the stored result back as `200`.

### 3.4 How clients learn about changes

Polling `GET /games/[id]?v=N`. Fetch on mount, on `visibilitychange` to visible, on `focus` and `online`. While visible **and waiting for the other player**: every 5 s for the first minute, then 15 s, then 30 s. When it is my turn or the tab is hidden: no polling. I rejected push for v1: WebSockets need a third service, SSE keeps a function open per waiting tab, and Web Push needs a permission prompt and, on iOS, an installed PWA. The real notification channel is the chat the link was sent in: after each submit we offer "Tell Ben it's their turn" through the share sheet with the same URL. That is optional, which answers the owner's worry about pasting a new link every round.

### 3.5 The 2-day keep-alive

Every key of a game carries a Redis TTL. Each accepted **recording** (create, attempt, original) resets all of them to 48 h and updates `expiresAt`; reads, knocks and listens do not, matching the owner's rule. Expiry is the datastore's job; there is no sweeper. A visitor to an expired link gets `404` and a screen: "This game ran out. Games end after 2 days without a new recording", with "Start a new one" (prefilled with the friend's name if this device remembers the game) and the local entry is pruned. We keep no tombstones, so "expired" and "never existed" look the same. Live games show "ends in 31 h" from `expiresAt`.

## 4. Audio storage and delivery

### 4.1 Format and size

Today a take is a mono `AudioBuffer` at the device rate (usually 48 kHz), trimmed and peak-normalised, at most 5 s. Upload **16-bit mono WAV at 24 kHz**: resample with an `OfflineAudioContext` (the browser's resampler; `resampleLinear` has no low-pass and would alias on a 2:1 downsample), then the existing `encodeWav`. Worst case 5 s is 240 KB, a typical 2 s phrase about 96 KB. If offline rendering fails, send the native rate; the server accepts 22.05 to 48 kHz.

I rejected uploading the `MediaRecorder` blob (smaller, but iOS records AAC/mp4 and Chrome Opus/webm, and DECISIONS T4 exists precisely to avoid cross-browser decode of those) and rejected adding an Opus/MP3 encoder (a dependency and CPU cost for a saving we do not need at this size).

### 4.2 What the server stores

Only the forward take, once per recording. The receiving client parses the WAV itself (we wrote the 44-byte header, so a pure, tested `decodeWav` is trivial and avoids `decodeAudioData` differences), builds the buffer with `bufferFromSamples`, and derives the reversed copy with `reverseBuffer`. That halves storage and keeps T3 (reversed is precomputed before the Listen button is enabled). A determined copier could fetch the forward original before copying; in an unscored game between friends I accept that.

### 4.3 Retention: the one place the owner's loop needs a fix

If round r's clips are deleted when round r ends, they are gone before the sender has come back to hear them: the copier does "attempt, reveal, record next" in one sitting, and the other player returns hours later to nothing. The reveal is the payoff, so:

**Rule: a game holds at most two rounds, the current one and the one before it. Round r's two clips are deleted in the same write that accepts round r+1's attempt** (by then the player who had not yet heard round r's result has opened the game and been shown it first). Everything else dies with the 48 h TTL or an explicit "end game". Peak is four clips per game, under 1 MB.

### 4.4 Upload limits and validation

Reject before reading if `Content-Length` > 512 KB; enforce the cap again while reading. Then validate: `RIFF/WAVE`, PCM, mono, 16-bit, rate 22 050 to 48 000, data length 0.2 to 5.5 s and consistent with the header. Anything else is `400`/`413`. The server never decodes, transcodes or executes the content. Clip responses set `Content-Type: audio/wav`, `X-Content-Type-Options: nosniff`, `Content-Disposition: attachment`, `Cache-Control: no-store`.

### 4.5 Playback on iOS Safari after an async fetch

The app plays through one shared `AudioContext` unlocked by `unlockAudio()` in a user gesture; once running, starting a buffer source later does not need a new gesture. So: nothing autoplays on load. The landing screen's first button ("Hear it") calls `unlockAudio()`; clips are fetched and decoded as soon as the state arrives, so by the time the player taps Listen the buffer is in memory and starts instantly. The reveal sequence starts from a tap, as Chain's "Gather round" does. A reload (common after hours in a background tab) gives a new suspended context; every entry screen starts with a tap, so that is covered. The existing T5 handling (on-demand mic, `audioSession` switching) applies unchanged. This needs a real-device pass in QA; it is the highest technical risk in the client.

## 5. Stack on Vercel

**Recommendation: Next.js Route Handlers (Node.js runtime) + one Upstash Redis database (Vercel Marketplace), holding both game JSON and clips (base64 strings).** One new dependency, `@upstash/redis` (HTTP client, no connection pool to manage in serverless). Storage sits behind a small `GameStore` interface with an in-memory implementation for unit tests and for `next dev` without credentials, so a later move of clips to object storage is one file.

Rough limits and cost (free tier, as published today): 250 MB data, 500K commands a month, 10 GB bandwidth, 10 MB max request. A live game averages well under 1 MB, so several hundred games can be live at once; a visit costs about 15 to 20 commands plus polls, so on the order of 15K to 20K player visits a month before pay-as-you-go ($0.20 per 100K commands, $0.25 per GB). Vercel side: request bodies are capped at 4.5 MB by default (we send at most 0.5 MB) and Hobby includes 1M function invocations a month. Expected cost at MVP scale: zero. Note for the PM: Vercel's Hobby plan is for non-commercial use.

**Smallest alternative rejected: Vercel Blob only** (game JSON as a blob with ETag conditional writes, clips as private blobs with `ttlDays`). It is one vendor and it does have TTL and conditional writes now, but on Hobby only 2,000 "advanced operations" a month are included, each upload with a TTL costs two, every poll is a billable read, and exceeding a limit locks Blob for 30 days. That is roughly a thousand recordings a month with a cliff at the end. Blob for clips plus Redis for state is the right shape later; it is one more moving part than v1 needs.

**Also rejected: no backend** (put the clip in the URL, or keep sharing a WAV through the share sheet). Five seconds of audio does not fit in a link, and a file has no seats, turns or loop.

## 6. Fit with the existing client

- **New, isolated:** `src/app/r/[[...id]]/page.tsx`, `src/app/api/remote/**`, `src/remote/` (types, `rules.ts`, `api.ts`, `seats.ts` for localStorage, `codec.ts` for resample/encode/decode, `clipCache.ts`, `useRemoteGame.ts`), `src/server/remote/` (store, rate limit, validation), `src/screens/remote/*`.
- **Reused as is:** `@/audio` (`useRecorder`, `usePlayback`, `playSequence`, `unlockAudio`, `requestMic`, `encodeWav`, `reverseBuffer`, `bufferFromSamples`), `components/audio/*`, `components/ui/*`, `RecordStage`, `TakeCard`, `TakeActions`. `?fakemic=1` works on `/r`, so two browser profiles can script a whole game.
- **Not reused:** `useTurnRecorder` and `TurnHeader` call `useGame()`; remote gets its own thin equivalents instead of mounting a `GameProvider`. `reducer.ts`, `types.ts`, `selectors.ts`, `clipStore.ts`, `GameProvider.tsx`, `GameApp.tsx` are **not edited**. A remote game is server-driven with loading, uploading, waiting, full and expired states; forcing that into the synchronous `Phase` machine would add branches to every `Record<Phase, …>` and reopen the T13 regression gate for no gain.
- **Edits to existing files (all small):** `HomeScreen.tsx` (an entry point linking to `/r`, a "your remote games" list, and the privacy line), `ChainShare.tsx` copy if the wording changes, `public/sw.js`, `components/pwa/cacheUrls.ts`, `next.config.ts` headers. Regression gate: every existing test passes unedited.

**Service worker.** Three problems in the current `public/sw.js`:
1. Same-origin `GET`s that are not navigations or static files fall to stale-while-revalidate. `GET /api/remote/games/<id>` would be answered from cache first: stale turns, and a response cached for one token served to another. **Fix: return early for `/api/`.**
2. `STATIC_EXT` includes `wav`, and `CACHE_URLS` caches every resource the page loaded. A clip URL must never match either. **Fix: clip paths have no extension, `selectCacheUrls` and `isCacheableUrl` drop `/api/`.**
3. Navigations are cached per URL and fall back to `/` offline. Each `/r/<id>` would add an entry, and offline it would serve Home's HTML under a remote URL. **Fix: for `/r/` navigations cache and fall back to the single `/r` shell.**
This is a behaviour change, so `VERSION` goes to `v3` (old caches are dropped on activate). API responses also send `Cache-Control: no-store`, which covers the short window before the new worker takes control.

## 7. Abuse, privacy, safety (MVP level)

- **Unguessable:** 128-bit game ids and tokens; `/r/*` is `noindex` with `Referrer-Policy: no-referrer`; ids and tokens are kept out of logs and analytics.
- **Rate limits** (fixed-window counters in the same Redis, keyed by IP and by game): creates 10 per hour per IP, writes 30 per hour per game, state reads 60 per minute per IP, knocks 3 per hour per game. Turn on the host's own rate limiting too if the plan has it.
- **Size caps and strict WAV validation** (4.4). No user content is ever rendered as HTML; names are length-capped plain text.
- **Voice now leaves the device.** Home says "Audio never leaves your phone." and Chain share says "Only leaves your phone if you share." Both stay true for Classic and Chain and must be scoped to them. Remote play needs its own plain statement at the moment of first send, for both players: recordings are uploaded so the friend can hear them, anyone with the link can hear the first one until the friend answers, they are deleted after the following round or after 2 days of quiet, and either player can end the game and delete everything now. A voice recording is personal data; the PM should decide whether that needs more than in-context copy (a short privacy page, an age note).
- **Retention:** at most two rounds, 48 h TTL, explicit delete, no backups we control, `no-store` on clips, nothing written to Cache Storage.
- **Not in v1:** moderation or reporting. Exposure is the same as receiving a voice note from someone who has your number.

## 8. Work packages

| # | Package | Size | Notes |
|---|---|---|---|
| R1 | Contracts and rules: types, `rules.ts`, WAV validate/decode, tests | M | Pure code; unblocks R2 to R4 in parallel |
| R2 | Backend: `GameStore` (Upstash + memory), CAS script, handlers, rate limits | L | Includes provisioning and separate prod/preview databases |
| R3 | Client data layer: API client, seat storage, `useRemoteGame` (polling), codec, clip cache | M | |
| R4 | Screens: record and send, invite landing, listen and copy, reveal matrix, waiting, next sound, full / expired / offline / open-in-browser | L | Needs the designer's spec |
| R5 | Home entry, privacy copy, service worker v3, headers | S | The only package that touches shipped files |
| R6 | Recovery: knock and admit | S | |
| R7 | QA: two-profile scripted game with `?fakemic=1`; real iOS Safari, Android Chrome, Instagram webview; Classic and Chain regression | M | |

**Cut from v1:** push notifications; per-game link previews with the sender's name; device-transfer links; live status on Home's game list (list only); sharing a remote round as a WAV; the listen cap; more than two players or spectators; compressed audio; offline queueing of uploads; moderation.

## 9. Open questions

**For the designer**
1. Names: do we ask each player for one (it makes "Ana sent you a sound" and the knock banner work), or run with "Your friend"?
2. The returning player is shown the result of their last sound before copying the new one. Is that the order you want, and can they skip it?
3. What does the sender see while waiting, and is "Tell them it's their turn" a prompt after every send or only the first?
4. The owner's loop has no verdict. Do you want any reaction on the reveal? Each one is server state; I would rather ship none.
5. Does Player 1 opening the invite view on another browser need a guard ("Is this your own game?"), or is the knock flow enough?

**For the PM**
1. Which Vercel plan is this on, and is the project commercial? That decides whether free tiers are a plan or a risk.
2. Is in-context copy enough for uploading voice, or do we need a privacy page and an age statement before launch?
3. Is 48 h right across a weekend? It is one server constant; the screen copy depends on it.
4. With a backend we can count games created, seats claimed and rounds completed with three Redis counters. Do you want that in v1 as the success metric (`track()` is still a stub)?
5. Is knock-and-admit acceptable as the only recovery, given it needs the other player to be responsive?

## Sources for hosted-service facts

- Vercel Blob pricing and limits: https://vercel.com/docs/vercel-blob/usage-and-pricing and overview: https://vercel.com/docs/vercel-blob
- Upstash Redis pricing and limits: https://upstash.com/pricing/redis and https://upstash.com/docs/redis/overall/pricing
- Vercel Functions limits: https://vercel.com/docs/functions/limitations and usage: https://vercel.com/docs/functions/usage-and-pricing
