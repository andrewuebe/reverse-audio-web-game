# Spec 14: Chain reveal

Work package 14 of the Chain format. Owns `src/screens/ChainRevealScreen.tsx` and `src/components/chain/**`. Contract: [UX-SPEC "Reveal" and "After-reveal actions"](../chain-mode/UX-SPEC.md), PRD RV1–RV5, A1–A2, SH1–SH2, [spec 10](10-chain-engine.md), [spec 11](11-chain-share.md). Plan: [plans/14-chain-reveal.md](../plans/14-chain-reveal.md). Status: built; not yet seen in a browser (by instruction).

## What was built

**`ChainRevealScreen`** (phase `chainReveal`), one screen, two states:

- **State A, Gather round:** stage card "🎉 / Chain complete! / Everyone, huddle up. Volume up 🔊". Footer: **Play the reveal** (the accent). The tap calls `unlockAudio()`, switches to State B, fires a 3.5 s confetti burst (`Confetti` from `@/components/turn`, hidden under reduced motion) and starts the auto-play: target, 0.6 s, ending, once.
- **State B** (`Screen fit`; only the list region scrolls), top to bottom:
  1. Chain line `chainLine(names)`: full "Ana → Ben → Cleo" up to 26 characters, otherwise "Ana → … → Dev"; CSS truncation as a last resort.
  2. `ChainHeadline`: stage card with two tiles, "The target / Ana, backwards" and "Where it ended / Dev’s copy". Playing tile: `play` border + 4px play ring + "🔊 Playing…" pill (the 🔊 pulses only with motion allowed). Idle: play-icon disc. Tapping the playing tile stops; tapping anything else replaces the current clip, so any tap cancels the rest of the auto-play.
  3. `PhraseRow` (raised card): "What did Ana actually say?" until the original has played, then “phrase” (lead size) or "Ana, tell everyone what you said". Small secondary **Original** button (stop icon + "Stop" while playing, row gets an inset play ring).
  4. **Play the whole chain** (secondary, block): target then links 2..N with 0.5 s gaps; label/icon become Stop in `play` colours; the active row is ringed and `scrollIntoView({ block: 'nearest' })` (instant under reduced motion).
  5. "Who got closest? Argue it out." (copy only, `secondary` text).
  6. Link list (`ChainLinkRow`, 56px): number, avatar, name, "· backwards" (row 1, plays the target) or "· copy", round play button that becomes a lilac Stop; playing row gets `play` border + inset ring.
  7. End of list: `ChainShare` (**Share the chain**, secondary, feedback line "Shared!" / "Saved to downloads" / error via recap's `shareFeedback`, privacy line "🔒 Only leaves your phone if you share."), then **Change players** (`NEW_GAME`) | **Home** (`QUIT`).
- **Footer, one accent:** "Hear what Ana said ▶" (plays the original and fills the phrase row) until the original has played once (from the footer or the Original button), then **Play again** with a second line "Ben starts next" (`settings.players[1]`, matching `rotateStarter`) → `PLAY_AGAIN`.
- One clip at a time everywhere; the same clip lights up in every place it appears (target tile and row 1, ending tile and row N). Everything stops on unmount and before each dispatch.

**Analytics:** `chain_clip_played { gameId, link, kind }` on taps: tiles/rows (`target` for link 1, `take` otherwise), Original (`original`, link 1), whole chain (`all`, link = N). `clip_shared { gameId, format: 'chain', links, result }` for every outcome, including a failed build.

**Share:** `buildSequenceClip(getChainShareOrder(state).map(r => getClipByRef(gameId, r)))` runs synchronously inside the tap, then `shareClip(blob, chainShareMeta(starter, last))` (filename from `chainShareFilename`, title "Backtalk chain", text "Ana → … → Dev: how far did it drift? 🦜"). Playback stops when Share is tapped.

**`src/components/chain/`:** `chain.ts` (pure: `refKey`, `nameOr`, `chainLine`, `linkSubLabel`, `clipKindForPosition`, `phraseRowText`, `chainShareMeta`, `HEAR_LABEL_FULL_MAX`), `chain.test.ts` (11 tests), `useChainPlayer.ts`, `ChainHeadline.tsx`, `ChainLinkRow.tsx`, `PhraseRow.tsx`, `ChainShare.tsx`, `index.ts`.

## Deviations

- **`useChainPlayer` instead of `useReel`.** The architecture says to reuse `useReel`, but its `playAll(turnIndex, clips)` tags every clip with one turn index and kind (`imitation` for links 2..N), so the active row can't be known, and its gap is fixed at 0.35 s (the spec wants 0.6 s and 0.5 s). The new hook copies the same token pattern (about 70 lines) over `playBuffer` / `playSequence` with per-clip keys and a gap argument. Recap is not edited.
- **Phrase row may use two lines** (`line-clamp-2`). The longest built-in idea (26 characters) can't fit one line beside the Original button at 360px. Under 380px wide the idle play icon on Original is hidden to keep two lines for "What did {12-char name} actually say?".
- **Footer label for long names:** names over 10 characters drop " said" ("Hear what Abcdefghijkl ▶"); the name truncates as a last resort (same pattern as PassScreen).
- **Play again double-tap guard:** Play again appears under the same finger as "Hear what Ana said", so it ignores taps for 700 ms after the swap. Not in the docs; smallest fix for an accidental end-of-reveal.
- **Home has no confirm.** The app only confirms quitting mid-game (TurnHeader); Recap's Home dispatches `QUIT` directly, and the game is over here too.
- **Auto-play is not tracked** as `chain_clip_played`, so the "exploration beyond the headline" metric counts taps only.
- **ShareIcon** is imported from `@/components/recap/icons` (not re-exported from the recap index; recap untouched).

## Known gaps

- Not seen in a browser or on a device (instructions: no dev server/browser). The fit numbers below are estimates from the token sizes.
- No component tests (Vitest runs in `node`); only the pure helpers are unit-tested.
- The headline tiles and rows show playing state with ring + label/icon, but no progress bar.
- During the 0.5/0.6 s gaps the previous clip stays lit until the next one starts.
- If the room never taps "Hear what Ana said" or Original, Play again never appears (by design: UX spec).

## QA checklist (visual and by ear), `?fakemic=1`

1. **Fit:** at 390x660 and 360x600, State B shows chain line, headline, phrase row, Play the whole chain, the argue line and the footer with no body scroll; only the list scrolls, under the footer, with its end (Share, Change players, Home) reachable. Expected list space ≈ 3 rows at both sizes. Check N = 3 and N = 8, default names and 12-character names; no wrapped or clipped button labels ("Hear what … said ▶", "Play again / … starts next", "Play the whole chain", "Change players").
2. **One accent** per state: Play the reveal (A); the footer button (B). Nothing else lime.
3. **Auto-play:** one tap on Play the reveal → target, ~0.6 s pause, ending; each tile lights in turn; plays once. Tapping either tile, the Original, a row or Play the whole chain during it cancels the rest.
4. **By ear:** target = Ana's phrase reversed; Where it ended = the last player's raw take; Original = forwards; row 1 = target, row k = player k's raw take; whole chain = target then 2..N in order with ~0.5 s gaps; never two clips at once.
5. **Whole chain:** active row ringed and scrolled into view (N = 8 at 360x600); button reads Stop in lilac and stops everything; finishes back to idle.
6. **Phrase row:** question → quoted idea after the original plays (with an idea) / "Ana, tell everyone what you said" (without). Footer swaps to Play again / "Ben starts next"; a fast double tap on the footer does not start the next game.
7. **Play again:** next game opens on "Pass the phone to Ben" (rotated starter). **Change players:** Chain setup prefilled. **Home:** Chain still selected. Audio stops on every exit.
8. **Share:** iOS share sheet appears (gesture kept); desktop downloads `backtalk-chain-{first}-{last}.wav`; feedback line appears; WAV contains original, reversed original, links 2..N.
9. **Reduced motion:** no confetti, no 🔊 pulse, no smooth scroll; rings remain.
10. Dev console shows `[track] chain_clip_played` per tap and `[track] clip_shared` with `format: 'chain'`.
