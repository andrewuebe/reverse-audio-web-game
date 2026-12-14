# Plan 08: Integration and QA

- [x] Baseline: typecheck, lint, test (142), build all green before changes; `/` static
- [x] PlayButton: autoPlay under StrictMode; onPlayStart only after playback really starts (`handle.started`)
- [x] Audio icons: exported from `@/components/audio`; recap + Reveal use them
- [~] Confetti: left as two components (different layouts, both fine)
- [x] Leftovers: no showcase, no console.log; debug strip is dev-only (inlined NODE_ENV)
- [x] `/sw.js` Cache-Control: no-cache header
- [x] Production build + browser walkthrough (390x844, `/?fakemic=1`) — hold driven by synthetic pointer events
  - [x] quick play → 2-player game → recap → share (download) → play again
  - [x] custom setup, 3 players
  - [x] teams, 4 players
  - [x] quit mid-game
  - [x] mic-denied copy (forced)
  - [x] console clean (final build, real-tap session)
- [x] Fixes from walkthrough: Screen shrink (recap banner), verdict glyphs, Sheet alignment, title wraps, tie ranks, team dots, vibrate guard
- [x] PWA: routes 200, sw activates, offline reload + full turn
- [x] docs/QA-REPORT.md (PRD audit)
- [x] README (was UTF-16, rewritten UTF-8)
- [x] Final: four commands green, committed
