import { describe, expect, it } from 'vitest';

describe('audio barrel', () => {
  it('imports without browser APIs (SSR-safe) and does nothing at import time', async () => {
    expect(typeof window).toBe('undefined');
    const audio = await import('./index');
    expect(typeof audio.unlockAudio).toBe('function');
    expect(typeof audio.useRecorder).toBe('function');
    expect(audio.peekAudioContext()).toBeNull();
    expect(audio.isAudioSupported()).toBe(false);
    expect(audio.isMicFailure('denied')).toBe(true);
    expect(audio.isMicFailure('too-short')).toBe(false);
    await expect(audio.unlockAudio()).resolves.toBeUndefined();
    expect(audio.playBuffer({} as AudioBuffer)).toBeNull();
  });
});
