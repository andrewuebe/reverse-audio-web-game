'use client';

import { cx } from '@/components/ui';

export interface WordmarkProps {
  className?: string;
}

/**
 * "Backtalk" logo: chunky accent wordmark (the brand's one accent highlight) with its
 * mirror image underneath (the reversed-audio joke, in type) and a little rewind badge.
 * Sized on width AND height so it compresses on short phones (spec 09).
 */
export function Wordmark({ className }: WordmarkProps) {
  return (
    <div className={cx('relative flex flex-col items-center select-none', className)}>
      <span
        aria-hidden="true"
        className="absolute -top-3 right-[6%] flex size-14 rotate-12 items-center justify-center rounded-full bg-rec text-rec-ink shadow-pop-sm motion-safe:animate-pop-in short:-top-2 short:size-11"
      >
        <RewindGlyph className="size-7 short:size-6" />
      </span>
      <h1 className="-rotate-3 font-display text-[clamp(3.5rem,min(19vw,11dvh),6.5rem)] font-bold leading-[0.9] tracking-tight text-accent drop-shadow-[0_6px_0_rgb(0_0_0_/_0.45)]">
        Backtalk
      </h1>
      <p
        aria-hidden="true"
        className="-scale-x-100 -rotate-3 font-display text-[clamp(2rem,min(11vw,6.5dvh),3.75rem)] font-bold leading-none tracking-tight text-team-a/70"
      >
        Backtalk
      </p>
    </div>
  );
}

export function RewindGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d="M11 6.2v11.6a.8.8 0 0 1-1.25.66L2.6 13.1a1.3 1.3 0 0 1 0-2.2l7.15-5.36A.8.8 0 0 1 11 6.2Z" />
      <path d="M21 6.2v11.6a.8.8 0 0 1-1.25.66L12.6 13.1a1.3 1.3 0 0 1 0-2.2l7.15-5.36A.8.8 0 0 1 21 6.2Z" />
    </svg>
  );
}
