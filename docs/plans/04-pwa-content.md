# Plan 04: PWA shell + phrase content

- [x] Read ARCHITECTURE, DECISIONS (T7, P12), spec 04, spec 01 notes, Next 16 docs (manifest, app-icons, metadata)
- [ ] `scripts/generate-icons.mjs` (zero-dep: hand-rolled rasterizer + PNG/ICO encoder via node:zlib) → SVG, PNGs, favicon
- [ ] `src/app/manifest.ts`
- [ ] `public/sw.js` (versioned cache, precache, network-first nav, cache-first static, SWR rest, CACHE_URLS)
- [ ] `src/components/pwa/ServiceWorkerRegistration.tsx` + pure URL filter (+ test)
- [ ] `src/components/pwa/InstallHint.tsx` (optional, exported, not mounted)
- [ ] layout.tsx: metadata/viewport only + mount registration
- [ ] `src/content/phrases.ts` + test
- [ ] tsc / eslint / vitest; commit; Notes in spec
