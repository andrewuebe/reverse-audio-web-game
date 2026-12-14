# Plan 15: Chain integration + QA

Spec: [specs/15-chain-integration-qa.md](../specs/15-chain-integration-qa.md). External memory for the QA pass; ticked as done.

- [x] 1. Baseline: typecheck, lint, test (209), build all green; T13 gate (only import lines changed in test diffs)
- [ ] 2. Code review: engine → screens → reveal → share; Classic diff vs main justified
- [ ] 3. Debug strip "link x/N" in GameApp
- [ ] 4. Browser QA on `next start -p 3211` (390x660, 360x600)
  - [ ] Classic regression (Quick play tap 1, 2-player game to recap, teams survive format toggle)
  - [ ] Chain N=3 end to end
  - [ ] Chain N=8 end to end
  - [ ] Setup < 3, How it works both formats
  - [ ] Overflow on every Chain screen, both sizes; console clean
- [ ] 5. Fixes committed
- [ ] 6. Docs: QA-REPORT section, docs/README table, spec 15, root README
- [ ] 7. Rerun the four commands
