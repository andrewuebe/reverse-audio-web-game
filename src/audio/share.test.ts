import { describe, expect, it } from 'vitest';
import { buildShareClip, shareClip, slugify } from './share';

function fakeBuffer(length: number, sampleRate = 8000, value = 0.5) {
  const data = new Float32Array(length).fill(value);
  return { numberOfChannels: 1, sampleRate, length, getChannelData: () => data };
}

describe('buildShareClip', () => {
  it('builds a WAV with all four parts and 0.5 s gaps', async () => {
    const parts = {
      original: fakeBuffer(800),
      reversed: fakeBuffer(800),
      imitation: fakeBuffer(1000),
      imitationReversed: fakeBuffer(1000),
    };
    const blob = buildShareClip(parts);
    expect(blob.type).toBe('audio/wav');
    const samples = 3600 + 3 * 4000;
    expect(blob.size).toBe(44 + samples * 2);
    const v = new DataView(await blob.arrayBuffer());
    expect(v.getUint32(24, true)).toBe(8000);
    expect(v.getUint32(40, true)).toBe(samples * 2);
  });
  it('skips missing parts and resamples mismatched rates', () => {
    const blob = buildShareClip({ original: fakeBuffer(800), imitation: fakeBuffer(1600, 16000), reversed: null });
    expect(blob.size).toBe(44 + (800 + 800 + 4000) * 2);
  });
  it('throws with no parts', () => {
    expect(() => buildShareClip({})).toThrow();
  });
});

describe('slugify', () => {
  it('makes filename-safe slugs', () => {
    expect(slugify('Zoë & Bob!')).toBe('zoe-bob');
    expect(slugify('  Player 1 ')).toBe('player-1');
    expect(slugify('🎉🎉')).toBe('player');
    expect(slugify('x'.repeat(50)).length).toBe(32);
  });
});

describe('shareClip without a DOM', () => {
  it('fails gracefully', async () => {
    expect(await shareClip(new Blob(['x']), { filename: 'a.wav' })).toBe('failed');
  });
});
