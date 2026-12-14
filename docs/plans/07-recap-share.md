# Plan 07: Recap, highlight reel, sharing

Spec: [../specs/07-recap-share.md](../specs/07-recap-share.md). Owns `src/screens/RecapScreen.tsx`, `src/components/recap/**`.

## Approach
- Pure helpers in `src/components/recap/recap.ts` (+ `recap.test.ts`): highlight list (completed turns), "clip of the game" pick (miss > close > correct, then more clips, then more listens used), reel ordering, share filename/title/text, winner headline, share-result feedback copy.
- One screen-wide reel controller hook (`useReel`) built on `playBuffer` / `playSequence` / `stopAllPlayback` so exactly one chip (or one Play all) is active across the screen; stops on unmount. Own chips instead of `PlayButton` because Play all must highlight the active chip.
- Components: `WinnerBanner` (CSS confetti, reduced-motion safe), `Scoreboard`, `ClipChip`, `HighlightCard` (chips, Play all, big Share button + feedback), barrel `index.ts`.
- Missing clips: chip hidden; Play all/Share hidden when the turn has no audio.

## Checklist
- [ ] Pure helpers + tests
- [ ] `useReel` hook
- [ ] WinnerBanner + Scoreboard
- [ ] ClipChip + HighlightCard with share flow + `track('clip_shared')`
- [ ] RecapScreen wiring (actions: Play again / Change players / Home)
- [ ] tsc / eslint / vitest clean; `## Notes` in spec
