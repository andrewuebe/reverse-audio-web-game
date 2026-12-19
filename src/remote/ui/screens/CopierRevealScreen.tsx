'use client';

import { useState, type ReactNode } from 'react';
import { ArrowRightIcon, Pencil1Icon, QuestionMarkIcon, SpeakerLoudIcon } from '@radix-ui/react-icons';
import { usePlayback } from '@/audio';
import { PlayIcon } from '@/components/audio';
import { BigTitle, Button, Card, ICON_INLINE, Screen, Sheet, TextField, cx } from '@/components/ui';
import { seatStore, useRemoteDevice, useStoredGame, type UseRemoteGame } from '@/remote/client';
import { MAX_REMOTE_NAME_LENGTH, cleanName, type RoundView } from '@/remote/types';
import { useClip, useStopPlaybackOnUnmount } from '../hooks';
import { ClipButton, ClipGrid, RemoteHeader, SaveClipButton } from '../parts';
import { uiStore } from '../uiStore';

/** The engine's own cap on a stored guess (seatStore). */
const MAX_GUESS_LENGTH = 80;

type Step = 1 | 2 | 3;

export interface CopierRevealScreenProps {
  gameId: string;
  game: UseRemoteGame;
  round: RoundView;
  /** The sender of this round, or the default name. */
  friend: string;
  /** Reached by the tap that sent the copy: the flipped copy plays straight away (RV1). */
  autoPlay: boolean;
  /** This reveal was already finished on this device: open on the grid, play nothing. */
  startRevealed: boolean;
  /** SB4 banner, when a new sound arrived while this screen was open. */
  banner?: ReactNode;
  /** The player has started using this screen: hold it in place if the game moves on. */
  onEngage: () => void;
  /** SB1: the one primary action. */
  onSendBack: () => void;
}

/**
 * RV1, the copier's payoff: their copy flipped back, an optional typed guess (kept on this device
 * only, RV6), then what was really said and the four clips. No verdict, score or reaction (RV5).
 * Each step fits 360x600 without scrolling.
 */
export function CopierRevealScreen({
  gameId,
  game,
  round,
  friend,
  autoPlay,
  startRevealed,
  banner,
  onEngage,
  onSendBack,
}: CopierRevealScreenProps) {
  const device = useRemoteDevice();
  const stored = useStoredGame(gameId);
  const originalClip = useClip(game.loadClip, round.original);
  const attemptClip = useClip(game.loadClip, round.attempt);
  const original = usePlayback();
  const [step, setStep] = useState<Step>(startRevealed ? 3 : 1);
  const savedGuess = stored?.guesses?.[String(round.n)] ?? '';
  const [guess, setGuess] = useState(savedGuess);
  const [signing, setSigning] = useState(false);
  const [name, setName] = useState('');
  useStopPlaybackOnUnmount();

  const you = game.view?.you ?? null;
  const myName = (you !== null ? game.view?.names[you] : null) ?? device.name;
  // RV5: asked after the payoff, only of a player who has no name yet.
  const canSign = step === 3 && !myName;

  const reveal = (withGuess: boolean) => {
    onEngage();
    seatStore.setGuess(gameId, round.n, withGuess ? guess.trim() : '');
    if (!withGuess) setGuess('');
    uiStore.markRevealed(gameId, round.n);
    // The tap is the gesture: the original plays as the screen turns.
    if (originalClip.clip) original.play(originalClip.clip.buffer, { id: 'original' });
    setStep(3);
  };

  const sign = () => {
    const cleaned = cleanName(name);
    if (cleaned) seatStore.setName(cleaned);
    setSigning(false);
  };

  const phrase = round.promptText;
  const shownGuess = step === 3 ? savedGuess || guess.trim() : '';
  let body;
  let actions;

  if (step === 1) {
    body = (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center-safe gap-4 text-center short:gap-3">
        <BigTitle size="hero">Here’s you flipped back…</BigTitle>
        <p className="text-lead text-muted">
          Listen closely <SpeakerLoudIcon aria-hidden="true" className={cx(ICON_INLINE, 'text-secondary')} />
        </p>
        <ClipButton
          source={attemptClip}
          side="reversed"
          label={autoPlay ? 'Play again' : 'Play'}
          playingLabel="Playing…"
          variant="primary"
          size="xl"
          block
          autoPlay={autoPlay}
          className="mt-2 short:mt-1"
          onPlayStart={onEngage}
          onEnded={(reason) => {
            if (reason === 'ended') setStep(2);
          }}
        />
      </div>
    );
    actions = (
      <Button
        variant="secondary"
        block
        onClick={() => {
          onEngage();
          setStep(2);
        }}
      >
        Skip to the guess
        <ArrowRightIcon aria-hidden="true" className="size-6 shrink-0" />
      </Button>
    );
  } else if (step === 2) {
    body = (
      <div className="flex min-h-0 flex-1 flex-col justify-center-safe gap-4 short:gap-3">
        <BigTitle className="items-center text-center">
          <span aria-hidden="true" className="mr-2 inline-flex size-[1em] items-center justify-center rounded-full bg-secondary/15 align-[-0.12em] text-secondary">
            <QuestionMarkIcon className="size-[0.62em]" />
          </span>
          What did {friend} say?
        </BigTitle>
        <TextField
          label="Your guess"
          hideLabel
          placeholder="Type your guess"
          value={guess}
          maxLength={MAX_GUESS_LENGTH}
          autoComplete="off"
          autoCapitalize="sentences"
          enterKeyHint="done"
          onChange={(e) => setGuess(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') reveal(true);
          }}
        />
        <ClipButton source={attemptClip} side="reversed" label="Hear it flipped again" playingLabel="Playing…" block />
        <p className="text-center text-note text-muted">Your guess stays on this phone.</p>
      </div>
    );
    actions = (
      <>
        <Button size="xl" block onClick={() => reveal(true)} icon={<PlayIcon className="size-7 short:size-6" />}>
          Reveal
        </Button>
        <Button variant="ghost" size="md" block onClick={() => reveal(false)}>
          Skip
        </Button>
      </>
    );
  } else {
    const phraseSize = !phrase
      ? 'text-lead'
      : phrase.length <= 14
        ? 'text-hero tiny:text-title'
        : phrase.length <= 22
          ? 'text-title'
          : 'text-[1.625rem] leading-[1.15] tiny:text-lead';
    body = (
      <div className={cx('flex min-h-0 flex-1 flex-col gap-4 short:gap-3', !phrase && 'justify-center-safe')}>
        <Card
          tone="stage"
          className={cx(
            'flex min-h-0 flex-col items-center justify-center-safe gap-2 text-center tiny:gap-1 tiny:p-3',
            phrase ? 'flex-1' : 'shrink-0',
            'motion-safe:animate-[pop-in_220ms_ease-out_both] transition-shadow duration-150',
            original.isPlaying && 'shadow-pop ring-4! ring-inset ring-secondary',
          )}
        >
          <p
            aria-live="polite"
            className={cx(
              'max-w-full truncate font-display text-note font-semibold uppercase tracking-widest',
              original.isPlaying ? 'text-secondary' : 'text-muted',
            )}
          >
            {original.isPlaying ? (
              <>
                <SpeakerLoudIcon aria-hidden="true" className={ICON_INLINE} /> Playing the original…
              </>
            ) : (
              `${friend} said`
            )}
          </p>
          {phrase ? (
            <p className={cx('font-quote text-balance [overflow-wrap:anywhere]', phraseSize)}>“{phrase}”</p>
          ) : (
            <p className="font-display text-lead font-semibold text-balance">Their own words. Ask them what it was!</p>
          )}
          {shownGuess && (
            <p className="max-w-full text-body text-muted [overflow-wrap:anywhere]">You guessed “{shownGuess}”</p>
          )}
        </Card>
        <ClipGrid original={originalClip} attempt={attemptClip} copier="Your" />
      </div>
    );
    actions = (
      <>
        <SaveClipButton
          original={originalClip.clip}
          attempt={attemptClip.clip}
          senderName={friend}
          copierName={myName ?? undefined}
        />
        <Button
          size="xl"
          block
          onClick={() => {
            onEngage();
            onSendBack();
          }}
        >
          Send one back
          <ArrowRightIcon aria-hidden="true" className="size-7 shrink-0 short:size-6" />
        </Button>
      </>
    );
  }

  return (
    <Screen
      fit
      top={
        <RemoteHeader
          round={round.n}
          friend={friend}
          offline={game.error !== null}
          extra={
            canSign ? (
              <Button variant="ghost" size="md" onClick={() => setSigning(true)} icon={<Pencil1Icon className="size-5" />} className="px-3!">
                Sign it
              </Button>
            ) : undefined
          }
        />
      }
      actions={actions}
    >
      <div key={step} className="flex min-h-0 flex-1 flex-col gap-4 short:gap-3">
        {banner}
        {body}
      </div>
      <Sheet
        open={signing}
        onClose={() => setSigning(false)}
        title="Sign it"
        actions={
          <Button block onClick={sign} disabled={!cleanName(name)}>
            Save my name
          </Button>
        }
      >
        <TextField
          label={`So ${friend} knows who copied it`}
          placeholder="Your name"
          value={name}
          maxLength={MAX_REMOTE_NAME_LENGTH}
          autoComplete="given-name"
          enterKeyHint="done"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') sign();
          }}
        />
      </Sheet>
    </Screen>
  );
}
