/**
 * URL rules shared by the page and the service worker.
 *
 * KEEP IN SYNC: public/sw.js is plain JS with no build step, so it carries its
 * own copy of REMOTE_SHELL, isApiPath and isRemotePath. sw.test.ts executes
 * the real sw.js and checks it against these.
 */

/** The one page cached for every remote-play (`/r/<game>`) navigation. */
export const REMOTE_SHELL = '/r';

/** API routes carry live game state and voice clips: never cached. */
export function isApiPath(pathname: string): boolean {
  return pathname === '/api' || pathname.startsWith('/api/');
}

/** `/r` and anything beneath it (but not, say, `/rules`). */
export function isRemotePath(pathname: string): boolean {
  return pathname === REMOTE_SHELL || pathname.startsWith(`${REMOTE_SHELL}/`);
}

/**
 * Picks the URLs worth handing to the service worker after the first load:
 * same-origin http(s) resources, de-duplicated, hash stripped, never the
 * worker script itself, never anything under /api/. A remote-play page
 * (`/r/<game>`) becomes the shared `/r` shell so no per-game page is cached.
 * Pure so it can be unit-tested.
 */
export function selectCacheUrls(candidates: readonly string[], origin: string): string[] {
  const out = new Set<string>();
  for (const raw of candidates) {
    let url: URL;
    try {
      url = new URL(raw, origin);
    } catch {
      continue;
    }
    if (url.origin !== origin) continue;
    if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
    if (url.pathname === '/sw.js') continue;
    if (isApiPath(url.pathname)) continue;
    if (isRemotePath(url.pathname)) {
      out.add(`${url.origin}${REMOTE_SHELL}`);
      continue;
    }
    url.hash = '';
    out.add(url.href);
  }
  return [...out];
}
