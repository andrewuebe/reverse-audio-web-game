# Spec 15: Chain integration + QA

Work package 15 of the Chain format, run alone after 10–14. Plan: [plans/15-chain-integration-qa.md](../plans/15-chain-integration-qa.md). Full results: [QA-REPORT.md "Chain format (spec 15)"](../QA-REPORT.md#chain-format-spec-15). Status: done.

## Scope

- Baseline: typecheck, lint, tests, production build; T13 gate (no existing test assertion removed or changed).
- Code review of the Chain paths end to end (engine → turn screens → reveal → share) and of every changed line in the Classic screens against `main`.
- Browser QA on a production build with `?fakemic=1` at 390×660 and 360×600: Classic regression, Chain at N=3 and N=8, setup edge cases, How it works, overflow on every Chain screen, console.
- Fix defects; dev debug strip shows `link x/N`; docs.

## Result

- All four commands green before and after; 209 tests. T13 holds (only two widened `import` lines removed).
- Review found no integration bugs: each link's listen source, the 3-listen cap, forwards-only self playback, mic-lost resume (reducer), Play again rotation with old clips cleared by `gameId`, separate storage keys (`lastSettings`, `lastChainSettings`, `lastFormat`), and Classic branches unchanged.
- Browser: every link heard the right clip (verified by buffer fingerprints) at N=3 and N=8; reveal auto-play order, row playback, whole-chain highlighting, phrase row, Play again, Change players, Home, share download fallback and format persistence all as specified.

## Fixes

1. Reveal footer "Hear what Anasaid ▶" (collapsed space in a flex item) → non-breaking space; "Volume up 🔊" kept together.
2. Chain Imitate review state overflowed 4 px at 360×600 with a two-line title → tighter ear-line leading.
3. How Chain works sheet scrolled at both sizes → Chain-only compaction on short/tiny screens (Classic classes unchanged).
4. Debug strip `link x/N` (`src/components/GameApp.tsx`).

## Not verified here

Mic loss in a browser (unit tests only), Web Share sheet, real devices, reduced motion, iOS install banner variants of Home. See the QA report's "Known issues" and "Needs a real device".
