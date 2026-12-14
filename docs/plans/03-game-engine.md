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
- [x] `GameApp.tsx`: provider + phase switch + dev-only debug strip
- [x] Public API documented below; `## Notes` in spec

## Public API

Import everything from `@/game` (all types from `src/game/types.ts` are re-exported too). Screens are **prop-less default exports**; `GameApp` renders the one for `state.phase`, keyed by `` `${phase}-${currentTurn}` `` (local state resets every phase/turn). `PassScreen` serves both `passToRecorder` and `passToImitator`: branch on `state.phase`.

### Context
```ts
GameProvider: (props: { children: ReactNode; initial?: GameState }) => JSX.Element  // already mounted by GameApp
useGame(): { state: GameState; dispatch: Dispatch<GameAction> }                     // throws outside the provider
gameReducer(state, action): GameState;  initialState: GameState                     // pure; for tests
```

### Selectors (pure; pass `state`)
```ts
getCurrentTurn(state): Turn | undefined          // undefined when no game (home/setup)
getNextTurn(state): Turn | undefined             // undefined on the last turn
isLastTurn(state): boolean                       // use for "Next turn" vs "See results" label
isFirstTurn(state): boolean                      // turn 0 of a game
getPlayer(state, playerId?): Player | undefined
getTeam(state, teamId?): Team | undefined
getTurnPeople(state, turn = current): { recorder?: Player; imitator?: Player; team?: Team }  // team only in teams mode
getListensLeft(turn?): number                    // MAX_LISTENS - listensUsed, ≥ 0
getTurnPoints(turn, settings): PointsAward[]     // [] until judged; solo: imitator always listed (even 0), recorder +1 on correct; teams: [{ id: teamId, points }]
getScores(state): ScoreRow[]                     // per player (solo) / per team (teams), desc, ties keep settings order
getWinners(state): ScoreRow[]                    // everyone sharing the top score
buildTurns(settings): Turn[];  totalTurns(settings): number
type PointsAward = { id: string; points: number }
```

### Settings helpers (for SetupScreen / HomeScreen)
```ts
makePlayer(name: string, teamId?: TeamId): Player        // unique id
defaultTeams(): Team[]                                   // [{A,'Team A'},{B,'Team B'}]
defaultQuickPlaySettings(): GameSettings                 // solo, Player 1 / Player 2, 2 rounds
splitIntoTeams(players): Player[]                        // alternate A,B,A,B…
teamMembers(settings, teamId): Player[]
withMode(settings, mode): GameSettings                   // solo strips teams; teams auto-splits + default teams
normalizeSettings(settings): GameSettings                // trims names (START_GAME does this anyway)
validateSettings(settings): string[]                     // human-readable problems, [] = OK
isValidSettings(settings): boolean
loadLastSettings(): GameSettings | null;  saveLastSettings(s | null): void   // provider already does this; prefer state.lastSettings
```
Constants: `MAX_LISTENS = 3`, `MIN_ROUNDS = 1`, `MAX_ROUNDS = 5`, `DEFAULT_ROUNDS = 2`, `MIN_SOLO_PLAYERS = 2`, `MIN_TEAM_PLAYERS = 4`, `MIN_PLAYERS_PER_TEAM = 2`, `MAX_PLAYERS = 8`, `MAX_NAME_LENGTH = 16`, `VERDICT_POINTS = { correct: 2, close: 1, miss: 0 }`, `RECORDER_BONUS = 1`.

### Clip store (AudioBuffers live here, never in state)
```ts
setClip(gameId: string, turnIndex: number, kind: ClipKind, buffer: AudioBuffer): void
getClip(gameId, turnIndex, kind): AudioBuffer | undefined
getTurnClips(gameId, turnIndex): Partial<Record<ClipKind, AudioBuffer>>
clearClips(exceptGameId?: string): void          // provider calls clearClips(gameId) on every new game
```
Always key with `state.gameId` and `state.currentTurn` (or `turn.index`). Store `setClip(...)` **before** dispatching `ORIGINAL_RECORDED` / `IMITATION_RECORDED`, because the dispatch unmounts the screen. Screens must tolerate missing clips (the dev debug strip advances phases without recording).

### Actions: who dispatches what (anything else in that phase is ignored)
| Phase | Action → next phase |
|---|---|
| home | `QUICK_PLAY` → micPrimer/record · `OPEN_SETUP` → setup · `START_GAME` also accepted |
| setup | `START_GAME {settings}` → micPrimer/record (ignored if `validateSettings` fails) · `QUIT` → home |
| micPrimer | `MIC_READY` → record (turn has no original) or imitate. **MicPrimerScreen should dispatch `MIC_READY` immediately on mount when permission is already granted (P8).** |
| passToRecorder | `PASS_CONFIRMED` → record (or micPrimer if `!micReady`) |
| record | `SET_PROMPT {text?}` (empty/undefined clears) · `ORIGINAL_RECORDED` (after review/confirm, P9) → passToImitator · `MIC_LOST` → micPrimer |
| passToImitator | `PASS_CONFIRMED` → imitate (or micPrimer) |
| imitate | `LISTEN_USED` (dispatch when a reversed-original play starts; capped at 3; retakes don't reset) · `IMITATION_RECORDED` → reveal · `MIC_LOST` → micPrimer |
| reveal | `JUDGE {verdict}` → turnResult |
| turnResult | `NEXT_TURN` → passToRecorder (next turn) or recap (last) |
| recap | `PLAY_AGAIN` → passToRecorder (same settings, new gameId, scores reset) · `NEW_GAME` → setup · `QUIT` → home |
| any but home | `QUIT` → home (drops the game, keeps `lastSettings`) |
`MIC_READY` outside micPrimer just sets `micReady = true`. `NEW_GAME`/`QUIT` set `settings = null`, `turns = []`; SetupScreen should prefill from `state.lastSettings` (hydrated from localStorage after mount, so it may start `null`; fall back to defaults).

Analytics (`game_started`, `turn_completed`, `game_completed`) are fired by the provider; screens don't need to track those.

### Usage snippet (a screen)
```tsx
'use client';
import { useGame, getCurrentTurn, getTurnPeople, getListensLeft, getClip, setClip } from '@/game';
import { Button, Screen, BigTitle } from '@/components/ui';

export default function ImitateScreen() {
  const { state, dispatch } = useGame();
  const turn = getCurrentTurn(state);
  const { imitator } = getTurnPeople(state);
  if (!turn) return null;
  const reversed = getClip(state.gameId, turn.index, 'reversed');   // may be undefined
  const left = getListensLeft(turn);

  const onListen = () => { if (left > 0) { dispatch({ type: 'LISTEN_USED' }); /* play reversed */ } };
  const onImitationDone = (buf: AudioBuffer, rev: AudioBuffer) => {
    setClip(state.gameId, turn.index, 'imitation', buf);
    setClip(state.gameId, turn.index, 'imitationReversed', rev);
    dispatch({ type: 'IMITATION_RECORDED' });
  };

  return (
    <Screen actions={<Button onClick={onListen} disabled={left === 0}>Listen ({left} left)</Button>}>
      <BigTitle>{imitator?.name}, copy that!</BigTitle>
    </Screen>
  );
}
```
