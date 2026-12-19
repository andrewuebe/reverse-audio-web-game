import { describe, expect, it } from 'vitest';
import { isApiPath, isRemotePath, selectCacheUrls } from './cacheUrls';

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

  it('never selects anything under /api/', () => {
    const got = selectCacheUrls(
      [
        `${ORIGIN}/api/games/abc`,
        `${ORIGIN}/api/games/abc/clips/1.wav`,
        '/api/events',
        `${ORIGIN}/api`,
        `${ORIGIN}/apiary.png`,
      ],
      ORIGIN,
    );
    expect(got).toEqual([`${ORIGIN}/apiary.png`]);
  });

  it('collapses every remote-play page to the single /r shell', () => {
    const got = selectCacheUrls(
      [`${ORIGIN}/r/abc123?x=1#top`, `${ORIGIN}/r/other`, `${ORIGIN}/r`, `${ORIGIN}/rules`],
      ORIGIN,
    );
    expect(got).toEqual([`${ORIGIN}/r`, `${ORIGIN}/rules`]);
  });
});

describe('path rules', () => {
  it('isApiPath matches /api and its children only', () => {
    expect(isApiPath('/api')).toBe(true);
    expect(isApiPath('/api/games/x')).toBe(true);
    expect(isApiPath('/apiary')).toBe(false);
    expect(isApiPath('/r/api/x')).toBe(false);
  });

  it('isRemotePath matches /r and its children only', () => {
    expect(isRemotePath('/r')).toBe(true);
    expect(isRemotePath('/r/')).toBe(true);
    expect(isRemotePath('/r/abc/def')).toBe(true);
    expect(isRemotePath('/')).toBe(false);
    expect(isRemotePath('/rules')).toBe(false);
  });
});
