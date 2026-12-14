# Plan 02: Audio engine + audio UI components

Spec: [specs/02-audio-engine.md](../specs/02-audio-engine.md). Owns `src/audio/**`, `src/components/audio/**`.

## Checklist
- [x] `processing.ts` pure DSP on `Float32Array` + `processing.test.ts`
- [x] `context.ts` lazy shared AudioContext, `unlockAudio`, audio session helper, visibility resume (+ `buffers.ts`)
- [x] `mic.ts` permission, request, acquire/release, error mapping, `?fakemic=1` synthetic stream (+ tests)
- [x] `recorder.ts` recording session (MediaRecorder, decode, process, level, auto-stop) (+ tests)
- [x] `player.ts` single-voice `playBuffer`, progress, `stopAllPlayback`, `playSequence`
- [x] `share.ts` `buildShareClip` → WAV Blob, `shareClip`, `slugify` (+ tests)
- [x] `hooks.ts` `useRecorder`, `usePlayback`; `index.ts` barrel; SSR import test
- [x] Components: `HoldToRecordButton`, `LevelMeter`, `PlayButton`, `ListenPips`, `Waveform`, barrel
- [x] Browser check with `?fakemic=1` (throwaway Vite harness outside the repo): hold → level moves, take ok, reverse plays, auto-stop, too-short
- [x] Final public API + usage example below; `## Notes` in spec

---

# Public API

Everything is SSR-safe: nothing touches `window`/`AudioContext` until called. Engine: `import { … } from '@/audio'`. Widgets: `import { … } from '@/components/audio'` (client components).

## Context / unlock
```ts
unlockAudio(): Promise<void>            // call synchronously in EVERY "start"/"let's go" tap handler; never throws
resumeAudio(): Promise<void>            // resume if suspended (also automatic on visibilitychange)
getAudioContext(): AudioContext         // lazy shared context; throws if no Web Audio
peekAudioContext(): AudioContext | null // never creates
isAudioSupported(): boolean
setAudioSessionType(t: 'auto'|'playback'|'play-and-record'|…): void  // iOS 17+, no-op elsewhere (engine already does this)
```

## Mic
```ts
type MicPermission = 'granted' | 'prompt' | 'denied' | 'unsupported';
type MicErrorReason = 'denied' | 'unsupported' | 'no-device' | 'error';
type MicResult = { ok: true } | { ok: false; reason: MicErrorReason };

getMicPermission(): Promise<MicPermission>  // no prompt; 'granted' with ?fakemic=1; 'prompt' if unknown
requestMic(): Promise<MicResult>            // shows the system prompt, then releases the stream
isFakeMic(): boolean                        // ?fakemic=1 in the URL
acquireMicStream(): Promise<{ ok: true; mic: MicStream } | { ok: false; reason: MicErrorReason }> // low level
mapMicError(err: unknown): MicErrorReason
```

## Recording (hook — what screens use)
```ts
type RecordingFailReason = 'too-short' | 'silent' | 'mic-lost' | 'error';
type RecordingResult =
  | { ok: true; buffer: AudioBuffer; reversed: AudioBuffer; durationSec: number } // mono, trimmed, normalised; reversed precomputed
  | { ok: false; reason: RecordingFailReason };
type RecorderStatus = 'idle' | 'preparing' | 'ready' | 'recording' | 'processing' | 'error';
type RecorderErrorReason = MicErrorReason | RecordingFailReason;

useRecorder(opts?: {
  maxSeconds?: number;       // default 5 (auto-stop)
  minSeconds?: number;       // default 0.4 (shorter = 'too-short')
  micMode?: 'warm' | 'on-demand'; // default: 'on-demand' on iOS (mic open only while held), 'warm' elsewhere
  autoPrepare?: boolean;     // default true: acquire the mic on mount (warm mode only)
  onResult?: (r: RecordingResult) => void; // every finished take, incl. auto-stop
}): {
  status: RecorderStatus;
  level: number;             // 0–1 live while recording, else 0
  elapsed: number; remaining: number; maxSeconds: number; // seconds
  result: RecordingResult | null;  // last take; cleared when a new take starts
  error: RecorderErrorReason | null; // mic failure (status 'error') or bad take ('too-short' | 'silent' | …)
  prepare(): Promise<boolean>;
  start(): Promise<void>;    // HoldToRecordButton calls this for you
  stop(): Promise<RecordingResult | null>;
  reset(): void;             // clear result + error (e.g. "Retake")
  release(): void;           // close the mic now; next start() reopens it
}
isMicFailure(reason): boolean   // true for denied/unsupported/no-device/mic-lost → dispatch MIC_LOST
```
The mic is released automatically when the component using `useRecorder` unmounts (T5).
Low level (rarely needed): `createRecorder(opts): Recorder` with `prepare/start/stop/getLevel/getElapsed/release/dispose`.

## Playback
```ts
type PlaybackEndReason = 'ended' | 'stopped';   // 'stopped' = stop(), replaced by another clip, or unmount
playBuffer(buffer: AudioBuffer, opts?: { onEnded?(r: PlaybackEndReason): void; onProgress?(p: number): void; volume?: number })
  : PlaybackHandle | null   // { id, duration, stop(), isPlaying(), finished: Promise<PlaybackEndReason> }
stopAllPlayback(): void     // call on screen unmount / before recording (HoldToRecordButton does it)
playSequence(buffers: AudioBuffer[], opts?: { gapSec?: number; onIndex?(i: number): void; onDone?(completed: boolean): void }): () => void  // "Play all"; returns stop()
currentPlaybackId(): number | null
reverseBuffer(buffer: AudioBuffer): AudioBuffer
bufferFromSamples(samples: Float32Array, sampleRate: number): AudioBuffer

usePlayback(): {
  play(buffer?: AudioBuffer | null, opts?: { id?: string; onEnded?(r: PlaybackEndReason): void }): PlaybackHandle | null;
  stop(): void;
  toggle(buffer?: AudioBuffer | null, opts?: { id?: string; onEnded?(r): void }): void;
  isPlaying: boolean; progress: number /* 0–1 */; playingId: string | null;
}  // only one clip plays at a time app-wide; stops its own clip on unmount
```

## Share (P11)
```ts
buildShareClip(parts: { original?, reversed?, imitation?, imitationReversed? : AudioBuffer | null },
               opts?: { gapSec?: number /*0.5*/; blip?: boolean /*true*/ }): Blob // audio/wav, sync; skips missing parts; throws if none
shareClip(blob: Blob, meta: { filename: string; title?: string; text?: string }): Promise<'shared' | 'downloaded' | 'cancelled' | 'failed'>
slugify(name: string, fallback = 'player'): string   // 'Zoë & Bob!' → 'zoe-bob'
```
Build the blob synchronously inside the tap handler and call `shareClip` immediately so iOS keeps the user gesture.

## Components (`@/components/audio`)
```ts
<HoldToRecordButton recorder={rec} disabled? labels?={{ idle, preparing, recording, processing, error }}
                    onPressStart?={() => void} onPressEnd?={() => void} className? />
  // 192px circle; pointer capture + Space/Enter hold; ring countdown; red + big seconds-left while recording;
  // stops any playback and vibrates on press. Defaults: "Hold to record" / "Get ready…" / "Recording…" / "Processing…" / "Hold to try again"
<LevelMeter level={rec.level} tone?="rec"|"play"|"muted" bars?={15} className? />
<PlayButton buffer={clip} label="Play it back" playingLabel?="Playing…" disabled? autoPlay?
            onPlayStart?={() => void} onEnded?={(r) => void} variant?="secondary"|"primary" size?="lg"|"xl" block? className? />
  // tap toggles play/stop; playing = accent fill + stop icon + label + progress bar; missing buffer = disabled
<ListenPips remaining={n} total?={3} showLabel?={true} className? />   // "2 left" / "No listens left"
<Waveform buffer={clip} bars?={40} progress?={0} tone?="play"|"rec"|"accent" className? />
```

## Usage example (RecordScreen-style)
```tsx
'use client';
import { useEffect } from 'react';
import { useRecorder, isMicFailure, stopAllPlayback } from '@/audio';
import { HoldToRecordButton, LevelMeter, PlayButton } from '@/components/audio';
import { Button, Screen } from '@/components/ui';

export default function RecordScreen() {
  const rec = useRecorder({ maxSeconds: 5 });
  useEffect(() => () => stopAllPlayback(), []);
  useEffect(() => { if (isMicFailure(rec.error)) {/* dispatch({ type: 'MIC_LOST' }) */} }, [rec.error]);
  const take = rec.result?.ok ? rec.result : null;
  const hint = rec.error === 'too-short' ? 'Hold the button while you talk'
    : rec.error === 'silent' ? "Couldn't hear you, get closer" : 'Up to 5 seconds';
  return (
    <Screen actions={take && <>
        <PlayButton buffer={take.buffer} label="Play it back" block />
        <Button variant="secondary" onClick={rec.reset}>Retake</Button>
        <Button onClick={() => {/* setClip(gameId, i, 'original', take.buffer); setClip(..., 'reversed', take.reversed); dispatch ORIGINAL_RECORDED */}}>Lock it in</Button>
      </>}>
      {!take && <><p>{hint}</p><LevelMeter level={rec.level} /><HoldToRecordButton recorder={rec} /></>}
    </Screen>
  );
}
```
ImitateScreen: `<PlayButton buffer={reversedOriginal} disabled={left === 0} onPlayStart={() => dispatch({ type: 'LISTEN_USED' })} />` + `<ListenPips remaining={left} />`; on "Flip it!" store `take.buffer` as `imitation` and `take.reversed` as `imitationReversed`.
