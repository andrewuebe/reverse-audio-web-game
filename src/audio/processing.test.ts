import { describe, expect, it } from 'vitest';
import {
  computePeaks,
  concatWithGaps,
  encodeWav,
  isSilent,
  levelFromRms,
  makeBlip,
  mixToMono,
  peak,
  peakNormalize,
  processRecording,
  resampleLinear,
  reverseSamples,
  samplesFromBuffer,
  trimSilence,
} from './processing';

const SR = 16000;

function tone(seconds: number, amp = 0.3, freq = 220, sr = SR): Float32Array {
  const n = Math.round(seconds * sr);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / sr);
  return out;
}

function silence(seconds: number, noise = 0, sr = SR): Float32Array {
  const out = new Float32Array(Math.round(seconds * sr));
  if (noise > 0) {
    let seed = 1;
    for (let i = 0; i < out.length; i++) {
      seed = (seed * 16807) % 2147483647;
      out[i] = noise * ((seed / 2147483647) * 2 - 1);
    }
  }
  return out;
}

function join(...parts: Float32Array[]): Float32Array {
  return concatWithGaps(parts, 0);
}

describe('reverseSamples', () => {
  it('reverses order', () => {
    expect(Array.from(reverseSamples(new Float32Array([1, 2, 3])))).toEqual([1, 2, 3].reverse());
  });
  it('is an involution and does not mutate', () => {
    const x = tone(0.1);
    const copy = x.slice();
    expect(reverseSamples(reverseSamples(x))).toEqual(x);
    expect(x).toEqual(copy);
  });
  it('handles empty', () => {
    expect(reverseSamples(new Float32Array(0)).length).toBe(0);
  });
});

describe('mixToMono / samplesFromBuffer', () => {
  it('averages channels', () => {
    const m = mixToMono([new Float32Array([1, 0, 0.5]), new Float32Array([0, 1, 0.5])]);
    expect(Array.from(m)).toEqual([0.5, 0.5, 0.5]);
  });
  it('copies a single channel', () => {
    const a = new Float32Array([0.1, 0.2]);
    const m = mixToMono([a]);
    expect(m).toEqual(a);
    expect(m).not.toBe(a);
  });
  it('reads a buffer-like', () => {
    const chans = [new Float32Array([1, 1]), new Float32Array([0, 0])];
    const buf = { numberOfChannels: 2, sampleRate: SR, length: 2, getChannelData: (c: number) => chans[c] };
    expect(Array.from(samplesFromBuffer(buf))).toEqual([0.5, 0.5]);
  });
});

describe('isSilent', () => {
  it('detects silence and low noise', () => {
    expect(isSilent(silence(1), SR)).toBe(true);
    expect(isSilent(silence(1, 0.003), SR)).toBe(true);
    expect(isSilent(new Float32Array(0), SR)).toBe(true);
  });
  it('detects speech-level signal', () => {
    expect(isSilent(join(silence(0.5), tone(0.1, 0.2)), SR)).toBe(false);
  });
});

describe('trimSilence', () => {
  it('removes leading and trailing silence but keeps speech and padding', () => {
    const speech = tone(0.5, 0.3);
    const input = join(silence(1, 0.002), speech, silence(1, 0.002));
    const out = trimSilence(input, SR);
    // speech kept, ~80 ms padding each side (±1 window)
    expect(out.length).toBeGreaterThanOrEqual(speech.length);
    expect(out.length).toBeLessThan(speech.length + 0.2 * SR);
    expect(out.length).toBeGreaterThan(speech.length + 0.14 * SR);
    expect(peak(out)).toBeCloseTo(0.3, 2);
  });
  it('keeps quiet gaps inside speech', () => {
    const input = join(silence(0.5), tone(0.3), silence(0.4), tone(0.3), silence(0.5));
    const out = trimSilence(input, SR);
    expect(out.length).toBeGreaterThanOrEqual(1.0 * SR);
  });
  it('returns the original when everything would be trimmed', () => {
    const input = silence(0.5);
    const out = trimSilence(input, SR);
    expect(out.length).toBe(input.length);
  });
  it('does not pad past the edges', () => {
    const input = tone(0.3);
    expect(trimSilence(input, SR).length).toBe(input.length);
  });
});

describe('peakNormalize', () => {
  it('scales to target peak', () => {
    expect(peak(peakNormalize(tone(0.1, 0.2)))).toBeCloseTo(0.9, 3);
    expect(peak(peakNormalize(tone(0.1, 0.2), { target: 0.5 }))).toBeCloseTo(0.5, 3);
  });
  it('skips near-silent input', () => {
    const x = tone(0.1, 0.001);
    expect(peak(peakNormalize(x))).toBeCloseTo(0.001, 5);
  });
  it('does not mutate input', () => {
    const x = tone(0.1, 0.2);
    peakNormalize(x);
    expect(peak(x)).toBeCloseTo(0.2, 3);
  });
});

describe('concatWithGaps', () => {
  it('lengths add up', () => {
    const parts = [tone(0.1), tone(0.2), tone(0.3), tone(0.05)];
    const gap = 0.5 * SR;
    const out = concatWithGaps(parts, gap);
    expect(out.length).toBe(parts.reduce((s, p) => s + p.length, 0) + 3 * gap);
  });
  it('places parts and silent gaps', () => {
    const out = concatWithGaps([new Float32Array([1, 1]), new Float32Array([2])], 3);
    expect(Array.from(out)).toEqual([1, 1, 0, 0, 0, 2]);
  });
  it('centres a filler inside gaps without changing length', () => {
    const out = concatWithGaps([new Float32Array([1]), new Float32Array([2])], 5, new Float32Array([9]));
    expect(Array.from(out)).toEqual([1, 0, 0, 9, 0, 0, 2]);
    const blip = makeBlip(SR);
    expect(concatWithGaps([tone(0.1), tone(0.1)], 100, blip).length).toBe(2 * 1600 + 100);
  });
  it('handles empty / single', () => {
    expect(concatWithGaps([], 10).length).toBe(0);
    expect(concatWithGaps([new Float32Array(4)], 10).length).toBe(4);
  });
});

describe('encodeWav', () => {
  it('writes a valid 16-bit mono PCM header', () => {
    const samples = new Float32Array([0, 1, -1, 0.5, 2]);
    const buf = encodeWav(samples, 44100);
    const v = new DataView(buf);
    const s = (o: number, n: number) => String.fromCharCode(...new Uint8Array(buf, o, n));
    expect(buf.byteLength).toBe(44 + samples.length * 2);
    expect(s(0, 4)).toBe('RIFF');
    expect(v.getUint32(4, true)).toBe(buf.byteLength - 8);
    expect(s(8, 4)).toBe('WAVE');
    expect(s(12, 4)).toBe('fmt ');
    expect(v.getUint32(16, true)).toBe(16);
    expect(v.getUint16(20, true)).toBe(1);
    expect(v.getUint16(22, true)).toBe(1);
    expect(v.getUint32(24, true)).toBe(44100);
    expect(v.getUint32(28, true)).toBe(88200);
    expect(v.getUint16(32, true)).toBe(2);
    expect(v.getUint16(34, true)).toBe(16);
    expect(s(36, 4)).toBe('data');
    expect(v.getUint32(40, true)).toBe(samples.length * 2);
    expect(v.getInt16(44, true)).toBe(0);
    expect(v.getInt16(46, true)).toBe(32767);
    expect(v.getInt16(48, true)).toBe(-32768);
    expect(v.getInt16(52, true)).toBe(32767); // clipped
  });
});

describe('resampleLinear', () => {
  it('changes length by ratio and keeps identity rate', () => {
    expect(resampleLinear(tone(1, 0.3, 220, 48000), 48000, 44100).length).toBe(44100);
    expect(resampleLinear(new Float32Array([1, 2]), 100, 100)).toEqual(new Float32Array([1, 2]));
  });
});

describe('levelFromRms / computePeaks', () => {
  it('maps rms into 0–1', () => {
    expect(levelFromRms(0)).toBe(0);
    expect(levelFromRms(1)).toBe(1);
    const mid = levelFromRms(0.03);
    expect(mid).toBeGreaterThan(0.2);
    expect(mid).toBeLessThan(0.8);
  });
  it('computes bar peaks', () => {
    const p = computePeaks(join(silence(0.5), tone(0.5, 0.5)), 10);
    expect(p.length).toBe(10);
    expect(p[0]).toBe(0);
    expect(p[9]).toBeCloseTo(0.5, 1);
    expect(computePeaks(new Float32Array(0), 4).length).toBe(4);
  });
});

describe('processRecording', () => {
  it('trims, normalises and precomputes the reversed copy', () => {
    const input = join(silence(0.6, 0.002), tone(0.8, 0.1), silence(0.6, 0.002));
    const r = processRecording([input], SR);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.durationSec).toBeGreaterThan(0.8);
    expect(r.durationSec).toBeLessThan(1.05);
    expect(peak(r.samples)).toBeCloseTo(0.9, 2);
    expect(r.reversed).toEqual(reverseSamples(r.samples));
  });
  it('rejects too-short takes', () => {
    expect(processRecording([tone(0.3)], SR)).toEqual({ ok: false, reason: 'too-short' });
  });
  it('rejects silent takes', () => {
    expect(processRecording([silence(2, 0.002)], SR)).toEqual({ ok: false, reason: 'silent' });
  });
  it('rejects a click in silence as too short', () => {
    const input = join(silence(1), tone(0.005, 0.5), silence(1));
    expect(processRecording([input], SR)).toEqual({ ok: false, reason: 'too-short' });
  });
});
