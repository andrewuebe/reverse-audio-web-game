import { describe, expect, it } from 'vitest';
import { encodeWav } from '@/audio/processing';
import { MAX_CLIP_BYTES, UPLOAD_SAMPLE_RATE } from './types';
import { decodeWav, validateWav } from './wav';

function tone(seconds: number, rate = UPLOAD_SAMPLE_RATE): Float32Array {
  const samples = new Float32Array(Math.round(seconds * rate));
  for (let i = 0; i < samples.length; i++) samples[i] = Math.sin((2 * Math.PI * 440 * i) / rate) * 0.5;
  return samples;
}

function wav(seconds: number, rate = UPLOAD_SAMPLE_RATE): ArrayBuffer {
  return encodeWav(tone(seconds, rate), rate);
}

function errorOf(data: ArrayBuffer | Uint8Array): string {
  const result = validateWav(data);
  return result.ok ? 'ok' : result.error;
}

/** Copy of a WAV with one header field overwritten. */
function patched(data: ArrayBuffer, edit: (view: DataView) => void): ArrayBuffer {
  const copy = data.slice(0);
  edit(new DataView(copy));
  return copy;
}

describe('validateWav', () => {
  it('accepts what the app encodes', () => {
    const result = validateWav(wav(2));
    expect(result).toEqual({ ok: true, sampleRate: 24000, frames: 48000, seconds: 2, dataOffset: 44 });
  });

  it('accepts a full 5 s take at 24 kHz and at the 48 kHz fallback rate, both under the size cap', () => {
    expect(wav(5).byteLength).toBeLessThanOrEqual(MAX_CLIP_BYTES);
    expect(errorOf(wav(5))).toBe('ok');
    expect(wav(5, 48000).byteLength).toBeLessThanOrEqual(MAX_CLIP_BYTES);
    expect(errorOf(wav(5, 48000))).toBe('ok');
  });

  it('accepts a Uint8Array view at an offset', () => {
    const bytes = new Uint8Array(wav(1));
    const padded = new Uint8Array(bytes.length + 7);
    padded.set(bytes, 7);
    expect(errorOf(padded.subarray(7))).toBe('ok');
  });

  it('rejects anything over the size cap before reading it', () => {
    expect(errorOf(new ArrayBuffer(MAX_CLIP_BYTES + 1))).toBe('too-large');
  });

  it('rejects files that are not WAV', () => {
    expect(errorOf(new ArrayBuffer(0))).toBe('not-wav');
    expect(errorOf(new TextEncoder().encode('<html>definitely not audio</html>'))).toBe('not-wav');
    expect(errorOf(wav(1).slice(0, 20))).toBe('not-wav');
  });

  it('rejects stereo, 8-bit and non-PCM audio', () => {
    expect(errorOf(patched(wav(1), (v) => v.setUint16(22, 2, true)))).toBe('unsupported-format');
    expect(errorOf(patched(wav(1), (v) => v.setUint16(34, 8, true)))).toBe('unsupported-format');
    expect(errorOf(patched(wav(1), (v) => v.setUint16(20, 3, true)))).toBe('unsupported-format');
  });

  it('rejects sample rates outside the accepted range', () => {
    expect(errorOf(patched(wav(1), (v) => v.setUint32(24, 4000, true)))).toBe('bad-sample-rate');
    expect(errorOf(patched(wav(1), (v) => v.setUint32(24, 96000, true)))).toBe('bad-sample-rate');
    expect(errorOf(patched(wav(1), (v) => v.setUint32(24, 0, true)))).toBe('bad-sample-rate');
  });

  it('rejects a data chunk that claims more bytes than the file holds', () => {
    expect(errorOf(wav(1).slice(0, 1000))).toBe('truncated');
    expect(errorOf(patched(wav(1), (v) => v.setUint32(40, 0xffffffff, true)))).toBe('truncated');
  });

  it('rejects takes that are too short or too long', () => {
    expect(errorOf(wav(0.05))).toBe('too-short');
    expect(errorOf(wav(0))).toBe('too-short');
    expect(errorOf(wav(6))).toBe('too-long');
    // A low declared rate cannot be used to smuggle a long clip past the duration check.
    expect(errorOf(patched(wav(5), (v) => v.setUint32(24, 8000, true)))).toBe('too-long');
  });

  it('skips chunks it does not know, and reports a file with no audio chunk', () => {
    const base = new Uint8Array(wav(1));
    const extra = new Uint8Array(base.length + 12);
    extra.set(base.subarray(0, 36), 0);
    extra.set([0x4c, 0x49, 0x53, 0x54, 3, 0, 0, 0, 1, 2, 3, 0], 36); // "LIST", size 3, padded to 4
    extra.set(base.subarray(36), 48);
    const result = validateWav(extra);
    expect(result).toMatchObject({ ok: true, dataOffset: 56, frames: 24000 });
    expect(errorOf(extra.subarray(0, 48))).toBe('no-audio');
  });
});

describe('decodeWav', () => {
  it('round-trips samples within 16-bit precision', () => {
    const samples = tone(0.5);
    const decoded = decodeWav(encodeWav(samples, UPLOAD_SAMPLE_RATE));
    expect(decoded?.sampleRate).toBe(UPLOAD_SAMPLE_RATE);
    expect(decoded?.samples).toHaveLength(samples.length);
    let worst = 0;
    for (let i = 0; i < samples.length; i++) worst = Math.max(worst, Math.abs(samples[i] - decoded!.samples[i]));
    expect(worst).toBeLessThan(1 / 16384);
  });

  it('returns null for anything validateWav rejects', () => {
    expect(decodeWav(new ArrayBuffer(10))).toBeNull();
    expect(decodeWav(wav(6))).toBeNull();
  });
});
