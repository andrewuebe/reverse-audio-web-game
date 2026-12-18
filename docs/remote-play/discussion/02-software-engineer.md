# Remote play, round 2: software engineer

Read: both round 1 papers and the facilitator notes. Sizes are agent-days. Nothing here was built or run; items marked "verify" need the R0 spike or a real build.

## 1. Conflicts

| # | Final position | Concede / hold | True cost of the option I did not prefer | Engaging the other arguments |
|---|---|---|---|---|
| C1 Typed guess | In, if the PM agrees; first thing cut. | Concede on cost. | One optional field `guess` (plain text, 60 chars max) on the round, one endpoint `POST …/guess` (copier seat only, set once, does not extend the TTL), one rule, no new race (same compare-and-set). About 0.25 day with the screen. It is user-written text, so it joins the deletion and privacy lists. | My round 1 objection was "more server state". The designer's point that the recorder's payoff is otherwise only "my friend sounded silly" is a product argument I cannot beat with a 0.25-day cost. "Guess before hearing the original" is enforced by the client only. |
| C2 TTL | Two server constants: `INVITE_TTL` (until the first copy lands) and `PLAY_TTL` = 48 h. I would set the invite to 7 days. Show `expiresAt` as coarse text ("keeps for 2 more days"), no ticking timer. | Concede to the designer. | One extra constant and one `if` at create. The real cost is privacy: an unanswered first clip stays listenable by link for up to 7 days, and the copy must say so. | The PM's Safari finding cuts the other way from how I first read it: Player 1's token can vanish within that week. That is acceptable only because seat recovery is now self-serve (C4). Keep the invite at 7 days or under. |
| C3 Stalled game | **Either seat may serve while no sound is in play.** State machine in section 3. | Concede; my round 1 machine was wrong. | Zero fields, zero endpoints. One rule relaxed (in phase `open` the actor need not be the last copier; the actor becomes the sender). One race: both serve at once; the compare-and-set accepts the first, the second gets `409 served-first` and its client keeps the take in memory for the next opening. About 0.25 day, mostly the client message. | The designer asked "only if cheap": it is. The PM is right that a game with no ball in play is the likeliest death. Deletion safety holds because the client always shows a pending reveal before offering serve, and the server rejects an original while a sound is in play. Both players poll while visible in `open`. |
| C4 Seat recovery | **Drop knock-and-admit. The link holds both seats; the device token only remembers which one is yours.** A tokenless visitor to a claimed game sees "This game is between Ana and Ben. Start your own" plus a small "That's me, on a new browser", then picks a seat. The server rotates that seat's token; the old device is told "continued on another browser" and can take it back the same way. Limited to 3 moves per seat per day. | Concede to the PM, hold the token. | Knock-and-admit: one field, two endpoints, a banner, about 0.6 day, and a deadlock when the locked-out player holds the turn and the other has no reason to open the game. Cutting recovery entirely: zero cost, but an in-app-browser-to-Safari switch ends the game, which fails the PM's must-have 8. Seat move: one endpoint, no fields, about 0.4 day. | The PM's threat model (a friend, five seconds of gibberish) is right, and the PM's own privacy line already says "anyone with the link can listen". What I give up: a deliberate third person can sit in a seat. They must tap through a screen naming the two players, the displaced player is told, and either player can delete the game. I hold the token because without it every visit would need the picker and two tabs could not be told apart. **Guard for Player 1 on a second browser while seat 2 is open:** the invite view names the sender and carries "Sent this yourself? Continue your game", which is the same seat-move call for seat 1. If Player 1 still records a copy of their own sound, the friend recovers seat 2 through the same picker; the game is not broken. This answers the designer's "no recovery screen" with one small picker and no waiting. |
| C5 Name in preview | Possible, text only, no state change. In v1 if a name was given; generic title otherwise. | Concede. | `generateMetadata` on `/r/[[...id]]` reads `params` and does one Redis `GET` for the sender's name. Under Cache Components that is runtime data in an otherwise prerenderable page, which is a build error unless the page adds the documented dynamic marker (`<Suspense fallback={null}>` around a component that awaits `connection()`); the body stays a static shell and metadata resolves per request (`generate-metadata.md`, "With Cache Components"; `messages/blocking-prerender-metadata-runtime.md`). For bots that cannot run JS, Next.js blocks the response until metadata is in `<head>`; the built-in list covers `facebookexternalhit`, `Twitterbot`, `WhatsApp`, `Slackbot`, `Discordbot` (`htmlLimitedBots.md`; list read from `shared/lib/router/utils/html-bots.js`). Cost: about 0.25 day, one function call and one Redis read per page open or unfurl, rate-limited, generic fallback on any miss. Verify with a real build and a real unfurl in iMessage and WhatsApp; Telegram's fetcher is not on the list. | A3 holds: it is a read. The PM's "nothing beyond a generic title" is a privacy stance, and the cost there is that chat apps keep the card after we delete the game. It is the sender's own first name in their own thread, so I side with the designer, but it is the PM's call. No dynamic image. |
| C6 Status and count | No engineering objection to either. | n/a | "They've listened": one timestamp `heardAt`, set once by the first Play tap through the events endpoint (C9), tokenless allowed, no TTL extension. Volley count is `round`, already stored. | Designer and PM decide. A `POST` on a tap keeps A3. |
| C7 Forward original | **The UI never offers it; the server does not withhold it.** | Hold. | Server-reversed delivery: about 0.25 day, a permanent orientation branch on both sides, and no protection, because reversing PCM is its own inverse; whoever holds either file holds both. | The designer's stated goal is "no accidental spoiler on the honest path", which a view-model test guarantees: a copier's view of a round without an attempt exposes only the reversed control. One thing the server **can** withhold and will: `promptText` is stripped from the copier's view until their copy is in. |
| C8 Your games | Name, whose turn, time left, fetched once when Home mounts for the 5 most recent games; no polling on Home; expired entries pruned. | Concede to the PM. | About 0.25 day and up to 5 state reads per Home open for devices that have games. Must be non-blocking and silent on failure so Classic and Chain stay offline-clean. | The PM is right that the list is the only way back for Player 1, and a list without "your turn" does not do that job. |
| C9 Metrics | Server-derived counters for everything the server sees, plus one allowlisted client event endpoint. Section 3. | Concede that three counters were too few; hold the shape. | A general analytics SDK or free-form events: new dependency, payloads we cannot bound, and it would touch Classic and Chain. | The PM's two questions ("do people reply, do they serve back") are answered by server events alone. Client events add reveal viewed, nudge shared, mic blocked. "Seat claimed on first tap" becomes "listened"; the seat is claimed by the first copy. Expiry cannot be counted without a sweeper, so I record a reply-time histogram instead, which is what the TTL decision needs. |
| C11 Scope | One list in section 3; the PM's R0 spike is the gate. | Concede the spike and the privacy page; hold the two large packages. | n/a | The spike tests my biggest risks (iOS playback after fetch, mic in webviews) for half a day. |
| C12 Hosting | Upstash Redis for state and clips; no compressed audio in v1. | Hold. | Below. | Below. |

**C12, compressed audio.** Not in v1. The only free compressed source is the raw `MediaRecorder` blob (AAC on iOS, Opus on Chrome), which reopens the cross-browser decode problem T4 was written to avoid; an encoder library is a dependency. And size is not the binding limit. At about 6 recordings per game of roughly 100 KB (2 s at 24 kHz), 1,000 games a month is about 0.6 GB uploaded, 1.6 GB downloaded, around 50 MB live at once, and 150K to 300K Redis commands. All of that is inside the free tier (250 MB, 10 GB, 500K commands); on pay-as-you-go it is under one dollar per 1,000 games, and commands, not bytes, are what run out first. If R0 shows both cross-decodes work, compression is a v1.1 change inside `codec.ts`.

**C12, proving deletion.** Mechanism: every key carries a Redis TTL, clip keys are only ever written or deleted inside the same atomic script as the game document, and there is no sweeper to fail. Proof in QA: (1) unit tests assert the exact key set after every transition (never more than four clips); (2) a scripted three-round game with `?fakemic=1` against the preview database, with a TTL override that is honoured only outside production, lists the game's keys after each step, then waits out the TTL and asserts zero keys and `404` on a saved clip URL; (3) the same after "Delete this game"; (4) a standing invariant check: scan for any `rp:` key without a TTL, expect none; (5) the browser's Cache Storage holds no `/api/` entry. Limits to state honestly: the datastore's own backup setting must be off or its retention disclosed (verify on the chosen plan), "Save this clip" is the player's own copy, and chat apps keep preview cards.

## 2. Answers to questions addressed to me

**Designer**
1. Yes: the first device to send a copy becomes Player 2; nothing is committed on open or listen. After cleared storage or a device switch the player sees the "between Ana and Ben" page and continues through "That's me".
2. No seat in the URL. If the address bar held it, copying the address bar would hand over the seat, and no Share button prevents that. The URL stays neutral; a tab that lost its storage recovers through the picker.
3. No (C7). The phrase text is withheld; the audio cannot meaningfully be.
4. Yes to light polling while visible. "They've listened" costs one timestamp and one `POST` on the Play tap.
5. Yes, text only (C5).
6. Cheap, and adopted (C3).
7. Partly. A missing `mediaDevices` API and a stored "denied" are known before any hold, and we show "Open in your browser" right after the first listen. Where the API exists but fails on use, we learn on the first hold. A user-agent check for known webviews adds a hint only. R0 tells us which apps fall where.

Also from the designer's paper: "Hear what they'll get", "Save this clip" (the existing four-part WAV), "Your turn" in the tab title, and "never swap the screen under someone recording" are all client-only and in. I withdraw my round 1 cut of the WAV export. A 6-character link id is not acceptable now that the link is the capability: 128 bits, 22 characters, hidden behind the preview card anyway. Player 2's name, asked after the reveal, rides as optional metadata on their next write; no extra endpoint.

**PM**
1. C4. The cost of "link holds the seat" is that a forwarded link is a key; the copy must say so.
2. C12. WAV at 24 kHz; under one dollar per 1,000 games, zero on the free tier.
3. C12. Datastore TTL, not a job; provable.
4. Yes. Counters are keyed by day and event name only. IPs are used transiently for rate-limit keys that expire within the hour; the privacy page should say that.
5. Yes, it interferes as written; the fixes in my round 1 section 6 stand (bypass `/api/`, single `/r` shell, `VERSION` v3). Classic and Chain stay offline.

## 3. Revised technical section

### State machine

```
create: seat 1 uploads round 1 ───────────────► copy   (sound in play; turn = the seat that did not send it)
copy  ── copier uploads attempt (claims seat 2 if open; deletes round n-1) ──► open
open  ── either seat uploads an original (round n+1; that seat is the sender) ──► copy
any   ── TTL runs out, or either seat deletes ──► gone
```

### Data model

```ts
type Seat = 1 | 2;
interface Round {
  n: number; sender: Seat;
  original: string; sentAt: number;            // clip id, epoch ms
  attempt?: string; attemptAt?: number;
  heardAt?: number;                            // first Play tap by the copier side (if C6 is in)
  guess?: string;                              // if C1 is in
  promptText?: string;                         // hidden from the copier until attempt exists
}
interface RemoteGame {
  id: string; v: number; createdAt: number; expiresAt: number;
  seats: Record<Seat, { tokenHash: string | null; name?: string }>;
  round: number;                               // latest round number, shown as "Sound 7" if wanted
  phase: 'copy' | 'open';
  rounds: Round[];                             // at most 2, newest last
  lastWrite?: { key: string; v: number };      // idempotency
}
```

Redis keys: `rp:g:<id>` (game JSON), `rp:c:<id>:<clipId>` (WAV, base64), `rp:rl:…` (rate limits), `rp:m:<yyyy-mm-dd>` (counter hash, kept 90 days). Device: `backwords:remote:v1` → `{ [gameId]: { seat, token, friendName?, createdAt } }`.

### Endpoints (`/api/remote`)

| Method and path | Auth | Effect | Extends TTL |
|---|---|---|---|
| `POST /games` | none | Body WAV, meta header (name, prompt). Creates round 1. Returns `gameId`, seat-1 token, view. | sets `INVITE_TTL` |
| `GET /games/[id]?v=N` | optional | Caller's view; `204` if unchanged; `404` if gone. | no |
| `POST /games/[id]/attempt` | token, or none while seat 2 is open | Body WAV; round and idempotency key in headers. `copy → open`. Deletes the older round. May return the seat-2 token. | `PLAY_TTL` |
| `POST /games/[id]/original` | token | Body WAV. `open → copy`. `409 served-first` if the other seat won. | `PLAY_TTL` |
| `POST /games/[id]/guess` | token (copier of that round) | Sets `guess` once. Only if C1 is in. | no |
| `GET /games/[id]/clips/[clipId]` | token, or none for round 1's original while seat 2 is open | The WAV, `no-store`. | no |
| `POST /games/[id]/seat` | none | Body `{ seat }`. Rotates that seat's token to the caller. Rate-limited. | no |
| `DELETE /games/[id]` | token | Deletes game and clips now. | n/a |
| `POST /events` | none | Body `{ gameId, e }`, `e` from a fixed list: `listened`, `reveal_viewed_sender`, `reveal_viewed_copier`, `nudge_share`, `nudge_copy`, `mic_blocked`, `mic_blocked_inapp`. The game must exist. Increments today's counter; `listened` also sets `heardAt` once. No other fields accepted; 30 per minute per IP. Sent with `sendBeacon`; never from Classic or Chain. | no |

Server-derived counters, written inside the state change: `game_created`, `copy_submitted_r1|r2|r3plus` (r1 is "seat claimed"), `sound_sent_r2|r3plus` (the serve-back), `seat_moved`, `game_deleted`, and reply time bucketed `<1h | <6h | <24h | <48h | later`. Client counters are unauthenticated and can be inflated; the rate limit bounds it and they are for dogfood reading, not billing.

### Retention and expiry

1. A game holds at most two rounds. Round n-1's clips, guess and prompt are deleted in the same write that accepts round n's attempt.
2. Every key has a TTL. Create sets `INVITE_TTL`; every accepted recording once seat 2 exists sets `PLAY_TTL` (48 h) on all of the game's keys. Reads, listens, guesses, seat moves and events never extend it.
3. `DELETE` removes everything at once. Clips are never cached by the service worker or the browser.

### Packages (one list, PM's phasing)

| # | Package | Size | Parallel with |
|---|---|---|---|
| R0 | Real-device spike: record, upload, fetch, play in iMessage, WhatsApp, Instagram on iOS and Android; cross-decode test. Gate. | 0.5 | alone |
| R1 | Contract: types, `rules.ts` and tests, WAV validate/decode, this section as the spec | 0.5 | alone |
| R2 | Backend: store (Upstash and in-memory), compare-and-set, all handlers, rate limits, counters | 1.5 | R3 |
| R3 | Client engine: API client, seat storage, polling hook, codec, clip cache, games list | 1 | R2 |
| R4 | Start and send: Home entry, send screen, share and nudge, waiting, Your games | 0.5 | R5 |
| R5 | Open, copy, reveal, serve: landing, copy, both reveals, serve back, seat picker, expired, mic fallback | 1 | R4 |
| R6 | Privacy page and copy, service worker v3, personalised title, integration, deletion proof, Classic and Chain regression, device pass | 1 | alone |

Total about 6 agent-days, 4 elapsed with the parallel pairs. **If it must shrink by a third (about 2 days), cut in this order:** typed guess (0.25), personalised preview title (0.25), "They've listened" (0.15), live status in Your games, leaving names only (0.25), the client events endpoint, leaving server counters (0.25), 24 kHz resampling, uploading at the device rate instead (0.15), the reply-time histogram and webview hint (0.2), the 7-day invite constant (0.1), and the in-memory dev store's parity tests (0.25). **Never cut:** R0, compare-and-set with idempotency, seat move, delete, the service worker fix, the deletion proof, the regression gate.

## 4. What I got wrong in round 1

1. **The copier held the turn through the reveal.** That builds the stall into the server. Fixed by phase `open`.
2. **Knock-and-admit.** I protected against the rare case (a hostile third person) at the price of the common one (the same person in another browser), and made recovery depend on the other player. Replaced by seat move.
3. **"No polling when it is my turn."** In `open` it is both players' turn; both poll while visible.
4. **"Per-game previews cut."** I assumed a cost I had not checked. It is a documented pattern and about a quarter of a day.
5. **Three counters.** They could not answer whether Player 1 ever hears the reveal.
6. **One TTL constant.** A first invite and a live game are different situations.
7. **Cutting the WAV export.** It is existing client code and the players' only archive.
8. **Unverified claims presented as settled:** that `[[...id]]` with a client reader stays fully static, that 24 kHz buffers are accepted by every target Safari, and that playback after an async fetch needs no fresh gesture. All three go to R0 or the first real build.
