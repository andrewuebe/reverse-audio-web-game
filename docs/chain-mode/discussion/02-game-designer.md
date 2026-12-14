# Round 2: game designer

## 1. Response

**Engineer:** agree throughout. Hops on existing phases keep the loop players know; `getListenSource` isolates the one new rule. One tweak: the last link's confirm reads "Finish the chain", not "Pass it on".

**PM:** agree on no guess, 3 to 8, no Chain Quick play. R7 and R2 settled my two disagreements: D4 (no forward playback) removes the loud-room retry net for no secrecy gain; D9 (last link flipped) is not the owner's wording.

**Rulings:** I accept R5 and R6; "how close" can be judged by ears and arguing. None breaks the brief. Flagged, copy only: "Who got closest? Argue it out." above the list (no control, no state).

**Gap:** after the last take, auto-play would fire before the room gathers. Fix without a new phase: `chainReveal` opens on a local "Gather round" state whose tap starts the auto-play.

## 2. Screen-by-screen spec

Everything fits 390x660 unscrolled except Setup and the reveal list. One accent fill per screen, always the next action; selected/playing use secondary/play (spec 09).

### Home
Wordmark, tagline, one-liner, then a **Classic | Chain** segmented toggle (56px, selected = stage fill + secondary border), last format preselected (Classic first visit).
- Classic: tagline and one-liner unchanged; **Quick play** (accent), [Set up game | How it works]. Taps to recording unchanged.
- Chain: "Say it. Flip it. *Pass it on.*" / "Telephone, backwards. One phrase, copied down the line." **Start a chain** (accent, to Setup), full-width ghost "How it works".
- Privacy line stays; on `short:` the one-liner hides so the toggle fits with the InstallHint.

### How it works (selected format's sheet)
**How Classic works**: existing four steps verbatim (Record: "Say something silly." Pass: "Hand it over. No peeking!" Imitate: "Copy the backwards clip." Reveal: "Your copy gets flipped. Guess what it said!").

**How Chain works**:
1. 🎙️ Start: "Player 1 secretly says something silly."
2. 🔄 Copy: "Player 2 hears it backwards and copies the sound."
3. 📱 Pass it on: "Everyone after copies the player before them."
4. 🎉 Reveal: "Hear where it started and where it ended up."
Note card: "3 to 8 players. Only the listener should hear each clip." Button: **Got it!** (accent).

### Chain setup (may scroll)
"Who's in the chain?" / "Top to bottom is the order." Existing player rows and Add player; no toggles, no rounds. Prefilled Player 1..N, default 4. Sticky footer: "Ana → Ben → Cleo → Dev · about 3 min" (ellipsis), **Start the chain** (accent). Under 3 players: disabled, note "Chains need 3+. Two of you? Play Classic" ("Play Classic" opens Classic setup).

### Record (link 1)
Existing screen. Header "Link 1 of 4 · Ana", kicker "🤫 Chain starter", hint "Up to 5 seconds. Don't let anyone hear!" Idea button, Play back, Retake, **Lock it in 🔒** unchanged. No pass before link 1 (P8).

### Pass (before every link 2..N)
On the stage card, from top to bottom:
- Pill: "🦜 Link 3 of 4".
- Progress dots: done links filled secondary, the current one ringed.
- Avatar, then "Pass the phone to **Cleo**".
- Body: "Ben, hand it over. Everyone else: cover your ears!"
- Button: **I'm Cleo, let's go** (accent).

No audio.

### Listen and copy (links 2..N)
Imitate screen: same layout, pips, mic lock, retakes.

| | Link 2 | Links 3+ |
|---|---|---|
| Kicker | 🦜 Link 2 of 4 | 🦜 Link 3 of 4 |
| Title | Copy this backwards sound | Copy Ben's sound |
| Clip | reversed original | previous link, raw |
| Record hint | Copy every weird sound! | Copy it exactly as you hear it. |

Every link: under Listen, while listens remain, "Hold the phone to your ear 👂"; out of listens "Go with your gut 💪"; locked hint "Listen first, then copy it". After a take: "Nice copy! 🦜", Play back (forwards), Retake, then **Pass it on →** (links 2..N−1) or **Finish the chain 🎉** (last). Links 3+ never mention reversal; no "Flip it" anywhere.

### Reveal (`chainReveal`)
**State A, Gather round:** stage card "🎉 Chain complete!" / "Everyone, huddle up. Volume up 🔊", **Play the reveal** (accent) starts the auto-play.

**State B, the reveal**, from top to bottom:
1. **Header:** "Ana → … → Dev" (middle names collapse when long).
2. **Headline card** (stage, two side-by-side tiles, ~128px): "**The target**" / "Ana, backwards" and "**Where it ended**" / "Dev's copy". Auto-plays target, 0.6 s gap, ending, once. Playing tile: 4px play ring, label "🔊 Playing…"; idle tile: play icon. Both stay tappable (R6's persistent target replay); any tap cancels remaining auto-play.
3. **Phrase row** (raised, one line): "What did Ana actually say?" until the original plays, then the phrase in quotes, or "Ana, tell everyone what you said" if no idea was used. Small secondary "Original" replay.
4. **Play the whole chain** (secondary, block): target, then links 2..N with 0.5 s gaps; active row ringed and scrolled into view; label "Stop" while playing.
5. "Who got closest? Argue it out." (flagged)
6. **Link list:** 56px rows in chain order: number, avatar, name, sub-label, round play button. Row 1 "Ana · backwards" (target), rows 2..N "Ben · copy". Playing row ringed, button becomes Stop. Three players fit entirely; at 8, items 1 to 5 plus two rows show at 390x660 and the list scrolls under the sticky footer.
7. **End of list:** **Share the chain** (secondary) with "🔒 Only leaves your phone if you share.", then Change players | Home.

**Sticky footer, one accent:** **Hear what Ana said ▶** until the original has played (fills the phrase row), then **Play again**, sub-label "Ben starts next". One clip at a time; reduced motion drops pulsing, keeps rings.

### After-reveal actions
- **Play again**: same players rotated by one. The phone is with the last player, so open on the existing `passToRecorder` cover "Pass the phone to Ben", then Record.
- **Change players**: Chain setup, prefilled. **Home**: Chain stays selected. **Share**: one WAV built in the tap (R14).
