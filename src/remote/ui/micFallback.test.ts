import { describe, expect, it } from 'vitest';
import { browserNames, micFallbackCopy, micFallbackKind } from './micFallback';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

describe('micFallbackKind (CO5)', () => {
  it('is null when the mic is fine or the take was merely bad', () => {
    expect(micFallbackKind(null, 'prompt', false)).toBeNull();
    expect(micFallbackKind('too-short', 'granted', false)).toBeNull();
    expect(micFallbackKind('silent', 'granted', false)).toBeNull();
    expect(micFallbackKind('mic-lost', 'granted', false)).toBeNull();
  });

  it('says unavailable when there is no usable microphone', () => {
    expect(micFallbackKind('unsupported', 'unsupported', false)).toBe('unavailable');
    expect(micFallbackKind('no-device', 'prompt', false)).toBe('unavailable');
  });

  it('reads a refusal with the permission still at prompt as the silent system-settings case', () => {
    expect(micFallbackKind('denied', 'prompt', false)).toBe('settings');
  });

  it('reads a refusal with the permission denied as a site block', () => {
    expect(micFallbackKind('denied', 'denied', false)).toBe('blocked');
  });

  it('sends in-app browsers elsewhere whatever the permission says', () => {
    expect(micFallbackKind('denied', 'prompt', true)).toBe('unavailable');
    expect(micFallbackKind('denied', 'denied', true)).toBe('unavailable');
  });
});

describe('browserNames', () => {
  it('names the browser to open and the one in use', () => {
    expect(browserNames(IPHONE_SAFARI)).toEqual({ openIn: 'Safari', current: 'Safari' });
    expect(browserNames(IPHONE_CHROME)).toEqual({ openIn: 'Safari', current: 'Chrome' });
    expect(browserNames(ANDROID_CHROME)).toEqual({ openIn: 'Chrome', current: 'Chrome' });
    expect(browserNames(DESKTOP)).toEqual({ openIn: 'your browser', current: 'your browser' });
  });

  it('treats an iPad with a desktop user agent as iOS', () => {
    const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
    expect(browserNames(ipad, 5).openIn).toBe('Safari');
    expect(browserNames(ipad, 0).openIn).toBe('your browser');
  });
});

describe('micFallbackCopy', () => {
  it('uses the PRD wording', () => {
    expect(micFallbackCopy('unavailable', browserNames(IPHONE_SAFARI)).title).toBe('Open in Safari to record');
    expect(micFallbackCopy('unavailable', browserNames(ANDROID_CHROME)).title).toBe('Open in Chrome to record');
    expect(micFallbackCopy('settings', browserNames(IPHONE_CHROME)).text).toBe(
      'Turn on the microphone for this browser: Settings → Apps → Chrome → Microphone, then reload.',
    );
    expect(micFallbackCopy('blocked', browserNames(DESKTOP)).text).toMatch(/site settings, then reload/);
  });
});
