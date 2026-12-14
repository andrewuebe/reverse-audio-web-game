/**
 * Picks the URLs worth handing to the service worker after the first load:
 * same-origin http(s) resources, de-duplicated, hash stripped, never the
 * worker script itself. Pure so it can be unit-tested.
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
    url.hash = '';
    out.add(url.href);
  }
  return [...out];
}
