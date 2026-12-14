'use client';

import { useState } from 'react';
import { usePlayback } from '@/audio';
import { PlayButton, PlayIcon } from '@/components/audio';
import { getCurrentTurn, getTurnClips, getTurnPeople, useGame, type Verdict } from '@/game';
import { BigTitle, Button, Card, Pill, Screen, cx } from '@/components/ui';
import { TurnHeader, useStopPlaybackOnUnmount } from '@/components/turn';

type Step = 1 | 2 | 3;

const STEPS: Array<{ n: Step; label: string }> = [
  { n: 1, label: 'Listen' },
  { n: 2, label: 'Guess' },
  { n: 3, label: 'Judge' },
];

// Glyphs are dark strokes (currentColor = on-color): colour emoji vanished on their same-colour fills.
const GLYPH_PATHS: Record<Verdict, string> = {
  correct: 'M5 12.5l4.5 4.5L19 7',
  close: 'M4 14c2.5-4 5.5-4 8 0s5.5 4 8 0',
  miss: 'M6 6l12 12M18 6L6 18',
};

function VerdictGlyph({ verdict }: { verdict: Verdict }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-10" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      <path d={GLYPH_PATHS[verdict]} />
    </svg>
  );
}

const VERDICTS: Array<{ verdict: Verdict; label: string; className: string }> = [
  { verdict: 'correct', label: 'Nailed it', className: 'bg-success' },
  { verdict: 'close', label: 'Close', className: 'bg-warn' },
  { verdict: 'miss', label: 'Nope', className: 'bg-danger' },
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
  // Short names stay on one line at hero size; long ones drop to title size so they can wrap.
  const shortName = b.length <= 9;
  const heroSize = shortName ? 'hero' : 'title';
  const bName = shortName ? <span className="whitespace-nowrap">{b}</span> : b;

  const reveal = () => {
    if (clips.original) original.play(clips.original, { id: 'original' });
    setStep(3);
  };

  let body;
  let actions;

  if (step === 1) {
    body = (
      <>
        <BigTitle size={heroSize}>Here’s {bName} flipped back…</BigTitle>
        <p className="text-lead text-muted">Everyone listen closely 👂</p>
        <PlayButton
          buffer={clips.imitationReversed}
          label="Play again"
          playingLabel="Playing…"
          variant="primary"
          size="xl"
          block
          autoPlay
          onEnded={(r) => {
            if (r === 'ended') setStep(2);
          }}
        />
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
        <BigTitle size={heroSize}>{bName}, what’s the phrase?</BigTitle>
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
      <Button size="xl" block onClick={reveal} icon={<PlayIcon className="size-7" />}>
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
        {VERDICTS.map(({ verdict, label, className }) => (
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
            <VerdictGlyph verdict={verdict} />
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
