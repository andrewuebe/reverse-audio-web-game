# Spec 02: Audio engine + audio UI components

**Phase 2, parallel.** Owns `src/audio/**` and `src/components/audio/**`. No `next build`/`next dev`.

## Goal
Everything that touches sound, behind one small API (`src/audio/index.ts`), plus the reusable audio widgets. See "Audio contract" in ARCHITECTURE.md and T3–T6, P9, P11 in DECISIONS.md.

## Modules
- `context.ts`: lazy shared `AudioContext` (with `webkitAudioContext` fallback), `unlockAudio()`, iOS `navigator.audioSession.type` helper (guarded, typed loosely), resume on `visibilitychange`.
- `processing.ts`: **pure functions on `Float32Array`**, unit-tested in node: `reverseSamples`, `trimSilence` (RMS window threshold, keeps ~80 ms padding each side, returns original if everything would be trimmed), `peakNormalize` (target ~0.9, skip near-silent input), `mixToMono`, `isSilent`, `concatWithGaps`, `encodeWav` (16-bit PCM mono). Thin `AudioBuffer` wrappers (`reverseBuffer`, etc.) live beside them.
- `mic.ts`: `getMicPermission()`, `requestMic()`, stream acquire/release, error mapping (`NotAllowedError` → denied, `NotFoundError` → no-device, missing `mediaDevices`/insecure context → unsupported), and the `?fakemic=1` synthetic stream (oscillator sweep with amplitude wobble → `MediaStreamDestination`).
- `recorder.ts`: recording session. MediaRecorder with mime from `isTypeSupported`; collect chunks; on stop → `decodeAudioData` (use the callback form fallback for old Safari) → mono → trim → normalise → precompute reversed. Level metering via `AnalyserNode` on the live stream. Auto-stop at `maxSeconds` (5). Results below 0.4 s → `too-short`; all-quiet → `silent`. Release tracks on dispose. Constraints: `echoCancellation`, `noiseSuppression`, `autoGainControl` on.
- `player.ts`: `playBuffer`, single-voice (starting a clip stops the previous), progress callback (rAF), `stopAllPlayback()`. Must start within 300 ms: no decoding at play time.
- `share.ts`: `buildShareClip({ original, reversed, imitation, imitationReversed })` → WAV Blob (0.5 s gaps; a short soft blip between parts is a nice touch); `shareClip(blob, { filename, title, text })` using `navigator.canShare({ files })` → `navigator.share`, else anchor download; map `AbortError` → `cancelled`.
- `hooks.ts`: `useRecorder({ maxSeconds })` → status (`idle | preparing | ready | recording | processing | error`), `level`, `elapsed`/`remaining`, `start()`, `stop()`, last result, error reason; `usePlayback()` → `play(buffer)`, `stop()`, `isPlaying`, `progress`, id of what is playing.

## Components (`src/components/audio/`, use `@/components/ui` primitives and theme tokens)
- `HoldToRecordButton`: huge circular press-and-hold button (pointer events with capture; also Space/Enter hold for desktop; `touch-action: none`; suppress context menu / text selection / iOS callout). Shows a ring countdown of the remaining seconds, turns `rec` red while recording, label changes per state ("Hold to record" / "Recording… 3" / "Processing…"). Light `navigator.vibrate` when available.
- `LevelMeter`: live bars driven by level 0–1.
- `PlayButton`: large play/stop with progress ring or bar and a visible "playing" state; props for label, buffer, disabled, `onPlayStart`, `onEnded`.
- `ListenPips`: remaining-listens dots (e.g. 3 → 0).
- `Waveform` (optional, cheap): static bars from a buffer for the recap.

## Acceptance
- `npx vitest run src/audio` green: reversal is an involution, trim removes leading/trailing silence but keeps speech, WAV header is valid (RIFF sizes, sample rate, 16-bit), concat lengths add up.
- No audio API is touched at import time (SSR-safe); everything lazy.
- `?fakemic=1` yields a recordable stream with a moving level, no permission prompt.
- Write the final public API (signatures + a 20-line usage example for a screen) to `docs/plans/02-audio-engine.md` so screen agents can code against it without reading your source.

## Notes

**Built (spec 02, done).** Engine in `src/audio/` (`context`, `processing`, `buffers`, `mic`, `recorder`, `player`, `share`, `hooks`, barrel `index.ts`); widgets in `src/components/audio/` (`HoldToRecordButton`, `LevelMeter`, `PlayButton`, `ListenPips`, `Waveform`). **Full public API + usage example: [plans/02-audio-engine.md](../plans/02-audio-engine.md).** 41 Vitest tests (DSP, WAV header, concat lengths, trim, involution, mime pick, error mapping, share clip, SSR-safe barrel import). Verified in a real browser with `?fakemic=1` via a throwaway Vite harness outside the repo (no `next dev`): hold → level moves (0.6–0.85), 1.6 s take processed, reversed clip plays (first progress in ~3 ms), auto-stop at limit, quick tap → `too-short`, Space-hold works.

**Deviations / additions:**
- Extra failure reason `'mic-lost'` (track ended mid-take) in `RecordingResult`; `isMicFailure(reason)` helper tells screens when to dispatch `MIC_LOST`.
- `micMode`: `on-demand` on iOS (mic opened on press, released after each take, so review/listen playback is not routed to the earpiece), `warm` elsewhere (opened on mount, kept until unmount, per T5). Overridable per hook.
- Too-short = held < 0.4 s, or < 0.25 s left after trimming (incl. 80 ms padding each side). Silent = no 20 ms window above RMS 0.012.
- Extras: `playSequence` (Play all), `usePlayback().toggle`, `PlayButton autoPlay`, `slugify`, `reverseBuffer`/`bufferFromSamples`.

**Known gaps / risks:** not tested on real iOS/Android devices (MediaRecorder mp4 decode, audioSession routing, share sheet with WAV); thresholds tuned on synthetic signals; no component tests (no jsdom, per spec 01).
