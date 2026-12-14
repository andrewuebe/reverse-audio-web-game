import { describe, expect, it } from 'vitest';
import { getMicPermission, isFakeMic, isFakeMicSearch, mapMicError, requestMic } from './mic';

describe('mapMicError', () => {
  it('maps DOMException names', () => {
    expect(mapMicError({ name: 'NotAllowedError' })).toBe('denied');
    expect(mapMicError({ name: 'SecurityError' })).toBe('denied');
    expect(mapMicError({ name: 'NotFoundError' })).toBe('no-device');
    expect(mapMicError({ name: 'OverconstrainedError' })).toBe('no-device');
    expect(mapMicError({ name: 'NotSupportedError' })).toBe('unsupported');
    expect(mapMicError({ name: 'NotReadableError' })).toBe('error');
    expect(mapMicError(new Error('x'))).toBe('error');
    expect(mapMicError(null)).toBe('error');
  });
});

describe('fake mic flag', () => {
  it('parses the search string', () => {
    expect(isFakeMicSearch('?fakemic=1')).toBe(true);
    expect(isFakeMicSearch('?a=2&fakemic=1')).toBe(true);
    expect(isFakeMicSearch('?fakemic=0')).toBe(false);
    expect(isFakeMicSearch('')).toBe(false);
  });
  it('is false without a window (SSR)', () => {
    expect(isFakeMic()).toBe(false);
  });
});

describe('without browser APIs (node/SSR)', () => {
  it('reports unsupported', async () => {
    expect(await getMicPermission()).toBe('unsupported');
    expect(await requestMic()).toEqual({ ok: false, reason: 'unsupported' });
  });
});
