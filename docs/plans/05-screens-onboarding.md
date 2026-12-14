# Plan 05: Onboarding screens (Home, Setup, Mic primer)

Spec: [../specs/05-screens-onboarding.md](../specs/05-screens-onboarding.md). Owns `src/screens/{Home,Setup,MicPrimer}Screen.tsx`, `src/components/onboarding/**`.

## Checklist
- [ ] `onboarding/Wordmark.tsx` (Backtalk + mirrored "klatkcaB" flourish), `HowItWorksSheet.tsx` (4-step loop)
- [ ] `HomeScreen`: wordmark hero, pitch, Quick play (xl, thumb zone), Set up a game, How it works, privacy line, `InstallHint`; `unlockAudio()` in tap handlers
- [ ] `onboarding/setupDraft.ts` pure helpers (default names, add/remove/rename/toggle team/shuffle, summary) + tests
- [ ] `SetupScreen`: mode toggle, player list (Enter adds next, inline rename, remove), team sections (tap to switch, shuffle, team names), rounds stepper + live summary, inline `validateSettings` problems, Start / Back
- [ ] `onboarding/micHelp.ts` (pick platform by UA) + `MicHelp.tsx`
- [ ] `MicPrimerScreen`: check `getMicPermission()` on mount → `MIC_READY` (render nothing until checked); explanation; Turn on the mic; denied / unsupported / no-device / error states with retry; Quit
- [ ] tsc + eslint + vitest clean for my paths; `## Notes` in spec
