# Plan 02: Audio engine + audio UI components

Spec: [specs/02-audio-engine.md](../specs/02-audio-engine.md). Owns `src/audio/**`, `src/components/audio/**`.

## Checklist
- [ ] `processing.ts` pure DSP on `Float32Array` + `processing.test.ts`
- [ ] `context.ts` lazy shared AudioContext, `unlockAudio`, audio session helper, visibility resume
- [ ] `mic.ts` permission, request, acquire/release, error mapping, `?fakemic=1` synthetic stream (+ tests for pure parts)
- [ ] `recorder.ts` recording session (MediaRecorder, decode, process, level, auto-stop) (+ tests for pure parts)
- [ ] `player.ts` single-voice `playBuffer`, progress, `stopAllPlayback`
- [ ] `share.ts` `buildShareClip` → WAV Blob, `shareClip` (+ tests)
- [ ] `hooks.ts` `useRecorder`, `usePlayback`; `index.ts` barrel; SSR import test
- [ ] Components: `HoldToRecordButton`, `LevelMeter`, `PlayButton`, `ListenPips`, `Waveform`, barrel
- [ ] Final public API + usage example below; `## Notes` in spec

(Public API section is filled in once built.)
