'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePlayback, type PlaybackEndReason } from '@/audio';
import { PlayButton } from '@/components/audio';
import { getCurrentTurn, getTurnClips, getTurnPeople, useGame, type Verdict } from '@/game';
import { BigTitle, Button, Card, Pill, Screen, cx } from '@/components/ui';
import { TurnHeader, useStopPlaybackOnUnmount } from '@/components/turn';

type Step = 1 | 2 | 3;

const STEPS: Array<{ n: Step; label: string }> = [
  { n: 1, label: 'Listen' },
  { n: 2, label: 'Guess' },
  { n: 3, label: 'Judge' },
];

const VERDICTS: Array<{ verdict: Verdict; emoji: string; label: string; className: string }> = [
  { verdict: 'correct', emoji: '✅', label: 'Nailed it', className: 'bg-success' },
  { verdict: 'close', emoji: '🤏', label: 'Close', className: 'bg-warn' },
  { verdict: 'miss', emoji: '❌', label: 'Nope', className: 'bg-danger' },
];

function StepDots({ step }: { step: Step }) {
  return (
    <ol className="flex gap-2" aria-label={`Step ${step} of 3`}>
      {STEPS.map(({ n, label }) => (
        <li key={n}>
          <Pill tone={n === step ? 'accent' : 'neutral'} className={cx(n < step && 'opacity-60')}>
            {n < step ? '✓' : n}. {label}
          </Pill>
        </li>
      ))}
    </ol>
  );
}

/**
 * Plays `buffer` on mount and calls `onFinished` when it ends naturally.
 * (PlayButton's `autoPlay` is once-per-ref, so StrictMode's dev remount would leave it
 * silent; this effect plays → stops → plays instead.)
 */
function AutoPlayer({ buffer, onFinished }: { buffer?: AudioBuffer; onFinished: () => void }) {
  const { play, toggle, isPlaying, progress } = usePlayback();
  const done = useRef(onFinished);
  useEffect(() => {
    done.current = onFinished;
  }, [onFinished]);

  const opts = useMemo(
    () => ({
      id: 'flipped',
      onEnded: (r: PlaybackEndReason) => {
        if (r === 'ended') done.current();
      },
    }),
    [],
  );

  useEffect(() => {
    if (!buffer) return;
    const h = play(buffer, opts);
    return () => h?.stop();
  }, [buffer, play, opts]);

  return (
    <Button
      size="xl"
      block
      disabled={!buffer}
      onClick={() => toggle(buffer, opts)}
      aria-label={isPlaying ? 'Stop' : 'Play again'}
      icon={<span>{isPlaying ? '⏹' : '▶'}</span>}
      className={cx('relative overflow-hidden', isPlaying && 'ring-4 ring-ink')}
    >
      <span className="relative">{isPlaying ? 'Playing…' : 'Play again'}</span>
      {isPlaying && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-2 origin-left bg-play-ink/35"
          style={{ transform: `scaleX(${progress})` }}
        />
      )}
    </Button>
  );
}

/**
 * Everyone watches (P6): flipped imitation auto-plays → B guesses aloud → reveal the
 * original → A judges. All four clips stay replayable on the judge step.
 */
export default function RevealScreen() {
  const { state, dispatch } = useGame();
  const turn = getCurrentTurn(state);
  const { recorder, imitator } = getTurnPeople(state);
  const clips = turn ? getTurnClips(state.gameId, turn.index) : {};
  // Nothing to auto-play (dev skip) → start at the guess step.
  const [step, setStep] = useState<Step>(clips.imitationReversed ? 1 : 2);
  const original = usePlayback();
  useStopPlaybackOnUnmount();

  if (!turn) return null;
  const a = recorder?.name || 'Recorder';
  const b = imitator?.name || 'Copycat';

  const reveal = () => {
    if (clips.original) original.play(clips.original, { id: 'original' });
    setStep(3);
  };

  let body;
  let actions;

  if (step === 1) {
    body = (
      <>
        <BigTitle size="hero">Here’s {b} flipped back…</BigTitle>
        <p className="text-lead text-muted">Everyone listen closely 👂</p>
        <AutoPlayer buffer={clips.imitationReversed} onFinished={() => setStep(2)} />
      </>
    );
    actions = (
      <Button variant="secondary" block onClick={() => setStep(2)}>
        Skip to the guess →
      </Button>
    );
  } else if (step === 2) {
    body = (
      <>
        <p aria-hidden="true" className="text-mega leading-none motion-safe:animate-pop-in">
          🤔
        </p>
        <BigTitle size="hero">{b}, what’s the phrase?</BigTitle>
        <p className="font-display text-title font-bold text-accent">Say it out loud!</p>
        <PlayButton
          buffer={clips.imitationReversed}
          label="Hear it flipped again"
          playingLabel="Playing…"
          block
        />
      </>
    );
    actions = (
      <Button size="xl" block onClick={reveal} icon={<span>🔊</span>}>
        Reveal the original
      </Button>
    );
  } else {
    body = (
      <>
        <Card
          tone="accent"
          className={cx(
            'flex flex-col gap-2 motion-safe:animate-pop-in',
            original.isPlaying && 'ring-4 ring-ink',
          )}
        >
          <p className="font-display text-body font-semibold uppercase tracking-widest opacity-70">
            {original.isPlaying ? '🔊 Playing the original…' : `${a} said`}
          </p>
          <p className="font-display text-title font-bold text-balance">
            {turn.promptText ? `“${turn.promptText}”` : `Did it match ${b}’s guess?`}
          </p>
        </Card>
        <BigTitle as="h2">
          {a}, how did {b} do?
        </BigTitle>
        <div className="grid grid-cols-2 gap-2" aria-label="Replay clips">
          <PlayButton buffer={clips.original} label="Original" playingLabel="Original" />
          <PlayButton buffer={clips.reversed} label="Backwards" playingLabel="Backwards" />
          <PlayButton buffer={clips.imitation} label={`${b}’s copy`} playingLabel={`${b}’s copy`} />
          <PlayButton buffer={clips.imitationReversed} label="Flipped" playingLabel="Flipped" />
        </div>
      </>
    );
    actions = (
      <div className="grid grid-cols-3 gap-3">
        {VERDICTS.map(({ verdict, emoji, label, className }) => (
          <button
            key={verdict}
            type="button"
            onClick={() => dispatch({ type: 'JUDGE', verdict })}
            className={cx(
              'flex min-h-28 flex-col items-center justify-center gap-1 rounded-button font-display font-bold text-on-color shadow-pop',
              'transition-transform duration-100 active:translate-y-0.5 active:shadow-pop-sm',
              className,
            )}
          >
            <span aria-hidden="true" className="text-title leading-none">
              {emoji}
            </span>
            <span className="text-lead leading-tight">{label}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <Screen top={<TurnHeader />} actions={actions}>
      <div key={step} className="flex flex-col gap-5">
        <StepDots step={step} />
        {body}
      </div>
    </Screen>
  );
}
