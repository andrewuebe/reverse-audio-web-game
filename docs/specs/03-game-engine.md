# Spec 03: Game engine (state, rules, wiring)

**Phase 2, parallel.** Owns `src/game/**` and `src/components/GameApp.tsx`. `src/game/types.ts` already exists (extend only if needed, and say so in Notes). No `next build`/`next dev`.

## Goal
The rules of Backtalk as pure, tested functions, exposed through a React context, with the phase → screen switch wired. See the phase machine and game contract in ARCHITECTURE.md and P1–P8, P12 in DECISIONS.md.

## Modules
- `turnPlan.ts`: `buildTurns(settings): Turn[]`. Solo per P2. Teams per P4: turns alternate team A, team B; each team's recorder pointer advances every time that team plays; imitator = next teammate. `totalTurns(settings)`.
- `scoring.ts`: `getTurnPoints(turn, settings)` → list of `{ id, points }` awards (P3/P4); `getScores(state)` → `ScoreRow[]` sorted desc, stable; `getWinners` (ties allowed).
- `settings.ts`: `defaultQuickPlaySettings()` (P8), `validateSettings(settings)` → list of human-readable problems (name required/unique-ish, counts per P1/P4, rounds 1–5), `makePlayer(name)`, helpers to auto-split players into two teams, load/save `lastSettings` in `localStorage` (guarded for SSR/private mode).
- `reducer.ts`: `initialState`, `gameReducer(state, action)`. Pure; invalid actions for the current phase are ignored (return same state). Details:
  - `QUICK_PLAY` = `START_GAME` with defaults (reuse `lastSettings` names only if it was also a 2-player solo game; otherwise Player 1 / Player 2).
  - `START_GAME`: new `gameId`, build turns, `currentTurn = 0`, phase = `micReady ? 'record' : 'micPrimer'`, set `lastSettings`.
  - `MIC_READY`: `micReady = true`; from `micPrimer` go to `record` when the current turn has no original, else `imitate`.
  - `MIC_LOST`: `micReady = false`, phase `micPrimer` (only from `record`/`imitate`).
  - `SET_PROMPT`, `ORIGINAL_RECORDED` (→ `passToImitator`), `PASS_CONFIRMED`, `LISTEN_USED` (cap `MAX_LISTENS`), `IMITATION_RECORDED` (→ `reveal`), `JUDGE` (→ `turnResult`), `NEXT_TURN` (→ `passToRecorder` or `recap`), `PLAY_AGAIN` (same settings, new `gameId`, fresh turns, phase `passToRecorder`), `NEW_GAME` (→ `setup`), `QUIT` (→ `home`).
- `clipStore.ts`: module-level `Map` keyed `${gameId}:${turnIndex}:${kind}` holding `AudioBuffer`s; `setClip`, `getClip`, `getTurnClips(gameId, turnIndex)`, `clearClips(exceptGameId?)`.
- `GameProvider.tsx`: `useReducer` + context, `useGame()`; hydrates `lastSettings` after mount; persists it on change; clears clips from previous games when `gameId` changes; calls `track()` for `game_started`, `turn_completed`, `game_completed`.
- `index.ts`: public exports incl. selectors `getCurrentTurn`, `getPlayer`, `getTeam`, `isLastTurn`, `getNextTurn`.
- `src/components/GameApp.tsx`: `<GameProvider>` + switch on `state.phase` rendering the screens in `src/screens/` (currently placeholders, other agents fill them; import paths and default exports are fixed). Key the screen by `phase + currentTurn` so local state resets between turns. In development only, add a tiny collapsible debug strip (phase, turn, buttons to dispatch the natural next action) so the flow can be walked before real screens land; it must not render in production.

## Acceptance
- `npx vitest run src/game` green, covering: solo rotation for 2/3/8 players; team plan alternation and teammate pairing; scoring incl. recorder bonus and team totals; full reducer walk of a 2-player 1-round game from `home` to `recap`; ignored out-of-phase actions; listen cap; `MIC_LOST` resume; `PLAY_AGAIN` resets scores and `gameId`.
- Document the public API (exports + signatures + one usage snippet) in `docs/plans/03-game-engine.md` for screen agents.

## Notes

**Built.** `src/game/`: `constants.ts`, `settings.ts`, `turnPlan.ts`, `scoring.ts`, `selectors.ts`, `reducer.ts`, `clipStore.ts` (each with colocated tests, 58 passing), `GameProvider.tsx`, `index.ts`. `src/components/GameApp.tsx` = `<GameProvider>` + phase → screen map (keyed `phase-currentTurn`) + a collapsible debug strip rendered only when `NODE_ENV === 'development'`.

**Public API:** full list with signatures, phase/action table and a screen snippet in [docs/plans/03-game-engine.md](../plans/03-game-engine.md#public-api).

**Decisions / deviations**
- `types.ts` unchanged. Hydrating `lastSettings` uses an engine-internal action `HYDRATE_LAST_SETTINGS` (`EngineAction` in `reducer.ts`), not part of the public `GameAction`; it never overwrites settings from a game started before hydration.
- `gameId` is deterministic (`game-0` → `game-1` …) so the reducer stays pure and StrictMode-safe; uniqueness only matters within a page load (clips are memory-only).
- `START_GAME` accepted from `home` and `setup`; it normalises (trims) settings and is ignored if `validateSettings` reports problems.
- `NEW_GAME` and `QUIT` clear `settings`/`turns` (selectors then return undefined); `lastSettings` is kept. `QUIT` works from every phase except `home`.
- `PASS_CONFIRMED` routes to `micPrimer` if the mic was lost; `MIC_READY` outside `micPrimer` just sets the flag.
- `getTurnPoints` always lists the imitator/team entry (even 0 points) so result screens can show "+0".
- Validation: names required, ≤ 16 chars, case-insensitive unique; ids unique; counts per P1/P4; rounds integer 1–5.
- localStorage key `backtalk:lastSettings:v1`; loaded values are shape-checked and validated.

**Known gaps / for screen agents:** MicPrimerScreen must dispatch `MIC_READY` itself when permission is already granted (P8 skip). Screens must `setClip` before dispatching `*_RECORDED` and tolerate missing clips. No component tests (no jsdom).
