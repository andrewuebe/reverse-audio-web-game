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
| 01 | [Foundation](specs/01-foundation.md) | 1 (alone) | none | pending |
| 02 | [Audio engine + audio UI](specs/02-audio-engine.md) | 2 (parallel) | 01 | pending |
| 03 | [Game engine](specs/03-game-engine.md) | 2 (parallel) | 01 | pending |
| 04 | [PWA shell + phrases](specs/04-pwa-content.md) | 2 (parallel) | 01 | pending |
| 05 | [Onboarding screens](specs/05-screens-onboarding.md) | 3 (parallel) | 02, 03 | pending |
| 06 | [Turn screens](specs/06-screens-turn.md) | 3 (parallel) | 02, 03, 04 | pending |
| 07 | [Recap + share](specs/07-recap-share.md) | 3 (parallel) | 02, 03 | pending |
| 08 | [Integration + QA](specs/08-integration-qa.md) | 4 (alone) | all | pending |

The status column is maintained by the orchestrator session.
