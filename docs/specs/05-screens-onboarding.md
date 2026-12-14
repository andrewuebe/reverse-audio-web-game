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

## Notes

**Built (spec 05, done).** Plan: [../plans/05-screens-onboarding.md](../plans/05-screens-onboarding.md).

- **HomeScreen** — `Wordmark` (accent "Backtalk", tilted, with a mirrored `-scale-x-100` echo underneath and a red rewind badge), pitch "Say it. Flip it. Copy it.", blurred party-light blobs (decorative, `isolate`d behind content), `InstallHint` from `@/components/pwa` mounted under the pitch. Thumb zone: **Quick play** (xl, `unlockAudio()` + `QUICK_PLAY`), **Set up game** (`unlockAudio()` + `OPEN_SETUP`), **How it works** (opens `HowItWorksSheet`: Record → Pass → Imitate → Reveal with emoji tiles + scoring line), privacy line "Audio never leaves your phone."
- **SetupScreen** — local draft (`GameSettings`) seeded from `state.lastSettings` or two default players. Mode radio cards; player rows (avatar · large input · remove), Enter moves to the next field or adds a player and focuses it; default names select-all on focus; focused inputs `scrollIntoView` after the keyboard opens. Teams: two coloured sections with editable team names and counts, tap a player's avatar (⇄ badge) to switch team, "Shuffle teams" (random balanced split); switching to teams tops up to 4 players. Rounds `Stepper` 1–5. Footer shows the live summary ("2 rounds × 3 players = 6 turns · about 6 min") or the first `validateSettings` problem; full list in the body when >1; per-field errors for empty (after blur) and duplicate names. **Let's play!** disabled until valid → `unlockAudio()` + `START_GAME` with `normalizeSettings(draft)`. Back → `QUIT`.
- **MicPrimerScreen** — renders nothing until `getMicPermission()` resolves; `granted` (incl. `?fakemic=1`) → `MIC_READY` immediately; `denied`/`unsupported` on mount jump straight to that failure state. Primer: explanation + 3 perk rows, **Turn on the mic** → `unlockAudio()`, `requestMic()`, `MIC_READY` on success. Failures with Try again: `denied` (steps for the detected platform, other two collapsed in `<details>`), `unsupported` (https/modern browser; special copy for in-app browsers + "Copy link" button), `no-device`, `error`. "← Home" → `QUIT`.
- **`src/components/onboarding`** (barrel `@/components/onboarding`): `Wordmark`, `RewindGlyph`, `HowItWorksSheet`, `PlayerRow`, `ModeToggle`, `DeniedHelp`, `useBrowserInfo`. Pure + tested: `setupDraft.ts` (initialDraft, add/remove/rename/toggle/shuffle, setMode, summarize, nextDefaultName), `micHelpCopy.ts` (detectPlatform, isInAppBrowser, per-platform steps).

**Deviations:** secondary Home label is "Set up game" (fits two-up at 360 px); Start label is "Let's play!"; SetupScreen also calls `unlockAudio()` on Start. Remove is disabled at the mode minimum (2 solo / 4 teams); per-team minimum is left to validation.

**Known gaps:** not visually verified in a browser (no `next dev` allowed while agents run): integration should check 360×640 / 430×932 and the iOS keyboard behaviour. SetupScreen seeds its draft once on mount; if `lastSettings` hydrates *after* Setup opens (only possible with a scripted instant tap) the prefill is skipped. Time estimate assumes ~1 min per turn.
