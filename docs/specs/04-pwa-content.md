# Spec 04: PWA shell + phrase content

**Phase 2, parallel.** Owns `src/app/manifest.ts`, icon files under `src/app/` and `public/`, `public/sw.js`, `src/components/pwa/**`, `src/content/**`, and the *metadata/viewport exports* in `src/app/layout.tsx` (only those plus mounting your registration component; do not restyle the layout). You are the only phase-2 agent allowed to touch `package.json` (dev dependency for icon generation only, if needed). No `next build`/`next dev` (use `npx tsc --noEmit`, eslint, vitest); the integration agent verifies the production build.

## PWA (T7)
- `src/app/manifest.ts`: name "Backtalk", short_name, description, `display: 'standalone'`, `orientation: 'portrait'`, `start_url: '/'`, theme/background colours from the design tokens, icons 192 / 512 / maskable 512.
- Icons: design a simple bold mark (e.g. a speech bubble with a reversed arrow or mirrored "B") as SVG, in theme colours; produce PNGs (192, 512, maskable with safe padding, 180 apple-touch) committed to the repo, plus favicon. A small `scripts/generate-icons.mjs` is fine.
- Metadata: title, description, `appleWebApp` (capable, title, status bar style), Open Graph basics, `themeColor` in viewport.
- `public/sw.js`, hand-written, versioned cache name:
  - install: precache `/` and the manifest/icons; `skipWaiting`; activate: delete old caches, `clients.claim`.
  - fetch (same-origin GET only): navigations → network-first with cached `/` fallback; `/_next/static/**` and other static assets → cache-first, populate on miss; everything else → stale-while-revalidate.
  - `message` handler `{ type: 'CACHE_URLS', urls }` → add to cache.
- `src/components/pwa/ServiceWorkerRegistration.tsx`: client component; registers in production only; once the worker is active, posts `CACHE_URLS` with the current page's same-origin resource URLs (`performance.getEntriesByType('resource')`) so assets fetched before the worker took control are cached and the app **works offline after the first load**. Mount it in the root layout.
- Optional if cheap: a dismissible "Add to Home Screen" hint component (Android `beforeinstallprompt`; iOS shows share-sheet instructions), exported but not mounted; the Home screen agent may use it.

## Content
- `src/content/phrases.ts`: ≥ 80 curated, family-friendly, 2–6 word phrases that are fun to say and plausible to recognise when reversed (strong consonants, varied vowels, familiar idioms and silly images: "banana pancakes", "who let the dogs out", "I love purple socks"). Original phrasing or common idioms only; no song lyrics, brand slogans, or quotes from films/books. Export `PHRASES` and `getRandomPhrase(exclude?: string[])` (no immediate repeats). Unit test: no duplicates, length bounds, word-count bounds.

## Acceptance
- Types/lint/tests green for your files. Manifest and icons resolve by path. `sw.js` is plain JS with no build step and never caches cross-origin or non-GET requests.
- Notes in this spec describe how to test offline (build, start, load once, go offline, reload).
