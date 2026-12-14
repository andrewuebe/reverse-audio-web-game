# Plan 14: Chain reveal

Owner paths: `src/screens/ChainRevealScreen.tsx`, `src/components/chain/**`. Spec: `docs/specs/14-chain-reveal.md` (written at the end).

- [ ] Read docs (UX-SPEC Reveal, PRD RV/A/SH, specs 09/10/11, ARCHITECTURE Chain) and recap/audio/ui code
- [ ] `chain.ts` pure helpers: chain line collapse, ClipRef key, link sub-label, phrase row text, share meta, analytics kind
- [ ] `chain.test.ts`
- [ ] `useChainPlayer.ts`: one-voice controller (single / auto / all), configurable gaps, per-clip identity, stop on unmount
- [ ] `ChainHeadline.tsx` (two tiles, playing ring + "🔊 Playing…")
- [ ] `ChainLinkRow.tsx` (56px row: number, avatar, name, sub-label, round play/stop)
- [ ] `PhraseRow` + `ChainShare` (sync WAV build in tap, privacy line, feedback, clip_shared)
- [ ] `index.ts`
- [ ] `ChainRevealScreen.tsx`: State A (Gather round) → State B; footer accent swap; whole-chain playback with scroll-into-view; analytics; confetti
- [ ] Verify: tsc, eslint (own paths), vitest
- [ ] Commit(s)
- [ ] Write `docs/specs/14-chain-reveal.md`

## Decisions / forks
- (filled as I go)
