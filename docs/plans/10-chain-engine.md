# Plan 10: Chain engine

Contract: docs/ARCHITECTURE.md "Chain format". Scope: src/game/**, src/screens/ChainRevealScreen.tsx (placeholder), src/components/GameApp.tsx (SCREENS + debug strip only).

- [ ] types.ts: GameFormat, ClipRef, GameSettings.format, Phase chainReveal, GameState.selectedFormat / lastChainSettings, SELECT_FORMAT action
- [ ] constants.ts: MIN_CHAIN_PLAYERS, DEFAULT_CHAIN_PLAYERS, CHAIN_ROUNDS
- [ ] settings.ts: formatOf, defaultChainSettings, rotateStarter, validateChain (shared name helper), looksLikeSettings format, loadLastSettings Classic-only, load/saveLastChainSettings, load/saveLastFormat + tests
- [ ] turnPlan.ts: chain hops + tests
- [ ] reducer.ts: HYDRATE_CHAIN, SELECT_FORMAT, startGame per-format, IMITATION_RECORDED, resumePhase, PLAY_AGAIN/NEW_GAME in chainReveal + tests (fixture maps: additive lines only)
- [ ] selectors.ts: isChain, getSelectedFormat, getListenSource, getChainLinks, getChainHeadline, getChainPlaylist, getChainShareOrder, getLinkPosition + tests
- [ ] scoring.ts guard + test; clipStore getClipByRef + test
- [ ] GameProvider: persist new keys, HYDRATE_CHAIN, analytics (format, format_selected, chain_link_completed, game_completed chain)
- [ ] ChainRevealScreen placeholder; GameApp SCREENS + debug strip
- [ ] index.ts exports
- [ ] tsc / eslint / vitest green; diff check on reducer.test.ts
- [ ] docs/specs/10-chain-engine.md
