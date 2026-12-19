# Backtalk docs

| Doc | What it is |
|---|---|
| [PRD.md](PRD.md) | Original product brief, verbatim |
| [DECISIONS.md](DECISIONS.md) | Product/tech decisions made where the PRD was ambiguous |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Stack, file ownership, phase machine, game + audio contracts, working agreement for agents |
| [specs/](specs/) | One spec per work package (what to build, acceptance criteria, and a `Notes` section written by the agent that built it) |
| [plans/](plans/) | Implementation plans / API notes written by agents while working |
| [QA-REPORT.md](QA-REPORT.md) | PRD audit written by the integration pass (spec 08) |

## Work packages

| # | Spec | Phase | Depends on | Status |
|---|---|---|---|---|
| 01 | [Foundation](specs/01-foundation.md) | 1 (alone) | none | done |
| 02 | [Audio engine + audio UI](specs/02-audio-engine.md) | 2 (parallel) | 01 | done |
| 03 | [Game engine](specs/03-game-engine.md) | 2 (parallel) | 01 | done |
| 04 | [PWA shell + phrases](specs/04-pwa-content.md) | 2 (parallel) | 01 | done |
| 05 | [Onboarding screens](specs/05-screens-onboarding.md) | 3 (parallel) | 02, 03 | done |
| 06 | [Turn screens](specs/06-screens-turn.md) | 3 (parallel) | 02, 03, 04 | done |
| 07 | [Recap + share](specs/07-recap-share.md) | 3 (parallel) | 02, 03 | done |
| 08 | [Integration + QA](specs/08-integration-qa.md) | 4 (alone) | all | done |

The status column is maintained by the orchestrator session. All packages were completed on 2026-12-13; the orchestrator then re-ran typecheck, lint, tests and the production build, and played a full 2-player quick-play game through to the recap and "Play again" in a browser with `?fakemic=1` (no console errors).

## Remote play (Back & Forth), built, not yet tested on phones

Approved by the owner on 2026-12-18. R0 (real-device spike) passed: [remote-play/R0-SPIKE.md](remote-play/R0-SPIKE.md). R1 (contract, rules, WAV checks) is in `src/remote/`. R2 (backend) is in `src/remote/server/` and `src/app/api/remote/`; it needs a database, see [remote-play/SETUP.md](remote-play/SETUP.md). R3 (client engine) is in `src/remote/client/`, R4 and R5 (screens) in `src/remote/ui/` with the route at `/r`, and R6 added the privacy page (`/privacy`), service worker version 3 and the deletion proof. Still to do before friends play: a real-phone pass, a check against the real database, and a contact address on the privacy page. Requirements, technical design and work packages: [remote-play/PRD.md](remote-play/PRD.md). Owner's brief: [remote-play/BRIEF.md](remote-play/BRIEF.md). Specialist papers: [remote-play/discussion/](remote-play/discussion/).

## Chain format work packages

Planned and built on 2026-12-14; integration and QA results in [QA-REPORT.md](QA-REPORT.md#chain-format-spec-15). Requirements: [chain-mode/PRD.md](chain-mode/PRD.md). Copy and layout: [chain-mode/UX-SPEC.md](chain-mode/UX-SPEC.md). Engine contract: [ARCHITECTURE.md](ARCHITECTURE.md#chain-format).

| # | Spec | Phase | Depends on | Status |
|---|---|---|---|---|
| 10 | [Chain engine](specs/10-chain-engine.md) | 5 (parallel) | 03 | done |
| 11 | [Chain share clip](specs/11-chain-share.md) | 5 (parallel) | 02 | done |
| 12 | [Home + setup for formats](specs/12-chain-home-setup.md) | 6 (parallel) | 10 | done |
| 13 | [Chain turn screens](specs/13-chain-turn-screens.md) | 6 (parallel) | 10 | done |
| 14 | [Chain reveal](specs/14-chain-reveal.md) | 6 (parallel) | 10, 11 | done |
| 15 | [Chain integration + QA + docs](specs/15-chain-integration-qa.md) | 7 (alone) | all | done |

**File ownership**

| # | Owns |
|---|---|
| 10 | `src/game/**` (types, constants, settings, turnPlan, reducer, selectors, scoring guard, clipStore helper, GameProvider persistence + analytics, index exports, tests); `src/screens/ChainRevealScreen.tsx` **placeholder only**; the `SCREENS` and `NEXT_ACTIONS` entries in `src/components/GameApp.tsx` (so `tsc` stays green once `Phase` grows) |
| 11 | `src/audio/share.ts`, `src/audio/share.test.ts`, the `src/audio/index.ts` export line |
| 12 | `src/screens/HomeScreen.tsx`, `src/screens/SetupScreen.tsx`, `src/components/onboarding/**` |
| 13 | `src/screens/PassScreen.tsx`, `src/screens/RecordScreen.tsx`, `src/screens/ImitateScreen.tsx`, `src/components/turn/TurnHeader.tsx` |
| 14 | `src/screens/ChainRevealScreen.tsx` (takes over from 10), `src/components/chain/**` |
| 15 | `src/components/GameApp.tsx` (debug strip polish), `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/README.md`, QA report |

10 and 11 share no files and run together. 12, 13 and 14 share no files and run together once 10 (and 11 for 14) is merged. 15 runs alone.

