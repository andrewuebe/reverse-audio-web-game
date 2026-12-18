'use client';

import type { ReactNode } from 'react';
import { CopyIcon, MobileIcon, StarFilledIcon, UpdateIcon } from '@radix-ui/react-icons';
import type { GameFormat } from '@/game';
import { MicIcon } from '@/components/audio';
import { Button, Sheet, cx } from '@/components/ui';

export interface HowItWorksSheetProps {
  open: boolean;
  onClose: () => void;
  /** Which format's steps to show (H4). Defaults to Classic. */
  format?: GameFormat;
}

interface Step {
  icon: ReactNode;
  title: string;
  body: string;
  tone: string;
}

/*
 * Copy is sized to fit without scrolling at 390x660 and 360x600 (spec 09):
 * step bodies stay on one line at 360px wide except the last (two lines).
 * Step icons are paper discs (step 4 a lavender tint): "Got it!" is the sheet's one accent (spec 16).
 */
// Icons are 1em of the disc's type size (26px, 24px on short viewports).
const ICON = 'size-[1em]';
const PAPER = 'bg-surface text-ink';
const LAVENDER = 'bg-secondary/15 text-secondary';

const CLASSIC_STEPS: Step[] = [
  { icon: <MicIcon className={ICON} />, title: 'Record', body: 'Say something silly.', tone: PAPER },
  { icon: <MobileIcon className={ICON} />, title: 'Pass', body: 'Hand it over. No peeking!', tone: PAPER },
  { icon: <CopyIcon className={ICON} />, title: 'Imitate', body: 'Copy the backwards clip.', tone: PAPER },
  {
    icon: <UpdateIcon className={ICON} />,
    title: 'Reveal',
    body: 'Your copy gets flipped. Guess what it said!',
    tone: LAVENDER,
  },
];

/* Chain copy: UX-SPEC "How Chain works". */
const CHAIN_STEPS: Step[] = [
  { icon: <MicIcon className={ICON} />, title: 'Start', body: 'Player 1 secretly says something silly.', tone: PAPER },
  { icon: <UpdateIcon className={ICON} />, title: 'Copy', body: 'Player 2 hears it backwards and copies the sound.', tone: PAPER },
  { icon: <MobileIcon className={ICON} />, title: 'Pass it on', body: 'Everyone after copies the player before them.', tone: PAPER },
  {
    icon: <StarFilledIcon className={ICON} />,
    title: 'Reveal',
    body: 'Hear where it started and where it ended up.',
    tone: LAVENDER,
  },
];

/*
 * Chain step bodies wrap to two lines at 360-390px, so on short viewports the Chain sheet
 * tightens gaps and line height to fit unscrolled at 390x660 and 360x600 (QA spec 15).
 * Classic keeps its original classes (`compact` undefined).
 */
const COMPACT = {
  list: 'short:gap-2',
  body: 'short:leading-snug tiny:leading-tight',
  note: 'short:py-1.5 short:leading-snug tiny:mt-2', // 2px less than before: the note card now has a 2px border
};

const CONTENT: Record<GameFormat, { title: string; steps: Step[]; note: ReactNode; compact?: typeof COMPACT }> = {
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
    compact: COMPACT,
  },
};

/** Illustrated 4-step loop for the selected format (P10: stands in for a demo round). */
export function HowItWorksSheet({ open, onClose, format = 'classic' }: HowItWorksSheetProps) {
  const { title, steps, note, compact } = CONTENT[format];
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
      <ol className={cx('flex flex-col gap-3 tiny:gap-2', compact?.list)}>
        {steps.map((step, i) => (
          <li key={step.title} className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className={cx(
                'mt-0.5 flex size-12 shrink-0 items-center justify-center rounded-full text-[1.625rem] leading-none short:size-11 short:text-[1.5rem]',
                i % 2 === 0 ? '-rotate-3' : 'rotate-3',
                step.tone,
              )}
            >
              {step.icon}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="font-display text-lead font-bold">
                {i + 1}. {step.title}
              </span>
              <span className={cx('text-body text-muted', compact?.body)}>{step.body}</span>
            </div>
          </li>
        ))}
      </ol>
      <p className={cx('mt-4 rounded-card border-2 border-line bg-surface-2 px-4 py-2.5 text-body text-ink short:mt-3', compact?.note)}>{note}</p>
    </Sheet>
  );
}
