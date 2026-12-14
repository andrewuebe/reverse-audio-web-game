'use client';

import type { ScoreRow } from '@/game';
import { cx } from '@/components/ui';
import { CrownIcon } from './icons';
import { winnerHeadline } from './recap';

const CONFETTI_COLORS = [
  'bg-avatar-1',
  'bg-avatar-2',
  'bg-avatar-3',
  'bg-avatar-4',
  'bg-avatar-5',
  'bg-avatar-6',
  'bg-avatar-7',
  'bg-avatar-8',
];

// Fixed layout (no randomness: stable between server and client render).
const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37 + 7) % 100,
  delay: ((i * 0.23) % 1.6).toFixed(2),
  duration: (2.2 + ((i * 7) % 5) * 0.25).toFixed(2),
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  round: i % 3 === 0,
}));

// Plays a few times then stops; only when motion is allowed.
const CONFETTI_CSS = `
@media (prefers-reduced-motion: no-preference) {
  .recap-confetti { display: block; animation-name: recap-confetti-fall; animation-timing-function: ease-in; animation-iteration-count: 3; animation-fill-mode: both; }
}
@keyframes recap-confetti-fall {
  0% { transform: translateY(-2rem) rotate(0deg); opacity: 0; }
  10% { opacity: 1; }
  100% { transform: translateY(18rem) rotate(540deg); opacity: 0; }
}`;

export interface WinnerBannerProps {
  winners: readonly ScoreRow[];
  className?: string;
}

/** Big celebratory winner headline with a light CSS confetti burst. */
export function WinnerBanner({ winners, className }: WinnerBannerProps) {
  const { title, subtitle } = winnerHeadline(winners);
  return (
    <section
      aria-live="polite"
      className={cx(
        'relative overflow-hidden rounded-card border-2 border-stage-line bg-stage px-5 py-5 text-center text-ink shadow-pop short:px-4 short:py-4',
        'motion-safe:animate-[pop-in_220ms_ease-out_both]',
        className,
      )}
    >
      <style>{CONFETTI_CSS}</style>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {CONFETTI.map((c, i) => (
          <span
            key={i}
            className={cx('recap-confetti absolute -top-4 hidden h-3 w-2', c.round && 'size-3 rounded-full', c.color)}
            style={{ left: `${c.left}%`, animationDelay: `${c.delay}s`, animationDuration: `${c.duration}s` }}
          />
        ))}
      </div>
      <div className="relative flex flex-col items-center gap-1.5 short:gap-1">
        {/* The crown is the screen’s one accent highlight besides the Play again button. */}
        <CrownIcon className="size-12 text-accent short:size-10" />
        <p className="font-display text-note font-semibold uppercase tracking-widest text-muted">Final scores</p>
        <h1 className="font-display text-hero font-bold tracking-tight text-balance break-words">{title}</h1>
        <p className="font-display text-lead font-semibold text-balance text-secondary">{subtitle}</p>
      </div>
    </section>
  );
}
