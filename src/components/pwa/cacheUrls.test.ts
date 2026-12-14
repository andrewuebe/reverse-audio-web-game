import { describe, expect, it } from 'vitest';
import { selectCacheUrls } from './cacheUrls';

const ORIGIN = 'https://backtalk.test';

describe('selectCacheUrls', () => {
  it('keeps same-origin resources and drops cross-origin, sw.js and junk', () => {
    const got = selectCacheUrls(
      [
        `${ORIGIN}/`,
        `${ORIGIN}/_next/static/chunks/app.js`,
        `${ORIGIN}/_next/static/chunks/app.js#x`,
        '/icons/icon-192.png',
        'https://fonts.example.com/font.woff2',
        `${ORIGIN}/sw.js`,
        'data:text/plain,hi',
        'http://[bad',
      ],
      ORIGIN,
    );
    expect(got).toEqual([
      `${ORIGIN}/`,
      `${ORIGIN}/_next/static/chunks/app.js`,
      `${ORIGIN}/icons/icon-192.png`,
    ]);
  });
});
