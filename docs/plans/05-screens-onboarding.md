# Plan 05: Onboarding screens (Home, Setup, Mic primer)

Spec: [../specs/05-screens-onboarding.md](../specs/05-screens-onboarding.md). Owns `src/screens/{Home,Setup,MicPrimer}Screen.tsx`, `src/components/onboarding/**`.

## Checklist
- [x] `onboarding/Wordmark.tsx` (Backtalk + mirrored "klatkcaB" flourish), `HowItWorksSheet.tsx` (4-step loop)
- [x] `HomeScreen`: wordmark hero, pitch, Quick play (xl, thumb zone), Set up a game, How it works, privacy line, `InstallHint`; `unlockAudio()` in tap handlers
- [x] `onboarding/setupDraft.ts` pure helpers (default names, add/remove/rename/toggle team/shuffle, summary) + tests
- [x] `SetupScreen`: mode toggle, player list (Enter adds next, inline rename, remove), team sections (tap to switch, shuffle, team names), rounds stepper + live summary, inline `validateSettings` problems, Start / Back
- [x] `onboarding/micHelpCopy.ts` (pick platform by UA; renamed to avoid a Windows case clash with MicHelp.tsx) + `MicHelp.tsx`
- [x] `MicPrimerScreen`: check `getMicPermission()` on mount → `MIC_READY` (render nothing until checked); explanation; Turn on the mic; denied / unsupported / no-device / error states with retry; Quit
- [x] tsc + eslint + vitest clean for my paths; `## Notes` in spec
