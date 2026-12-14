# Plan 15: Chain integration + QA

Spec: [specs/15-chain-integration-qa.md](../specs/15-chain-integration-qa.md). External memory for the QA pass; ticked as done.

- [x] 1. Baseline: typecheck, lint, test (209), build all green; T13 gate (only import lines changed in test diffs)
- [x] 2. Code review: engine → screens → reveal → share; Classic diff vs main justified (no bugs found)
- [x] 3. Debug strip "link x/N" in GameApp
- [x] 4. Browser QA on `next start -p 3211` (390x660, 360x600)
  - [x] Classic regression (Quick play tap 1, 2-player game to recap, teams survive format toggle)
  - [x] Chain N=3 end to end (clips fingerprint-verified, Play again rotation, clips cleared)
  - [x] Chain N=8 end to end (long names)
  - [x] Setup < 3, name rules, How it works both formats
  - [x] Overflow on every Chain screen, both sizes; console (only SW registration error, environmental)
  - [ ] Mic lost mid-chain in browser: could not force (fakemic stream stays live); reducer tests only
- [x] 5. Fixes committed: footer nbsp, Imitate fit, How Chain works fit
- [x] 6. Docs: QA-REPORT section, docs/README table, spec 15, root README
- [x] 7. Rerun the four commands
