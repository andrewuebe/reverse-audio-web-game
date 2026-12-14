# Round 1: game designer position

Telephone is funny because of the gap between start and end, revealed at once to a room kept in the dark. Every call below protects that gap. Anything marked **[Addition]** is mine, not the owner's, and is an open question for the orchestrator.

## 1. Turn by turn

**Link 1 (starter).** Same as today's Record screen: idea button, hold to record, play back forwards, retake, confirm (P9). Only copy changes: "Start the chain". The starter is the only person who ever hears the phrase forwards before the reveal.

**Pass cover between every link.** Reuse PassScreen: "Pass the phone to Sam", plus a link counter ("Link 3 of 5") and progress dots. No audio, no names of earlier links' content. Copy for the rest of the room: "Everyone else: cover your ears and hum." That is a comedy beat, not just a rule.

**Link 2.** Imitate screen as today: hears the *reversed* original, 3 listens (P7 pips), unlimited retakes, listens never reset. The one difference the owner requires: **no "Flip it"**. Their take is stored raw and passed on.

**Links 3..N.** The same screen, but the clip is the previous player's raw take. The player is told nothing about reversal. They need one instruction only: "Copy exactly what you hear." Same 3 listens, same retakes.

**Own-take playback?** Yes, forwards only: it is exactly what the next person hears, so it reveals nothing, and it is the PRD's noisy-room retry net. The owner's ban on hearing it *reversed* stays strict.

**Secrecy with one phone.** The real leak is not the screen, it is the speaker. If Link 2's listens play out loud, Link 5 has heard the reversed original and the chain stops mutating. Mitigations within the mechanic:
- Listen and play-back buttons carry "Hold the phone to your ear" copy on the cover and on the listen card.
- Pass cover tells the next player to step aside; the room covers ears.
- Recording players are told to turn away and say it quietly (same as today's secret recorder).
The web cannot route to the earpiece, so copy and ritual are the enforcement.

**After the last link** there is no pass to a person: a "Gather round" cover ("Everyone, huddle up. Turn the volume up.") with one button into the reveal.

## 2. The reveal

Two parts, in this order.

**A. The headline (auto, one screen).** Play, with big labelled cards lighting up as each plays:
1. "The target": the reversed original (what Link 2 heard).
2. "Where it ended up": the last player's raw take.
Then one primary button: **"What did Ana actually say?"** plays the original forwards (and shows the idea text if used). This is essential: it is the punchline. All three stay replayable.

**B. Step through the chain.** One link per screen, from Link 2 to the last ("Link 3 of 5: Sam"), mirroring RevealScreen's judge step: a pinned "Target" button, a "Sam's copy" button, and the three existing verdict buttons (Nailed it / Close / Nope) measuring how close this copy sounds to the target. Tapping a verdict auto-advances. An 8-row list with verdicts cannot fit 390x660; one link per screen can.

**Who judges?** The starter, as in P3/P6 (they know the phrase best); the room keeps them honest. Smallest consistent answer.

**[Addition] Flipped copies at the reveal.** Flipping a copy back to forwards is very funny and does not change play (it only exists after the chain ends), but it doubles the buttons. Recommend it only on the last link in part A, as a "Flip it back" chip.

## 3. Home screen

Keep the layout; make it mode-aware.
- A two-option segmented toggle under the tagline: **Classic** / **Chain** (selected = stage fill + secondary border, per spec 09). Default = last used (P12), Classic on first visit.
- The primary keeps its slot: "Quick play" for Classic (unchanged, so the 3-tap path is intact: Quick play, primer, hold). For Chain it reads "Start a chain" and opens a one-screen setup (player count stepper, default names, Start).
- The ghost "How it works" button opens the sheet *for the selected mode*. Chain's sheet: three steps (Say it. Copy the backwards sound. Copy the copy.) plus a reveal step.
- The one-liner under the tagline swaps per mode.

Chain is 4 taps to recording (toggle, Start a chain, Start, hold; primer only if needed). The 3-tap rule is a Classic requirement and remains met.

## 4. Gaps, smallest answers

| Gap | Options | Recommendation |
|---|---|---|
| Scoring | None; per-link points 2/1/0; "closest link" award | **No points.** Verdicts show as badges. [Addition] a "Closest to the target" callout on the end screen for the best verdict(s). Points invite arguing over 8 judgements and slow the reveal. |
| Rounds | 1 chain per game; N chains with rotating starter | **One chain per game.** "Play again" starts a new chain with the next player as starter **[Addition]**, same names and length. |
| Chain length | 2–8; 3–8 | **3–8, default 4.** Uses existing MAX_PLAYERS. Above 6 the wait gets long; setup hints "about N min". |
| 2 players | Allow; block | **Block, with a nudge**: "Chains need 3+. Two of you? Play Classic." With 2 there is no copy of a copy, so it is Classic without the flip, which is worse than Classic. |
| Names | Count only; names | **Names, prefilled "Player 1..N"**, from lastSettings. Pass covers need a name to be readable at arm's length. |
| End screen | Recap reuse; new | **Chain recap:** a row of link chips with verdict badges, "Play the whole chain" (target, every link in order, then the original forwards), Share (one WAV in that order, per P11), Play again (sticky primary), Change players, Home. |

## 5. Risks to the fun

- **Leakage collapses the chain.** Ear-to-phone copy, hum ritual (above). Biggest risk; test it with a real group first.
- **Downtime.** At 8 players, Link 8 waits about 5 minutes. Default 4, show progress dots on every cover so the room sees the chain grow, keep 5 s clip cap.
- **Garbage in, flat ending.** A mumbled link turns everything after to mush. Existing min-length and silence rejection apply to every link, and the forwards-original punchline lands even when the chain dies.
- **Judging fatigue.** Auto-advance on verdict, plus a "Skip to the end" ghost button on the step-through.
- **"Do I reverse it?" confusion for Link 3+.** Never mention reversal on their screen; one instruction, same every link.
- **Classic regression.** Toggle defaults to Classic; Quick play path untouched; Classic's How it works copy unchanged.

Open questions: flipped last link at the reveal; "closest link" callout; rotating starter on Play again; whether the starter judges or the room votes aloud.
