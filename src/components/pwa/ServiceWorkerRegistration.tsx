'use client';

import { useEffect } from 'react';
import { selectCacheUrls } from './cacheUrls';

/**
 * Registers /sw.js in production builds only (DECISIONS T7). Once the worker is
 * active it is sent every same-origin resource this page already loaded, so the
 * app works offline after the very first visit (those requests happened before
 * the worker controlled the page). Renders nothing; mounted in the root layout.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;

    let cancelled = false;

    const run = async () => {
      try {
        await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
        const reg = await navigator.serviceWorker.ready;
        if (cancelled || !reg.active) return;
        const resources = performance
          .getEntriesByType('resource')
          .map((entry) => entry.name);
        const urls = selectCacheUrls([window.location.href, ...resources], window.location.origin);
        reg.active.postMessage({ type: 'CACHE_URLS', urls });
      } catch {
        // No SW (private mode, unsupported, insecure origin): the app still works online.
      }
    };

    if (document.readyState === 'complete') {
      void run();
      return () => {
        cancelled = true;
      };
    }
    const onLoad = () => void run();
    window.addEventListener('load', onLoad, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener('load', onLoad);
    };
  }, []);

  return null;
}

export default ServiceWorkerRegistration;
