# Plan 04: PWA shell + phrase content

- [x] Read ARCHITECTURE, DECISIONS (T7, P12), spec 04, spec 01 notes, Next 16 docs (manifest, app-icons, metadata)
- [x] `scripts/generate-icons.mjs` (zero-dep: hand-rolled rasterizer + PNG/ICO encoder via node:zlib) → SVG, PNGs, favicon
- [x] `src/app/manifest.ts`
- [x] `public/sw.js` (versioned cache, precache, network-first nav, cache-first static, SWR rest, CACHE_URLS)
- [x] `src/components/pwa/ServiceWorkerRegistration.tsx` + pure URL filter (+ test)
- [x] `src/components/pwa/InstallHint.tsx` (optional, exported, not mounted)
- [x] layout.tsx: metadata/viewport only + mount registration
- [x] `src/content/phrases.ts` + test
- [x] tsc / eslint / vitest; commit; Notes in spec
