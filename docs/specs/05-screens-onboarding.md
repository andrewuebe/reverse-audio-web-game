# Spec 05: Onboarding screens (Home, Setup, Mic primer)

**Phase 3, parallel.** Owns `src/screens/HomeScreen.tsx`, `SetupScreen.tsx`, `MicPrimerScreen.tsx` and `src/components/onboarding/**`. No `next build`/`next dev`.

Read first: ARCHITECTURE.md, DECISIONS.md (P1, P4, P8, P10, P12), `docs/plans/03-game-engine.md` and `docs/plans/02-audio-engine.md` (public APIs), `src/components/ui/index.ts`.

## HomeScreen
- Big logo/wordmark "Backtalk" with a playful reversed-text flourish, one-line pitch.
- Primary (thumb zone): **Quick play**: calls `unlockAudio()` in the tap handler, then dispatches `QUICK_PLAY`. Secondary: **Set up a game** (`OPEN_SETUP`, also unlock audio). Tertiary: **How it works** → bottom sheet with the 4-step loop illustrated (Record → Pass → Imitate → Reveal), emoji/SVG is fine (P10).
- Small privacy line: "Audio never leaves your phone."

## SetupScreen
- Mode toggle: Everyone for themselves / Teams.
- Player list: add (2–8), remove, rename inline; sensible default names; prefilled from `state.lastSettings`. Enter key adds the next player; inputs are large.
- Teams mode: two team columns/sections with editable team names; tap a player to switch team; "Shuffle teams" button; enforce P4.
- Rounds stepper 1–5 with a live summary ("2 rounds × 3 players = 6 turns · about 6 min").
- Validation via the game engine's `validateSettings`; show problems inline, disable Start until valid.
- Start (thumb zone) → `START_GAME`. Back → `QUIT`.

## MicPrimerScreen
- Friendly explanation *before* the system prompt: why the mic is needed, that audio stays on the device.
- Primary: **Turn on the mic** → `unlockAudio()`, `requestMic()`; on success dispatch `MIC_READY`.
- On mount: if `getMicPermission()` is already `granted`, dispatch `MIC_READY` immediately (no flash: render nothing until checked).
- Failure states, each with clear copy and a retry:
  - `denied`: how to re-enable for iOS Safari, Android Chrome, desktop (short per-platform steps, pick by user agent, others collapsed).
  - `unsupported`: needs HTTPS / a modern browser; suggest opening in Safari or Chrome (in-app browsers often block the mic).
  - `no-device` / `error`.
- Back/quit link → `QUIT`.

## Acceptance
- From a cold load: Quick play → primer → record is 2 taps before the record button (P8).
- All tap targets ≥ 56 px; layouts hold at 360×640 and 430×932 without horizontal scroll; keyboard does not hide the focused input.
- Types and lint clean for your files.
