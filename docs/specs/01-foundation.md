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

## Notes

**Built (spec 01, done).** Next.js **16.5.1** (App Router, Turbopack, React 19.3), Tailwind CSS **4.3.3** (CSS-first config in `src/app/globals.css`, no `tailwind.config`), TypeScript strict, ESLint 10 (flat config), Vitest 5.1 (node env, `@/` alias, picks up `src/**/*.test.ts(x)`). Scaffold ships `AGENTS.md`: Next 16 differs from training data, read `node_modules/next/dist/docs/` before version-specific code. `next.config.ts` is the scaffold default (`cacheComponents: true`, `partialPrefetching: true`, Tailwind turbopack loader); `/` prerenders as static.

**Scripts:** `dev`, `dev:https` (`next dev --experimental-https`), `build`, `start`, `lint` (`eslint`), `typecheck` (`next typegen && tsc --noEmit`, so `LayoutProps` types exist on a fresh clone), `test` (`vitest run`).

**Design tokens** (use the Tailwind utilities, never hex):
- Colours (`bg-*`, `text-*`, `border-*`): `bg` (page), `surface`, `surface-2` (raised/inputs), `line` (borders), `ink` (primary text), `muted` (secondary text), `accent` + `accent-ink` (text on accent), `rec` + `rec-ink` (recording red), `play` + `play-ink` (playing = accent), `success` (correct), `warn` (close), `danger` (miss/destructive), `on-color` (dark text on success/warn/danger/team/avatar fills), `team-a`, `team-b`, `avatar-1`…`avatar-8`.
- Type: `text-body` 18px (default body size), `text-lead` 22px, `text-title` 40px, `text-hero` 60px, `text-mega` 96px. Fonts: `font-display` (Fredoka, chunky rounded; headings/buttons), `font-sans` (Nunito, default body). Self-hosted via `next/font/google` (downloaded at build time; build needs network).
- Radii: `rounded-button`, `rounded-card`, `rounded-sheet` (+ Tailwind defaults). Shadows: `shadow-pop`, `shadow-pop-sm` (chunky press). Animations: `animate-pulse-ring` (uses `currentColor`, e.g. `text-rec animate-pulse-ring` on a record button), `animate-pop-in`, `animate-sheet-up`. Use `motion-safe:` for decorative motion; a global `prefers-reduced-motion` rule also neuters animations.
- Utilities: `pt-safe`, `pb-safe`, `px-safe` (safe-area insets with sensible minimums). `html/body` are `100dvh`, `overflow: hidden`, `overscroll-behavior: none`, `touch-action: manipulation`; buttons/labels are `user-select: none`; global `:focus-visible` accent outline.
- `viewport` (layout.tsx): device-width, `initialScale 1`, `maximumScale 1`, `userScalable false`, `viewportFit 'cover'`, `colorScheme 'dark'`, `themeColor '#140c2b'` (= `bg`). Spec 04 can add `manifest`/icons metadata in layout.

**UI primitives** — `import { … } from '@/components/ui'` (all client components):
- `Screen { top?, actions?, children, center?, className?, bodyClassName? }` — `h-dvh` column; `top` = header row; body scrolls; `actions` = sticky bottom thumb zone (flex column, gap-3). Handles safe areas. Every screen should be wrapped in it.
- `Button` (all `<button>` props) `+ { variant?: 'primary'|'secondary'|'ghost'|'danger', size?: 'lg'|'xl', block?, icon? }` — lg = 56px min height, xl = 72px hero; `type="button"` by default.
- `BigTitle { children, as?: 'h1'|'h2'|'h3', size?: 'title'|'hero'|'mega', kicker?, className? }`.
- `Card` (div props) `+ { tone?: 'default'|'raised'|'accent'|'rec'|'play' }`.
- `Pill` / `Badge` (span props) `+ { tone?: 'neutral'|'accent'|'rec'|'play'|'success'|'warn'|'danger'|'teamA'|'teamB' }`.
- `Stepper { value, onChange, label, min?, max?, step?, hideLabel?, format?, className? }` — clamps; buttons labelled "Decrease/Increase {label}".
- `TextField` (input props) `+ { label, hideLabel?, hint?, error? }`.
- `Sheet { open, onClose, title, children?, actions?, hideClose?, className? }` — bottom sheet on native `<dialog>` (Escape, backdrop tap, focus trap).
- `Avatar { name, size?: 'sm'|'md'|'lg', className? }`; pure helpers `avatarColor(name)`, `avatarColorIndex`, `avatarInitial`, `AVATAR_COLORS` (unit-tested).
- `cx(...classes)` class joiner.

**Contracts/shell:** `src/game/types.ts` is verbatim from ARCHITECTURE.md. `src/lib/track.ts` → `track(event, props?)` (console.debug in dev only; tested). `src/app/page.tsx` renders `<GameApp />`; `src/components/GameApp.tsx` exports `GameApp` (named + default) and currently shows a design-system showcase with tappable previews of the placeholders — spec 03 replaces it wholesale. Placeholders `src/screens/{Home,Setup,MicPrimer,Pass,Record,Imitate,Reveal,TurnResult,Recap}Screen.tsx` are default-exported, prop-less client components; owning specs may change their props.

**Deviations / gaps:** removed the scaffold's `public/*.svg` (unused; spec 04 owns `public/`). Kept scaffold `src/app/favicon.ico` until spec 04 adds icons. `@types/node` bumped to 24 (Vitest 5 peer). No `.gitattributes` (Git warns LF→CRLF on Windows; harmless). Vitest has no jsdom/RTL — add only if a later spec needs component tests.
