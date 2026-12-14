# Spec 13: Chain turn screens

Work package 13 of the Chain format. Contract: [ARCHITECTURE.md "Chain format > Screens"](../ARCHITECTURE.md#screens), copy: [chain-mode/UX-SPEC.md](../chain-mode/UX-SPEC.md) (Record, Pass, Listen and copy), requirements T1–T4 in [chain-mode/PRD.md](../chain-mode/PRD.md). Plan: [plans/13-chain-turn-screens.md](../plans/13-chain-turn-screens.md).

## What was built

Every Chain change is an early `isChain` / `getLinkPosition(state) !== undefined` branch; Classic takes the original code path with the original strings and class names.

- **`TurnHeader`**: Chain shows `Link x/N` (from `getLinkPosition`) instead of `Turn x/y`. New optional prop `showCounter` (default `true`). The quit sheet reads "Recordings from this chain will be lost." in Chain (no scores exist there).
- **`RecordScreen`** (link 1): kicker "🤫 Chain starter", hint "Up to 5 seconds. Don't let **anyone** hear!". Title, idea button, Play back, Retake and **Lock it in 🔒** unchanged.
- **`PassScreen`**: role chip becomes the text counter "🦜 Link k of N" (P25); body "{holder}, hand it over. Everyone else: cover your ears!" (P24), holder = this hop's recorder, i.e. the player who just recorded. Button unchanged ("I'm Cleo, let's go"). `passToRecorder` in Chain (only after Play again) shows "🤫 Link 1 of N" and "Everyone else: cover your ears!".
- **`ImitateScreen`**: listens to `getClipByRef(gameId, getListenSource(state, turn))` (Classic resolves to the same `turn:reversed` as before). Chain copy:
  - kicker "🦜 Link k of N"; title "Copy this backwards sound" (link 2) or "Copy {previous name}'s sound" (links 3+; previous = the hop's recorder);
  - record hint "Copy every weird sound!" (link 2) or "Copy it exactly as you hear it." (links 3+); locked hint unchanged;
  - "Hold the phone to your ear 👂" on its own line under the pips while listens remain; out of listens the existing "Go with your gut 💪" replaces it;
  - confirm "Pass it on →", or "Finish the chain 🎉" when `position === total`. "Flip it! 🔄" is Classic only.
  - 3-listen cap, mic lock until first listen, forwards Play back and unlimited retakes are the shared Classic code, untouched.

**No reversed self-playback:** the only playback of a player's own take is `TakeActions` on `take.buffer` (forwards). `imitationReversed` is still stored (architecture) but no Chain turn screen reads it; Pass plays nothing.

## Deviations and forks (flagged)

1. **Pass header counter hidden in Chain.** The card chip already reads "Link k of N"; a second "Link k/N" pill in the header would repeat it. Header keeps only ✕ on Chain pass screens. Smallest option consistent with P25.
2. **Imitate kicker `short:hidden` in Chain** (Classic: `tiny:hidden`). It repeats the header counter; hiding it at ≤700px tall keeps room for a two-line "Copy {12-char name}'s sound" at 390x660. Chain title also gets `overflow-wrap:anywhere`.
3. **Record title kept** as "Record a secret phrase". ARCHITECTURE mentions "Start the chain" as copy; UX-SPEC (the copy source) lists only kicker and hint changes, so UX-SPEC won.
4. **`passToRecorder` copy after Play again** isn't specified beyond "Pass the phone to Ben"; chip "🤫 Link 1 of N", body "Everyone else: cover your ears!" (the holder isn't derivable without extra state).
5. Chain quit-sheet copy drops "Scores" (not in UX-SPEC; Classic unchanged).

## Known gaps

- No visual verification: dev server and browser were off limits for this package. Fit numbers below are estimates from the spec 09 budget.
- No component tests (Vitest runs in `node` without a DOM, as before). Engine selectors used here are covered by spec 10 tests.
- The debug strip's `link x/N` info line (GameApp) is still not wired (not in this package's paths).

## QA must look at (`?fakemic=1`, 390x660 and 360x600)

- **Imitate, Chain, locked and unlocked:** the extra "Hold the phone to your ear 👂" line adds ~30px to the listen card. Estimated slack is small (~25–35px) at both sizes; check for body overflow, especially with a 12-character previous name ("Copy Christopher's sound" may wrap to 2 lines) and in the review state (listen card + TakeCard + footer).
- **Pass, Chain:** body line "Christopher, hand it over. Everyone else: cover your ears!" wraps to 2–3 lines on a stage card with a 12-character target name; header shows only ✕.
- **Record, link 1:** kicker and hint copy; idea card replaces the hint as in Classic.
- **Walk N=3:** link 2 title says "backwards" and hears the reversed original; link 3 says "Copy {link 2 name}'s sound", hears link 2's raw take, confirm reads "Finish the chain 🎉". N=8: links 2–7 "Pass it on →".
- **Classic regression:** Pass (both variants), Record and Imitate pixel-identical to before (header "Turn x/y", "🦜 Copycat", "Flip it! 🔄").
