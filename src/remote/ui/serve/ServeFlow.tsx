'use client';

import { useEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import {
  ArrowLeftIcon,
  Cross2Icon,
  ExclamationTriangleIcon,
  LockClosedIcon,
  MagicWandIcon,
  PaperPlaneIcon,
  ShuffleIcon,
  StarFilledIcon,
} from '@radix-ui/react-icons';
import {
  getMicPermission,
  isIOS,
  isMicFailure,
  stopAllPlayback,
  unlockAudio,
  useRecorder,
  type MicPermission,
} from '@/audio';
import { getRandomPhrase } from '@/content/phrases';
import { PlayButton, SpinnerIcon } from '@/components/audio';
import { RecordStage } from '@/components/turn/RecordStage';
import { TakeActions, TakeCard } from '@/components/turn/TakeReview';
import { BigTitle, Button, Card, ICON_INLINE, Screen, TextField, cx } from '@/components/ui';
import {
  isAmbiguousFailure,
  remoteApi,
  seatStore,
  startRemoteGame,
  useRemoteDevice,
  type UseRemoteGame,
} from '@/remote/client';
import { UPLOAD_NOTICE } from '@/remote/privacyCopy';
import { MAX_REMOTE_NAME_LENGTH, cleanName } from '@/remote/types';
import { friendLabel, recordingProblem, sendProblem, serveCopy, servedFirstLine, type SendProblem } from './copy';
import { clearKeptTake, keepTake, peekKeptTake, type KeptTake } from './keptTake';
import { MicBlocked, type MicBlockReason } from './MicBlocked';

export type ServeFlowProps =
  | { kind: 'new'; onDone(gameId: string): void; onCancel(): void }
  | { kind: 'reply' | 'another'; gameId: string; game: UseRemoteGame; onDone(): void; onCancel(): void };

type Stage = 'record' | 'send' | 'served-first';

/**
 * The sender's side of Back & Forth: record a phrase (PRD SV1), confirm and upload it (SV2, SV3),
 * then hand back to the caller, which shows the waiting screen.
 *
 * `new` starts a game. `reply` is the copier sending one back (SB1) and `another` is the stall
 * rescue (SB2); they differ only in copy. If the other player's sound is accepted first (SB3),
 * the take is kept in memory for this game and offered by the next ServeFlow.
 *
 * Nothing here asks for the microphone on load: the browser prompt comes from the first hold of
 * the record button (the mic is only warmed up ahead of time when it is already allowed).
 */
export function ServeFlow(props: ServeFlowProps): JSX.Element {
  const game = props.kind === 'new' ? null : props.game;
  const gameId = props.kind === 'new' ? null : props.gameId;
  const view = game?.view ?? null;
  const friendName = game?.friendName ?? null;
  const copy = serveCopy(props.kind, friendName);
  const device = useRemoteDevice();

  const rec = useRecorder({ maxSeconds: 5, autoPrepare: false });
  const { prepare, release, reset } = rec;

  const [stage, setStage] = useState<Stage>('record');
  const [permission, setPermission] = useState<MicPermission | null>(null);
  const [micSeen, setMicSeen] = useState(false);
  const [silentDenied, setSilentDenied] = useState(false);
  const [kept] = useState<KeptTake | null>(() => (gameId ? peekKeptTake(gameId) : null));
  const [adopted, setAdopted] = useState<KeptTake | null>(null);
  const [idea, setIdea] = useState<string | null>(null);
  const [seenIdeas, setSeenIdeas] = useState<string[]>([]);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<SendProblem | null>(null);
  const sendingRef = useRef(false);
  /** A create whose answer was lost: the same id is sent again, but only with the same take. */
  const retryRef = useRef<{ gameId: string; buffer: AudioBuffer } | null>(null);
  const reportedRef = useRef(false);

  // The mic has answered once it is ready or recording; from then on the primer line is not needed.
  if (!micSeen && (rec.status === 'ready' || rec.status === 'recording')) setMicSeen(true);

  useEffect(() => () => stopAllPlayback(), []);

  // Learn the permission without prompting. Only when it is already granted is the mic warmed
  // up early (not on iOS, where the recorder takes the mic per take).
  useEffect(() => {
    let cancelled = false;
    void getMicPermission().then((p) => {
      if (cancelled) return;
      setPermission(p);
      if (p === 'granted' && !isIOS()) void prepare();
    });
    return () => {
      cancelled = true;
    };
  }, [prepare]);

  const micFailure: MicBlockReason | null = isMicFailure(rec.error) ? (rec.error as MicBlockReason) : null;

  useEffect(() => {
    if (!micFailure) return;
    if (!reportedRef.current) {
      reportedRef.current = true;
      void remoteApi.recordEvent('mic_blocked').catch(() => undefined);
    }
    if (micFailure !== 'denied') return;
    let cancelled = false;
    // PRD CO5: refused while the permission still reads `prompt` means no prompt was shown.
    void getMicPermission().then((p) => {
      if (!cancelled) setSilentDenied(p === 'prompt');
    });
    return () => {
      cancelled = true;
    };
  }, [micFailure]);

  const recorded = rec.result?.ok ? rec.result : null;
  const take: KeptTake | null =
    adopted ??
    (recorded
      ? {
          buffer: recorded.buffer,
          reversed: recorded.reversed,
          durationSec: recorded.durationSec,
          // Only a phrase that came from the idea button is sent with the sound.
          promptText: idea ?? undefined,
        }
      : null);
  const shownIdea = adopted ? adopted.promptText ?? null : idea;
  const recording = rec.status === 'recording' || rec.status === 'processing';

  // SB3/SB4: the other player's sound arrived while this one was being made. The screen stays;
  // a banner says so, and Send keeps the take instead of uploading it.
  const newest = view ? view.rounds.find((round) => round.n === view.round) : undefined;
  const preempted =
    view !== null && view.you !== null && view.phase === 'copy' && newest !== undefined && newest.sender !== view.you;

  const defaultName = (view && view.you !== null ? view.names[view.you] : null) ?? device.name ?? '';
  const name = nameDraft ?? defaultName;

  const finish = (newGameId: string) => {
    if (props.kind === 'new') props.onDone(newGameId);
    else props.onDone();
  };

  /** Hold on to the take for this game's next serve and go to the other player's sound. */
  const keepAndLeave = () => {
    stopAllPlayback();
    release();
    if (take && gameId) keepTake(gameId, take);
    if (props.kind !== 'new') props.onDone();
  };

  const servedFirst = () => {
    stopAllPlayback();
    if (take && gameId) keepTake(gameId, take);
    setFailure(null);
    setStage('served-first');
  };

  const newIdea = () => {
    const text = getRandomPhrase(seenIdeas.slice(-20));
    setSeenIdeas((seen) => [...seen, text]);
    setIdea(text);
  };

  const retake = () => {
    stopAllPlayback();
    setAdopted(null);
    setFailure(null);
    reset();
  };

  const lockIn = () => {
    if (!take) return;
    stopAllPlayback();
    release(); // the mic is not needed on the send screen
    setFailure(null);
    setStage('send');
  };

  const retryMic = () => {
    void unlockAudio(); // inside the tap (iOS)
    void prepare();
  };

  const send = async () => {
    if (!take || sendingRef.current) return;
    stopAllPlayback();
    if (preempted) {
      servedFirst();
      return;
    }
    sendingRef.current = true;
    setSending(true);
    setFailure(null);

    const cleaned = cleanName(name);
    const input = { buffer: take.buffer, reversed: take.reversed, name: cleaned, promptText: take.promptText };
    let result;
    if (props.kind === 'new') {
      const retry = retryRef.current;
      const started = await startRemoteGame({
        ...input,
        gameId: retry && retry.buffer === take.buffer ? retry.gameId : undefined,
      });
      // Keep the id only while it is unknown whether the server made the game.
      const unknown =
        !started.ok && started.error !== 'busy' && started.error !== 'not-ready' && isAmbiguousFailure(started.error);
      retryRef.current = unknown ? { gameId: started.gameId, buffer: take.buffer } : null;
      result = started;
    } else {
      result = await props.game.sendOriginal(input);
    }

    if (result.ok) {
      seatStore.setNoticeSeen();
      // An emptied name field means "forget my name" on this device.
      if (!cleaned && nameDraft !== null) seatStore.setName('');
      if (gameId) clearKeptTake(gameId);
      finish(result.view.id);
      return; // stay in the sending state until the caller swaps the screen
    }

    sendingRef.current = false;
    setSending(false);
    if (props.kind !== 'new' && result.error === 'served-first') {
      servedFirst();
      return;
    }
    setFailure(sendProblem(result.error, props.kind));
  };

  if (stage === 'served-first') {
    return (
      <Screen
        fit
        center
        bodyClassName="items-center text-center"
        actions={
          <Button size="xl" block onClick={keepAndLeave}>
            Continue
          </Button>
        }
      >
        <div className="flex w-full max-w-md flex-col items-center gap-4 short:gap-3">
          <BigTitle>{friendLabel(friendName, true)} just sent one</BigTitle>
          <p className="text-lead text-muted text-balance" role="status">
            Copy theirs first. Your recording is kept for your next turn, as long as this page stays open.
          </p>
        </div>
      </Screen>
    );
  }

  const banner = preempted ? (
    <div
      role="status"
      className="flex items-center gap-3 rounded-button border-2 border-secondary bg-secondary/15 py-2 pr-2 pl-4 text-left"
    >
      <p className="min-w-0 flex-1 text-body font-semibold text-balance">{servedFirstLine(friendName)}</p>
      <Button variant="secondary" size="md" onClick={keepAndLeave} disabled={recording || sending} className="shrink-0 px-3">
        Go
      </Button>
    </div>
  ) : null;

  if (stage === 'send' && take) {
    const primary =
      failure?.action === 'retake'
        ? { label: 'Record again', run: () => (retake(), setStage('record')) }
        : failure?.action === 'leave'
          ? { label: 'Back to the game', run: keepAndLeave }
          : { label: failure ? 'Try again' : 'Send', run: () => void send() };

    return (
      <Screen
        fit
        top={<BackButton onClick={() => setStage('record')} disabled={sending} />}
        bodyClassName="gap-4 short:gap-3"
        actions={
          <>
            {failure && (
              <p role="alert" className="text-center text-body font-semibold text-warn text-balance">
                <ExclamationTriangleIcon aria-hidden="true" className={ICON_INLINE} /> {failure.text}
              </p>
            )}
            <Button
              size="xl"
              block
              onClick={primary.run}
              disabled={sending}
              aria-busy={sending}
              icon={
                sending ? (
                  <SpinnerIcon className="size-7 short:size-6 motion-safe:animate-spin" />
                ) : failure ? undefined : (
                  <PaperPlaneIcon className="size-7 short:size-6" />
                )
              }
            >
              {sending ? 'Sending…' : primary.label}
            </Button>
            <p aria-live="polite" className="sr-only">
              {sending ? 'Sending your sound' : ''}
            </p>
          </>
        }
      >
        <div className="flex shrink-0 flex-col gap-2">
          <BigTitle>{copy.sendTitle}</BigTitle>
          {banner ?? <p className="text-body text-muted text-balance tiny:hidden">{copy.sendHint}</p>}
        </div>

        <TextField
          label="From (optional)"
          placeholder="Your name"
          value={name}
          onChange={(e) => setNameDraft(e.target.value)}
          maxLength={MAX_REMOTE_NAME_LENGTH}
          autoComplete="nickname"
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          disabled={sending}
          className="shrink-0"
        />

        <PlayButton
          buffer={take.reversed}
          label="Hear what they’ll get"
          hue="backwards"
          block
          disabled={sending}
          className="shrink-0"
        />

        {!device.noticeSeen && (
          <p className="shrink-0 rounded-card border-2 border-line bg-surface-2 p-4 text-note text-muted short:p-3">
            {UPLOAD_NOTICE}{' '}
            {/* A new tab: leaving this page would lose the recording. */}
            <a href="/privacy" target="_blank" rel="noopener" className="font-bold text-ink underline underline-offset-4">
              Privacy
            </a>
          </p>
        )}
      </Screen>
    );
  }

  if (micFailure && !take) {
    return (
      <MicBlocked
        reason={micFailure}
        silent={silentDenied}
        asking={rec.status === 'preparing'}
        onRetry={retryMic}
        onBack={props.onCancel}
      />
    );
  }

  const offerKept = kept !== null && !take && !shownIdea;
  const hint = permission === 'prompt' && !micSeen ? 'Hold and talk. Tap Allow if asked.' : 'Hold, talk, let go';

  return (
    <Screen
      fit
      top={<BackButton onClick={props.onCancel} disabled={recording} />}
      bodyClassName="gap-5 short:gap-3"
      actions={
        take ? (
          <TakeActions
            buffer={take.buffer}
            playLabel="Play back"
            confirmLabel="Lock it in"
            confirmIcon={<LockClosedIcon aria-hidden="true" className="size-7 shrink-0 short:size-6" />}
            onRetake={retake}
            onConfirm={lockIn}
          />
        ) : undefined
      }
    >
      <div className="flex shrink-0 flex-col gap-3 short:gap-2">
        <BigTitle kicker={<span className="tiny:hidden">{copy.kicker}</span>} className="short:gap-1">
          Record a secret phrase
        </BigTitle>
        {banner ??
          (!shownIdea && !take && !offerKept && <p className="text-body text-muted text-balance">{copy.recordHint}</p>)}
      </div>

      {shownIdea ? (
        <Card tone="raised" className="flex shrink-0 flex-col gap-1 tiny:p-3 motion-safe:animate-[pop-in_220ms_ease-out_both]">
          {take ? (
            <p className="font-quote text-lead text-balance">
              <span className="sr-only">Say this: </span>“{shownIdea}”
            </p>
          ) : (
            <>
              <div className="-my-2 -mr-1 flex items-center gap-1">
                <p className="mr-auto font-display text-note font-semibold uppercase tracking-widest text-secondary">
                  Say this
                </p>
                <IconButton label="Another idea" disabled={recording} onClick={newIdea}>
                  <ShuffleIcon className="size-5" />
                </IconButton>
                <IconButton label="Clear idea" disabled={recording} onClick={() => setIdea(null)}>
                  <Cross2Icon className="size-5" />
                </IconButton>
              </div>
              <p className="line-clamp-3 font-quote text-lead text-balance">“{shownIdea}”</p>
            </>
          )}
        </Card>
      ) : (
        !take && (
          <Button
            variant="secondary"
            block
            disabled={recording}
            onClick={newIdea}
            icon={<MagicWandIcon className="size-6" />}
            className="shrink-0"
          >
            Give me an idea
          </Button>
        )
      )}

      {offerKept && (
        <Button
          variant="secondary"
          size="md"
          block
          disabled={recording}
          onClick={() => {
            stopAllPlayback();
            setAdopted(kept);
          }}
          className="shrink-0"
        >
          Use the one you recorded
        </Button>
      )}

      {take ? (
        <div className="flex min-h-0 flex-1 flex-col justify-center-safe">
          <TakeCard
            buffer={take.buffer}
            durationSec={take.durationSec}
            title={
              <>
                Got it! <StarFilledIcon aria-hidden="true" className={cx(ICON_INLINE, 'text-success')} />
              </>
            }
            className="tiny:p-3"
          />
        </div>
      ) : (
        <RecordStage rec={rec} problem={recordingProblem(rec.error)} hint={hint} className="min-h-0 flex-1" />
      )}
    </Screen>
  );
}

function BackButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <Button variant="ghost" size="md" onClick={onClick} disabled={disabled} className="-ml-3 px-3 text-lead">
      <ArrowLeftIcon aria-hidden="true" className="size-[1em] shrink-0" /> Back
    </Button>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-12 min-h-12 min-w-12 shrink-0 items-center justify-center rounded-full bg-surface font-display text-lead text-ink transition-transform duration-100 active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-40"
    >
      <span aria-hidden="true" className="flex">
        {children}
      </span>
    </button>
  );
}
