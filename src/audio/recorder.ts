/**
 * Recording session: mic stream → MediaRecorder → decode → mono/trim/normalise → reversed (T3, T4, T5, P9).
 * Nothing runs at import time; create a session with `createRecorder()` in the browser.
 */
import { bufferFromSamples } from './buffers';
import { getAudioContext, resumeAudio, setAudioSessionType } from './context';
import { acquireMicStream, type MicResult, type MicStream } from './mic';
import { levelFromRms, processRecording, rms } from './processing';

export type RecordingFailReason = 'too-short' | 'silent' | 'mic-lost' | 'error';

export type RecordingResult =
  | { ok: true; buffer: AudioBuffer; reversed: AudioBuffer; durationSec: number }
  | { ok: false; reason: RecordingFailReason };

export type RecorderState = 'idle' | 'preparing' | 'ready' | 'recording' | 'processing' | 'disposed';

/**
 * `warm`: acquire the mic on `prepare()` and keep it until `release()`/`dispose()`.
 * `on-demand`: acquire on `start()`, release after every take (best for iOS output routing, T5).
 */
export type MicMode = 'warm' | 'on-demand';

export interface RecorderOptions {
  /** Auto-stop after this many seconds (default 5). */
  maxSeconds?: number;
  /** Takes shorter than this are `too-short` (default 0.4). */
  minSeconds?: number;
  /** Default: `on-demand` on iOS, `warm` elsewhere. */
  micMode?: MicMode;
  /** Called when the session stops by itself (time limit or mic lost). */
  onAutoStop?: (result: RecordingResult) => void;
  /** Called when the mic track ends while not recording (unplugged, permission revoked). */
  onMicLost?: () => void;
}

export interface Recorder {
  readonly state: RecorderState;
  readonly micMode: MicMode;
  readonly maxSeconds: number;
  /** Acquire the mic and set up metering. Idempotent. */
  prepare(): Promise<MicResult>;
  /** Start recording (prepares first if needed). Resolves once recording has begun or failed. */
  start(): Promise<MicResult>;
  /** Stop and process. Also resolves the in-flight result after an auto-stop. */
  stop(): Promise<RecordingResult>;
  /** Live input level 0–1 (0 when no mic). */
  getLevel(): number;
  /** Seconds recorded in the current (or last) take. */
  getElapsed(): number;
  /** Release the mic (state → idle). The next `start()` re-acquires it. */
  release(): void;
  /** Release everything; the session cannot be used afterwards. */
  dispose(): void;
}

const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

/** Pure: first supported MediaRecorder mime type, or undefined for the browser default (T4). */
export function pickMimeType(isTypeSupported: (type: string) => boolean): string | undefined {
  for (const t of MIME_CANDIDATES) {
    try {
      if (isTypeSupported(t)) return t;
    } catch {
      // ignore
    }
  }
  return undefined;
}

/** Pure: iPhone/iPad (including iPadOS reporting as Macintosh) from UA + touch points. */
export function isIOSUserAgent(userAgent: string, maxTouchPoints = 0): boolean {
  return /iPad|iPhone|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return isIOSUserAgent(navigator.userAgent ?? '', navigator.maxTouchPoints ?? 0);
}

/** decodeAudioData with the callback form for old Safari. */
function decode(ctx: BaseAudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((resolve, reject) => {
    try {
      const p = ctx.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
      if (p && typeof p.then === 'function') p.then(resolve, reject);
    } catch (err) {
      reject(err);
    }
  });
}

function stopMediaRecorder(mr: MediaRecorder, chunks: Blob[]): Promise<Blob | null> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(safety);
      resolve(chunks.length ? new Blob(chunks, { type: mr.mimeType || chunks[0].type }) : null);
    };
    const safety = setTimeout(finish, 3000);
    mr.addEventListener('stop', finish, { once: true });
    mr.addEventListener('error', finish, { once: true });
    if (mr.state === 'inactive') finish();
    else {
      try {
        mr.stop();
      } catch {
        finish();
      }
    }
  });
}

const TOO_SHORT: RecordingResult = { ok: false, reason: 'too-short' };

export function createRecorder(opts: RecorderOptions = {}): Recorder {
  const maxSeconds = opts.maxSeconds ?? 5;
  const minSeconds = opts.minSeconds ?? 0.4;
  const micMode: MicMode = opts.micMode ?? (isIOS() ? 'on-demand' : 'warm');

  let state: RecorderState = 'idle';
  let mic: MicStream | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let analyser: AnalyserNode | null = null;
  let sink: GainNode | null = null;
  let timeData: Float32Array<ArrayBuffer> | null = null;
  let smoothLevel = 0;

  let preparing: Promise<MicResult> | null = null;
  let mediaRecorder: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let startedAt = 0;
  let lastElapsed = 0;
  let autoTimer: ReturnType<typeof setTimeout> | null = null;
  let pending: Promise<RecordingResult> | null = null;
  let wantRecording = false;
  let micLost = false;

  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function teardownGraph() {
    try {
      source?.disconnect();
      analyser?.disconnect();
      sink?.disconnect();
    } catch {
      // ignore
    }
    source = analyser = sink = null;
    timeData = null;
    smoothLevel = 0;
  }

  function releaseMic() {
    teardownGraph();
    mic?.release();
    mic = null;
    setAudioSessionType('playback');
    if (state !== 'disposed') state = 'idle';
  }

  function onTrackEnded() {
    if (state === 'recording') {
      micLost = true;
      void stopInternal().then((r) => opts.onAutoStop?.(r));
    } else if (state === 'ready') {
      releaseMic();
      opts.onMicLost?.();
    }
  }

  function setupMetering(stream: MediaStream) {
    try {
      const ctx = getAudioContext();
      source = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.3;
      // Pull the graph through a muted sink (some Safari versions need a connected path).
      sink = ctx.createGain();
      sink.gain.value = 0;
      source.connect(analyser);
      analyser.connect(sink);
      sink.connect(ctx.destination);
      timeData = new Float32Array(analyser.fftSize);
    } catch {
      teardownGraph(); // metering is optional
    }
  }

  function prepare(): Promise<MicResult> {
    if (state === 'disposed') return Promise.resolve({ ok: false, reason: 'error' });
    if (state === 'ready' || state === 'recording' || state === 'processing') return Promise.resolve({ ok: true });
    if (preparing) return preparing;
    state = 'preparing';
    preparing = (async (): Promise<MicResult> => {
      if (typeof MediaRecorder === 'undefined') {
        state = 'idle';
        return { ok: false, reason: 'unsupported' };
      }
      setAudioSessionType('play-and-record');
      void resumeAudio();
      const r = await acquireMicStream();
      if ((state as RecorderState) === 'disposed') {
        if (r.ok) r.mic.release();
        return { ok: false, reason: 'error' };
      }
      if (!r.ok) {
        setAudioSessionType('playback');
        state = 'idle';
        return r;
      }
      mic = r.mic;
      micLost = false;
      setupMetering(mic.stream);
      mic.stream.getAudioTracks().forEach((t) => t.addEventListener('ended', onTrackEnded));
      state = 'ready';
      return { ok: true };
    })().finally(() => {
      preparing = null;
    });
    return preparing;
  }

  async function start(): Promise<MicResult> {
    if (state === 'recording' || state === 'processing' || state === 'disposed') {
      return state === 'disposed' ? { ok: false, reason: 'error' } : { ok: true };
    }
    wantRecording = true;
    if (state !== 'ready') {
      const r = await prepare();
      if (!r.ok) {
        wantRecording = false;
        return r;
      }
    }
    // Released (stop()) while the mic was still being acquired, or disposed meanwhile.
    if (!wantRecording || (state as RecorderState) !== 'ready' || !mic) {
      if (micMode === 'on-demand' && (state as RecorderState) === 'ready') releaseMic();
      return { ok: true };
    }

    chunks = [];
    const mime = pickMimeType((t) => MediaRecorder.isTypeSupported(t));
    let mr: MediaRecorder;
    try {
      mr = new MediaRecorder(mic.stream, mime ? { mimeType: mime } : undefined);
    } catch {
      try {
        mr = new MediaRecorder(mic.stream);
      } catch {
        wantRecording = false;
        return { ok: false, reason: 'error' };
      }
    }
    mr.addEventListener('dataavailable', (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    });
    try {
      mr.start(250);
    } catch {
      wantRecording = false;
      return { ok: false, reason: 'error' };
    }
    mediaRecorder = mr;
    startedAt = now();
    lastElapsed = 0;
    state = 'recording';
    autoTimer = setTimeout(() => {
      autoTimer = null;
      if (state === 'recording') void stopInternal().then((r) => opts.onAutoStop?.(r));
    }, maxSeconds * 1000);
    return { ok: true };
  }

  async function finishTake(mr: MediaRecorder, elapsed: number, lost: boolean): Promise<RecordingResult> {
    const blob = await stopMediaRecorder(mr, chunks);
    if (lost) return { ok: false, reason: 'mic-lost' };
    if (elapsed < minSeconds) return TOO_SHORT;
    if (!blob) return { ok: false, reason: 'error' };
    try {
      const ctx = getAudioContext();
      const decoded = await decode(ctx, await blob.arrayBuffer());
      const channels: Float32Array[] = [];
      for (let c = 0; c < decoded.numberOfChannels; c++) channels.push(decoded.getChannelData(c));
      // Held time was already checked; decoded audio can be a little shorter than the hold.
      const r = processRecording(channels, decoded.sampleRate, { minSeconds: Math.min(minSeconds, 0.2) });
      if (!r.ok) return r;
      return {
        ok: true,
        buffer: bufferFromSamples(r.samples, decoded.sampleRate),
        reversed: bufferFromSamples(r.reversed, decoded.sampleRate),
        durationSec: r.durationSec,
      };
    } catch {
      return { ok: false, reason: 'error' };
    }
  }

  function stopInternal(): Promise<RecordingResult> {
    if (autoTimer) clearTimeout(autoTimer);
    autoTimer = null;
    lastElapsed = Math.min(maxSeconds, (now() - startedAt) / 1000);
    wantRecording = false;
    state = 'processing';
    const mr = mediaRecorder!;
    mediaRecorder = null;
    const lost = micLost;
    const p = finishTake(mr, lastElapsed, lost).then((result) => {
      if (pending === p) pending = null;
      if (state === 'disposed') return result;
      if (lost || micMode === 'on-demand' || !mic) releaseMic();
      else state = 'ready';
      return result;
    });
    pending = p;
    return p;
  }

  function stop(): Promise<RecordingResult> {
    if (state === 'recording') return stopInternal();
    if (pending) return pending;
    if (wantRecording) wantRecording = false; // let go while the mic was still being acquired
    return Promise.resolve(TOO_SHORT);
  }

  function getLevel(): number {
    if (!analyser || !timeData || (state !== 'ready' && state !== 'recording')) {
      smoothLevel = 0;
      return 0;
    }
    analyser.getFloatTimeDomainData(timeData);
    const raw = levelFromRms(rms(timeData));
    smoothLevel = raw > smoothLevel ? raw : smoothLevel * 0.85 + raw * 0.15;
    return smoothLevel;
  }

  function getElapsed(): number {
    return state === 'recording' ? Math.min(maxSeconds, (now() - startedAt) / 1000) : lastElapsed;
  }

  function release() {
    if (state === 'disposed') return;
    if (state === 'recording' && mediaRecorder) {
      micLost = true;
      void stopInternal();
    }
    wantRecording = false;
    releaseMic();
  }

  function dispose() {
    if (state === 'disposed') return;
    if (autoTimer) clearTimeout(autoTimer);
    autoTimer = null;
    wantRecording = false;
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      try {
        mediaRecorder.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorder = null;
    releaseMic();
    state = 'disposed';
  }

  return {
    get state() {
      return state;
    },
    micMode,
    maxSeconds,
    prepare,
    start,
    stop,
    getLevel,
    getElapsed,
    release,
    dispose,
  };
}
