# Spec 10: Chain engine

Work package 10 of the Chain format. Contract: [ARCHITECTURE.md "Chain format"](../ARCHITECTURE.md#chain-format), decisions P14–P25 / T10–T13. Plan: [plans/10-chain-engine.md](../plans/10-chain-engine.md).

## What was built

- **Types** (`src/game/types.ts`): `GameFormat`, `ClipRef`, `GameSettings.format?`, phase `chainReveal`, `GameState.lastChainSettings` and `GameState.selectedFormat`, action `SELECT_FORMAT`.
- **Constants**: `MIN_CHAIN_PLAYERS = 3`, `DEFAULT_CHAIN_PLAYERS = 4`, `CHAIN_ROUNDS = 1`.
- **Settings**: `formatOf`, `defaultChainSettings`, `rotateStarter`, `validateChain` (early branch of `validateSettings`; name/id rules extracted into a shared helper with the same messages), `looksLikeSettings` accepts `format`, `loadLastSettings` returns Classic data only, new `load/saveLastChainSettings`, `load/saveLastFormat`.
- **Turn plan**: a chain of N players is N-1 hops, hop k = `players[k] → players[k+1]`, round 0.
- **Reducer**: `HYDRATE_CHAIN` (engine-internal), `SELECT_FORMAT` (home only; same value = no-op), `startGame` writes `lastSettings` **or** `lastChainSettings` and sets `selectedFormat`, Chain `IMITATION_RECORDED` (next hop → `passToImitator`, last hop → `chainReveal`), `resumePhase` (Chain hop ≥ 1 → `imitate`), `PLAY_AGAIN` in `chainReveal` (rotated starter, `passToRecorder`), `NEW_GAME` in `chainReveal` → `setup`. Classic paths unchanged.
- **Selectors**: `isChain`, `getSelectedFormat`, `getListenSource`, `getChainLinks`, `getChainHeadline`, `getChainPlaylist`, `getChainShareOrder`, `getLinkPosition`.
- **Scoring**: `getTurnPoints` returns `[]` for Chain (first line).
- **Clip store**: `getClipByRef`.
- **GameProvider**: hydrates both new keys with one `HYDRATE_CHAIN`, persists `lastChainSettings` and `selectedFormat` (never writes null). Analytics: `game_started` gains `format` (and `replay` is also true after `chainReveal`), `format_selected`, `chain_link_completed`, `game_completed` on entering `chainReveal`. `track(event, props?: Record<string, unknown>)` already accepts the reveal-side `chain_clip_played` / `clip_shared` props unchanged.
- **ChainRevealScreen**: placeholder only (title + Play again / Change players / Home). Spec 14 replaces it.
- **GameApp**: `SCREENS.chainReveal`; debug strip: home action "Chain (defaults)", `chainReveal` actions Play again / New game.

## Public API (`@/game`)

```ts
// types
type GameFormat = 'classic' | 'chain';
interface ClipRef { turnIndex: number; kind: ClipKind }
interface ChainLink { position: number; playerId: string; take: ClipRef }
GameState.selectedFormat: GameFormat | null;       // use getSelectedFormat() to read
GameState.lastChainSettings: GameSettings | null;  // Chain setup prefill
GameAction: { type: 'SELECT_FORMAT'; format: GameFormat }   // home only

// constants
MIN_CHAIN_PLAYERS = 3; DEFAULT_CHAIN_PLAYERS = 4; CHAIN_ROUNDS = 1;

// settings
formatOf(s: Pick<GameSettings, 'format'>): GameFormat;
defaultChainSettings(): GameSettings;              // Player 1..4, ids p1..p4
rotateStarter(s: GameSettings): GameSettings;      // [a, b, c] → [b, c, a]
validateChain(s: GameSettings): string[];          // also reached via validateSettings
CHAIN_TOO_FEW_MESSAGE: string;                     // "Chains need 3 or more players. Two of you? Try Classic."
loadLastChainSettings(): GameSettings | null; saveLastChainSettings(s | null): void;
loadLastFormat(): GameFormat | null;          saveLastFormat(f | null): void;

// selectors (pure)
isChain(state): boolean;
getSelectedFormat(state): GameFormat;
getListenSource(state, turn = getCurrentTurn(state)): ClipRef | undefined;
getChainLinks(state): ChainLink[];                 // link 1 = hop 0 reversed; link i = hop i-2 imitation
getChainHeadline(state): [ClipRef, ClipRef] | undefined;   // [target, last raw take]
getChainPlaylist(state): ClipRef[];                // every link's take in order
getChainShareOrder(state): ClipRef[];              // 0:original, then playlist
getLinkPosition(state): { position: number; total: number } | undefined;

// clip store
getClipByRef(gameId: string, ref: ClipRef | undefined): AudioBuffer | undefined;
```

Typical use: ImitateScreen `getClipByRef(state.gameId, getListenSource(state))`; TurnHeader / PassScreen `getLinkPosition(state)`; ChainRevealScreen `getChainLinks` + `getClipByRef` per row, `getChainShareOrder(state).map((r) => getClipByRef(gameId, r))` into `buildSequenceClip`.

## Deviations from the architecture

- `ClipRef` is declared in `types.ts` (re-exported from `selectors.ts`) so `clipStore.ts` can use it without importing selectors. Same import from `@/game`.
- `getClipByRef` also accepts `undefined` (returns `undefined`), so it chains directly onto `getListenSource`.
- `getLinkPosition` also answers in `passToRecorder` (link 1, after Play again) and in `micPrimer` (the link it will resume to); `undefined` in every other phase, including `chainReveal`.
- `validateChain` copy for rules the UI never lets you break: "Chains are played without teams." and "A chain is one round."
- `selectedFormat` is also set to `'classic'` by `QUICK_PLAY` (it goes through `startGame`), so `backtalk:lastFormat:v1` is written by Classic games too. Harmless; it matches "written on START_GAME".
- `format_selected` fires only for a user `SELECT_FORMAT` that changes the effective format (`null` counts as classic). Hydration and `START_GAME` never fire it.
- Classic `game_completed` props are unchanged (no `format` added), as the table says "Classic, unchanged".
- The guard fixture in `reducer.test.ts` keeps the original `return { … }` line byte-for-byte by wrapping it in a nested arrow, so the diff stays purely additive (T13).

## Known gaps

- The `link x/N` text in the debug strip's info line (listed under GameApp wiring) was left out to keep GameApp changes to the requested scope; `getLinkPosition` is ready for it.
- `GameProvider` effects (persistence, analytics) have no automated test: Vitest runs in `node` without a DOM. Reducer and storage helpers are tested directly.
- `ChainRevealScreen` is a placeholder until spec 14.
