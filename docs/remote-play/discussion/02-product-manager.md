# Remote play, round 2: product manager

> 2026-12-18. Response to the designer's and engineer's round 1 papers and the facilitator notes. A1 to A9 are taken as settled.

## 1. Conflicts

| # | Final position | Concede / hold | Reasoning |
|---|---|---|---|
| C1 Typed guess | **In**, optional, one plain-text string per round (cap 60 characters), shown to the recorder as "Ben guessed: …". First item on the cut list. | Concede | The designer is right that without it the recorder's return visit only says "your friend sounded silly", and the recorder's return is the visit we most need (it is the one that keeps the loop alive). My scope line was "not in the owner's loop", but the loop's Classic parent has a guess; dropping it is the real change. Cost is one string on a round that already exists. Two conditions: the field comes after the flipped copy has played, and Skip is one tap, so it never stands between Send and the payoff. **What decides it:** in dogfood, guess fill rate and whether recorders mention the guess unprompted. Under 40% filled, remove it. |
| C2 TTL and time left | **Two constants: 7 days while no copy has been sent, 48 h after every accepted recording from then on.** Time left is shown as static text in whole days, never a ticking timer. | Concede the length; hold that it is shown | I have no data against the Friday-to-Monday case and a first-timer landing on an expired page is the worst outcome we can produce. The engineer's "one constant" becomes two, set in the same writes; no new machinery. Seven is also the ceiling: my Safari finding means the sender's device token may not survive longer, so nobody should argue for more. Trust cost: an unanswered first clip is playable by any link holder for a week, so the upload notice must say so and the sender must be able to delete. On display: the designer's own "This link keeps for N days" is time left, so we agree more than the notes suggest. No "31 h" precision, no countdown; "Keeps for 2 days" on waiting and landing screens. People must not be surprised by deletion of their own voice. |
| C3 Stalled game | **v1: the copier keeps the turn; the other player gets the reveal, "Ben hasn't sent one back yet" and Nudge.** "Either seat may serve" is v1.1, decided by data. | Concede | I wrote "player 1 serves next" as if it were free. It creates a race whose loser has a recorded take rejected, and handling that well is a new flow. Count the stall instead (rounds with a copy but no next sound) and build the fix if it is above about 30%. If the engineer says it is truly a few lines with a clean loser path, I will take it. |
| C4 Seat identity and recovery | **Accept device token and claim on first submitted copy.** Knock-and-admit is in v1 as the last build package and second on the cut list. | Concede identity; hold that recovery is cuttable | The engineer's argument beats mine: "the link is the seat" gives anyone a link is forwarded to lasting access to two people's voices. That is a trust failure, and I offered it too cheaply. On recovery: a locked-out player in a 2-day game can also just start a new one, so the fallback when R6 is cut is the full-game page offering "Send Ana a fresh sound". No recovery screen beyond the one banner, which meets the designer's wish. **Guard for player 1 on a second browser:** copy only. The tokenless invite view carries a small line, "Sent this yourself? Open it where you recorded it." If they still take seat 2, the friend knocks or restarts. |
| C5 Name in link preview | **Generic card.** The sender's name appears on the landing page (client fetch) and in the prefilled message. | Hold | The link arrives in a 1:1 thread under the sender's own name with a personal line above it, so the card title is not what establishes who sent it. A per-game card means a server lookup on a bot's GET and a nickname handed to every unfurl service. Small gain, real trust and scope cost. Put the effort into the prefilled dare text, which the designer has already written well. |
| C6 Status and counters | **"Their copy is in": yes (it is plain state). "They've listened": no. "Sound 7": yes.** | Split | "They've listened" needs a write on play and is a read receipt; receipts create pressure in exactly the wind-down mood the designer wants, and the listener never agreed to one. Hold. The count is different: `round` is already in the engineer's state, it is cooperative, and it costs a line of text. I lumped it in with streaks wrongly. No mechanics attach to it. |
| C8 "Your games" list | **Friend's name and Resume. No live status, no time left.** | Concede | Status per row means a fetch per game on every Home load. The list's job is "find my way back"; the game page answers the rest. |
| C9 Metrics | Cut to the table below. | Concede | Several of my round 1 events were client-only and I called them server-side. The funnel can be read almost entirely from accepted writes. |
| C10 Name and placement | **"Back & Forth", as its own entry under the toggle: "Friend not here? Send a sound."** | Concede both | The designer's point settles placement: the toggle chooses how one phone is used in this room, and this has no setup. The engineer's separate route says the same thing structurally. Once it is not in the toggle, my main case for "Volley" (fits 360 px) is gone, and I had already noted a naming collision. "Back & Forth" needs no explaining. |
| C11 Scope and timeline | One list, below. About 5 build days, then a one-week dogfood. | Concede the estimate; hold the spike, privacy page, delete | Two large packages do not fit 3 to 4 days. The spike stays first: the engineer calls iOS playback after an async fetch the highest client risk and schedules the real-device pass last; that is the wrong end. |
| C12 Hosting | Accept one Redis for state and clips, 24 kHz WAV. My compressed-audio question is withdrawn (240 KB worst case is fine). | Concede | Proof of deletion I still want as a QA step: on a preview database with a short TTL, show the clip returns 404 and the keys are absent after expiry and after "end game". Engineer to confirm the provider keeps no backups we cannot purge. Plan and commercial intent go to the owner. |

### C9: the metric set

| Metric | Target | Source |
|---|---|---|
| Invites answered | ≥50% | Server: `created` → `replied` (round 1 copy accepted) |
| Copycats who serve back | ≥50% | Server: `replied` → `served_back` (round 2 sound accepted) |
| Senders who return and play | ≥70% of served-back games | Server: `sender_returned` (round 2 copy accepted) |
| Games reaching sound 3 | ≥25% of answered games | Server: `reached_3` |
| Time from invite to first copy | track; decides the TTL | Server: four buckets on `replied` (under 1 h, 1 to 24 h, 1 to 2 days, over 2 days) |
| Mic unavailable on a remote visit | ≤10% | **Client report**: `mic_blocked` (one fire-and-forget POST) |

Five counters, four buckets, one client report. No ids, names, IPs or audio attached. Nudge rate, reveal views and expiry counts are dropped; ask dogfood players about nudging. If the list shrinks, the client report goes and the spike's findings stand in for it.

### C11: one package list

| # | Package | Size | Runs |
|---|---|---|---|
| R0 | Real-device spike: record, upload, fetch, play in iMessage, WhatsApp and Instagram links on iOS and Android. Go/no-go. | 0.5 day | alone, first |
| R1 | Contracts and rules, WAV validate/decode, tests | 0.5 day | alone |
| R2 | Backend: store, compare-and-set, handlers, two TTLs, delete, rate limits, counters | 1 to 1.5 days | with R3 |
| R3 | Client data layer: API client, seat storage, polling hook, codec | 1 day | with R2 |
| R4 | Screens: send, landing, copy, reveal with guess, waiting, next sound, full / expired / open-in-browser, end game | 1 to 1.5 days | with R5 |
| R5 | Home entry and games list, privacy copy and page, service worker v3, headers | 0.5 day | with R4 |
| R6 | Knock and admit | 0.5 day | after R4 |
| R7 | QA: two-profile scripted game, real devices, deletion proof, Classic and Chain regression | 1 day | alone, last |

**If it must shrink by a third, cut in this order:** (1) typed guess; (2) R6, replaced by "start a fresh one" on the full-game page; (3) the stepped polling, leaving refetch on focus and visibility; (4) the "Your games" list, leaving the chat link as the only way back; (5) the client `mic_blocked` report and the "Sound N" line. **Never cut:** R0, the upload notice, the privacy page, "End game and delete", the service worker fix, the regression gate.

## 2. Answers to questions addressed to the PM

**Designer**
1. *7 days for an unanswered invite?* Yes, my recommendation to the owner (C2).
2. *Typed guess in v1?* Yes, with the cut-first condition (C1).
3. *Home placement?* Separate entry. You were right (C10).
4. *Privacy copy.* Your line is close. Final: "Sending uploads this clip so your friend can hear it. Anyone with the link can listen until they answer. Deleted when the game moves on, or after 2 days of quiet (7 if they never answer)."
5. *Metrics.* Three of your four are in the table; "open to first copy" I measure from invite creation, since opening writes nothing (A3).
6. *Stranger's voice via a forwarded link; "leave this game"?* The engineer's `DELETE` is that control: "End game and delete everything", available to either seat. Nothing more in v1.

**Engineer**
1. *Plan and commercial intent?* Owner question; my recommendation is in section 3.
2. *Is in-context copy enough?* No. A short privacy page and a "13 and up" line ship with v1. It is half a page of static text and it is the first time this app holds anyone's voice.
3. *48 h across a weekend?* Two constants (C2).
4. *Counters as the success metric?* Yes, the set above.
5. *Knock-and-admit as the only recovery?* Yes. Needing the other player to respond is acceptable because the fallback, a new game, costs one tap.

## 3. Final lists and owner questions

**Must have:** two-player loop on one stable link at `/r/<id>`; Home entry "Friend not here? Send a sound" plus a name-and-Resume list; listen-first landing; device token with seat claimed by the first submitted copy; reveal for both seats, payoff before chore; optional typed guess; share-sheet nudge with the same link at the end of every visit; "Their copy is in" and "Sound N"; open-in-browser fallback; 7-day invite and 48-hour play TTLs with whole-day text; expired and full pages with one-tap restart; "End game and delete"; upload notice, privacy page, scoped Classic/Chain promise; service worker v3; rate limits and size caps; the six metrics; knock-and-admit; Classic and Chain tests unedited.

**Will not have:** accounts; push, email or SMS; more than two players; scores, verdicts, reactions; "They've listened"; round history; streak mechanics; either-seat serving; per-game link previews; live status or time left in the games list; countdown timers; device-transfer links; compressed audio; moderation tooling; client analytics SDK.

| Owner question | Recommended answer |
|---|---|
| Which hosting plan, and is this commercial? | Stay on free tiers for the dogfood while it is a personal, non-commercial project. Move to a paid plan before any monetisation or public promotion. |
| Age stance | "For ages 13 and up; not directed at children." No age gate. Have the wording checked if the audience grows. |
| A published contact address for deletion requests | Yes, one address on the privacy page. Needed before launch. |
| Name | "Back & Forth"; button "Send a sound". |
| TTL change to your rule | Accept 7 days for an invite nobody has answered; your 2 days applies once play starts. |
| Finished round kept until the other player has seen it (A4) | Accept; it is deleted when the next copy arrives. |
| Nicknames and typed guesses stored on the server for the life of the game | Accept; both are optional and deleted with the audio. |
| "Lives in a browser tab" replaced by "same link, re-sent as a nudge" (A2) | Accept; the benefit you wanted (never hunting for a new link) is kept. |
| Where are your first players? | Tell us, so the datastore region and privacy wording match. |

## 4. What I got wrong in round 1

- Offering "whoever holds the link is the seat". It trades away the privacy of both players' voices to save a recovery flow.
- Putting remote play in the format toggle, and choosing a name to fit it.
- The 3 to 4 day estimate, made before seeing the backend's real shape.
- A ten-row metrics table described as server-side when a third of it needed client reports, and targets for things (nudge rate) I had no cheap way to count.
- "Player 1 serves next" stated as a must-have without pricing the race.
- Saying links from iMessage and WhatsApp open in tabless in-app browsers. The engineer says those two open the system browser; I over-generalised from Instagram. R0 must record what each app actually does.
- Keeping the finished round "until expiry". The engineer's rule (deleted when the next copy is accepted) holds less data and is better.
- Treating the volley count as a streak. It is one number already in state.
