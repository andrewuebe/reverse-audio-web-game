# Architecture

Read this before any spec. It is the shared contract between agents. Product rationale is in [DECISIONS.md](DECISIONS.md) (referenced as P1, T3, …).

## Stack
Next.js (latest, App Router) · TypeScript (strict) · Tailwind CSS · npm · Vitest. No backend, no state library, no PWA plugin.

## Layout and ownership

```
src/
  app/                 layout, page (renders <GameApp/>), manifest, icons   → spec 01 (+04 for PWA bits)
  components/
    GameApp.tsx        provider + phase → screen switch                     → 01 creates, 03 wires
    ui/                design-system primitives (Button, Screen, …)         → 01
    audio/             HoldToRecordButton, LevelMeter, PlayButton, …        → 02
    recap/             highlight-reel pieces                                → 07
    pwa/               service-worker registration, install hint            → 04
  screens/             one file per phase, `<Name>Screen.tsx`               → 01 placeholders; 05, 06, 07 fill
  game/                types, reducer, turn plan, scoring, context, clips   → 03 (types.ts seeded by 01)
  audio/               engine: context, mic, recorder, processing, player, share, hooks → 02
  content/phrases.ts   prompt ideas                                         → 04
  lib/track.ts         analytics stub                                       → 01
public/                sw.js, icons                                         → 04
docs/                  PRD, decisions, specs, plans
```

Rule: **only touch files your spec owns.** Need something from another area? Use its public API (`src/audio/index.ts`, `src/game/index.ts`, `src/components/ui/index.ts`); if it is missing, note it in your report rather than editing someone else's file.

## Phase machine

```
home ──QUICK_PLAY──────────────┐
  └─OPEN_SETUP→ setup ─START_GAME┤
                                 ▼
                 (mic not ready) micPrimer ──MIC_READY──┐
                                 │(mic ready)           │
                                 ▼                      ▼
        ┌──────────────────►  record  ◄─────────────────┘      (first turn skips passToRecorder, P8)
        │                       │ ORIGINAL_RECORDED
 passToRecorder                 ▼
        ▲                 passToImitator ─PASS_CONFIRMED→ imitate ─IMITATION_RECORDED→ reveal
        │                                                                              │ JUDGE
        └────────────NEXT_TURN (more turns)──────── turnResult ◄───────────────────────┘
                                                        │ NEXT_TURN (last turn)
                                                        ▼
                                                      recap ─PLAY_AGAIN→ record/passToRecorder · NEW_GAME→ setup · QUIT→ home
```

Screens map 1:1 to phases: `HomeScreen`, `SetupScreen`, `MicPrimerScreen`, `PassScreen` (both pass phases), `RecordScreen`, `ImitateScreen`, `RevealScreen`, `TurnResultScreen`, `RecapScreen`.

## Game contract (`src/game/types.ts`), seeded verbatim by spec 01

```ts
export type Mode = 'solo' | 'teams';
export type Verdict = 'correct' | 'close' | 'miss';
export type TeamId = 'A' | 'B';
export type ClipKind = 'original' | 'reversed' | 'imitation' | 'imitationReversed';

export interface Player { id: string; name: string; teamId?: TeamId }
export interface Team { id: TeamId; name: string }

export interface GameSettings {
  mode: Mode;
  players: Player[];      // 2–8 solo; 4–8 teams (≥2 per team)
  teams: Team[];          // [] in solo; exactly 2 in teams
  rounds: number;         // 1–5 (see P1)
}

export interface Turn {
  index: number;          // 0-based, across the whole game
  round: number;          // 0-based
  recorderId: string;
  imitatorId: string;
  promptText?: string;    // idea the recorder accepted, if any
  listensUsed: number;    // 0–3
  hasOriginal: boolean;
  hasImitation: boolean;
  verdict?: Verdict;
}

export type Phase =
  | 'home' | 'setup' | 'micPrimer'
  | 'passToRecorder' | 'record' | 'passToImitator' | 'imitate'
  | 'reveal' | 'turnResult' | 'recap';

export interface GameState {
  phase: Phase;
  gameId: string;                 // changes every game; namespaces clips
  settings: GameSettings | null;
  turns: Turn[];                  // full plan, built at START_GAME
  currentTurn: number;
  micReady: boolean;
  lastSettings: GameSettings | null;   // prefill for setup (persisted, P12)
}

export type GameAction =
  | { type: 'OPEN_SETUP' }
  | { type: 'QUICK_PLAY' }
  | { type: 'START_GAME'; settings: GameSettings }
  | { type: 'MIC_READY' }
  | { type: 'MIC_LOST' }                       // back to micPrimer, resume same turn after
  | { type: 'SET_PROMPT'; text?: string }
  | { type: 'ORIGINAL_RECORDED' }
  | { type: 'PASS_CONFIRMED' }
  | { type: 'LISTEN_USED' }
  | { type: 'IMITATION_RECORDED' }
  | { type: 'JUDGE'; verdict: Verdict }
  | { type: 'NEXT_TURN' }
  | { type: 'PLAY_AGAIN' }
  | { type: 'NEW_GAME' }
  | { type: 'QUIT' };

export interface ScoreRow { id: string; name: string; points: number; isTeam: boolean }
```

Public API (`src/game/index.ts`): `GameProvider`, `useGame()` → `{ state, dispatch }`, selectors (`getCurrentTurn`, `getPlayer`, `getScores`, `getTurnPoints`, `isLastTurn`, …), `MAX_LISTENS = 3`, clip store (`setClip(gameId, turnIndex, kind, buffer)`, `getClip(...)`, `clearClips(gameId?)`). Screens read the real exports; spec 03 documents them.

## Audio contract (`src/audio/index.ts`)

Behavioural contract; exact signatures are documented by spec 02 in its plan file once built.

- `unlockAudio()`: call inside the first user gesture. Creates/resumes the shared `AudioContext`, plays a 1-sample silent buffer (iOS unlock).
- `getMicPermission()` → `'granted' | 'prompt' | 'denied' | 'unsupported'` (`unsupported` covers no `mediaDevices`, e.g. insecure origin).
- `requestMic()` → `{ ok: true } | { ok: false, reason: 'denied' | 'unsupported' | 'no-device' | 'error' }`. Triggers the system prompt then releases the stream.
- Recording session: acquire stream → `start()` → `stop()` resolves to `{ ok: true, buffer, reversed, durationSec }` or `{ ok: false, reason: 'too-short' | 'silent' | 'error' }`. Buffer is mono, silence-trimmed, peak-normalised; `reversed` is precomputed (T3). Exposes a live level 0–1 for the meter. Auto-stops at 5 s. Releases the mic on dispose (T5).
- `reverseBuffer(buffer)`, `playBuffer(buffer, { onEnded, onProgress })` → handle with `stop()`; only one clip plays at a time.
- `buildShareClip(parts)` → WAV `Blob`; `shareClip(blob, meta)` → `'shared' | 'downloaded' | 'cancelled' | 'failed'`.
- React hooks (`useRecorder`, `usePlayback`) and components (`src/components/audio/`) wrap the above.
- `?fakemic=1` substitutes a synthetic stream and reports permission as granted (T6).

## Conventions
- All interactive files are client components (`'use client'`). `src/app/page.tsx` just renders `<GameApp />`.
- Tailwind with theme tokens from spec 01; no inline hex colours in screens. Min tap target 56 px; primary actions sit in the bottom thumb zone; body text ≥ 18 px, headings much larger (arm's-length readability).
- Every audio state has a visual cue (colour + icon/animation + label), never audio alone.
- Respect `prefers-reduced-motion`. Use `100dvh` and safe-area insets.
- Copy tone: short, playful, family-friendly.
- No new npm dependencies without a reason stated in your report.
- Tests colocated as `*.test.ts`.

## Working agreement for agents
1. Read this file, DECISIONS.md, and your spec. Skim other specs only if you need their interface.
2. If your task is more than a few files, first write a short implementation plan to `docs/plans/<NN>-<name>.md` (steps as checkboxes) and tick items as you go. That file is your external memory; keep your context small by working step by step.
3. Commit early and often on the current branch (`mvp/backtalk`): `git add <only your paths>` then `git commit`. Never `git add -A`. Other agents may be committing concurrently: if you hit `index.lock`, wait a few seconds and retry. Never amend, rebase, reset, stash, or switch branches. Commit message trailer: `Co-Authored-By: Claude Opus <noreply@anthropic.com>`.
4. While other agents are running in parallel (specs 02–07): **do not run `next build` or `next dev`** (they fight over `.next/`). Verify with `npx tsc --noEmit` (ignore errors in files you don't own), `npx eslint <your paths>`, and `npx vitest run <your paths>`.
5. Finish by appending a `## Notes` section to your spec: what was built, public API summary, deviations, known gaps. Final report to the orchestrator: ≤ 200 words plus any open questions.

## Chain format

Added 2026-12-14 for the second game format. Product requirements: [chain-mode/PRD.md](chain-mode/PRD.md). Screen copy and layout: [chain-mode/UX-SPEC.md](chain-mode/UX-SPEC.md). Decisions P14–P25 and T10–T13 in DECISIONS.md; "R1" to "R16" below refer to the orchestrator rulings those decisions came from ([chain-mode/discussion/02-orchestrator-rulings.md](chain-mode/discussion/02-orchestrator-rulings.md)). Everything above this heading describes Classic and stays true; where this section shows a Classic diagram or type, it repeats the existing one unchanged.

### Formats

Backtalk has two **formats**, chosen on Home:

- **Classic**: the original game (record → imitate → reveal → judge, scored). Unchanged by Chain.
- **Chain**: telephone with reversed audio. Player 1 records a phrase. Player 2 hears it **reversed** and copies it. Players 3..N each hear the **previous player's raw take** and copy that. Nobody hears any take reversed before the end. One reveal ends the game. There is no judging and no scoring.

In code the format is `GameSettings.format: 'classic' | 'chain'`. A missing value reads as `'classic'`. `Mode` (`'solo' | 'teams'`) is a Classic-only setting; Chain games always carry `mode: 'solo'` and `teams: []`.

**Vocabulary.** A chain of N players has N **links** (link 1 is the starter). Between two links is a **hop**. The engine stores hops as `Turn`s: hop *k* (0-based) has `recorderId = players[k]` and `imitatorId = players[k+1]`, so a chain is N-1 turns. "Recorder" on hop k ≥ 1 means "the player whose take is being copied".

### Layout and ownership

```
src/
  components/
    chain/             chain reveal pieces (headline, link rows, pure helpers)   → spec 14
  screens/
    ChainRevealScreen.tsx   phase `chainReveal`                                → spec 10 placeholder, spec 14 fills
```

All other Chain work edits existing files; see §10 for ownership per package.

### Phase machine

Classic is unchanged. Chain reuses the turn phases and adds one phase, `chainReveal`.

```
home ──SELECT_FORMAT (stays on home)
home ──QUICK_PLAY (always Classic)─┐
  └─OPEN_SETUP→ setup ─START_GAME──┤          setup edits the format selected on Home
                                   ▼
                   (mic not ready) micPrimer ──MIC_READY──┐
                                   │(mic ready)           │
                                   ▼                      ▼
                                 record  ◄────────────────┘   (first turn skips passToRecorder, P8)

CLASSIC (format 'classic', unchanged)
        ┌──────────────────►  record
        │                       │ ORIGINAL_RECORDED
 passToRecorder                 ▼
        ▲                 passToImitator ─PASS_CONFIRMED→ imitate ─IMITATION_RECORDED→ reveal
        │                                                                              │ JUDGE
        └────────────NEXT_TURN (more turns)──────── turnResult ◄───────────────────────┘
                                                        │ NEXT_TURN (last turn)
                                                        ▼
                                                      recap ─PLAY_AGAIN→ passToRecorder · NEW_GAME→ setup · QUIT→ home

CHAIN (format 'chain', hop k = players[k] → players[k+1], k = 0 … N-2)
        ┌──────────────────►  record                     (hop 0: the starter, link 1)
        │                       │ ORIGINAL_RECORDED
 passToRecorder                 ▼
 (Play again only)        passToImitator ─PASS_CONFIRMED→ imitate (hop k: link k+2)
        ▲                       ▲                            │ IMITATION_RECORDED
        │                       └──── more hops: currentTurn+1 ┤
        │                                                    │ last hop
        │                                                    ▼
        └──────────PLAY_AGAIN (starter rotates by one)── chainReveal ─NEW_GAME→ setup · QUIT→ home
```

`MIC_LOST` (from `record` or `imitate`) goes to `micPrimer` in both formats. `MIC_READY` resumes the same hop: `record` on Classic turns without an original and on Chain hop 0 without an original, otherwise `imitate`. Every Chain hop ≥ 1 resumes to `imitate`.

Screens map 1:1 to phases. `PassScreen` serves both pass phases in both formats. `chainReveal` maps to `ChainRevealScreen`. `reveal`, `turnResult` and `recap` are never entered by a Chain game.

### Game contract changes (`src/game/types.ts`)

```ts
export type GameFormat = 'classic' | 'chain';

export interface GameSettings {
  format?: GameFormat;    // absent = 'classic' (stored v1 data, old cached builds)
  mode: Mode;             // Classic: solo | teams. Chain: always 'solo'
  players: Player[];      // Classic: 2–8 solo, 4–8 teams. Chain: 3–8, list order = chain order
  teams: Team[];          // [] in solo and in Chain; exactly 2 in teams
  rounds: number;         // Classic: 1–5 (P1). Chain: always 1 (one chain per game, R11)
}

// Turn: no change. In Chain a Turn is one hop; `verdict` stays undefined.

export type Phase =
  | 'home' | 'setup' | 'micPrimer'
  | 'passToRecorder' | 'record' | 'passToImitator' | 'imitate'
  | 'reveal' | 'turnResult' | 'recap'
  | 'chainReveal';                                  // NEW: Chain's single reveal + end screen

export interface GameState {
  phase: Phase;
  gameId: string;
  settings: GameSettings | null;
  turns: Turn[];
  currentTurn: number;
  micReady: boolean;
  lastSettings: GameSettings | null;        // Classic prefill only (P12, unchanged)
  lastChainSettings: GameSettings | null;   // NEW: Chain prefill (persisted)
  selectedFormat: GameFormat | null;        // NEW: Home's choice; null until chosen/hydrated = 'classic'
}

export type GameAction =
  | { type: 'SELECT_FORMAT'; format: GameFormat }   // NEW: home only
  | { type: 'OPEN_SETUP' }                          // opens setup for the selected format
  | { type: 'QUICK_PLAY' }                          // always Classic (P8 unchanged)
  | { type: 'START_GAME'; settings: GameSettings }  // format taken from settings
  | /* MIC_READY … QUIT unchanged */;

// Engine-internal (reducer.ts), dispatched once by GameProvider after mount:
export type HydrateChainAction = {
  type: 'HYDRATE_CHAIN'; settings: GameSettings | null; format: GameFormat | null;
};  // a value set before hydration wins, as with HYDRATE_LAST_SETTINGS
```

#### Constants (`constants.ts`)

```ts
export const MIN_CHAIN_PLAYERS = 3;      // R9: two players is blocked with a pointer to Classic
export const DEFAULT_CHAIN_PLAYERS = 4;
export const CHAIN_ROUNDS = 1;
// MAX_PLAYERS (8) and MAX_LISTENS (3, R8) apply to Chain unchanged.
```

#### Settings and validation (`settings.ts`)

```ts
export const formatOf = (s: Pick<GameSettings, 'format'>): GameFormat => s.format ?? 'classic';

export function defaultChainSettings(): GameSettings;   // Player 1..4, solo, rounds 1, format 'chain'

/** Same players, next starter: [a, b, c] → [b, c, a] (R11). */
export function rotateStarter(settings: GameSettings): GameSettings;

export function validateSettings(settings: GameSettings): string[] {
  if (formatOf(settings) === 'chain') return validateChain(settings);   // early branch
  /* Classic: unchanged */
}

function validateChain(s: GameSettings): string[] {
  // mode === 'solo', teams.length === 0, rounds === CHAIN_ROUNDS
  // MIN_CHAIN_PLAYERS ≤ players.length ≤ MAX_PLAYERS
  //   (< 3 → "Chains need 3 or more players. Two of you? Try Classic.")
  // name rules and unique ids shared with Classic (extracted helper, same messages)
}
```

`looksLikeSettings` accepts `format` as `undefined | 'classic' | 'chain'`. `loadLastSettings()` returns only Classic settings. The new `loadLastChainSettings()` returns only `format === 'chain'` settings.

#### Turn plan (`turnPlan.ts`)

```ts
export function totalTurns(s: GameSettings): number {
  if (formatOf(s) === 'chain') return s.players.length - 1;            // hops
  return s.rounds * (s.mode === 'teams' ? 2 : s.players.length);       // unchanged
}

export function buildTurns(s: GameSettings): Turn[] {
  if (formatOf(s) === 'chain') {
    return s.players.slice(0, -1).map((p, k) => blankTurn(k, 0, p.id, s.players[k + 1].id));
  }
  /* unchanged */
}
```

#### Reducer (`reducer.ts`): Chain branches only

Classic code paths keep their current behaviour; each Chain change is an early `isChain(state)` branch.

| Action | Chain behaviour |
|---|---|
| `SELECT_FORMAT` | `home` only. Sets `selectedFormat`. |
| `OPEN_SETUP` | Unchanged (`home → setup`). SetupScreen reads `selectedFormat`. |
| `START_GAME` | Validates via `validateSettings`. `startGame` writes `lastSettings` (Classic) **or** `lastChainSettings` (Chain), and sets `selectedFormat = formatOf(settings)`. |
| `ORIGINAL_RECORDED` | Unchanged: `record → passToImitator`. |
| `IMITATION_RECORDED` | Marks `hasImitation`. On the last hop → `chainReveal`, otherwise `currentTurn + 1` and `passToImitator`. |
| `MIC_READY` (resume) | `resumePhase`: Chain and `currentTurn > 0` → `imitate`. |
| `JUDGE`, `NEXT_TURN` | Never valid in Chain (their phase guards already reject them). |
| `PLAY_AGAIN` | Accepted in `chainReveal`: `startGame(state, rotateStarter(settings), 'passToRecorder')`. |
| `NEW_GAME` | Accepted in `chainReveal` → `setup` (format stays Chain). |
| `QUIT` | Unchanged (any phase but home → home). |

`chainReveal` accepts exactly `PLAY_AGAIN`, `NEW_GAME`, `MIC_READY`, `QUIT`, the same set as `recap`.

#### Selectors (`selectors.ts`): new, pure

```ts
export interface ClipRef { turnIndex: number; kind: ClipKind }

export const isChain = (s: GameState) => s.settings !== null && formatOf(s.settings) === 'chain';
export const getSelectedFormat = (s: GameState): GameFormat => s.selectedFormat ?? 'classic';

/** What the current imitator listens to. Classic: always this turn's `reversed`. */
export function getListenSource(state: GameState, turn = getCurrentTurn(state)): ClipRef | undefined {
  if (!turn) return undefined;
  if (!isChain(state) || turn.index === 0) return { turnIndex: turn.index, kind: 'reversed' };
  return { turnIndex: turn.index - 1, kind: 'imitation' };   // previous link, raw
}

export interface ChainLink {
  position: number;          // 1-based link number
  playerId: string;
  take: ClipRef;             // what the room hears for this link at the reveal:
                             // link 1: hop(0).reversed (the target); link i ≥ 2: hop(i-2).imitation (raw)
}
/** All N links in chain order. */
export function getChainLinks(state: GameState): ChainLink[];

/** R2: [reversed original (the target), last link's raw take]. */
export function getChainHeadline(state: GameState): [ClipRef, ClipRef] | undefined;

/** "Play the whole chain": the take of every link in order (target, link 2 … link N raw). */
export function getChainPlaylist(state: GameState): ClipRef[];

/** Share WAV order (R14): original forwards, then getChainPlaylist. */
export function getChainShareOrder(state: GameState): ClipRef[];

/** Header counter: record (hop 0) → link 1; imitate/pass on hop k → link k+2. */
export function getLinkPosition(state: GameState): { position: number; total: number } | undefined;
```

`getTurnPoints` gets a guard as its first line, `if (formatOf(settings) === 'chain') return [];`. That changes no behaviour (Chain turns never have a verdict), but it keeps scoring explicit.

### Clip store usage

Keys stay `gameId:turnIndex:kind`; there is no new key scheme. Additive helper: `getClipByRef(gameId, ref: ClipRef)`.

| Link | Written by | Stored at | Heard by |
|---|---|---|---|
| 1 (starter) | RecordScreen | `0:original`, `0:reversed` | link 2 hears `0:reversed` |
| 2 | ImitateScreen, hop 0 | `0:imitation`, `0:imitationReversed` | link 3 hears `0:imitation` |
| i (3…N) | ImitateScreen, hop i-2 | `(i-2):imitation`, `(i-2):imitationReversed` | link i+1 hears `(i-2):imitation`; the last link is heard only at the reveal |

`imitationReversed` is stored because the recorder produces it anyway (T3), but **no screen plays it in Chain v1** (R4, R7). It's kept so "flip it back" can be added later without engine work. `clearClips(gameId)` on the next game frees everything.

**Memory:** a worst-case take is 5 s of mono Float32 (48 kHz ≈ 0.96 MB), two buffers per link, so an 8-player chain is about 15 MB.

### Audio contract additions

- **No new DSP.** Every take is already decoded, trimmed, normalised and reversed at capture (T3).
- `buildSequenceClip(parts: ReadonlyArray<AudioBufferLike | null | undefined>, opts?)` → WAV `Blob`. Concatenates present parts in the given order with 0.5 s gaps and blips. `buildShareClip(parts)` becomes a thin wrapper that passes `[original, reversed, imitation, imitationReversed]`, so Classic output is byte-identical.
- **Chain share (R14):** one WAV built from `getChainShareOrder` (original forwards, reversed original, links 2…N raw). At 8 players that's at most ≈ 49 s, ≈ 4.7 MB of 16-bit mono. It is built synchronously inside the tap, then `shareClip(blob, meta)`, the same as `HighlightCard`, so the iOS share gesture is kept. Filename: `backtalk-chain-{starter}-{last}.wav` (slugified).
- **Playback:** "Play the whole chain" uses `playSequence` over `getChainPlaylist` (it leaves out the forwards original, which has its own button). Single clips use `playBuffer`. Only one clip plays at a time.
- **iOS:** unchanged and sufficient. `unlockAudio()` runs inside every PassScreen tap. The recorder switches `audioSession` between play-and-record and playback and uses an on-demand mic (T5). The reveal's autoplay starts from a tap on the reveal screen (§7), so it always has a fresh gesture.
- **Secrecy (R15):** copy only. The web can't route to the earpiece; there's no audio-routing code.

### Screens

| File | Status | Chain behaviour |
|---|---|---|
| `src/screens/PassScreen.tsx` | parameterised | Chain copy per UX-SPEC: text link counter ("Link 3 of 4", no progress dots), "Everyone else: cover your ears!" (R15). `passToRecorder` in Chain only appears after Play again (new starter). |
| `src/screens/RecordScreen.tsx` | parameterised (copy) | Chain kicker and copy ("Start the chain", "Don't let anyone hear!"). Idea button kept (R13). Review, retake and Lock it in unchanged (P9). |
| `src/screens/ImitateScreen.tsx` | parameterised | Buffer from `getClipByRef(getListenSource(...))` instead of hard-coded `'reversed'`. Links 3+ never see the word "backwards". The confirm label is "Pass it on →", or "Finish the chain 🎉" on the last link, never "Flip it! 🔄". "Hold the phone to your ear 👂" sits under Listen. Forward "Play back" and unlimited retakes kept (R7). Listen cap and mic lock unchanged (R8). |
| `src/components/turn/TurnHeader.tsx` | parameterised | Chain shows "Link x/N" from `getLinkPosition`. |
| `src/screens/ChainRevealScreen.tsx` | **new** | One screen (R6). Opens on a "Gather round" state whose single button starts the headline: target (reversed original), then the last link (raw), once each. Then the headline pair stays pinned with a replay for the target, plus "What {starter} said" (original forwards, phrase text if an idea was used, R3). Below that: one row per link in chain order, each with a play button, and "Play the whole chain". The list may scroll; the headline and primary controls fit at 390×660 without scrolling. Footer: Play again (sticky primary), Change players, Home, Share. No verdicts, badges or points (R5). |
| `src/components/chain/` | **new** | `ChainHeadline.tsx`, `ChainLinkRow.tsx`, `chain.ts` (pure: labels, share meta), `index.ts`. Playback via `useReel` from `@/components/recap` (key = link position + `ClipKind`; imported, not edited). |
| `src/screens/HomeScreen.tsx` | parameterised | Format toggle (Classic / Chain), preselected from `getSelectedFormat`. Classic: Quick play, Set up game, How it works, exactly as today (≤ 3 taps, P8). Chain: primary "Start a chain" → `OPEN_SETUP`. No Quick play for Chain (R12). |
| `src/components/onboarding/HowItWorksSheet.tsx` | parameterised | `format` prop; Classic copy unchanged. |
| `src/components/onboarding/FormatToggle.tsx` | **new** | Same visual pattern as `ModeToggle`. |
| `src/screens/SetupScreen.tsx` + `components/onboarding/setupDraft.ts` | parameterised | Chain: no mode toggle, no rounds; 3–8 players (default 4, names prefilled Player 1..N); list order is chain order; footer "Ana → Ben → Cleo · about N min" (R10). `initialChainDraft(lastChain, lastClassic)` falls back to Classic names. |
| `src/components/GameApp.tsx` | wiring | `SCREENS.chainReveal`; debug strip: `chainReveal` actions (Play again, New game), a home action "Chain (defaults)" that dispatches `START_GAME` with `defaultChainSettings()`, and `link x/N` in the info line. |
| **Not touched** | | `RevealScreen`, `TurnResultScreen`, `RecapScreen`, `MicPrimerScreen`, `components/recap/**`, `src/audio/` except `share.ts`, `public/sw.js`. |

### Persistence and analytics

**localStorage**

| Key | Contents | Change |
|---|---|---|
| `backtalk:lastSettings:v1` | last **Classic** settings | Unchanged; written only by Classic games. |
| `backtalk:lastChainSettings:v1` | last Chain settings (players in chain order; rotated after Play again) | New. |
| `backtalk:lastFormat:v1` | `'classic' \| 'chain'` | New; written on `SELECT_FORMAT` and `START_GAME`. |

`GameProvider` hydrates the two new keys with one `HYDRATE_CHAIN` after mount and, like today, never writes `null`. Old cached builds never read the new keys. The service worker needs **no `VERSION` bump**: navigations are network-first and hashed assets are cache-first.

**Analytics (`track`, P13)**

| Event | When | Props |
|---|---|---|
| `game_started` | gameId changes | existing props **+ `format`** |
| `format_selected` | `SELECT_FORMAT` changes the value | `format` |
| `chain_link_completed` | imitate → passToImitator / chainReveal in Chain | `gameId, link, listensUsed` |
| `game_completed` | entering `recap` (Classic, unchanged) **or `chainReveal`** | Chain: `gameId, format: 'chain', links` |
| `chain_clip_played` | a link row, the target or the original is played on ChainRevealScreen | `gameId, link, kind` (`'target' \| 'original' \| 'take' \| 'all'`) |
| `clip_shared` | share result | existing props **+ `format`**; Chain uses `links` instead of `turn` / `verdict` |

`turn_completed` is Classic-only (it fires on `turnResult`).

`?fakemic=1` works unchanged; every link records the synthetic sweep.

### Testing

**Regression guard.** Every existing assertion in `src/**/*.test.ts` passes without being changed. The one edit TypeScript forces is in `src/game/reducer.test.ts`: two `Record<Phase, …>` fixture maps (`ACCEPTED` and the guard `phases`) gain a `chainReveal` entry. That edit only adds lines and extends the out-of-phase guard to the new phase. Check: `git diff main -- src/game/reducer.test.ts` shows only `+` lines.

**New tests (colocated)**

| File | Covers |
|---|---|
| `game/turnPlan.test.ts` | Chain: N-1 hops, pairs `players[k] → players[k+1]`, round 0; `totalTurns`. |
| `game/settings.test.ts` | `validateChain` for 2 (blocked, Classic pointer), 3, 8 and 9 players, rounds ≠ 1, teams present; `rotateStarter`; `looksLikeSettings` with/without `format`; Classic loader rejects Chain data and vice versa. |
| `game/reducer.test.ts` (new `describe`) | Full Chain walk for N = 3 and N = 8 (phase sequence, `currentTurn`, ends in `chainReveal`); `MIC_LOST` + `MIC_READY` on hop 0 before/after recording and on hop ≥ 1; listen cap per hop; `PLAY_AGAIN` rotates the starter, starts at `passToRecorder` and writes `lastChainSettings`; `NEW_GAME` → setup; `SELECT_FORMAT` only on home; `HYDRATE_CHAIN` does not overwrite a fresher value; Classic `START_GAME` leaves `lastChainSettings` alone. |
| `game/selectors.test.ts` | `getListenSource` (Classic always `reversed`; Chain hop 0 `reversed`, hop k `(k-1):imitation`), `getChainLinks`, `getChainHeadline`, `getChainPlaylist`, `getChainShareOrder`, `getLinkPosition`. |
| `game/scoring.test.ts` | Chain → no points. |
| `game/clipStore.test.ts` | `getClipByRef`. |
| `audio/share.test.ts` | `buildSequenceClip` order and gaps; `buildShareClip` output identical to before. |
| `components/onboarding/setupDraft.test.ts` | `initialChainDraft` fallbacks; chain summary line. |
| `components/chain/chain.test.ts` | share meta, labels. |

**Manual QA** (`?fakemic=1`, 390×660 and 360×600): Classic Quick play is still 3 taps; Chain N = 3 and N = 8 end to end; mic revoked mid-chain; Play again rotates; share on iOS; Home and reveal headline fit with the install banner showing.

