# Plan 14: Chain reveal

Owner paths: `src/screens/ChainRevealScreen.tsx`, `src/components/chain/**`. Spec: `docs/specs/14-chain-reveal.md` (written at the end).

- [x] Read docs (UX-SPEC Reveal, PRD RV/A/SH, specs 09/10/11, ARCHITECTURE Chain) and recap/audio/ui code
- [x] `chain.ts` pure helpers: chain line collapse, ClipRef key, link sub-label, phrase row text, share meta, analytics kind
- [x] `chain.test.ts` (11 tests)
- [x] `useChainPlayer.ts`: one-voice controller (single / auto / all), configurable gaps, per-clip identity, stop on unmount
- [x] `ChainHeadline.tsx` (two tiles, playing ring + "🔊 Playing…")
- [x] `ChainLinkRow.tsx` (56px row: number, avatar, name, sub-label, round play/stop)
- [x] `PhraseRow` + `ChainShare` (sync WAV build in tap, privacy line, feedback, clip_shared)
- [x] `index.ts`
- [x] `ChainRevealScreen.tsx`: State A (Gather round) → State B; footer accent swap; whole-chain playback with scroll-into-view; analytics; confetti
- [x] Verify: tsc, eslint (own paths), vitest (209 pass)
- [x] Commit(s)
- [x] Write `docs/specs/14-chain-reveal.md`

## Decisions / forks
- Own playback hook instead of `useReel` (its Play all can't identify the active row and has a fixed 0.35 s gap).
- Home has no confirm (Recap doesn't either; the game is over).
- Auto-play does not fire `chain_clip_played` (taps only, so the metric measures exploration).
- Play again ignores taps for 700 ms after replacing "Hear what Ana said" (double-tap guard).
