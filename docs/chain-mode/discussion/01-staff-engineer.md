# Chain mode: staff engineer position (round 1)

Scope: how telephone chain fits the existing engine with the least risk to the original mode. Built on a read of `src/game/*`, `GameApp.tsx`, all screens, `src/audio/{index,share,recorder}.ts`, `components/{turn,recap,onboarding}`, `public/sw.js`.

## 1. How the current model maps onto a chain

| Existing piece | Chain fit |
|---|---|
| `Turn` (recorder → imitator, `listensUsed`, `hasOriginal/hasImitation`, `verdict?`) | A chain of N players is **N-1 hops**. Hop k: `recorderId = players[k]`, `imitatorId = players[k+1]`. The shape fits without changes; `verdict` stays unset. |
| Phases `record → passToImitator → imitate` | Exactly the chain's per-link loop. Hop 0 = record + pass + imitate. Hops 1+ = pass + imitate (the "recorder" of hop k is whoever just finished hop k-1, so `passToRecorder` is never needed). |
| `reveal → turnResult → recap` | Not used. They are judge/score screens; the chain has one reveal at the end. |
| Clip store `gameId:turnIndex:kind` | Works unchanged. Link 0 = `turn0.original`; link i≥1 = `turn(i-1).imitation`. The recorder already makes `reversed`/`imitationReversed` for free (T3). |
| What hop k listens to | k=0: `turn0.reversed`. k≥1: `turn(k-1).imitation` (raw). This is the **only real new rule**. |
| `MAX_LISTENS`, `LISTEN_USED`, `getListensLeft` | Per hop, unchanged. |
| `MIC_LOST` / `resumePhase` | Needs one chain branch: hops ≥1 always resume to `imitate`. |
| Scoring/selectors | `getTurnPoints` already returns `[]` without a verdict. Add an explicit chain guard anyway. |
| `lastSettings` (P12) | Gains one optional field; no key bump (see §5). |
| `track` | `turn_completed`/`game_completed` hooks hang off `turnResult`/`recap`, which chain never enters; needs chain events. |

## 2. Candidate designs

**A. `Mode = 'solo' | 'teams' | 'chain'`.** Smallest diff on paper. In practice `Mode` is consumed by binary ternaries and if/else with no exhaustiveness checks, so TypeScript won't catch missing cases. Concretely: `buildTurns` does `if (mode === 'solo') … else <teams path>`, so `'chain'` would run the teams path, `teamMembers` returns `[]`, and `m[k % 0].id` throws. `validateSettings` would skip the min-players check (it only checks `solo`/`teams`), and `totalTurns` would return rounds × players. `looksLikeSettings` would drop stored chain settings. On top of that, "solo vs teams" is about how players are grouped, which is a separate question from the game format. **High regression risk, all of it silent.**

**B. Separate chain sub-state + chain reducer + chain phases** (`chainRecord`, `chainPass`, `chainImitate`, `chainReveal`). Zero edits to the classic reducer paths. But it duplicates mic-lost/pass/listen-cap logic, needs `GameState.chain`, and every reused screen would have to read from two places (or be forked). Twice the surface to maintain, and the forks drift. **Low risk to the original mode, high cost.**

**C. Generalise `Turn` into `links: Link[]`** (classic = 2 links, chain = N). The most elegant model, and the one I'd pick for a greenfield app. Here it touches every screen, recap, scoring, clip keys and roughly 675 lines of engine tests. **Highest regression risk** for no gameplay benefit today.

**Recommendation: A′, a separate `format` field (not a third `Mode`), reusing `Turn` as a hop and the existing phases, plus exactly one new phase `chainReveal`.** Classic code paths stay byte-identical except for a few `format === 'chain'` early branches in the reducer, turn plan and validation. Each of those branches has a test.

## 3. Proposed changes (sketches)

```ts
// types.ts
export type GameFormat = 'classic' | 'chain';
export interface GameSettings {
  format?: GameFormat;     // absent = 'classic' (back-compat with stored v1 + old cached builds)
  mode: Mode;              // chain: always 'solo'
  players: Player[];       // chain: MIN_CHAIN_PLAYERS (3?)–8, in chain order
  teams: Team[];           // chain: []
  rounds: number;          // chain: fixed 1 (one chain per game), kept so validation stays uniform
}
export type Phase = /* …existing… */ | 'chainReveal';
export interface GameState { /* …existing… */ setupFormat: GameFormat }  // what Home picked
export type GameAction =
  | { type: 'OPEN_SETUP'; format?: GameFormat }   // default 'classic' (debug strip/tests unchanged)
  | { type: 'QUICK_PLAY'; format?: GameFormat }   // only if PM wants chain quick play
  | /* …rest unchanged… */;
```

```ts
// settings.ts
export const formatOf = (s: GameSettings): GameFormat => s.format ?? 'classic';
// validateSettings: early chain branch → mode 'solo', teams [], rounds 1, MIN_CHAIN_PLAYERS..MAX_PLAYERS, names rules shared
// looksLikeSettings: accept format undefined | 'classic' | 'chain'

// turnPlan.ts
export function totalTurns(s: GameSettings) {
  if (formatOf(s) === 'chain') return s.players.length - 1;   // hops
  return /* unchanged */;
}
export function buildTurns(s: GameSettings): Turn[] {
  if (formatOf(s) === 'chain') return buildChainHops(s);       // hop k: players[k] → players[k+1], round 0
  return /* unchanged */;
}
```

```ts
// reducer.ts: only the touched cases
case 'IMITATION_RECORDED': {
  if (phase !== 'imitate') return state;
  const done = updateTurn(state, (t) => ({ ...t, hasImitation: true }));
  if (!isChain(state)) return { ...done, phase: 'reveal' };                // classic: unchanged
  return isLastTurn(state)
    ? { ...done, phase: 'chainReveal' }
    : { ...done, currentTurn: state.currentTurn + 1, phase: 'passToImitator' };
}
// resumePhase: if (isChain(state) && state.currentTurn > 0) return 'imitate';
// PLAY_AGAIN / NEW_GAME / QUIT: also accept phase 'chainReveal'.
//   PLAY_AGAIN for chain = same players rotated by one (new starter); product call, see Q3.
// JUDGE / NEXT_TURN: unreachable in chain (phase guards already ignore them).
```

```ts
// selectors.ts (pure, unit-tested; screens never compute clip addresses themselves)
export type ClipRef = { turnIndex: number; kind: ClipKind };
/** What the current imitator hears. */
export function getListenSource(state: GameState, turn = getCurrentTurn(state)): ClipRef | undefined {
  if (!turn) return undefined;
  if (!isChain(state) || turn.index === 0) return { turnIndex: turn.index, kind: 'reversed' };
  return { turnIndex: turn.index - 1, kind: 'imitation' };
}
export interface ChainLink { position: number; playerId: string; raw: ClipRef; flipped: ClipRef }
/** All N links in order: link 0 = original, link i = hop(i-1) imitation. */
export function getChainLinks(state: GameState): ChainLink[];
/** "Link 3 of 6" for the header: record → 1, imitate on hop k → k + 2. */
export function getLinkPosition(state: GameState): { position: number; total: number } | undefined;
```

`clipStore.ts`: **no change**. `scoring.ts`: `if (formatOf(settings) === 'chain') return [];` at the top of `getTurnPoints`. That's a guard; it changes no behaviour.

### Screens

| Screen | Change |
|---|---|
| `PassScreen` | As-is. "Pass the phone to {imitator}" / "{recorder}, hand it over…" already reads right for a chain. |
| `RecordScreen` | Copy only. "Don't let **{b}** hear!" becomes "Don't let anyone hear!" when the format is chain. |
| `ImitateScreen` | Parameterise: the buffer comes from `getListenSource` instead of the hard-coded `'reversed'`; chain copy for hops ≥1 ("Copy {prev}'s sound"); confirm label "Pass it on →" instead of "Flip it! 🔄". It already never plays `imitationReversed`, so the owner's rule that a player can't hear their own take reversed holds today. |
| `TurnHeader` | Chain shows "Link x/N" via `getLinkPosition`. |
| `ChainRevealScreen` (new, `phase: chainReveal`) | First vs last comparison first, then a list of all links with tap-to-play and "Play all". Reuses `useReel`, with link position as its `turnIndex` key. It is also the end screen: Play again, Change players, Home, Share. |
| `HomeScreen` + `HowItWorksSheet` | Format picker and per-format instructions (owner requirement; layout is the designer's call). |
| `SetupScreen` / `setupDraft` | `initialDraft(last, setupFormat)`: in chain, hide the mode toggle and rounds, and treat player order as chain order. |
| **Do not touch** | `RevealScreen`, `TurnResultScreen`, `RecapScreen`, `HighlightCard`, `recap.ts`, `clipStore` keys, the recorder/processing pipeline, `sw.js`, the storage key. |

## 4. Audio

- **Reversing:** only `turn0.reversed` is needed for play. The recorder reverses every take anyway (`recorder.ts` returns `buffer` + `reversed`), so each hop also has `imitationReversed`. That costs nothing extra and keeps both reveal designs (Q1) instant. No new DSP.
- **Memory:** a worst-case 5 s mono Float32 take at 48 kHz is about 0.96 MB, and each link stores two (raw + reversed). An 8-player chain is about 15 MB, and `clearClips(gameId)` frees it on the next game. That's fine on iOS Safari. If we ever need to save, skip storing `imitationReversed` for hops ≥1 (halves it), but I wouldn't optimise early.
- **Share WAV:** `buildShareClip` hard-codes a 4-kind `ORDER`. Add `buildSequenceClip(buffers: AudioBufferLike[], opts)` in `share.ts` and make `buildShareClip` delegate to it (classic output stays byte-identical; the existing test proves it). A full chain is up to 8 × 5 s plus 0.5 s gaps, about 45 s, about 4.3 MB of 16-bit mono WAV. That's acceptable. Building it synchronously in the tap handler keeps the iOS share gesture (same pattern as `HighlightCard`). Filename `backtalk-chain-{first}-{last}.wav`. Which clips go in is Q5.
- **Listen cap:** unchanged per hop (`Turn.listensUsed`, `ListenPips`, the mic stays locked until the first listen).
- **iOS:** already handled. `unlockAudio()` runs in the PassScreen tap before every hop. The recorder uses on-demand mic plus `audioSession` play-and-record/playback switching (T5). The reveal's autoplay follows the last link's confirm tap, so the context is already unlocked. `PhaseSwitch` keys on `phase-currentTurn`, so consecutive hops remount with fresh recorder state.

## 5. Migration

- **localStorage:** keep `backtalk:lastSettings:v1`. `format` is optional, so old stored values read as classic, and an old cached build that reads a chain record ignores the unknown field and sees a valid solo game. No key bump and no migration code. Names carry across formats. `quickPlaySettings` must force `format: 'classic'`.
- **Debug strip:** `Record<Phase, …>` forces a `chainReveal` entry (Play again / New game), which is good. Add a home action "Chain (defaults)" that dispatches `START_GAME` with `defaultChainSettings()` (3 players). The info line shows `link x/N`.
- **`?fakemic`:** works unchanged. Every link records the synthetic sweep; the QA script walks N=3 and N=8.
- **Analytics:** `game_started` gains `format`. New `chain_link_completed {gameId, link, listensUsed}` on imitate → (pass|chainReveal). `game_completed {format:'chain', links}` on entering `chainReveal`. `clip_shared` gains `format`. Classic events are unchanged.
- **Service worker:** **no `VERSION` bump.** Navigations are network-first and hashed `/_next/static` is cache-first. Only bump if `sw.js` itself changes.

## 6. Build order

| WP | Owner (files) | Content |
|---|---|---|
| 1 | `src/game/**`, plus a placeholder `ChainRevealScreen` and the `SCREENS`/`NEXT_ACTIONS` entries in `GameApp.tsx` (keeps `tsc` green) | types, constants (`MIN_CHAIN_PLAYERS`), settings, turnPlan, reducer, selectors, scoring guard, exports, tests |
| 2 | `src/audio/share.ts` (+test) | `buildSequenceClip`, delegation |
| 3 | `ImitateScreen`, `RecordScreen`, `components/turn/TurnHeader` | parameterisation |
| 4 | `HomeScreen`, `SetupScreen`, `components/onboarding/**` | format picker, chain setup, how-it-works copy |
| 5 | `ChainRevealScreen`, `components/chain/**` | reveal + share |
| 6 | `GameProvider.tsx`, `GameApp.tsx` | analytics, debug strip polish |
| 7 | docs | ARCHITECTURE phase diagram, DECISIONS P14+/T10, QA pass |

WP1 goes first. WPs 2, 3 and 4 can then run in parallel. WP5 depends on 1 and 2.

**Tests.** The existing `src/game/*.test.ts` files must pass **unedited**; that's the regression gate for the original mode. New tests:
- **reducer:** a full chain walk for N=3 and N=8 (phase sequence, `currentTurn`, end in `chainReveal`); `MIC_LOST` on hop 0 and on hop ≥1 resumes to the right phase; the listen cap is per hop; `JUDGE`/`NEXT_TURN` are ignored; `PLAY_AGAIN` rotates the players; `QUIT`/`NEW_GAME` work from `chainReveal`.
- **turnPlan:** hop pairs.
- **settings:** chain validation, and `looksLikeSettings` with and without `format`.
- **selectors:** `getListenSource`, `getChainLinks`, `getLinkPosition`.
- **scoring:** chain → `[]`.
- **share:** sequence order, plus the classic output being identical.
- **setupDraft:** format switch.

Manual `?fakemic=1` pass at 390×660 and 360×600: both formats, N=3 and N=8, a mic revoked mid-chain, share on iOS.

## 7. Questions for designer / PM

1. **Reveal pairing.** "First vs last": is it reversed original vs the last link raw (both in backwards-sound space), or original forward vs the last link flipped back (the classic-style payoff)? Both are free technically.
2. **Minimum players.** I propose 3. With 2, the "chain" is one copy and no different from classic minus judging.
3. **Rounds / replay.** One chain per game, with "Play again" rotating the starter? Or N chains per game so everyone starts once?
4. **Names or count.** The owner says "choose how many players". Do we keep named players (needed for "pass to X") or offer a count stepper with default names?
5. **Share contents.** The whole chain (~45 s) or first + last only? One file or both?
6. **Listens per link.** Keep 3? May a link play back their own raw take before passing (the current `TakeActions` allows it; it isn't reversed, so it doesn't break the owner's rule)?
7. **Quick play for chain.** Does it exist (it needs ≥3 default names), or is chain always via setup?
8. **Prompt ideas** ("Give me an idea") for link 1: keep? On the reveal it's the only source of the phrase text.
