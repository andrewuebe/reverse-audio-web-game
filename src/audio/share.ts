/**
 * Share clip (P11): one WAV with original → reversed → imitation → reversed imitation,
 * shared via the Web Share API (files) with a download fallback.
 */
import {
  type AudioBufferLike,
  concatWithGaps,
  encodeWav,
  makeBlip,
  resampleLinear,
  samplesFromBuffer,
} from './processing';

export interface ShareClipParts {
  original?: AudioBufferLike | null;
  reversed?: AudioBufferLike | null;
  imitation?: AudioBufferLike | null;
  imitationReversed?: AudioBufferLike | null;
}

export interface ShareMeta {
  /** e.g. `backwords-ana-ben.wav` (use `slugify` for the names). */
  filename: string;
  title?: string;
  text?: string;
}

export type ShareResult = 'shared' | 'downloaded' | 'cancelled' | 'failed';

export interface ShareClipOptions {
  /** Silence between parts, seconds (default 0.5). */
  gapSec?: number;
  /** Soft blip in each gap (default true). */
  blip?: boolean;
}

const ORDER: (keyof ShareClipParts)[] = ['original', 'reversed', 'imitation', 'imitationReversed'];

/**
 * Concatenate the present (non-null, non-empty) parts in the given order with 0.5 s gaps
 * (a soft blip in each gap) into a 16-bit mono WAV Blob at the first present part's sample
 * rate; other rates are resampled linearly. Synchronous and DOM-free apart from `Blob`.
 * Throws if no part is present. Used for the Chain share clip (R14).
 */
export function buildSequenceClip(
  parts: ReadonlyArray<AudioBufferLike | null | undefined>,
  opts: ShareClipOptions = {},
): Blob {
  const { gapSec = 0.5, blip = true } = opts;
  const present = parts.filter((b): b is AudioBufferLike => !!b && b.length > 0);
  if (present.length === 0) throw new Error('buildShareClip: no clips');
  const rate = present[0].sampleRate;
  const mono = present.map((b) => resampleLinear(samplesFromBuffer(b), b.sampleRate, rate));
  const joined = concatWithGaps(mono, gapSec * rate, blip ? makeBlip(rate) : undefined);
  return new Blob([encodeWav(joined, rate)], { type: 'audio/wav' });
}

/**
 * Classic share clip: original → reversed → imitation → reversed imitation, via
 * `buildSequenceClip`. Throws if no part is given.
 */
export function buildShareClip(parts: ShareClipParts, opts: ShareClipOptions = {}): Blob {
  return buildSequenceClip(ORDER.map((k) => parts[k]), opts);
}

/** Pure: Chain share filename, `backwords-chain-{starter}-{last}.wav` (slugified). */
export function chainShareFilename(starterName: string | null | undefined, lastName: string | null | undefined): string {
  return `backwords-chain-${slugify(starterName ?? '', 'starter')}-${slugify(lastName ?? '', 'last')}.wav`;
}

/** Pure: lowercase ASCII slug for filenames ("Zoë & Bob!" → "zoe-bob"). */
export function slugify(input: string, fallback = 'player'): string {
  const s = input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '');
  return s || fallback;
}

function errorName(err: unknown): string {
  return typeof err === 'object' && err !== null && 'name' in err ? String((err as { name: unknown }).name) : '';
}

function download(blob: Blob, filename: string): ShareResult {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

/**
 * Share the WAV via the native share sheet when files can be shared, else download it.
 * Call from a tap handler (build the blob synchronously first so the gesture is not lost).
 */
export async function shareClip(blob: Blob, meta: ShareMeta): Promise<ShareResult> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 'failed';
  let file: File | null = null;
  try {
    file = new File([blob], meta.filename, { type: blob.type || 'audio/wav' });
  } catch {
    file = null;
  }
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  if (file && typeof nav.share === 'function' && typeof nav.canShare === 'function') {
    const data: ShareData = { files: [file], title: meta.title, text: meta.text };
    let can = false;
    try {
      can = nav.canShare(data);
    } catch {
      can = false;
    }
    if (can) {
      try {
        await nav.share(data);
        return 'shared';
      } catch (err) {
        if (errorName(err) === 'AbortError') return 'cancelled';
        // NotAllowedError (gesture expired) and friends: fall through to download.
      }
    }
  }
  return download(blob, meta.filename);
}
