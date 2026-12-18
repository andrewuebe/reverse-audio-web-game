import { describe, expect, it } from 'vitest';
import {
  type AudioBufferLike,
  concatWithGaps,
  encodeWav,
  makeBlip,
  resampleLinear,
  samplesFromBuffer,
} from './processing';
import { buildSequenceClip, buildShareClip, chainShareFilename, shareClip, slugify, type ShareClipParts } from './share';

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

/** Pre-refactor `buildShareClip` (commit 3790bb2), kept verbatim as the byte-identity reference. */
function legacyBuildShareClip(parts: ShareClipParts, opts: { gapSec?: number; blip?: boolean } = {}): Blob {
  const LEGACY_ORDER: (keyof ShareClipParts)[] = ['original', 'reversed', 'imitation', 'imitationReversed'];
  const { gapSec = 0.5, blip = true } = opts;
  const present = LEGACY_ORDER.map((k) => parts[k]).filter((b): b is AudioBufferLike => !!b && b.length > 0);
  if (present.length === 0) throw new Error('buildShareClip: no clips');
  const rate = present[0].sampleRate;
  const mono = present.map((b) => resampleLinear(samplesFromBuffer(b), b.sampleRate, rate));
  const joined = concatWithGaps(mono, gapSec * rate, blip ? makeBlip(rate) : undefined);
  return new Blob([encodeWav(joined, rate)], { type: 'audio/wav' });
}

function rampBuffer(length: number, sampleRate: number, phase: number, channels = 1) {
  const chans = Array.from({ length: channels }, (_, c) => {
    const d = new Float32Array(length);
    for (let i = 0; i < length; i++) d[i] = Math.sin((i + phase + c * 7) * 0.05) * 0.8;
    return d;
  });
  return { numberOfChannels: channels, sampleRate, length, getChannelData: (c: number) => chans[c] };
}

async function bytes(b: Blob) {
  return new Uint8Array(await b.arrayBuffer());
}

describe('buildShareClip is byte-identical to the pre-refactor implementation', () => {
  const cases: [string, ShareClipParts, { gapSec?: number; blip?: boolean }?][] = [
    [
      'all four parts',
      {
        original: rampBuffer(900, 8000, 0),
        reversed: rampBuffer(900, 8000, 3),
        imitation: rampBuffer(1100, 8000, 5),
        imitationReversed: rampBuffer(1100, 8000, 9),
      },
    ],
    [
      'missing/empty parts and mismatched rates',
      { original: rampBuffer(700, 22050, 1), reversed: null, imitation: rampBuffer(1500, 44100, 2), imitationReversed: rampBuffer(0, 8000, 0) },
    ],
    ['stereo source', { original: rampBuffer(600, 16000, 4, 2), imitation: rampBuffer(600, 16000, 8, 2) }],
    ['custom options', { original: rampBuffer(500, 8000, 0), imitation: rampBuffer(500, 8000, 1) }, { gapSec: 0.25, blip: false }],
  ];
  it.each(cases)('%s', async (_name, parts, opts) => {
    expect(await bytes(buildShareClip(parts, opts))).toEqual(await bytes(legacyBuildShareClip(parts, opts)));
  });
});

describe('buildSequenceClip', () => {
  it('concatenates in the given order with 0.5 s gaps', async () => {
    const a = fakeBuffer(800, 8000, 0.25);
    const b = fakeBuffer(400, 8000, -0.5);
    const c = fakeBuffer(200, 8000, 0.75);
    const blob = buildSequenceClip([c, a, b], { blip: false });
    expect(blob.type).toBe('audio/wav');
    const samples = 200 + 800 + 400 + 2 * 4000;
    expect(blob.size).toBe(44 + samples * 2);
    const v = new DataView(await blob.arrayBuffer());
    const at = (i: number) => v.getInt16(44 + i * 2, true);
    expect(at(0)).toBeGreaterThan(0x5000); // c (0.75)
    expect(at(200)).toBe(0); // gap
    expect(at(4200)).toBeGreaterThan(0x1f00); // a (0.25)
    expect(at(4200)).toBeLessThan(0x2100);
    expect(at(4200 + 800 + 4000)).toBeLessThan(-0x3f00); // b (-0.5)
  });
  it('equals buildShareClip for the Classic order', async () => {
    const p = [rampBuffer(300, 8000, 0), rampBuffer(300, 8000, 1), rampBuffer(400, 8000, 2), rampBuffer(400, 8000, 3)];
    const seq = buildSequenceClip(p);
    const classic = buildShareClip({ original: p[0], reversed: p[1], imitation: p[2], imitationReversed: p[3] });
    expect(await bytes(seq)).toEqual(await bytes(classic));
  });
  it('skips null/undefined/empty parts and resamples to the first present rate', () => {
    const blob = buildSequenceClip([null, fakeBuffer(800), undefined, fakeBuffer(0), fakeBuffer(1600, 16000)]);
    expect(blob.size).toBe(44 + (800 + 4000 + 800) * 2);
  });
  it('handles an 8-player chain (~50 s) synchronously', async () => {
    const rate = 48000;
    const parts = Array.from({ length: 9 }, () => fakeBuffer(5 * rate, rate, 0.1));
    const blob = buildSequenceClip(parts);
    const samples = 9 * 5 * rate + 8 * 0.5 * rate;
    expect(blob.size).toBe(44 + samples * 2);
    expect(new DataView(await blob.arrayBuffer()).getUint32(24, true)).toBe(rate);
  });
  it('throws with no present parts', () => {
    expect(() => buildSequenceClip([])).toThrow();
    expect(() => buildSequenceClip([null, undefined, fakeBuffer(0)])).toThrow();
  });
});

describe('chainShareFilename', () => {
  it('builds a slugified chain filename with fallbacks', () => {
    expect(chainShareFilename('Zoë', 'Bob!')).toBe('backwords-chain-zoe-bob.wav');
    expect(chainShareFilename('🎉', null)).toBe('backwords-chain-starter-last.wav');
    expect(chainShareFilename(undefined, '  Player 8 ')).toBe('backwords-chain-starter-player-8.wav');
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
