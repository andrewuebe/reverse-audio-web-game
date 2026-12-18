/* BackWords service worker. Hand-written, no build step (DECISIONS T7).
 *
 * Bump VERSION whenever this file's caching behaviour changes; old caches are
 * deleted on activate. Hashed /_next/static assets never need a bump.
 *
 * Strategies (same-origin GET only; everything else is left to the network):
 *   navigations              → network-first, fall back to cached page, then "/"
 *   /_next/static/** + files → cache-first, populate on miss
 *   everything else          → stale-while-revalidate
 * Message { type: 'CACHE_URLS', urls } → cache those URLs (sent by
 * ServiceWorkerRegistration for assets loaded before this worker took control).
 */

const VERSION = 'v2';
const CACHE = `backtalk-${VERSION}`;

const PRECACHE = [
  '/',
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
  const urls = data.urls.filter(isCacheableUrl);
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
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;
  // Next.js RSC/flight requests share URLs with HTML pages; never cache them.
  if (request.headers.has('RSC') || request.headers.has('Next-Router-Prefetch')) return;
  if (request.headers.has('range')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith('/_next/static/') || STATIC_EXT.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(staleWhileRevalidate(request, event));
  }
});

function isCacheableUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value, self.location.origin);
    return url.origin === self.location.origin && url.pathname !== '/sw.js';
  } catch {
    return false;
  }
}

function isCacheableResponse(res) {
  return Boolean(res) && res.ok && res.type === 'basic';
}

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
