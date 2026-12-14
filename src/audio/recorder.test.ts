import { describe, expect, it } from 'vitest';
import { createRecorder, isIOSUserAgent, pickMimeType } from './recorder';

describe('pickMimeType', () => {
  it('prefers webm/opus, then mp4', () => {
    expect(pickMimeType(() => true)).toBe('audio/webm;codecs=opus');
    expect(pickMimeType((t) => t === 'audio/mp4')).toBe('audio/mp4');
  });
  it('falls back to the browser default', () => {
    expect(pickMimeType(() => false)).toBeUndefined();
    expect(
      pickMimeType(() => {
        throw new Error('nope');
      }),
    ).toBeUndefined();
  });
});

describe('isIOSUserAgent', () => {
  it('detects iPhone and iPadOS', () => {
    expect(isIOSUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe(true);
    expect(isIOSUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(isIOSUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
    expect(isIOSUserAgent('Mozilla/5.0 (Linux; Android 14)')).toBe(false);
  });
});

describe('createRecorder without browser APIs', () => {
  it('reports unsupported and stays idle', async () => {
    const rec = createRecorder();
    expect(rec.state).toBe('idle');
    expect(rec.maxSeconds).toBe(5);
    expect(await rec.start()).toEqual({ ok: false, reason: 'unsupported' });
    expect(rec.state).toBe('idle');
    expect(rec.getLevel()).toBe(0);
    expect(await rec.stop()).toEqual({ ok: false, reason: 'too-short' });
    rec.dispose();
    expect(rec.state).toBe('disposed');
  });
});
