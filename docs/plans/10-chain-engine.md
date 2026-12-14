# Plan 10: Chain engine

Contract: docs/ARCHITECTURE.md "Chain format". Scope: src/game/**, src/screens/ChainRevealScreen.tsx (placeholder), src/components/GameApp.tsx (SCREENS + debug strip only).

- [x] types.ts: GameFormat, ClipRef, GameSettings.format, Phase chainReveal, GameState.selectedFormat / lastChainSettings, SELECT_FORMAT action
- [x] constants.ts: MIN_CHAIN_PLAYERS, DEFAULT_CHAIN_PLAYERS, CHAIN_ROUNDS
- [x] settings.ts: formatOf, defaultChainSettings, rotateStarter, validateChain (shared name helper), looksLikeSettings format, loadLastSettings Classic-only, load/saveLastChainSettings, load/saveLastFormat + tests
- [x] turnPlan.ts: chain hops + tests
- [x] reducer.ts: HYDRATE_CHAIN, SELECT_FORMAT, startGame per-format, IMITATION_RECORDED, resumePhase, PLAY_AGAIN/NEW_GAME in chainReveal + tests (fixture maps: additive lines only)
- [x] selectors.ts: isChain, getSelectedFormat, getListenSource, getChainLinks, getChainHeadline, getChainPlaylist, getChainShareOrder, getLinkPosition + tests
- [x] scoring.ts guard + test; clipStore getClipByRef + test
- [x] GameProvider: persist new keys, HYDRATE_CHAIN, analytics (format, format_selected, chain_link_completed, game_completed chain)
- [x] ChainRevealScreen placeholder; GameApp SCREENS + debug strip
- [x] index.ts exports
- [x] tsc / eslint / vitest green; diff check on reducer.test.ts
- [x] docs/specs/10-chain-engine.md
