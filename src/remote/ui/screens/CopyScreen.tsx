'use client';

import { useEffect, useState } from 'react';
import { CopyIcon, ReloadIcon } from '@radix-ui/react-icons';
import { getMicPermission, isMicFailure, useRecorder, type RecorderErrorReason } from '@/audio';
import { PlayButton, Waveform } from '@/components/audio';
import { useBrowserInfo } from '@/components/onboarding/MicHelp';
import { RecordStage } from '@/components/turn/RecordStage';
import { BigTitle, Button, Card, ICON_INLINE, Screen, cx } from '@/components/ui';
import { remoteApi, seatStore, useRemoteDevice, type UseRemoteGame } from '@/remote/client';
import { UPLOAD_NOTICE } from '@/remote/privacyCopy';
import type { RoundView } from '@/remote/types';
import { useClip, useStopPlaybackOnUnmount } from '../hooks';
import { copyText, gameUrl } from '../link';
import { browserNames, micFallbackCopy, micFallbackKind, type MicFallbackKind } from '../micFallback';
import { ClipButton, RemoteHeader } from '../parts';
import { sendProblem } from '../route';

export interface CopyScreenProps {
  gameId: string;
  game: UseRemoteGame;
  round: RoundView;
  friend: string;
  /** Cold open: the visitor has already listened once, so the record button starts unlocked. */
  alreadyHeard: boolean;
  /** The copy was accepted. Called from the tap that sent it. */
  onSent: (round: number) => void;
}

/** Friendly copy for a bad take. Mic failures are handled by the fallback card instead. */
function takeProblem(reason: RecorderErrorReason | null): string | null {
  switch (reason) {
    case 'too-short':
      return 'Hold the button while you talk';
    case 'silent':
      return 'Couldn’t hear you, get closer';
    case 'mic-lost':
    case 'error':
      return 'Oops, lost that take. Try again!';
    default:
      return null;
  }
}

// PRD metric: one `mic_blocked` report per page load, however many times the mic fails.
let micBlockedReported = false;
function reportMicBlocked(): void {
  if (micBlockedReported) return;
  micBlockedReported = true;
  void remoteApi.recordEvent('mic_blocked').catch(() => undefined);
}

/**
 * The copier listens to the reversed sound and records a copy (CO2 to CO5). Listens and retakes
 * are unlimited, and the take plays back forwards only. This screen never plays the forward
 * original or the copier's own take reversed: those are the reveal. Send is final.
 *
 * The microphone is asked for on the first hold, never on load. SB4 needs no latch here: while a
 * copy is being recorded nothing but the game ending can change what this player should see.
 */
export function CopyScreen({ gameId, game, round, friend, alreadyHeard, onSent }: CopyScreenProps) {
  const device = useRemoteDevice();
  const sound = useClip(game.loadClip, round.original);
  const [micWorked, setMicWorked] = useState(false);
  const rec = useRecorder({
    maxSeconds: 5,
    // Never touch the mic before the first hold (CO2).
    autoPrepare: false,
    onResult: (result) => {
      if (result.ok) setMicWorked(true);
    },
  });
  const { inApp } = useBrowserInfo();
  const [listened, setListened] = useState(alreadyHeard);
  const [playing, setPlaying] = useState(false);
  const [fallback, setFallback] = useState<MicFallbackKind | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState<boolean | null>(null);
  useStopPlaybackOnUnmount();

  const micError = rec.error;
  useEffect(() => {
    if (!isMicFailure(micError) || micError === 'mic-lost') return;
    let live = true;
    // CO5: a refusal while the permission still reads `prompt` means the browser never asked.
    void getMicPermission().then((permission) => {
      if (!live) return;
      setFallback(micFallbackKind(micError, permission, inApp));
      reportMicBlocked();
    });
    return () => {
      live = false;
    };
  }, [micError, inApp]);

  const take = rec.result?.ok ? rec.result : null;
  const sending = game.busy === 'attempt';
  const recBusy = rec.status === 'recording' || rec.status === 'processing';
  const showNotice = !device.noticeSeen;

  const send = async () => {
    if (!take || sending) return;
    setProblem(null);
    const result = await game.sendAttempt({ buffer: take.buffer, reversed: take.reversed, name: device.name });
    if (result.ok) {
      seatStore.setNoticeSeen();
      onSent(round.n);
      return;
    }
    setProblem(sendProblem(result.error));
  };

  const retryMic = () => {
    rec.reset();
    setFallback(null);
  };

  const copyLink = async () => {
    setLinkCopied(await copyText(gameUrl(gameId)));
  };

  let stage;
  if (take) {
    stage = (
      <div className="flex min-h-0 flex-1 flex-col justify-center-safe">
        <Card
          tone="raised"
          className="flex flex-col items-center gap-3 short:gap-2 tiny:p-3 motion-safe:animate-[pop-in_220ms_ease-out_both]"
        >
          <p className={cx('font-display font-bold', showNotice ? 'text-lead' : 'text-title')}>
            Nice copy! <CopyIcon aria-hidden="true" className={cx(ICON_INLINE, 'text-secondary')} />
          </p>
          <Waveform buffer={take.buffer} tone="play" progress={1} className={cx('w-full', showNotice && 'short:hidden')} />
          {showNotice ? (
            // P1: once per device, before the first send.
            <p className="text-center text-note text-muted text-balance">{UPLOAD_NOTICE}</p>
          ) : (
            <p className="text-body text-muted tabular-nums">{take.durationSec.toFixed(1)} seconds. Send is final.</p>
          )}
          {problem && (
            <p role="alert" className="text-center text-body font-semibold text-warn text-balance">
              {problem}
            </p>
          )}
        </Card>
      </div>
    );
  } else if (fallback) {
    const names = browserNames(navigator.userAgent, navigator.maxTouchPoints);
    const copy = micFallbackCopy(fallback, names);
    stage = (
      <div className="flex min-h-0 flex-1 flex-col justify-center-safe">
        <Card tone="raised" role="alert" className="flex flex-col gap-3 text-center short:gap-2 tiny:p-3">
          <p className="font-display text-lead font-bold text-balance">{copy.title}</p>
          <p className="text-body text-muted text-balance">{copy.text}</p>
          {fallback === 'unavailable' ? (
            <Button block onClick={copyLink} icon={<CopyIcon className="size-6" />}>
              {linkCopied === true ? 'Link copied' : linkCopied === false ? 'Copy it from the address bar' : 'Copy link'}
            </Button>
          ) : (
            <Button block onClick={() => window.location.reload()} icon={<ReloadIcon className="size-6" />}>
              Reload
            </Button>
          )}
          <Button variant="ghost" size="md" block onClick={retryMic}>
            Try the microphone again
          </Button>
        </Card>
      </div>
    );
  } else {
    stage = (
      <>
        {/* CO2: one line of primer before the browser's own prompt. Gone once the mic has worked. */}
        {!micWorked && listened && !recBusy && (
          <p className="shrink-0 text-center text-note text-muted text-balance">
            Hold the button to record. Your browser will ask for the microphone first.
          </p>
        )}
        <RecordStage
          rec={rec}
          problem={takeProblem(rec.error)}
          hint={micWorked ? 'Copy every weird sound!' : 'Then we flip yours back.'}
          disabled={!listened}
          lockedHint="Listen first, then copy it"
          className="min-h-0 flex-1"
        />
      </>
    );
  }

  return (
    <Screen
      fit
      top={<RemoteHeader round={round.n} friend={friend} offline={game.error !== null} />}
      bodyClassName="gap-5 short:gap-3"
      actions={
        take ? (
          <>
            <div className="grid grid-cols-2 gap-3 short:gap-2">
              <PlayButton buffer={take.buffer} label="Play back" playingLabel="Playing…" size="md" block disabled={sending} className="min-h-14!" />
              <Button
                variant="secondary"
                size="md"
                block
                disabled={sending}
                onClick={() => {
                  setProblem(null);
                  rec.reset();
                }}
                icon={<ReloadIcon className="size-5" />}
                className="min-h-14!"
              >
                Retake
              </Button>
            </div>
            <Button size="xl" block onClick={send} disabled={sending} aria-busy={sending}>
              {sending ? 'Sending…' : 'Send'}
            </Button>
          </>
        ) : undefined
      }
    >
      <BigTitle className="shrink-0 short:gap-1">{take ? 'Sound good?' : 'Copy it as closely as you can'}</BigTitle>

      <Card
        tone="raised"
        className={cx(
          'flex shrink-0 flex-col items-center gap-3 short:gap-2 tiny:p-3',
          'transition-shadow duration-150',
          playing && 'ring-4 ring-inset ring-play',
        )}
      >
        {/* Always the reversed original: the forward one is the reveal. Accent only until the
            mic unlocks; after that the record button (and then Send) leads. */}
        <ClipButton
          source={sound}
          side="reversed"
          label={listened ? 'Listen again' : 'Listen'}
          playingLabel="Listening…"
          variant={listened ? 'secondary' : 'primary'}
          size={listened ? 'lg' : 'xl'}
          block
          disabled={recBusy || sending}
          onPlayStart={() => {
            setPlaying(true);
            setListened(true);
          }}
          onEnded={() => setPlaying(false)}
        />
      </Card>

      {stage}
    </Screen>
  );
}
