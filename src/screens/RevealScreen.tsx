'use client';

import { useState } from 'react';
import { ArrowRightIcon, CheckIcon, QuestionMarkIcon, SpeakerLoudIcon } from '@radix-ui/react-icons';
import { usePlayback } from '@/audio';
import { PlayButton, PlayIcon } from '@/components/audio';
import { getCurrentTurn, getTurnClips, getTurnPeople, useGame, type Verdict } from '@/game';
import { BigTitle, Button, Card, ICON_INLINE, Pill, Screen, cx } from '@/components/ui';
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
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-10 short:size-9"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={GLYPH_PATHS[verdict]} />
    </svg>
  );
}

// Verdict buttons are solid *-fill stickers with navy labels (spec 16: they are this state's actions).
const VERDICTS: Array<{ verdict: Verdict; label: string; className: string }> = [
  { verdict: 'correct', label: 'Nailed it', className: 'bg-success-fill' },
  { verdict: 'close', label: 'Close', className: 'bg-warn-fill' },
  { verdict: 'miss', label: 'Nope', className: 'bg-danger-fill' },
];

// Replay grid buttons: tighter padding so the hue disc + "Backwards" stay on one line in a 156px cell.
const REPLAY_BUTTON = 'min-h-14! tiny:min-h-12! px-2! gap-1.5!';

function StepDots({ step }: { step: Step }) {
  return (
    <ol className="flex shrink-0 gap-2" aria-label={`Step ${step} of 3`}>
      {STEPS.map(({ n, label }) => (
        <li key={n} aria-current={n === step ? 'step' : undefined}>
          <Pill tone={n === step ? 'secondary' : 'neutral'} className={cx(n < step && 'opacity-70')}>
            {n < step ? (
              <>
                <CheckIcon aria-hidden="true" className="size-[1em] shrink-0" />
                {label}
              </>
            ) : (
              `${n}. ${label}`
            )}
          </Pill>
        </li>
      ))}
    </ol>
  );
}

/**
 * Everyone watches (P6): flipped imitation auto-plays → B guesses aloud → reveal the
 * original → A judges. All four clips stay replayable on the judge step.
 * Every step fits 360x600 without scrolling (spec 09).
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
  // Phrase size steps down with length so the original card stays at two lines.
  const phrase = turn.promptText;
  const phraseSize = !phrase
    ? 'text-[1.625rem] leading-[1.15] tiny:text-lead'
    : phrase.length <= 14
      ? 'text-hero tiny:text-title'
      : phrase.length <= 22
        ? 'text-title'
        : 'text-[1.625rem] leading-[1.15] tiny:text-lead';

  const reveal = () => {
    if (clips.original) original.play(clips.original, { id: 'original' });
    setStep(3);
  };

  let body;
  let actions;

  if (step === 1) {
    body = (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center-safe gap-4 text-center short:gap-3">
        <BigTitle size={heroSize}>Here’s {bName} flipped back…</BigTitle>
        <p className="text-lead text-muted">
          Everyone listen closely <SpeakerLoudIcon aria-hidden="true" className={cx(ICON_INLINE, 'text-secondary')} />
        </p>
        <PlayButton
          buffer={clips.imitationReversed}
          label="Play again"
          playingLabel="Playing…"
          variant="primary"
          size="xl"
          block
          autoPlay
          className="mt-2 short:mt-1"
          onEnded={(r) => {
            if (r === 'ended') setStep(2);
          }}
        />
      </div>
    );
    actions = (
      <Button variant="secondary" block onClick={() => setStep(2)}>
        Skip to the guess
        <ArrowRightIcon aria-hidden="true" className="size-6 shrink-0" />
      </Button>
    );
  } else if (step === 2) {
    body = (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center-safe gap-4 text-center short:gap-3">
        <p
          aria-hidden="true"
          className="flex text-mega leading-none short:text-[3.5rem] tiny:text-5xl motion-safe:animate-pop-in"
        >
          {/* A lavender disc exactly one line (1em) tall, so the step is the height it was. */}
          <span className="flex size-[1em] items-center justify-center rounded-full bg-secondary/15 text-secondary">
            <QuestionMarkIcon className="size-[0.62em]" />
          </span>
        </p>
        <BigTitle size={heroSize}>{bName}, what’s the phrase?</BigTitle>
        <p className="font-brand text-title tracking-normal pr-[0.08em] text-secondary">Say it out loud!</p>
        <PlayButton
          buffer={clips.imitationReversed}
          label="Hear it flipped again"
          playingLabel="Playing…"
          block
          className="mt-2 short:mt-1"
        />
      </div>
    );
    actions = (
      <Button size="xl" block onClick={reveal} icon={<PlayIcon className="size-7 short:size-6" />}>
        Reveal the original
      </Button>
    );
  } else {
    body = (
      // With a known phrase the stage card absorbs the spare height and shows it big. Without one
      // (the recorder made up their own) the app can't show it: a compact note asks them to say
      // it, and the group is centred so the question below stays the headline.
      <div className={cx('flex min-h-0 flex-1 flex-col gap-4 short:gap-3', !phrase && 'justify-center-safe')}>
        <Card
          tone="stage"
          className={cx(
            'flex min-h-0 flex-col items-center justify-center-safe gap-2 text-center tiny:gap-1 tiny:p-3',
            phrase ? 'flex-1' : 'shrink-0',
            'motion-safe:animate-[pop-in_220ms_ease-out_both] transition-shadow duration-150',
            // ring-4! + shadow-pop: the ring and the sticker extrusion share box-shadow; this keeps both.
            original.isPlaying && 'shadow-pop ring-4! ring-inset ring-secondary',
          )}
        >
          <p
            aria-live="polite"
            className={cx(
              'font-display text-note font-semibold uppercase tracking-widest',
              original.isPlaying ? 'text-secondary' : 'text-muted',
            )}
          >
            {original.isPlaying ? (
              <>
                <SpeakerLoudIcon aria-hidden="true" className={ICON_INLINE} /> Playing the original…
              </>
            ) : phrase ? (
              `${a} said`
            ) : (
              'The secret phrase'
            )}
          </p>
          {phrase ? (
            <p className={cx('font-quote text-balance [overflow-wrap:anywhere]', phraseSize)}>
              “{phrase}”
            </p>
          ) : (
            <p className="font-display text-lead font-semibold text-balance [overflow-wrap:anywhere]">
              {a}, tell everyone what you said
            </p>
          )}
        </Card>
        {/* The screen's instruction: title-size on tall screens, never below lead, two lines max. */}
        <h2
          className={cx(
            'shrink-0 font-display leading-[1.12] font-bold tracking-tight text-balance [overflow-wrap:anywhere]',
            // Two long names would need three lines at title size; hold them at 28px.
            a.length + b.length > 18 ? 'text-[1.75rem]' : 'text-title short:text-[1.75rem]',
            'tiny:text-[1.375rem]',
          )}
        >
          {a}, how did {b} do?
        </h2>
        <div className="grid shrink-0 grid-cols-2 gap-2" role="group" aria-label="Replay clips">
          <PlayButton buffer={clips.original} label="Original" playingLabel="Original" hue="original" size="md" className={REPLAY_BUTTON} />
          <PlayButton buffer={clips.reversed} label="Backwards" playingLabel="Backwards" hue="backwards" size="md" className={REPLAY_BUTTON} />
          <PlayButton
            buffer={clips.imitation}
            label="Copy"
            playingLabel="Copy"
            srLabel={`${b}’s copy`}
            hue="copy"
            size="md"
            className={REPLAY_BUTTON}
          />
          <PlayButton
            buffer={clips.imitationReversed}
            label="Flipped"
            playingLabel="Flipped"
            srLabel={`${b}’s copy, flipped back`}
            hue="flipped"
            size="md"
            className={REPLAY_BUTTON}
          />
        </div>
      </div>
    );
    actions = (
      <div className="grid grid-cols-3 gap-2" role="group" aria-label={`${a}, judge the guess`}>
        {VERDICTS.map(({ verdict, label, className }) => (
          <button
            key={verdict}
            type="button"
            onClick={() => dispatch({ type: 'JUDGE', verdict })}
            className={cx(
              'flex min-h-24 flex-col items-center justify-center gap-1 rounded-button font-display font-bold text-on-color sticker short:min-h-22',
              'transition-[transform,box-shadow] duration-100 active:translate-y-0.5 active:shadow-pop-sm',
              className,
            )}
          >
            <VerdictGlyph verdict={verdict} />
            <span className="whitespace-nowrap text-lead leading-tight">{label}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <Screen fit top={<TurnHeader />} actions={actions}>
      <div key={step} className="flex min-h-0 flex-1 flex-col gap-5 short:gap-3">
        <StepDots step={step} />
        {body}
      </div>
    </Screen>
  );
}
