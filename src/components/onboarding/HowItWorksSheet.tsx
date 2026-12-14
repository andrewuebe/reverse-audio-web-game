'use client';

import type { ReactNode } from 'react';
import type { GameFormat } from '@/game';
import { Button, Sheet, cx } from '@/components/ui';

export interface HowItWorksSheetProps {
  open: boolean;
  onClose: () => void;
  /** Which format's steps to show (H4). Defaults to Classic. */
  format?: GameFormat;
}

interface Step {
  emoji: string;
  title: string;
  body: string;
  tone: string;
}

/*
 * Copy is sized to fit without scrolling at 390x660 and 360x600 (spec 09):
 * step bodies stay on one line at 360px wide except the last (two lines).
 * Step 4's icon is secondary, never accent: "Got it!" is the sheet's one accent.
 */
const CLASSIC_STEPS: Step[] = [
  { emoji: '🎙️', title: 'Record', body: 'Say something silly.', tone: 'bg-rec text-rec-ink' },
  { emoji: '📱', title: 'Pass', body: 'Hand it over. No peeking!', tone: 'bg-team-b text-on-color' },
  { emoji: '🦜', title: 'Imitate', body: 'Copy the backwards clip.', tone: 'bg-team-a text-on-color' },
  {
    emoji: '🔄',
    title: 'Reveal',
    body: 'Your copy gets flipped. Guess what it said!',
    tone: 'bg-secondary text-secondary-ink',
  },
];

/* Chain copy: UX-SPEC "How Chain works". */
const CHAIN_STEPS: Step[] = [
  { emoji: '🎙️', title: 'Start', body: 'Player 1 secretly says something silly.', tone: 'bg-rec text-rec-ink' },
  { emoji: '🔄', title: 'Copy', body: 'Player 2 hears it backwards and copies the sound.', tone: 'bg-team-a text-on-color' },
  { emoji: '📱', title: 'Pass it on', body: 'Everyone after copies the player before them.', tone: 'bg-team-b text-on-color' },
  {
    emoji: '🎉',
    title: 'Reveal',
    body: 'Hear where it started and where it ended up.',
    tone: 'bg-secondary text-secondary-ink',
  },
];

const CONTENT: Record<GameFormat, { title: string; steps: Step[]; note: ReactNode }> = {
  classic: {
    title: 'How Classic works',
    steps: CLASSIC_STEPS,
    note: (
      <>
        Recorder judges: <strong>spot on</strong> = 2&nbsp;pts, <strong>close</strong> = 1. Solo: spot on earns
        the recorder +1.
      </>
    ),
  },
  chain: {
    title: 'How Chain works',
    steps: CHAIN_STEPS,
    note: <>3 to 8 players. Only the listener should hear each clip.</>,
  },
};

/** Illustrated 4-step loop for the selected format (P10: stands in for a demo round). */
export function HowItWorksSheet({ open, onClose, format = 'classic' }: HowItWorksSheetProps) {
  const { title, steps, note } = CONTENT[format];
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      actions={
        <Button block onClick={onClose}>
          Got it!
        </Button>
      }
    >
      <ol className="flex flex-col gap-3 tiny:gap-2">
        {steps.map((step, i) => (
          <li key={step.title} className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className={cx(
                'mt-0.5 flex size-12 shrink-0 items-center justify-center rounded-2xl text-[1.625rem] leading-none shadow-pop-sm short:size-11 short:text-[1.5rem]',
                i % 2 === 0 ? '-rotate-3' : 'rotate-3',
                step.tone,
              )}
            >
              {step.emoji}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="font-display text-lead font-bold">
                {i + 1}. {step.title}
              </span>
              <span className="text-body text-muted">{step.body}</span>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 rounded-card bg-surface-2 px-4 py-3 text-body text-ink short:mt-3">{note}</p>
    </Sheet>
  );
}
