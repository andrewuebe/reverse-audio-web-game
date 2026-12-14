'use client';

import { Button, Sheet, cx } from '@/components/ui';

export interface HowItWorksSheetProps {
  open: boolean;
  onClose: () => void;
}

/*
 * Copy is sized to fit without scrolling at 390x660 and 360x600 (spec 09):
 * step bodies stay on one line at 360px wide except the last (two lines).
 */
const STEPS = [
  { emoji: '🎙️', title: 'Record', body: 'Say something silly.', tone: 'bg-rec text-rec-ink' },
  { emoji: '📱', title: 'Pass', body: 'Hand it over. No peeking!', tone: 'bg-team-b text-on-color' },
  { emoji: '🦜', title: 'Imitate', body: 'Copy the backwards clip.', tone: 'bg-team-a text-on-color' },
  {
    emoji: '🔄',
    title: 'Reveal',
    body: 'Your copy gets flipped. Guess what it said!',
    tone: 'bg-secondary text-secondary-ink',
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
      <ol className="flex flex-col gap-3 tiny:gap-2">
        {STEPS.map((step, i) => (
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
      <p className="mt-4 rounded-card bg-surface-2 px-4 py-3 text-body text-ink short:mt-3">
        Recorder judges: <strong>spot on</strong> = 2&nbsp;pts, <strong>close</strong> = 1. Solo: spot on earns
        the recorder +1.
      </p>
    </Sheet>
  );
}
