# Plan 03: Game engine

Spec: [../specs/03-game-engine.md](../specs/03-game-engine.md). Owns `src/game/**`, `src/components/GameApp.tsx`.

## Checklist
- [x] `constants.ts` + `settings.ts` (+ tests): defaults, validation, team split, localStorage load/save
- [x] `turnPlan.ts` (+ tests): solo (P2) and teams (P4) plans, `totalTurns`
- [x] `scoring.ts` (+ tests): turn awards (P3/P4), scoreboard, winners
- [x] `selectors.ts` (+ tests): current/next turn, player/team lookup, last turn
- [x] `reducer.ts` (+ tests): full phase machine, out-of-phase ignores, listen cap, MIC_LOST resume, PLAY_AGAIN
- [x] `clipStore.ts` (+ tests)
- [x] `GameProvider.tsx`: context, hydration/persist of lastSettings, clip cleanup, track()
- [x] `index.ts`: public exports
- [ ] `GameApp.tsx`: provider + phase switch + dev-only debug strip
- [ ] Public API documented below; `## Notes` in spec

## Public API
(filled in at the end)
