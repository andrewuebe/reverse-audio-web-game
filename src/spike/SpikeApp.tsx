'use client';

/**
 * R0 SPIKE (throwaway, docs/remote-play/PRD.md). One scrolling page that checks, on a real
 * phone and inside chat apps' browsers, the things remote play depends on:
 *   1. a clip fetched before any tap plays on the first tap
 *   2. a clip fetched and started a few seconds after a tap (no fresh tap) still plays
 *   3. the mic records, the take uploads as 24 kHz WAV, comes back, and plays
 *   4. device storage survives between visits
 * It ends with a text report to paste back. Not linked from anywhere; delete after reading results.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  bufferFromSamples,
  encodeWav,
  getMicPermission,
  isFakeMic,
  isIOS,
  peekAudioContext,
  playBuffer,
  reverseBuffer,
  samplesFromBuffer,
  unlockAudio,
  useRecorder,
  type RecordingResult,
} from '@/audio';
import { HoldToRecordButton } from '@/components/audio';
import { Button } from '@/components/ui';
import { decodeWav, SPIKE_RATE } from './wav';

type Heard = 'yes' | 'quiet' | 'no';
type StepState = 'idle' | 'running' | 'done' | 'failed';

interface StepResult {
  state: StepState;
  detail: string;
  heard?: Heard;
}

const IDLE: StepResult = { state: 'idle', detail: '' };
const SOURCES = ['iMessage', 'WhatsApp', 'Instagram', 'Messenger', 'Safari or Chrome directly', 'Other'];
const STORE_KEY = 'backwords:spike:v1';

const noopSubscribe = () => () => undefined;

function detectInApp(ua: string): string {
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return /Messenger/i.test(ua) ? 'Messenger' : 'Facebook';
  if (/WhatsApp/i.test(ua)) return 'WhatsApp';
  if (/musical_ly|Bytedance|TikTok/i.test(ua)) return 'TikTok';
  if (/Snapchat/i.test(ua)) return 'Snapchat';
  if (/\bLine\//i.test(ua)) return 'Line';
  if (/; wv\)/.test(ua)) return 'Android webview';
  if (/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua)) return 'iOS webview';
  return 'none detected';
}

interface StoreInfo {
  works: boolean;
  id: string;
  firstSeen: number;
  visits: number;
}

function readStore(): StoreInfo {
  const fresh: StoreInfo = { works: false, id: Math.random().toString(36).slice(2, 8), firstSeen: Date.now(), visits: 0 };
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoreInfo>;
      if (typeof parsed.id === 'string' && typeof parsed.firstSeen === 'number') {
        return { works: true, id: parsed.id, firstSeen: parsed.firstSeen, visits: Number(parsed.visits) || 0 };
      }
    }
    window.localStorage.setItem(STORE_KEY, JSON.stringify(fresh));
    return { ...fresh, works: window.localStorage.getItem(STORE_KEY) !== null };
  } catch {
    return fresh;
  }
}

function ago(ms: number): string {
  const min = Math.round(ms / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hours = Math.round(min / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

function ctxState(): string {
  return peekAudioContext()?.state ?? 'not created';
}

async function fetchSample(): Promise<{ buffer: AudioBuffer; ms: number; bytes: number }> {
  const t0 = performance.now();
  const res = await fetch(`/api/spike/sample?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`sample HTTP ${res.status}`);
  const data = await res.arrayBuffer();
  const wav = decodeWav(data);
  if (!wav) throw new Error('sample did not parse as WAV');
  const buffer = bufferFromSamples(wav.samples, wav.sampleRate);
  return { buffer, ms: Math.round(performance.now() - t0), bytes: data.byteLength };
}

/** Play and report whether audio actually started and ran to the end. */
async function playAndReport(buffer: AudioBuffer): Promise<string> {
  const before = ctxState();
  const handle = playBuffer(buffer);
  if (!handle) return 'playBuffer returned null (no Web Audio)';
  const started = await Promise.race([
    handle.started,
    new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 3000)),
  ]);
  const end = await Promise.race([
    handle.finished,
    new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 8000)),
  ]);
  return `context ${before} → ${ctxState()}, started=${String(started)}, end=${end}`;
}

async function resampleTo(buffer: AudioBuffer, rate: number): Promise<{ samples: Float32Array; rate: number; how: string }> {
  if (Math.round(buffer.sampleRate) === rate) {
    return { samples: samplesFromBuffer(buffer), rate, how: 'already at target rate' };
  }
  try {
    const w = window as unknown as {
      OfflineAudioContext?: typeof OfflineAudioContext;
      webkitOfflineAudioContext?: typeof OfflineAudioContext;
    };
    const Ctor = w.OfflineAudioContext ?? w.webkitOfflineAudioContext;
    if (!Ctor) throw new Error('no OfflineAudioContext');
    const offline = new Ctor(1, Math.max(1, Math.ceil(buffer.duration * rate)), rate);
    const src = offline.createBufferSource();
    src.buffer = buffer;
    src.connect(offline.destination);
    src.start();
    const rendered = await offline.startRendering();
    return { samples: rendered.getChannelData(0).slice(), rate, how: 'OfflineAudioContext' };
  } catch (err) {
    return {
      samples: samplesFromBuffer(buffer),
      rate: Math.round(buffer.sampleRate),
      how: `fallback to device rate (${err instanceof Error ? err.message : 'error'})`,
    };
  }
}

function HeardButtons({ value, onChange }: { value?: Heard; onChange: (h: Heard) => void }) {
  const options: Array<[Heard, string]> = [
    ['yes', 'Heard it clearly'],
    ['quiet', 'Heard it, very quiet'],
    ['no', 'Heard nothing'],
  ];
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {options.map(([key, label]) => (
        <Button
          key={key}
          size="md"
          variant={value === key ? 'primary' : 'secondary'}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}

function StepCard({
  title,
  help,
  result,
  children,
}: {
  title: string;
  help: string;
  result: StepResult;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card border-4 border-muted bg-surface p-4">
      <h2 className="text-lead font-bold">{title}</h2>
      <p className="mt-1 text-body">{help}</p>
      <div className="mt-3">{children}</div>
      {result.state !== 'idle' && (
        <p className="mt-3 break-words font-mono text-sm" role="status">
          {result.state === 'running' ? 'Working… ' : result.state === 'failed' ? 'FAILED: ' : 'Result: '}
          {result.detail}
        </p>
      )}
    </section>
  );
}

function SpikeInner() {
  const env = useMemo(() => {
    const ua = navigator.userAgent;
    const w = window as unknown as { MediaRecorder?: unknown; OfflineAudioContext?: unknown; webkitOfflineAudioContext?: unknown };
    return {
      ua,
      inApp: detectInApp(ua),
      ios: isIOS(),
      fakeMic: isFakeMic(),
      mediaDevices: Boolean(navigator.mediaDevices?.getUserMedia),
      mediaRecorder: typeof w.MediaRecorder !== 'undefined',
      offlineCtx: Boolean(w.OfflineAudioContext ?? w.webkitOfflineAudioContext),
      share: typeof navigator.share === 'function',
      clipboard: Boolean(navigator.clipboard?.writeText),
      standalone: window.matchMedia?.('(display-mode: standalone)').matches ?? false,
      secure: window.isSecureContext,
    };
  }, []);
  const [store] = useState(readStore);
  const [openedAt] = useState(() => Date.now());

  const [source, setSource] = useState('');
  const [micPermission, setMicPermission] = useState('unknown');
  const [prefetch, setPrefetch] = useState('fetching…');
  const [step1, setStep1] = useState<StepResult>(IDLE);
  const [step2, setStep2] = useState<StepResult>(IDLE);
  const [step3, setStep3] = useState<StepResult>(IDLE);
  const [copied, setCopied] = useState('');
  const sampleRef = useRef<AudioBuffer | null>(null);
  const echoedRef = useRef<{ forward: AudioBuffer; reversed: AudioBuffer } | null>(null);
  const reportRef = useRef<HTMLTextAreaElement | null>(null);

  // Count this visit (storage persistence check) and prefetch the sample before any tap.
  useEffect(() => {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify({ ...store, visits: store.visits + 1 }));
    } catch {
      // storage unavailable: already reported as works=false
    }
    let cancelled = false;
    void getMicPermission().then((p) => {
      if (!cancelled) setMicPermission(p);
    });
    fetchSample()
      .then(({ buffer, ms, bytes }) => {
        if (cancelled) return;
        sampleRef.current = reverseBuffer(buffer);
        setPrefetch(`ok in ${ms} ms, ${bytes} bytes, buffer ${buffer.sampleRate} Hz, context ${ctxState()}`);
      })
      .catch((err: unknown) => {
        if (!cancelled) setPrefetch(`FAILED: ${err instanceof Error ? err.message : String(err)}`);
      });
    return () => {
      cancelled = true;
    };
  }, [store]);

  const runStep1 = async () => {
    void unlockAudio();
    const buffer = sampleRef.current;
    if (!buffer) {
      setStep1({ state: 'failed', detail: `no prefetched clip (${prefetch})` });
      return;
    }
    setStep1({ state: 'running', detail: 'playing prefetched clip' });
    const detail = await playAndReport(buffer);
    setStep1((prev) => ({ ...prev, state: 'done', detail }));
  };

  const runStep2 = async () => {
    void unlockAudio();
    setStep2({ state: 'running', detail: 'waiting 4 seconds, then fetching and playing with no new tap' });
    await new Promise((resolve) => setTimeout(resolve, 4000));
    try {
      const { buffer, ms } = await fetchSample();
      const detail = await playAndReport(reverseBuffer(buffer));
      setStep2((prev) => ({ ...prev, state: 'done', detail: `fetched in ${ms} ms; ${detail}` }));
    } catch (err) {
      setStep2({ state: 'failed', detail: err instanceof Error ? err.message : String(err) });
    }
  };

  const onResult = async (result: RecordingResult) => {
    if (!result.ok) {
      setStep3({ state: 'failed', detail: `recording: ${result.reason}` });
      return;
    }
    const notes: string[] = [
      `recorded ${result.durationSec.toFixed(2)} s at ${result.buffer.sampleRate} Hz`,
    ];
    setStep3({ state: 'running', detail: notes.join('; ') });
    try {
      const resampled = await resampleTo(result.buffer, SPIKE_RATE);
      notes.push(`resample: ${resampled.how} → ${resampled.rate} Hz`);
      const wav = encodeWav(resampled.samples, resampled.rate);
      const t0 = performance.now();
      const res = await fetch('/api/spike/echo', {
        method: 'POST',
        headers: { 'Content-Type': 'audio/wav' },
        body: wav,
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`upload HTTP ${res.status}`);
      const back = await res.arrayBuffer();
      notes.push(`upload+download ${wav.byteLength} bytes in ${Math.round(performance.now() - t0)} ms`);
      const decoded = decodeWav(back);
      if (!decoded) throw new Error('echoed clip did not parse as WAV');
      if (back.byteLength !== wav.byteLength) notes.push(`SIZE MISMATCH: got ${back.byteLength}`);
      const forward = bufferFromSamples(decoded.samples, decoded.sampleRate);
      const reversed = reverseBuffer(forward);
      echoedRef.current = { forward, reversed };
      notes.push(`auto-play reversed: ${await playAndReport(reversed)}`);
      setStep3((prev) => ({ ...prev, state: 'done', detail: notes.join('; ') }));
    } catch (err) {
      notes.push(err instanceof Error ? err.message : String(err));
      setStep3({ state: 'failed', detail: notes.join('; ') });
    }
  };

  const recorder = useRecorder({ onResult: (r) => void onResult(r) });
  const recorderError = recorder.error;

  const report = [
    'BackWords R0 device report',
    `opened from: ${source || '(not chosen)'}`,
    `in-app browser guess: ${env.inApp}`,
    `ios: ${env.ios}, standalone: ${env.standalone}, secure: ${env.secure}, fake mic: ${env.fakeMic}`,
    `apis: getUserMedia=${env.mediaDevices}, MediaRecorder=${env.mediaRecorder}, OfflineAudioContext=${env.offlineCtx}, share=${env.share}, clipboard=${env.clipboard}`,
    `mic permission at load: ${micPermission}`,
    `storage: works=${store.works}, id=${store.id}, first seen ${ago(openedAt - store.firstSeen)}, earlier visits=${store.visits}`,
    `prefetch before any tap: ${prefetch}`,
    `1 play prefetched: ${step1.state} | ${step1.detail} | heard=${step1.heard ?? '?'}`,
    `2 delayed fetch+play: ${step2.state} | ${step2.detail} | heard=${step2.heard ?? '?'}`,
    `3 record+upload+play: ${step3.state} | ${step3.detail} | recorder status=${recorder.status}, error=${recorderError ?? 'none'} | heard=${step3.heard ?? '?'}`,
    `context now: ${ctxState()}`,
    `ua: ${env.ua}`,
  ].join('\n');

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setCopied('Copied. Paste it into the chat.');
    } catch {
      reportRef.current?.select();
      setCopied('Could not copy automatically. The text is selected: copy it by hand.');
    }
  };

  const shareReport = async () => {
    try {
      await navigator.share({ text: report });
      setCopied('Share sheet opened.');
    } catch (err) {
      setCopied(`Share failed or was cancelled (${err instanceof Error ? err.name : 'error'}).`);
    }
  };

  return (
    // The app's <body> is overflow-hidden (game screens scroll inside <Screen>), so this page scrolls itself.
    <div className="h-dvh overflow-y-auto overscroll-contain bg-bg text-ink">
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pt-6 pb-16">
      <h1 className="text-title font-bold">Device test</h1>
      <p className="text-body">
        Do the three steps in order, answer what you heard, then send the report at the bottom. Turn the
        volume up and take the phone off silent first.
      </p>

      <section className="rounded-card border-4 border-muted bg-surface p-4">
        <h2 className="text-lead font-bold">Where did you open this link?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {SOURCES.map((s) => (
            <Button
              key={s}
              size="md"
              variant={source === s ? 'primary' : 'secondary'}
              aria-pressed={source === s}
              onClick={() => setSource(s)}
            >
              {s}
            </Button>
          ))}
        </div>
        <p className="mt-3 font-mono text-sm">
          Browser guess: {env.inApp}. This browser&apos;s id: {store.id} (first seen{' '}
          {ago(openedAt - store.firstSeen)}, {store.visits} earlier visits).
        </p>
      </section>

      <StepCard
        title="1. Play a sound"
        help="You should hear a tone that slides downwards."
        result={step1}
      >
        <Button onClick={() => void runStep1()} disabled={step1.state === 'running'}>
          Play
        </Button>
        {step1.state === 'done' && (
          <HeardButtons value={step1.heard} onChange={(heard) => setStep1((p) => ({ ...p, heard }))} />
        )}
      </StepCard>

      <StepCard
        title="2. Play after a wait"
        help="Tap once, then do not touch the screen. The same tone should play by itself after about 4 seconds."
        result={step2}
      >
        <Button onClick={() => void runStep2()} disabled={step2.state === 'running'}>
          Start the wait
        </Button>
        {step2.state === 'done' && (
          <HeardButtons value={step2.heard} onChange={(heard) => setStep2((p) => ({ ...p, heard }))} />
        )}
      </StepCard>

      <StepCard
        title="3. Record and hear it back"
        help="Hold the button and say a short phrase. Allow the microphone if asked. When you let go, your phrase should play backwards by itself."
        result={step3}
      >
        <div className="flex justify-center py-2">
          <HoldToRecordButton recorder={recorder} />
        </div>
        {recorderError && (
          <p className="mt-2 font-mono text-sm" role="status">
            Recorder error: {recorderError}
          </p>
        )}
        {step3.state === 'done' && (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="md" variant="secondary" onClick={() => echoedRef.current && playBuffer(echoedRef.current.reversed)}>
                Play backwards again
              </Button>
              <Button size="md" variant="secondary" onClick={() => echoedRef.current && playBuffer(echoedRef.current.forward)}>
                Play forwards
              </Button>
            </div>
            <HeardButtons value={step3.heard} onChange={(heard) => setStep3((p) => ({ ...p, heard }))} />
          </>
        )}
      </StepCard>

      <section className="rounded-card border-4 border-muted bg-surface p-4">
        <h2 className="text-lead font-bold">4. Send the report</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => void copyReport()}>Copy report</Button>
          {env.share && (
            <Button variant="secondary" onClick={() => void shareReport()}>
              Share report
            </Button>
          )}
        </div>
        {copied && (
          <p className="mt-2 text-body" role="status">
            {copied}
          </p>
        )}
        <textarea
          ref={reportRef}
          readOnly
          value={report}
          rows={12}
          aria-label="Report text"
          className="mt-3 w-full rounded-card border-2 border-muted bg-bg p-2 font-mono text-xs"
        />
      </section>
    </main>
    </div>
  );
}

export default function SpikeApp() {
  // Render only in the browser: everything here reads navigator, storage or Web Audio.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!mounted) return null;
  return <SpikeInner />;
}
