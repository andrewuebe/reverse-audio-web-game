# Plan 12: Chain Home + Setup

Spec: [specs/12-chain-home-setup.md](../specs/12-chain-home-setup.md). Copy: [chain-mode/UX-SPEC.md](../chain-mode/UX-SPEC.md) Home, How it works, Chain setup.

- [ ] setupDraft: `initialChainDraft(lastChain, lastClassic)`, `chainOrder`, `chainMinutes`, `summarizeChain`, `CHAIN_TOO_FEW_NOTE` + tests
- [ ] FormatToggle (modelled on ModeToggle), export from onboarding index
- [ ] HowItWorksSheet `format` prop (Classic steps verbatim, Chain steps + note card)
- [ ] HomeScreen: toggle → SELECT_FORMAT; Classic unchanged; Chain tagline, Start a chain → OPEN_SETUP, ghost How it works
- [ ] SetupScreen Chain variant (no mode/rounds, 3–8, footer order + minutes, too-few note, START_GAME format chain)
- [ ] tsc / eslint / vitest green; commit per step
- [ ] Spec 12 notes
