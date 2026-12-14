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
