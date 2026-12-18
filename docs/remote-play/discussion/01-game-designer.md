# Remote play, round 1: game designer

Positions first, reasoning after. I accept the owner's loop as written. I propose one addition (a typed guess), one ordering rule (payoff before chore), one mandatory button (the nudge), and one adjustment to the keep-alive (a longer life for an unanswered first invite).

## 1. Where the joy is when nobody is in the room

In Classic the laugh comes from three beats on `RevealScreen`: the copycat's attempt flipped back ("Here's Ben flipped back…"), the guess said out loud, then the original. The room supplies the audience.

Remotely there are two separate payoffs, and they are different in kind.

- **The copycat's payoff is instant and private.** The moment Player 2 taps Send, their own garbled attempt plays flipped back, they guess, and the original plays. Nothing about this needs the other person online. It is the same three beats as Classic, alone, with headphones or on a sofa. This must be the best 20 seconds in the feature, because for a first-timer it is the whole pitch.
- **The recorder's payoff is delayed and social.** Player 1 opens the game hours later and hears a friend's voice mangling their phrase, plus what the friend thought it was. This is the joy of a funny voice note. The audio is from someone you know; that is what makes it land.

**What replaces the room is the chat thread the link was sent in.** The two players already have a place to laugh at each other. We should not build reactions, comments or chat. Our job is to hand each player something worth reacting to and put them one tap from the thread.

One more small payoff costs nothing: after locking in, the recorder gets a "Hear what they'll get" button that plays their own phrase reversed. It gives Player 1 something to enjoy at the moment they otherwise get nothing, and it builds anticipation.

## 2. The shape of a visit: payoff, copy, payoff, serve, nudge

The owner's loop, laid out per visit rather than per step, gives a strong rhythm. After the opening serve, every visit by either player is the same five beats:

1. **Hear how they did on yours** (reveal of the turn you recorded). Skipped on Player 2's first visit.
2. **Copy theirs** (listen to their new clip reversed, record, Send).
3. **Hear how you did** (your copy flipped, guess, original, the matrix).
4. **Send one back** (record your own phrase).
5. **Nudge** (share sheet: "Your turn").

So each visit starts with a reward, contains the game, and ends by passing the ball. One visit per player per volley, one message per volley. That is the rhythm; it needs no rounds.

Rule: **payoff before chore.** If a finished turn is waiting, the reveal shows first, before the new clip to copy. It also guarantees each player has heard a turn before its audio is deleted.

### Player 1, first serve
- Home → "Send a sound" → the existing Record screen (idea button, 5 s cap, play back, retake) → "Lock it in".
- New screen, "Send it to a friend": optional name field ("From: Ana", remembered), the big Share button, "Copy link", and "Hear what they'll get".
- After sharing, the same page becomes the waiting state: "Waiting for your friend", with "Share again".

### Player 2, cold open
Covered in section 5. In short: one tap to hear the clip, hold to record, Send.

### Reveal, copycat's seat (immediately after Send)
- "Here's you flipped back…" auto-plays (the Send tap is the gesture that unlocks audio).
- "What did Ana say?" One text field, a Reveal button, and a Skip link.
- The original plays; the phrase text shows if Ana used an idea.
- The matrix: the existing 2×2 grid from the judge step (Original / Backwards / Copy / Flipped, same hues), plus "Save this clip" using the existing four-part WAV export.
- Primary action: "Send one back" → Record screen.

### Reveal, recorder's seat (next time they open)
- "Ben had a go at yours" → one tap → Ben's copy flipped plays first. This is the funny part, so it leads.
- "Ben guessed: 'purple banana'". Then the same matrix and "Save this clip".
- Below: "Ben sent one back. Your turn." → the copy screen. If Ben has not served yet: "Ben hasn't sent one back yet" plus a Nudge button.

### The handoff where Player 2 becomes recorder
This is the weakest joint in the loop. Player 2 has just had their payoff and can simply close the tab. If they do, Player 1 still gets their reveal (good) but the game has no ball in play. Mechanisms, smallest first:
- "Send one back" is the only primary on the copycat's reveal; no competing accent action.
- State persists. When Player 2 returns, they land directly on "Send one back".
- Player 1's screen says who holds the ball and offers Nudge.
- Not in v1 unless the engineer says it is free: letting either player serve when no clip is in play.

## 3. Dead spots and the smallest mechanism for each

| Dead spot | Mechanism |
|---|---|
| Nobody is told it is their turn (no push, no accounts) | **The nudge.** Every visit ends on a share sheet prefilled with "Your turn" and the same link. This is the notification system. Without it games die silently; it is the one button I would not ship without. |
| "Did they do it yet?" | A plain status line on the game page with three states: "Waiting for your friend", "They've listened" (set when they tap Play, not on page load, so link-preview bots do not trigger it), "Their copy is in". |
| Stale tab | Refetch on `visibilitychange` and focus. Poll lightly while the tab is visible, so two people who happen to be online together get a near-live game for free. Put "Your turn" in the tab title. Never swap the screen under someone who is recording or reviewing a take; show a "New sound from Ben" banner instead. |
| Player 1 has nothing to do after sending | "Hear what they'll get", then the status line. That is enough; do not invent busywork. |
| Lost the link | The link is in the chat thread, which is where people will look. Also a short "Your games" list on Home from `localStorage` (name and a Resume button, status fetched on tap). |
| Dead link after expiry | Never a dead end: "This one went quiet. Send Ana a fresh sound" starts a new game in one tap. |
| Opened at a bad moment (on a bus, cannot record) | One reassuring line under the listen button: "Not a good time? This link keeps for N days." |
| Link forwarded to a third person | "This game is between Ana and Ben. Start your own." It is a free acquisition moment. |

A correction to one of the owner's reasons: a persistent link does not remove the need to message the friend each time, because nothing else can tell them it is their turn. What it removes is hunting for the right link; any old message in the thread still works. That is a real benefit and I would keep it, but the nudge message is part of the loop, so it has to be one tap.

## 4. Is endless back-and-forth with a 2-day keep-alive the right shape?

Yes. Endless is right for the reason the owner gives: Player 2 is a full participant from their first visit, not a guest in Player 1's game. A fixed-length game would also need an ending screen, a rematch flow and a winner, all of which are scope.

What gives it rhythm without rounds or scores:
- The five-beat visit above.
- **One number: the volley count** ("Sound 7"). It is cooperative, like a streak; both players own it. It costs one integer and gives long games a reason to continue.
- The keep-alive itself, shown softly ("Keeps going while you both play"). No countdown timers in v1; pressure is wrong for a wind-down game.

**My one challenge to the TTL:** two days is fine between active players, but it will break the first invite. Links sent on a Friday night get opened on Monday. A first-time player whose first contact with BackWords is an expired page is lost for good, and the sender never learns why. Smallest fix: an invite that nobody has answered yet lives 7 days; once the first copy arrives, the owner's 2-day rule applies.

**Judging: none.** Classic's verdict exists to feed a scoreboard, and there is no scoreboard here. A verdict would also add a third handoff per turn (record, copy, judge) and a third wait. The next recording is the response.

**But keep a guess.** Without a committed guess, the copycat hears the original and thinks "I knew that", and the recorder only learns that their friend sounded silly. With one typed line, the recorder gets "Ben guessed: purple banana", which is often funnier than the audio. Classic's guess is spoken (P5) because the room hears it; here nobody does, so it must be typed. It is optional and skippable, stored as a short string with the turn, and never scored. If scope is tight this is the first thing I would give up, but it is the piece that keeps this a guessing game and not just a voice filter.

**Reactions:** cut. The chat thread already does this better than three emoji buttons would.

## 5. What carries over and what changes

Carries over unchanged:
- Hold-to-record, level meter, silence trim, 0.4 s minimum, 5 s cap, "too quiet" rejection.
- Recorder's review: play back, retake, lock in (P9). "Give me an idea" stays; it matters more remotely because nobody is there to egg you on, and it gives the reveal a phrase to print.
- Unlimited retakes for the copycat, with forwards playback of their own take.
- The four-clip matrix and its colour coding. The four-part WAV as the keepsake.

Changes:
- **Listens are unlimited, always.** No "Limit listens" switch. Nobody is watching, a reload would reset any cap, and P26 already made unlimited the default.
- **You never hear your own copy flipped before sending.** In Classic "Flip it!" is the commit. Remotely the commit is Send. If a copycat could flip, retake and flip again, they would grind until it was right and the comedy would be gone. Send is final: one copy per turn, no undo.
- **The original forwards is not playable on the copycat's device until their copy is sent.** I do not care about determined cheats (anyone can reverse a clip); I care that the honest path has no accidental spoiler.
- No pass screens, no "don't peek", no "hold the phone to your ear".
- No mic-locked-until-first-listen rule is needed, but keep it: it teaches the order to a first-timer.
- Lock in gains a consequence line the first time: sending uploads the clip. See section 8.

## 6. Player 2's first 20 seconds

They arrive from a chat app, possibly in an in-app browser, and may never have heard of the game. Principle: **the hook comes before every ask.** They hear the strange sound before we ask for a microphone, a name or any reading.

1. Tap the link. The page is the game, not a marketing page: "Ana sent you a backwards sound" and one large Play button. No "How it works" sheet, no Home, no format toggle.
2. Tap Play (tap 1). The reversed clip plays. Under it: "Copy it as closely as you can. Then we flip yours back."
3. Hold to record (tap 2). The browser's mic prompt appears here, in context, with one line of primer copy above the button in place of the full primer screen. Release.
4. Tap Send (tap 3). Their flipped copy plays immediately.

Three taps and one permission prompt from link to payoff. The name field for Player 2 ("Sign it: ___", optional, default "Your friend") appears on the reveal, after the payoff, never before.

Seat claiming, from the design side: opening and listening should commit nothing. I would make **the first device to send a copy** become Player 2. Link-preview bots never record audio, an in-app browser that cannot open the mic has not burned the seat, and "Open in your browser" still works afterwards. The engineer owns whether that is sound.

If the mic is unavailable (some in-app browsers), show "Open in Safari/Chrome to play" with a Copy link button. Do not show a generic permission error.

## 7. The share moment

The link competes with everything else in the thread. It needs a human sender, a dare and a low cost.

- **Message text (prefilled, editable):** "I recorded something backwards. Bet you can't work out what I said." then the link.
- **Preview card:** title "Ana sent you a backwards sound". Description "Listen, copy it, hear yourself flipped. 30 seconds. No app, no sign-up." Image: the BackWords mark over a waveform, in the party colours. The sender's first name in the title is what gets the tap; a generic card reads as spam.
- **Link:** short and on our own domain, for example `/s/k7Qm2x`. No query-string soup.
- **Nudge text on later turns:** "Your turn. I sent one back." with the same link.
- Use the system share sheet where available; "Copy link" is always visible next to it for desktop.

## 8. Name

Candidates: Back & Forth, Volley, Boomerang, Long Distance, Pen Pals, Echo, Send a Sound.

**Pick: "Back & Forth".** It describes the loop exactly, it plays on BackWords and on reversal, and it sits naturally beside Classic and Chain. The button verb is "Send a sound". "Boomerang" is the most charming, but it is already a well-known product name for reversed video loops. "Volley" is good as the in-game noun for one exchange, which is how I have used it here.

On Home I would not add a third segment to the Classic/Chain toggle. Those two mean "one phone in this room"; this is a different situation and has no setup. Give it its own entry under the toggle: "Friend not here? Send a sound."

## 9. Cut from v1

- Scores, verdicts, reactions, any "who is better" view.
- History of past volleys. Agreeing with the owner: keep only the turn just finished and the clip in play; delete a turn's audio when the next copy arrives. "Save this clip" is the player's archive.
- Push notifications, email, any reminder we send ourselves.
- More than two players, group games, spectators.
- The listen cap, teams, rounds.
- Avatars, profiles, typed chat.
- A UI for moving a game to another device (the engineer may still need a recovery path; it does not need a screen).
- A countdown showing time left before expiry.

## 10. Open questions

For the engineer:
1. Can the seat be claimed by the first device to send a copy, with nothing committed on open or listen? What does a player who clears storage or switches device see?
2. Can each player's tab hold their seat in the URL (so the tab really does "live in the browser") while the Share button always emits the neutral game link? What happens when someone copies the address bar instead?
3. Can the server withhold the forwards original until the copy is in, or is that not worth the cost given clips are reversible anyway?
4. Is light polling while visible acceptable, and can the "They've listened" state be had for one timestamp?
5. Can the preview card carry the sender's first name without a slow dynamic image? Text-only personalisation is enough.
6. Is "either player may serve when no clip is in play" cheap, or does it create a race we do not want in v1?
7. Can we reliably detect an in-app browser with no microphone before the player holds the button?

For the PM:
1. Will the owner accept 7 days for an unanswered first invite, keeping 2 days afterwards?
2. Is the typed guess in v1? I say yes; it is my only addition to the owner's loop.
3. Home placement: separate entry (my position) or third format in the toggle?
4. Privacy copy. "Nothing leaves your phone unless you share" stops being true for this feature. I would say it plainly at the send step: "Sending uploads this clip so your friend can hear it. It's deleted when the game moves on, or after 2 days of quiet." Classic and Chain keep their promise.
5. Metrics I would watch: invites answered, time from open to first copy sent, share of copycats who serve back, volleys per game.
6. A forwarded link can put a stranger's voice in front of someone. Is "between two people who chose to share a link" enough for v1, or do we need a "leave this game" control?
