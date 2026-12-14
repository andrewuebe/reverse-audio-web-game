'use client';

import { Button, Sheet, cx } from '@/components/ui';

export interface HowItWorksSheetProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    emoji: '🎙️',
    title: 'Record',
    body: 'Say something silly. Backtalk flips it backwards.',
    tone: 'bg-rec text-rec-ink',
  },
  {
    emoji: '📱',
    title: 'Pass',
    body: 'Hand the phone to the next player. No peeking at the words!',
    tone: 'bg-team-b text-on-color',
  },
  {
    emoji: '🦜',
    title: 'Imitate',
    body: 'Listen to the backwards gibberish (3 listens) and copy it as best you can.',
    tone: 'bg-team-a text-on-color',
  },
  {
    emoji: '🔄',
    title: 'Reveal',
    body: 'Your copy gets flipped. Guess the phrase out loud, then hear the original.',
    tone: 'bg-accent text-accent-ink',
  },
] as const;

/** Illustrated 4-step loop (P10: stands in for a demo round). */
export function HowItWorksSheet({ open, onClose }: HowItWorksSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="How it works"
      actions={
        <Button block onClick={onClose}>
          Got it!
        </Button>
      }
    >
      <ol className="flex flex-col gap-4">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex items-start gap-4">
            <span
              aria-hidden="true"
              className={cx(
                'flex size-16 shrink-0 items-center justify-center rounded-card text-[2rem] shadow-pop-sm',
                i % 2 === 0 ? '-rotate-3' : 'rotate-3',
                step.tone,
              )}
            >
              {step.emoji}
            </span>
            <div className="flex flex-col pt-1">
              <span className="font-display text-lead font-bold">
                {i + 1}. {step.title}
              </span>
              <span className="text-body text-muted">{step.body}</span>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-5 rounded-card bg-surface-2 p-4 text-body text-ink">
        The recorder judges: <strong>spot on</strong> = 2 points, <strong>close</strong> = 1. Playing solo? A
        spot-on guess earns the recorder a bonus point too.
      </p>
    </Sheet>
  );
}
