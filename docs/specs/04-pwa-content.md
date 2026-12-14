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

## Notes

**Built (spec 04, done).**
- **Icons** — `scripts/generate-icons.mjs` (zero dependencies: small supersampling rasterizer + PNG/ICO encoders on `node:zlib`; re-run with `node scripts/generate-icons.mjs`). Mark = accent (`#c8ff3d`) speech bubble with a "rewind" glyph cut out in `bg` (`#140c2b`). Outputs: `src/app/icon.svg`, `src/app/favicon.ico` (16/32/48, replaces the scaffold one), `src/app/apple-icon.png` (180, opaque), `public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png` (content at 72% scale, inside the 80% safe circle). Next links favicon/icon/apple-icon automatically via file conventions.
- **Manifest** — `src/app/manifest.ts` → served at `/manifest.webmanifest`; standalone, portrait, `start_url`/`scope`/`id` `/`, theme + background `#140c2b`, icons 192/512/maskable 512.
- **Metadata/viewport** (`src/app/layout.tsx`) — added `appleWebApp` (capable, title, `black-translucent`), `formatDetection.telephone=false`, Open Graph + twitter (no image, since no `metadataBase`/OG asset). Per orchestrator, removed `maximumScale`/`userScalable` (pinch-zoom allowed). Mounted `<ServiceWorkerRegistration />` at the end of `<body>`.
- **`public/sw.js`** — cache `backtalk-v1` (bump `VERSION` when the worker's behaviour changes). Install precaches `/`, manifest, icons (each `cache.add` individually, so one 404 can't fail install) + `skipWaiting`; activate deletes other `backtalk-*` caches + `clients.claim`. Fetch: same-origin GET only; skips `/sw.js`, Range requests and Next RSC/prefetch requests (`RSC` / `Next-Router-Prefetch` headers, as they share URLs with HTML). Navigations network-first → cached URL (ignoring search, so `/?fakemic=1` works) → cached `/`. `/_next/static/**` and static file extensions cache-first. Rest stale-while-revalidate. Only `ok` + `basic` responses are stored. `message {type:'CACHE_URLS', urls}` caches missing same-origin URLs.
- **`src/components/pwa/`** — `ServiceWorkerRegistration` (production only; registers with `updateViaCache: 'none'`; after `ready`, posts `CACHE_URLS` with the page URL + `performance.getEntriesByType('resource')`, filtered by pure `selectCacheUrls(candidates, origin)`, unit-tested). `InstallHint { className? }`, exported, not mounted: Chromium `beforeinstallprompt` → Install button; iOS → share-sheet instructions; hidden when standalone or dismissed (`localStorage['backtalk:installHintDismissed']`). Barrel: `@/components/pwa`.
- **Content** — `src/content/phrases.ts`: `PHRASES` (119 phrases: silly images, food, everyday, common idioms; no lyrics/slogans/quotes; I dropped the spec's "who let the dogs out" example since it is a song lyric), `getRandomPhrase(exclude?, random?)` (avoids anything in `exclude`; if all excluded, falls back but still skips the last excluded one), `wordCount`, `MIN_WORDS`/`MAX_WORDS`. Tests: count ≥ 80, no duplicates, 2–6 words, 5–32 chars, letters/apostrophes/spaces only, exclusion behaviour.

**No new dependencies; `package.json` untouched.**

**How to test offline** (integration agent, once no other agent is using `.next/`):
1. `npm run build && npm run start`, open `http://localhost:3000` in Chrome (localhost counts as a secure context; for a phone use an HTTPS tunnel/host).
2. Load once. DevTools → Application → Service workers: `sw.js` is activated and running; Cache storage → `backtalk-v1` holds `/`, `/_next/static/...` chunks/CSS/fonts and the icons.
3. Network tab → "Offline" (or kill the server), reload: the app shell loads and a game (`?fakemic=1`) plays through. Application → Manifest shows name, colours and icons with no errors; Lighthouse "installable" passes.
4. To reset: Application → Storage → "Clear site data".

**For the production-build check:** confirm `/manifest.webmanifest`, `/icon.svg`, `/apple-icon.png`, `/favicon.ico`, `/icons/*.png` all return 200; that `/` still prerenders static with `cacheComponents` (the registration component is a plain client component with no dynamic data); and that `sw.js` is served with a JS content type. Optional hardening (not done, `next.config.ts` isn't mine): a `headers()` entry giving `/sw.js` `Cache-Control: no-cache` — `updateViaCache: 'none'` already makes the browser revalidate it.

**Known gaps:** `next dev` never registers the worker (by design), so offline can only be tested against a production build. No Apple startup images. A new deploy is picked up on the next navigation (network-first), and old hashed chunks stay in the cache until `VERSION` is bumped.
