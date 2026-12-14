# Spec 08: Integration and QA

**Phase 4, runs alone.** May edit any file and run `next build` / `next start` / `next dev`.

## Goal
Make the pieces built by specs 01–07 work together as a shippable MVP, and check it against the PRD.

## Tasks
1. `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`: fix everything.
2. Read each spec's `## Notes` for reported gaps and cross-agent API mismatches; resolve them.
3. Remove leftovers: the design-system showcase if still reachable, unused placeholder code, duplicate components, stray `console.log`s. Keep the dev-only debug strip only if it is truly excluded from production.
4. Walk the whole game in a browser against a production build using `/?fakemic=1` (390×844 viewport): quick play → full 2-player game → recap → share (download fallback) → play again; custom setup with 3 players; team game with 4 players; quit mid-game; mic-denied copy (force the state if needed). Fix what breaks. Check the console for errors/warnings.
5. PWA check: manifest served, icons resolve, service worker registers in production, offline reload works after first load.
6. PRD audit: go through `docs/PRD.md` line by line and write `docs/QA-REPORT.md`: a table of each requirement → status (met / partial / not met) → evidence or gap, then "Known issues" and "Needs real-device testing" (iOS Safari audio routing, MediaRecorder mp4 decode, share sheet with WAV, hold-gesture callouts).
7. Update the root README: run, test, phone testing over HTTPS (`npm run dev:https`), `?fakemic=1`, project map, link to docs.

## Acceptance
All four commands green; the full flow completes with no console errors; `docs/QA-REPORT.md` committed.

## Notes

**Done.** Results, method and PRD audit: [../QA-REPORT.md](../QA-REPORT.md). Checklist: [../plans/08-integration-qa.md](../plans/08-integration-qa.md).

- All four commands green (148 tests); `/` static.
- Fixed: PlayButton autoplay/StrictMode + `onPlayStart` timing (new `PlaybackHandle.started`), Screen body flex-shrink (recap banner squashed), verdict button glyph contrast, Sheet text alignment, title wrapping, tie ranks + team dots on turn result, `/sw.js` no-cache header, vibrate-before-activation console errors, `mic_permission` event, README encoding.
- Walkthrough was in desktop Chromium at 390×844 with `?fakemic=1`; the hold gesture used synthetic pointer events and mic states were forced by stubbing. Real devices untested (see QA report).
