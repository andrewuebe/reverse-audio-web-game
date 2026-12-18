# Facilitator notes after round 1

Read all three round 1 papers in this folder first. These notes record what the three of you already agree on and list the points where you conflict. Round 2 is for settling the conflicts: answer each one that touches your area, say where you concede, and say where you hold your position and why. I will make the final calls in the PRD.

## Already agreed (do not reargue)

| # | Point |
|---|---|
| A1 | The owner's loop is built as written, for exactly two people, on one stable link per game. |
| A2 | No push, no accounts. The chat thread is the notification channel; each visit ends on a share sheet that re-sends the same link. This replaces the owner's "lives in a browser tab" reasoning, and the owner will be told why. |
| A3 | Opening or listening never changes server state. No GET claims a seat or extends the TTL. |
| A4 | The owner's "keep no clips from finished rounds" needs one narrow exception: the last finished round stays until the other player has been shown it. Older rounds are deleted. |
| A5 | No scores, verdicts or reactions. Listens are unlimited. The idea button, retakes and the four-clip matrix carry over. |
| A6 | Player 2's first visit plays sound before any mic prompt, name field or explanation. In-app browsers without a mic get "Open in your browser" with a copy-link button. |
| A7 | Remote play is a separate route and state module that reuses the audio engine and UI. The Classic/Chain reducer is not edited. The service worker must bypass the API. |
| A8 | An expired link offers a one-tap restart. A third person on a full game gets "start your own". |
| A9 | The "audio never leaves your phone" copy is scoped to Classic and Chain; remote play states the upload plainly at first send. |

## Conflicts to settle

| # | Conflict | Positions so far | Who must answer |
|---|---|---|---|
| C1 | **Typed guess** | Designer: in (optional, skippable; "Ben guessed: purple banana" is the recorder's best payoff). PM: out (not in the owner's loop). Engineer: prefers no extra server state. | All three. Designer: is the matrix alone enough for a player listening alone? PM: is one optional short string scope creep or the cheapest fun in the feature? Engineer: true cost. |
| C2 | **TTL** | Designer: 7 days for an unanswered first invite, then 2 days. PM and engineer: one 48 h constant. Also unresolved: show time left or not (designer: no countdown; PM: "fades in 1 day"; engineer: "ends in 31 h"). Note the PM's finding that Safari clears localStorage after 7 days without a visit. | All three. |
| C3 | **Stalled game after the reveal** | In the engineer's state machine the copier holds the turn through the reveal until they record the next sound. If Player 2 closes the tab after their payoff, the game has no ball in play. PM: Player 1 serves next. Designer: only if cheap. | Engineer: cost and race risk of "either seat may serve while no sound is in play". Designer: what each player sees. |
| C4 | **Seat recovery** | Engineer: device token plus knock-and-admit. PM: would accept "whoever holds a seat's link is that seat" if device binding is brittle. Designer: wants no recovery screen. Also: Player 1 opening the invite in another browser while seat 2 is open could record a copy of their own sound and take seat 2. | Engineer and PM. Is knock-and-admit in v1, or is a simpler recovery enough? What is the guard for Player 1 on a second browser? |
| C5 | **Sender's name in the link preview** | Designer: "Ana sent you a backwards sound" in the card title is what earns the tap. Engineer: static shell, generic tags, per-game previews cut. PM: nothing in previews beyond a generic title. | All three. Is there a cheap text-only way that keeps A3 true, and is it worth it? |
| C6 | **Status and counters shown to players** | Designer: "They've listened" status and a cooperative volley count ("Sound 7"). PM: no presence, no counters. Engineer: listens do not write. | Designer and PM. |
| C7 | **Forward original before the copy is sent** | Designer: must not be playable on the copier's device before Send. Engineer: the client downloads the forward take and derives the reversed one. | Designer and engineer. Is "the UI never plays it" enough? |
| C8 | **"Your games" list** | PM: friend's name, whose turn, time left. Engineer: list only, no live status. Designer: name and Resume. | PM and engineer. |
| C9 | **Metrics** | PM: about ten server-side events, several of which only the client knows (reveal viewed, nudge shared, mic blocked). Engineer: three Redis counters. | PM and engineer. Agree the smallest set that answers "do people reply, and do they serve back". |
| C10 | **Name and Home placement** | Designer: "Back & Forth", a separate entry under the toggle. PM: "Volley", a third format in the toggle. Both: the button says "Send a sound". | Designer and PM. |
| C11 | **Scope of v1 extras and timeline** | PM: half-day real-device spike as a gate, a privacy page, "Delete this game", "13 and up", 3 to 4 build days. Engineer: seven packages, two of them large, knock-and-admit included. | PM and engineer. Produce one agreed package list and say what is cut if it must shrink by a third. |
| C12 | **Hosting** | Engineer: one Upstash Redis for state and clips; Vercel Hobby is for non-commercial use. PM asked about compressed audio and proof of deletion. | Engineer answers the PM's questions; PM states what to ask the owner. |

## Also answer the questions addressed to you

Each paper ends with questions for the other two roles. Answer the ones addressed to you briefly, even where they fall outside C1 to C12.
