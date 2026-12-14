# Spec 01: Foundation (scaffold, design system, shell)

**Phase 1, runs alone.** You may run `next build` / `next dev`.

## Goal
A committed, building Next.js app with the design system, placeholder screens and contracts in place so six later agents can work in parallel without touching each other's files.

## Tasks
1. **Scaffold** with `create-next-app@latest` (TypeScript, Tailwind, ESLint, App Router, `src/` dir, `@/*` alias, npm). The repo root already has `README.md`, `docs/`, `.git`; if the CLI refuses a non-empty dir, scaffold into a temp folder and move the files in. Keep `docs/` untouched. Replace the README with a short project README (what it is, `npm run dev`, link to `docs/`). If the scaffold ships an `AGENTS.md`/`CLAUDE.md` pointing at bundled Next docs, keep it and follow it: read the bundled docs for anything version-specific rather than trusting memory.
2. **Tooling:** add Vitest (`npm test` → `vitest run`), node environment is enough. Scripts: `dev`, `dev:https` (`next dev --experimental-https`, needed for mic access from a phone on the LAN), `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `test`.
3. **Design tokens** (T9) in the Tailwind theme / `globals.css`: background, surface, text, muted, accent, `rec` (recording red), `play` (playing), success / warn / danger for verdicts, radii, big type scale. Self-hosted display + body font via `next/font`. Dark theme only. `viewport` export: `viewportFit: 'cover'`, theme colour, no user scaling jank; `html`/`body` locked to portrait-friendly full-height layout (`100dvh`, safe-area padding, `overscroll-behavior: none`, `user-select: none` on controls, `touch-action: manipulation`).
4. **UI primitives** in `src/components/ui/` exported from `index.ts`: `Screen` (full-height column: optional top bar, scrollable body, sticky bottom action zone), `Button` (variants primary / secondary / ghost / danger, sizes lg / xl, min height 56 px), `BigTitle`, `Card`, `Pill`/`Badge`, `Stepper` (− n +), `TextField`, `Sheet` (bottom sheet/modal), `Avatar` (initial + deterministic colour from name). Keep them small and unopinionated; accessible (`button` elements, focus rings, aria labels).
5. **Contracts:** create `src/game/types.ts` verbatim from ARCHITECTURE.md. Create `src/lib/track.ts`: `track(event: string, props?: Record<string, unknown>)`, console.debug in dev, no-op otherwise.
6. **Shell:** `src/app/page.tsx` renders `<GameApp />`. `src/components/GameApp.tsx` (client) for now renders a simple design-system showcase plus a list of the placeholder screens (spec 03 will replace it with the real provider + phase switch). Create placeholders `src/screens/{Home,Setup,MicPrimer,Pass,Record,Imitate,Reveal,TurnResult,Recap}Screen.tsx`, each a default-exported client component rendering its name inside `<Screen>`.
7. `npm run build`, `npm run lint`, `npm run typecheck`, `npm test` (add one trivial test so it passes) all green. `.gitignore` sane. Commit in logical steps (scaffold → tooling → design system → shell).

## Acceptance
- Fresh clone: `npm i && npm run build` succeeds.
- Showcase at `/` looks intentional on a 390×844 viewport: dark, bold, playful, large type, thumb-zone button.
- Files listed above exist with the exact names; `src/game/types.ts` matches the architecture doc.

## Out of scope
Game logic, audio, PWA manifest/service worker, real screens.
