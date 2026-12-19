/* BackWords service worker. Hand-written, no build step (DECISIONS T7).
 *
 * Bump VERSION whenever this file's caching behaviour changes; old caches are
 * deleted on activate. Hashed /_next/static assets never need a bump.
 *
 * Strategies (same-origin GET only; everything else is left to the network):
 *   /api/**                  → never handled and never cached, any method
 *                              (remote-play game state and voice clips)
 *   /r and /r/** navigations → network-first; offline, the one cached "/r" shell
 *                              (never a per-game copy, never "/")
 *   other navigations        → network-first, fall back to cached page, then "/"
 *   /_next/static/** + files → cache-first, populate on miss
 *   everything else          → stale-while-revalidate
 * Message { type: 'CACHE_URLS', urls } → cache those URLs (sent by
 * ServiceWorkerRegistration for assets loaded before this worker took control).
 * /api/ URLs are dropped and /r/** collapses to the "/r" shell.
 *
 * KEEP IN SYNC: isApiPath / isRemotePath / REMOTE_SHELL are duplicated in
 * src/components/pwa/cacheUrls.ts (this file has no build step, so it cannot
 * import them). src/components/pwa/sw.test.ts runs THIS file and fails if the
 * two copies disagree.
 */

const VERSION = 'v3';
const CACHE = `backtalk-${VERSION}`;

/** The single cached page that serves every /r/<game> navigation offline. */
const REMOTE_SHELL = '/r';

const PRECACHE = [
  '/',
  // Not an error if the route is missing: each entry is added on its own.
  REMOTE_SHELL,
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-512.png',
  '/favicon.ico',
  '/icon.svg',
  '/apple-icon.png',
];

const STATIC_EXT = /\.(?:js|mjs|css|woff2?|ttf|otf|png|jpe?g|gif|webp|avif|svg|ico|webmanifest|json|wav|mp3)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // Add one by one so a single missing path never fails the install.
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('backtalk-') && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'CACHE_URLS' || !Array.isArray(data.urls)) return;
  const urls = [...new Set(data.urls.map(toCacheTarget).filter(Boolean))];
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.allSettled(
        urls.map((url) =>
          cache.match(url).then((hit) => {
            if (hit) return undefined;
            return fetch(url, { credentials: 'same-origin' }).then((res) => {
              if (isCacheableResponse(res)) return cache.put(url, res);
              return undefined;
            });
          }),
        ),
      ),
    ),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Remote play: game state must never be stale and voice clips must never be
  // stored. Checked first so no later rule (method, extension) can catch it.
  if (isApiPath(url.pathname)) return;
  if (request.method !== 'GET') return;
  if (url.pathname === '/sw.js') return;
  // Next.js RSC/flight requests share URLs with HTML pages; never cache them.
  if (request.headers.has('RSC') || request.headers.has('Next-Router-Prefetch')) return;
  if (request.headers.has('range')) return;

  if (request.mode === 'navigate' && isRemotePath(url.pathname)) {
    event.respondWith(remoteNavigation(request, url, event));
  } else if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith('/_next/static/') || STATIC_EXT.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(staleWhileRevalidate(request, event));
  }
});

function isApiPath(pathname) {
  return pathname === '/api' || pathname.startsWith('/api/');
}

function isRemotePath(pathname) {
  return pathname === REMOTE_SHELL || pathname.startsWith(`${REMOTE_SHELL}/`);
}

/** URL to cache for a CACHE_URLS entry, or null when it must not be cached. */
function toCacheTarget(value) {
  if (typeof value !== 'string') return null;
  let url;
  try {
    url = new URL(value, self.location.origin);
  } catch {
    return null;
  }
  if (url.origin !== self.location.origin) return null;
  if (url.pathname === '/sw.js' || isApiPath(url.pathname)) return null;
  if (isRemotePath(url.pathname)) return `${url.origin}${REMOTE_SHELL}`;
  url.hash = '';
  return url.href;
}

function isCacheableResponse(res) {
  return Boolean(res) && res.ok && res.type === 'basic';
}

/** A redirected response cannot be replayed for a navigation, so never keep one. */
function isShellResponse(res) {
  return isCacheableResponse(res) && !res.redirected;
}

function noop() {}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (isCacheableResponse(res)) cache.put(request, res.clone());
    return res;
  } catch (err) {
    const cached =
      (await cache.match(request, { ignoreSearch: true })) || (await cache.match('/'));
    if (cached) return cached;
    throw err;
  }
}

/**
 * Navigations to /r and /r/<game>. Network-first like every other navigation,
 * but only ever one cache entry: the "/r" shell, whose content depends on the
 * client-side pathname alone. A per-game response is never stored; it triggers
 * a refresh of the shell instead, so the shell tracks the latest deploy.
 */
async function remoteNavigation(request, url, event) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) {
      if (url.pathname !== REMOTE_SHELL) {
        event.waitUntil(refreshRemoteShell(cache));
      } else if (isShellResponse(res)) {
        event.waitUntil(cache.put(REMOTE_SHELL, res.clone()).catch(noop));
      }
    }
    return res;
  } catch (err) {
    const cached = await cache.match(REMOTE_SHELL);
    if (cached) return cached;
    throw err;
  }
}

function refreshRemoteShell(cache) {
  return fetch(REMOTE_SHELL, { credentials: 'same-origin' })
    .then((res) => (isShellResponse(res) ? cache.put(REMOTE_SHELL, res) : undefined))
    .catch(noop);
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (isCacheableResponse(res)) cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((res) => {
      if (isCacheableResponse(res)) cache.put(request, res.clone());
      return res;
    })
    .catch(() => undefined);
  if (cached) {
    event.waitUntil(network);
    return cached;
  }
  const res = await network;
  return res || Response.error();
}
