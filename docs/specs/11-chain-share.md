# Spec 11: Chain share clip

**Phase 5, parallel.** Owns `src/audio/share.ts`, `src/audio/share.test.ts` and the share exports in `src/audio/index.ts`. Status: done.

## What was built
- `buildSequenceClip`: the generic builder. It concatenates the present buffers in the order given, with the same 0.5 s gaps and soft blips as the Classic clip, into one 16-bit mono WAV `Blob`.
- `buildShareClip` is now a one-line wrapper that passes `[original, reversed, imitation, imitationReversed]` to `buildSequenceClip`. Classic output is byte-identical. A test keeps the pre-refactor implementation verbatim as a reference and compares bytes across four inputs: all parts; missing/empty parts with mixed rates; stereo; custom options.
- `chainShareFilename`: a pure helper that returns `backtalk-chain-{starter}-{last}.wav` (slugified). It's additive, so Classic filenames (built in `src/components/recap/recap.ts`) are unchanged.

## Public API (`@/audio`)
```ts
interface ShareClipOptions { gapSec?: number /* 0.5 */; blip?: boolean /* true */ }

function buildSequenceClip(
  parts: ReadonlyArray<AudioBufferLike | null | undefined>,
  opts?: ShareClipOptions,
): Blob; // throws if no part is present

function buildShareClip(parts: ShareClipParts, opts?: ShareClipOptions): Blob; // unchanged behaviour

function chainShareFilename(starterName: string | null | undefined, lastName: string | null | undefined): string;
// fallbacks: 'starter' / 'last' when a name slugifies to nothing

function shareClip(blob: Blob, meta: ShareMeta): Promise<ShareResult>; // unchanged
```
Parts that are null, undefined or empty (`length === 0`) are skipped. The output uses the first present part's sample rate, and other parts are resampled linearly. This is the same behaviour as before.

## Usage on the reveal screen
Build the blob synchronously in the tap handler, then share it. Don't `await` anything before `shareClip`, or iOS drops the gesture.
```tsx
import { buildSequenceClip, chainShareFilename, shareClip, type ShareResult } from '@/audio';

async function onShare() {
  let blob: Blob;
  try {
    blob = buildSequenceClip(getChainShareOrder(chain)); // original, reversed original, links 2…N
  } catch {
    setResult('failed');
    return;
  }
  const result: ShareResult = await shareClip(blob, {
    filename: chainShareFilename(starterName, lastName),
    title: 'Backtalk chain',
    text: `${starterName} → … → ${lastName}`,
  });
  setResult(result);
}
```

## Deviations
- The empty-input error message still says `buildShareClip: no clips`, also when it's thrown from `buildSequenceClip`. I kept the old wording on purpose so the Classic error path doesn't change.
- I added `chainShareFilename` rather than changing an existing function. The Classic filename is built in recap code, which this package doesn't own.

## Known gaps
- Title and text copy for the chain share are left to the reveal screen.
- An 8-player chain at 48 kHz (about 50 s) allocates roughly 2.4 M floats plus a 4.8 MB WAV in one synchronous pass. A test covers it and it runs fast in node, but I haven't profiled it on a low-end phone.
