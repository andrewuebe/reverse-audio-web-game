# BackWords: Back & Forth (remote play) PRD

> Status: approved by the owner on 2026-12-18 as the build spec, with every recommendation in the owner questions table accepted. Synthesized by the orchestrator from two rounds of discussion between a game designer, a software engineer and a product manager; their papers are in [discussion/](discussion/) and the owner's brief is in [BRIEF.md](BRIEF.md). Builds on [docs/PRD.md](../PRD.md) (Classic) and [chain-mode/PRD.md](../chain-mode/PRD.md) (Chain). Nothing here is built. Three facts are still needed from the owner (see the end); none blocks the R0 spike.

**One-liner:** Send a friend a backwards sound. They copy it, you both hear how it went, and they send one back. One link, no sign-up, and it keeps going for as long as you both keep playing.

## Goals
- Let two people in different places play the Classic record, copy and reveal loop, each on their own device and in their own time.
- One stable link per game, sent once. Any old message in the chat thread still opens the game.
- A first visit for the invited friend that reaches the payoff in three taps, with no account, no install and no explanation screen.
- Ship the app's first backend without changing how Classic or Chain play, start or work offline.

**Non-goals for v1:** accounts; push, email or SMS notifications; more than two players; scores, verdicts or reactions; read receipts; history of past rounds; streak mechanics; real-time sync; in-app chat; public or discoverable games.

## Game loop
1. **Serve:** Ana taps "Send a sound" on Home, records a phrase exactly as in Classic (up to 5 s, play back, retake, idea button), and shares the link in a chat with Ben.
2. **Copy:** Ben opens the link, taps Play and hears Ana's phrase **reversed**. He records his best copy and taps Send. Send is final.
3. **Reveal (Ben, at once):** Ben hears his own copy flipped back, may type a guess, then hears what Ana really said and gets the four-clip matrix (original, reversed, copy, copy flipped).
4. **Serve back:** Ben records his own phrase and re-sends the same link: "Hear how I did, then it's your turn."
5. **Return (Ana, later):** Ana opens the link. She first hears how Ben did on hers (the same matrix), then copies Ben's sound, gets her own reveal, and serves again.
6. **Loop:** steps 2 to 5 repeat with the roles alternating. There are no rounds to count and no end. The game is deleted after 2 days without a new recording.

Every visit after the first serve has the same shape: **hear how they did on yours, copy theirs, hear how you did, send one back, tell them.** The reward comes before the work, and each visit is complete on its own.

## What changed from the owner's brief, and why
| Brief | PRD | Reason |
|---|---|---|
| The game "can just continue to live in their browser tabs" | Same link for the whole game, re-sent through the share sheet at the end of each visit, plus a "Your games" list on Home | A tab cannot tell you it is your turn, in-app browsers have no tabs, and web push on iOS only works for installed apps. The chat thread is the only notification channel available without accounts. The owner's actual goal (never hunting for a new link) is kept. |
| Keep no audio from finished rounds | The last finished round is kept until the other player has been shown it; it is deleted when the next copy is accepted | The copier hears the reveal immediately, but the sender comes back hours later. Deleting at round end would remove the sender's payoff before they hear it. At most two rounds (four clips) exist per game. |
| 2-day keep-alive | 2 days once play has started; **7 days for a first invite nobody has answered yet** (owner question 1) | A link sent on Friday night and opened on Monday would be a first-timer's first contact with the game, and it would be an expired page. Two of three specialists ended on this position; the designer ended against it. |
| Player 2 records next after the reveal | Player 2 is asked to; if they leave without doing so, either player may send the next sound | Otherwise a game with no sound in play stalls on the person who just got their payoff and closed the page. |
| (not in brief) | An optional typed guess, kept on the guesser's device and prefilled into their reply message (owner question 2) | Classic's guess is spoken to the room; here nobody is in the room. It keeps this a guessing game and gives the sender a reason to tap. It adds no server state. |

## Requirements

### Home and entry
- **H1** Home gains a separate entry under the Classic/Chain toggle: "Friend not here? **Send a sound**". It is not a third toggle option: the toggle chooses how one phone is used in one room, and this format has no setup.
- **H2** Under the entry, a "Your games" list read from device storage: friend's name and Resume, most recent first. No live status in v1. Entries for expired games are removed when opened.
- **H3** A player may have any number of games; each is its own link. There is no cap and no extra UI.
- *QA:* with no remote games the list is absent. Classic Quick play is still 3 taps or fewer to first recording. Home renders and both local formats work offline.

### Serve (sender)
- **SV1** Recording uses the existing record flow: 5 s cap, level meter, play back, unlimited retakes, "Give me an idea".
- **SV2** After "Lock it in", the send screen shows an optional name ("From: Ana", remembered), Share (system share sheet), Copy link, and "Hear what they'll get" (plays the sender's own phrase reversed). The upload notice (P1 below) appears here the first time.
- **SV3** The sound is uploaded when the sender confirms on this screen, and the waiting state appears as soon as the upload succeeds. The app cannot know whether a share was completed.
- **SV4** Prefilled first message, editable: "I recorded something backwards. Bet you can't work out what I said." followed by the link.
- **SV5** Waiting screen: "Waiting for Ben. Keeps for N days.", Remind Ben (share sheet, lighter text on repeats), End game and delete.

### Cold open (invited friend)
- **CO1** The link opens the game itself: "Ana sent you a backwards sound" and one Play button. No Home, no how-it-works sheet, no name field, no mic prompt.
- **CO2** After the first listen: "Copy it as closely as you can. Then we flip yours back." The browser mic prompt appears on the first hold of the record button, with one line of primer copy above it.
- **CO3** Listens are unlimited. Retakes are unlimited and the copier may play back their own take forwards. They cannot hear their own take reversed, or the original forwards, before sending.
- **CO4** Send is final: one copy per round, no undo. The upload notice appears here the first time.
- **CO5** If the microphone is unavailable (some in-app browsers): "Open in Safari/Chrome to record" with a Copy link button. Listening still works and nothing has been claimed. If the request is refused with no browser prompt (R0 finding: on iPhone, a browser app whose Microphone switch is off in iOS Settings refuses silently), show the fix instead: "Turn on the microphone for this browser: Settings → Apps → [browser] → Microphone, then reload." Detect it as a `denied` result that arrives while the permission state still reads `prompt`.
- **CO6** Three taps and one permission prompt from link to payoff: Play, hold to record, Send.
- *QA:* a link preview fetch and a human who only listens leave server state unchanged. A copier's view of a round never exposes a control for the forward original before their copy is accepted.

### Reveal
- **RV1** Copier, immediately after Send: their copy flipped back auto-plays ("Here's you flipped back…"). Then "What did Ana say?" with one text field, Reveal and Skip. Then the original plays, the phrase text is shown if the sender used an idea, and the four-clip grid appears with the existing colour coding.
- **RV2** Sender, on their next visit: "Ben had a go at yours." One tap plays Ben's copy flipped, then the grid. This screen always comes before any new sound to copy. Continue is always available; there is no gate on playback finishing.
- **RV3** "Save this clip" exports the round as the existing four-part WAV on the device. The server copy is deleted after the next round, so this is the only keepsake.
- **RV4** A quiet label shows the round number ("Sound 3"). No mechanics, milestones or streaks attach to it.
- **RV5** No verdict, score or reaction. The optional name for the invited friend ("Sign it") is asked on their first reveal, after the payoff. Default: "Your friend".
- **RV6** The typed guess is never sent to the server. It is shown on the copier's own reveal and prefilled into their reply message: "I guessed 'purple banana'. Hear how I did, then it's your turn." If they copy the link instead of sharing, the guess is lost; that is accepted.

### Serve back and the stall rule
- **SB1** The copier's reveal has one primary action: "Send one back", which opens the record flow and then the send screen with the reply message.
- **SB2** While no sound is in play, **either player may send the next one.** The player who did not just copy sees, after their reveal: "Ben hasn't sent one back yet." with Remind Ben (primary) and "Send another yourself" (secondary).
- **SB3** If both send at once, the first accepted wins. The other sees "Ben just sent one. Copy his first." and their take is kept on the device for their next serve.
- **SB4** The screen is never swapped under a player who is recording or reviewing a take; a banner announces the new sound.

### Identity and seats
- **ID1** One URL per game: `/r/<id>`, where the id is 128 random bits. It is the invite, the reminder and the bookmark, and it never changes. The URL carries no seat and no secret other than the id.
- **ID2** Each device stores a seat token per game in `localStorage`. The server stores only a hash. The token says which of the two players this browser is.
- **ID3** The sender's seat is issued when the game is created. **The second seat is claimed by the first accepted copy**, never by opening or listening. Preview bots, curious visitors and browsers where the mic fails cannot take it.
- **ID4** Recovery is self-serve. A visitor without a token to a game that has two players sees "This game is between Ana and Ben. Start your own", with a smaller "That's me, on a new browser". Choosing a name moves that seat to this browser; the previous browser is told the game continued elsewhere and can take it back the same way. Limited to 3 moves per seat per day.
- **ID5** While the second seat is open, the landing carries "Sent this yourself? Continue your game", which moves the sender's seat to this browser.
- **ID6** Consequence, stated plainly in the privacy copy: the link is the key. Anyone the link is forwarded to can listen and can take a seat. Either player can end the game and delete everything.

| Situation | Outcome |
|---|---|
| Link preview or unfurl bot | Reads a static page with a generic title. Nothing changes. |
| In-app browser where the mic fails | Listen works; "Open in your browser"; the seat is still free there. |
| Same person on a second browser, or storage cleared (Safari clears it after 7 days without a visit) | "That's me, on a new browser", then straight back in. |
| Sender taps their own invite link elsewhere | "Sent this yourself? Continue your game." |
| Link forwarded to a third person | Before the friend answers they could answer first; the friend then reclaims with ID4. Afterwards they see "between Ana and Ben" and must deliberately pick a seat; the displaced player is told. |
| Both act at once | One write wins; the other gets fresh state (SB3). |

### Lifetime and deletion
- **L1** A first invite lives 7 days. From the first accepted copy onward, each accepted recording sets the game's life to 48 hours. Opening, listening, seat moves and reminders do not extend it. Both values are single server constants.
- **L2** Time left is shown in whole days in soft words ("Keeps for 2 days") on the waiting and landing screens. No countdown timers.
- **L3** An expired or deleted link shows "This one went quiet. Games fade after 2 days without a new sound." with "Send Ana a fresh sound", which starts a new game in one tap.
- **L4** A game holds at most two rounds. The older round's clips and phrase text are deleted in the same write that accepts the newer round's copy.
- **L5** "End game and delete" is available to either player and removes the game and all audio immediately.
- *QA:* on a preview database with a short TTL override, list the game's stored keys after every step of a three-round game (never more than four clips), then confirm zero keys and a 404 on a saved clip URL after expiry and after End game.

### Privacy and trust
- **P1** Upload notice, shown inline once per device before a player's first send: "Sending uploads this sound so your friend can hear it. Anyone with the link can listen and join. Deleted when the game moves on, or after 2 days of quiet (7 if nobody answers)."
- **P2** The existing lines "Audio never leaves your phone" (Home) and "Nothing leaves your phone unless you share" (Share) are reworded to apply to Classic and Chain, where they stay true.
- **P3** A short plain-language privacy page (the app's first): what is stored (clips, optional nicknames, timestamps), for how long, who can hear it, how to delete, a contact address, and "for ages 13 and up; not directed at children".
- **P4** Audio is used for playback only. No analysis, no training, no third parties, no ads. Counters carry no audio, names, ids or IP addresses. Game pages are `noindex`; ids and tokens are kept out of logs.
- **P5** The link preview is static and generic: title "Someone sent you a backwards sound". No sender name in the card.

### What must not change in Classic and Chain
All screens, copy other than P2, scoring, share output, stored settings and offline behaviour. `src/game/` (reducer, types, selectors, clip store, provider) and `GameApp.tsx` are not edited. Every existing test passes unedited.

## UX requirements
- Every remote screen fits 390×660 and 360×600 without scrolling; the reveal and the copy step are separate screens.
- Spec 09 colour rules apply (one accent fill per screen; playing, recording and selected states as today). Every audio state has a visual cue.
- Nothing autoplays on page load. Each entry screen starts with a tap that unlocks audio.
- The reminder is always the player's own message through their own share sheet. The app sends nothing and shows no "last reminded" time.

## Technical design
The engineer's full reasoning, failure analysis and Next.js doc citations are in [discussion/01-software-engineer.md](discussion/01-software-engineer.md) and [discussion/02-software-engineer.md](discussion/02-software-engineer.md).

**Stack.** Next.js Route Handlers on Vercel (Node.js runtime, no segment config under Cache Components) and one Upstash Redis database holding game state and clips, behind a small `GameStore` interface with an in-memory implementation for tests and local development. One new dependency (`@upstash/redis`). Estimated by the engineer from vendor pricing pages read on 2026-12-18: free at dogfood scale, under one dollar per 1,000 games beyond it, with Redis command count as the first limit reached.

**Client.** A separate route (`src/app/r/[[...id]]/page.tsx`) rendering a client `RemoteApp`, and a separate state module (`src/remote/`). It reuses `@/audio` (recorder, player, `encodeWav`, `reverseBuffer`, share export) and the UI and audio components. The server is authoritative; the client renders the view it is given.

**State machine.**
```
create: seat 1 uploads sound 1 ─────────────────────────► copy  (a sound is in play; the other seat copies)
copy ── copier uploads copy (claims seat 2 if open; deletes the older round) ──► open
open ── either seat uploads a sound (that seat is the sender of round n+1) ───► copy
any  ── lifetime runs out, or either seat deletes ──► gone
```

**Data.** One JSON document per game: `id`, version `v`, `expiresAt`, two seats (`tokenHash`, optional `name`), `round`, `phase: 'copy' | 'open'`, and at most two rounds (`sender`, clip ids, timestamps, `promptText` hidden from the copier until their copy exists). All rules live in a pure, unit-tested module run on the server.

**Endpoints (`/api/remote`).**
| Method and path | Auth | Effect | Extends life |
|---|---|---|---|
| `POST /games` | none | Upload sound 1, create the game, return id and seat 1 token | sets 7 days |
| `GET /games/[id]?v=N` | optional | The caller's view; 204 if unchanged; 404 if gone | no |
| `POST /games/[id]/attempt` | token, or none while seat 2 is open | Upload a copy; `copy → open`; may return the seat 2 token | 48 h |
| `POST /games/[id]/original` | token | Upload the next sound; `open → copy`; 409 if the other seat served first | 48 h |
| `GET /games/[id]/clips/[clipId]` | token, or none for sound 1 while seat 2 is open | The WAV, `no-store` | no |
| `POST /games/[id]/seat` | none | Move a seat to this browser (rate-limited) | no |
| `DELETE /games/[id]` | token | Delete the game and its audio now | n/a |
| `POST /events` | none | Increment an allowlisted counter (`mic_blocked` only in v1) | no |

**Correctness.** Every write is a compare-and-set on `v` in one atomic script that also writes or deletes clip keys and refreshes lifetimes. Submits name their round and carry an idempotency key, so a retry after a lost response is safe. No GET changes state.

**Tokens (changed in R1).** The device makes its own seat token and idempotency key (128 random bits each) and sends them with every write; the server stores only the token's hash and never issues a token. A retry after a lost response therefore carries the same token and key and is recognised, including the retry of the copy that claims seat 2. Where the endpoint table says "return the token", read "accept the caller's token". The rules are in `src/remote/rules.ts`, with the contract in `src/remote/types.ts` and upload checks in `src/remote/wav.ts`.

**Backend as built (R2).** Code is in `src/remote/server/` (store interface, in-memory and Upstash stores, service layer) with thin route handlers in `src/app/api/remote/`. Differences from the plan above: (1) no `@upstash/redis` dependency; the store calls Upstash's REST API with `fetch`. (2) The device also chooses the game id and sends it on create, so a retried create is recognised. (3) Request metadata travels in `x-bw-*` headers; the body is the WAV. (4) State reads (`GET /games/[id]`) have no per-address rate limit: a limiter would cost one more database command on every poll, and commands are the scarce resource. Creates, writes, clip downloads, seat moves and events are limited. (5) Counters are written straight after the state change, not inside the same atomic step, so a crash between the two can lose a count but never game state. Setup: [SETUP.md](SETUP.md).

**Client and screens as built (R3 to R6, 2026-12-18).** Engine in `src/remote/client/` (API client, device ids, seat storage under `backwords:remote:v1`, codec, clip cache, polling session and `useRemoteGame`). Screens in `src/remote/ui/` with the route at `src/app/r/[[...id]]/page.tsx`; screen choice is the pure function `decideScreen` in `src/remote/ui/route.ts`. The service worker is at cache version 3, never touches `/api/`, and keeps one `/r` shell. The lifetime override is `REMOTE_TTL_OVERRIDE_SEC` (ignored in production, can only shorten); the deletion proof is `src/remote/server/deletionProof.test.ts` plus `scripts/remote-smoke.mjs --expiry`. Privacy page at `/privacy`. Differences from the requirements above: (1) the send screen has one Send button; Share and Copy link are on the "Sent, now tell them" screen that follows the upload (SV2 put them together). (2) A game holds at most three clips at once, not four. (3) "Seen" marks for the sender's reveal are kept on the device under `backwords:remote-ui:v1`. (4) The privacy page's contact address is a placeholder until the owner supplies one. Checked in a desktop browser with a synthetic microphone: a two-round game, the seat picker, the stall screen, End game, Your games on Home. Not yet checked: real phones, real audio, the share sheet, offline behaviour of `/r`, two devices acting at once, and the Upstash store against the real database.

**Updates.** Polling, no push. Fetch on mount, focus, visibility and reconnect; while visible and waiting, every 5 s, slowing to 30 s.

**Audio.** The client uploads only the forward take as 16-bit mono WAV resampled to 24 kHz (at most about 240 KB; typically about 100 KB). The receiving client derives the reversed copy. The server validates the WAV header, size (512 KB cap) and duration, and never decodes or transcodes. No compressed audio in v1.

**Expiry.** Every stored key carries a datastore TTL; there is no cleanup job to fail.

**Service worker.** `public/sw.js` as written would serve stale game state and cache voice clips. It must bypass `/api/`, use one cached shell for `/r/` navigations, and move to cache version 3.

**Abuse limits.** Per-IP and per-game rate limits on creates, writes, reads and seat moves; names are length-capped plain text and never rendered as HTML.

**Not yet verified (the R0 spike and first real build must confirm):** recording inside in-app browsers on iOS and Android; playback on iOS Safari after an async fetch without a fresh tap; that 24 kHz buffers play on every target Safari; that the `[[...id]]` page stays a static shell under Cache Components; the datastore's backup and retention settings.

## Success metrics
`track()` is still a console stub, so these are anonymous server-side counters written with the state change. Targets are the PM's estimates; no public benchmarks were found for this loop, so the first two weeks set the baseline.

| Metric | Target | Source |
|---|---|---|
| Invites answered | ≥50% | `created` → `replied` (first copy accepted) |
| Copycats who serve back | ≥50% | `replied` → `served_back` (sound 2 sent by the first copier) |
| Senders who return and play | ≥70% of answered games | any accepted recording from seat 1 after sound 1 |
| Games reaching sound 3 | ≥25% of answered games | `reached_3` |
| Stalls rescued by the other player | track | sound sent in `open` by the seat that did not just copy |
| Time from invite to first copy | track; decides the lifetimes | four buckets on `replied` (under 1 h, 1 to 24 h, 1 to 2 days, over 2 days) |
| Seat moves | track; high values mean identity is too fragile | `seat_moved` |
| Mic unavailable on a remote visit | ≤10% | client report `mic_blocked` |
| Classic and Chain health | flat | existing events |

## Work packages
About 6 agent-days of work, roughly 4 elapsed with the parallel pairs, then a one-week dogfood with 10 to 20 real pairs.

| # | Package | Size (days) | Runs |
|---|---|---|---|
| R0 | **Gate.** Real-device spike: record, upload, fetch and play from links opened in iMessage, WhatsApp and Instagram on iOS and Android. Throwaway code. Go or no-go. | 0.5 | alone, first |
| R1 | Contract: types, rules module and tests, WAV validate and decode | 0.5 | alone |
| R2 | Backend: store (Upstash and in-memory), compare-and-set, handlers, lifetimes, delete, rate limits, counters | 1.5 | with R3 |
| R3 | Client engine: API client, seat storage, polling hook, codec, clip cache, games list store | 1 | with R2 |
| R4 | Start and send: Home entry, send screen, share and reminder, waiting, Your games | 0.5 | with R5 |
| R5 | Open, copy, reveal, serve: landing, copy, both reveals, guess, serve back, seat picker, expired, mic fallback | 1 | with R4 |
| R6 | Privacy page and copy, service worker v3, integration, deletion proof, Classic and Chain regression, real-device pass, docs | 1 | alone, last |

**If it must shrink, cut in this order:** typed guess; "Sound N" label; stepped polling (keep refetch on focus); the `mic_blocked` report; 24 kHz resampling (upload at the device rate); the reply-time buckets; the separate 7-day invite lifetime.
**Never cut:** R0, compare-and-set with idempotency, the seat move, End game and delete, the upload notice and privacy page, the service worker fix, the deletion proof, the regression gate.

**v1 is done when:** two people on different phones complete three rounds through a real messenger, with the link opened in an in-app browser at least once; a preview fetch, a forwarded link, a cleared browser and a second device each behave as the identity table says; audio is shown to be gone after expiry and after delete; Classic and Chain tests pass unedited and both still work offline; the privacy copy and page are live; the counters produce numbers.

## How the specialists' disagreements were settled
| Topic | Ruling | Dissent |
|---|---|---|
| Typed guess | In, device-only, carried in the reply message | PM and engineer preferred storing it so it shows on the sender's reveal (about a quarter day, and one more piece of user text held) |
| Invite lifetime | 7 days until answered, then 2 days | Designer ended at one flat 2 days: Safari may clear the sender's storage within the week. Self-serve seat recovery covers that case. |
| Stalled game | Either player may serve when no sound is in play | PM wanted to wait for data unless it was cheap; the engineer showed it needs no new fields or endpoints |
| Seat recovery | Self-serve seat move; the link is the key | PM ended in favour of "knock, and the other player lets you in", for privacy. Ruled against because recovery would depend on the other player being responsive, and the common case is the same person in a different browser. |
| Sender's name in the link preview | Generic card with a dare as the title | Engineer showed a personalised title is feasible in about a quarter day; left for later |
| "They've listened" status | Out | None after round 2: it is a read receipt and needs a write on listen |
| Your games list | Name and Resume only | Engineer ended in favour of live "your turn" status |
| Forward original on the copier's device | The interface never offers it; the server withholds only the phrase text | None: reversing audio is its own inverse, so withholding the file protects nothing |
| Name | Back & Forth | Designer ended on "Volley"; an existing company makes voice games under that name |
| Home placement | Separate entry, outside the format toggle | None after round 2 |

## Owner decisions (2026-12-18)
The owner accepted every recommendation below.

| # | Question | Decision |
|---|---|---|
| 1 | Invite lifetime | 7 days for an invite nobody has answered; 2 days once play starts. |
| 2 | Optional typed guess | In, device-only; first on the cut list. |
| 3 | "The link is the key" | Accepted for v1 with the plain upload notice: anyone holding the link can listen and can take a seat, and recovery never depends on the other player. |
| 4 | Name | "Back & Forth"; button "Send a sound". |
| 5 | Hosting | Free tiers for the dogfood; move to a paid plan before monetisation or public promotion (Vercel's Hobby plan is for non-commercial use). |
| 6 | Age stance | "For ages 13 and up; not directed at children" on the privacy page. A note, not legal advice. |

## Still needed from the owner
| Item | Needed by |
|---|---|
| A contact address to publish on the privacy page for deletion requests | R6 (before launch) |
| Where the first players are, to pick the datastore region and privacy wording | R2 (when the database is created) |
| Confirmation that the project is non-commercial for now, which decision 5 assumes | R2 |

## Later (not v1)
Guess stored and shown on the sender's reveal · sender's name in the link preview · live "your turn" status in Your games · compressed audio · web push for installed apps · more than two players and remote Chain · reactions · a longer or configurable lifetime, decided from the reply-time data.
