# Remote play, round 2: game designer

I concede six of my round 1 positions, hold two in a smaller form, and add what each player sees for C3.

## 1. Conflicts

| # | Final position | Concede / hold | Reasoning |
|---|---|---|---|
| C1 Typed guess | Keep the guess, but **store nothing on the server**. It is typed on the copier's device after their flipped copy plays, shown on their own reveal, and prefilled into the nudge text ("I guessed 'purple banana'. Hear how I did, then it's your turn: link"). | Hold the guess; concede the server state | The PM says most games will last one to three exchanges, so the first exchange is the whole product. That argues for the guess, because it is what makes the first exchange a guessing game. The engineer's objection was server state, and this version has none: no field, no endpoint, no validation. It also puts the funny line in the chat thread, which we all agreed is the room. If the copier uses Copy link instead of the share sheet, the guess is lost; I accept that. |
| C2 TTL | One 48 h constant. Show time left in soft, rounded words ("fades in about a day"), on the waiting screen and the invite landing only. | Concede the 7-day invite; concede showing time left | The Safari finding settles it: after 7 days without a visit Player 1's seat token is gone, so a 7-day invite would arrive at a game its sender can no longer enter. Two tiers would also need two sentences of copy. I prefer the PM's wording to "ends in 31 h"; an hour count reads as a deadline, and this is a wind-down game. Watch the PM's "expired with a turn pending" counter and revisit the constant. |
| C3 Stalled game | Either seat may serve when no sound is in play, **but the option only appears to the non-copier after they have seen the reveal**. See section 3 for the screens. | Hold (was "only if cheap") | The engineer's compare-and-set already resolves the only race: one write wins, the other gets `409` and fresh state. The loser sees "Ben just sent one. Copy his first" and loses a 5-second take, which is fine. The PM is right that Player 2 closing the tab after their payoff is the most likely way a game dies, and a nudge alone leaves Player 1 with nothing to do. |
| C4 Seat recovery | Knock-and-admit as a banner is fine. Guard for Player 1 on a second browser is one line on the invite landing, not a dialog. | Concede | My "no recovery screen" meant no flow the player must learn. A banner with one button on the seated player's page meets that. If C11 needs a cut, the engineer's manual "Reopen their seat" menu item is acceptable. |
| C5 Name in the preview | Static shell, generic tags. The sender's name appears on the landing page once state loads. | Concede | I overrated this. The card sits directly under a message from a friend in a 1:1 thread, so the thread already names the sender. That is not worth a server lookup on a bot-reachable GET or a nickname in a preview. I hold one small thing: the static title should be the dare, not the brand ("Someone sent you a backwards sound"). |
| C6 Status and counters | No "They've listened". Show the round number the engineer already stores as a quiet label ("Volley 3"), nothing more. | Concede the status; hold the label only | "They've listened" needs a write on listen, which breaks A3. The PM's case against counters is against building for longevity; I agree, so no streak framing, no milestone, no celebration. A label printed from an existing field costs nothing and helps two people talk about "the third one". If the PM still objects, drop it. |
| C7 Forward original | "The UI never plays it before Send" is enough. | Concede | The engineer's design halves storage and keeps reversal precomputed (T3). I said in round 1 that I did not care about determined cheats; requiring the server to withhold it contradicted that. |
| C8 "Your games" list | Friend's name and Resume. Status loads when the game is opened. | Side with the engineer | A list that shows stale "your turn" is worse than one that shows none. |
| C10 Name and placement | Name: **Volley**. Placement: a separate "Send a sound" entry on Home, outside the Classic/Chain toggle. | Concede the name; hold the placement | The PM's point that "Back & Forth" has no noun for one game is correct, and I was already using "volley" as that noun. The owner should check the clash with the existing voice-games company. On placement: the toggle today chooses how the primary button behaves for one phone in one room, with setup and a per-format help sheet. Volley has no setup, a different privacy promise (A9 is easier to state when it is visibly separate), and it owns the "Your games" list. Smallest version: whatever the facilitator rules, the button reads "Send a sound" and the games list sits directly under it. |
| C11 Scope | If it must shrink by a third, from the design side cut in this order: knock-and-admit (use the manual item), the round label, the guess. Do not cut the nudge, the reveal-first order or the one-tap restart. | n/a | The real-device spike should stay a gate; the cold open depends on it. |

One item outside the list: the engineer cut "sharing a remote round as a WAV". The audio is deleted after the next round, so a keepsake matters more here than in Classic. Keep "Save this clip" only if the existing four-part export accepts the four decoded buffers unchanged; if it needs work, cut it.

## 2. Answers to questions addressed to me

**Engineer**
1. Names: yes, both optional. Player 1 on the send screen (remembered). Player 2 on the reveal, after the payoff. Default "Your friend".
2. Order: yes, the result of your last sound comes first. Do not offer a Skip control, but do not gate on playback finishing either; Continue is always live.
3. While waiting the sender sees whose turn it is, time left in soft words, and Nudge. The nudge prompt comes after every send, as the last step of every visit (A2).
4. No reaction on the reveal.
5. A line on the invite landing while seat 2 is open, "Sent this yourself? Open it in the browser you recorded in", plus the Home list. No dialog.

**PM**
1. Reveal first, then the new sound. Two screens, each fitting 390×660 without scrolling; the reveal's primary action leads to the copy.
2. For the copier, yes, provided the reveal is sequenced (their flipped copy, then the original) and not a bare grid. For the recorder the matrix is thinner; the smallest addition is the guess carried in the nudge text (C1), which needs no build beyond a text field.
3. Yes: unlimited listens with no switch, ideas kept.
4. The nudge is always the player's own message, prefilled and editable, through their own share sheet. The app never sends anything, counts nudges or shows a "last nudged" time. The button label is "Remind Ben", and the text for a repeat is lighter than the first ("Still waiting on your copy").

## 3. Final flow

**First serve (Player 1)**
1. Home. "Friend not here? Send a sound."
2. Record (existing screen). "Record a secret phrase. Up to 5 seconds."
3. Send. "Send it to a friend." Name field, upload notice once ("Sending uploads this sound so your friend can hear it. Deleted after 2 days without play."), Share, Copy link, "Hear what they'll get".
4. Waiting (below).

**Cold open (Player 2)**
1. Landing. "Ana sent you a backwards sound." One Play button. Small print: "Sent this yourself? Open it in the browser you recorded in."
2. Listen and copy. "Copy it as closely as you can. Then we flip yours back." The mic prompt appears on the first hold. No mic: "Open in Safari/Chrome to record" with Copy link.
3. Review. "Send it" (final; the upload notice shows here once).
4. Flipped. "Here's you flipped back…" auto-plays.
5. Guess. "What did Ana say?" Text field, Reveal, Skip.
6. Reveal. The original plays; phrase text if an idea was used; the four-clip grid; "Volley 1"; optional name ("Sign it"). Primary: "Send one back".
7. Record, then Send as for Player 1. Share text: "I guessed '…'. Hear how I did, then it's your turn."
8. Waiting.

**Return visit (either seat, a finished round and a new sound waiting)**
1. Result. "Ben had a go at yours." One tap plays Ben's copy flipped, then the grid. Primary: "Now copy Ben's".
2. Then cold-open steps 2 to 8, without the landing.

**Return visit, nothing sent back yet (C3)**
1. Result, as above.
2. "Ben hasn't sent one back yet." Primary: "Remind Ben". Secondary: "Send another yourself". If Ben's sound arrives first: "Ben just sent one. Copy his first."

**Waiting**
"Waiting for Ben. Fades in about a day." Remind Ben. Delete this game. If a knock is pending: "Someone is trying to join from a new browser. If that's Ben, let them in."

**Expired**
"This one went quiet. Games fade after 2 days without a new sound." Primary: "Send Ana a fresh sound".

**Full game (third person)**
"This game is between two people." Primary: "Start your own". Secondary: "This is my game" (the knock).

## 4. What I got wrong in round 1

- **The 7-day invite.** It ignored that the sender's own identity may not last that long.
- **"They've listened".** I proposed a status that needs a write on listen in the same paper where I argued that opening and listening should commit nothing.
- **The personalised preview card.** I treated the link as if it arrived cold. It arrives from a friend.
- **Withholding the forward original.** A server requirement to defend against something I had already said did not matter.
- **The tab title and "the tab lives in the browser".** In-app browsers have no tabs. The tab title is harmless on desktop but should not be listed as a mechanism.
- **"After sharing, the page becomes the waiting state."** The page cannot know a share was completed. The waiting state must appear as soon as the sound is uploaded, with Share on it.
- **The guess as server state.** The fun was never in storing it.
