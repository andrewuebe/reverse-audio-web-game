'use client';

import type { ComponentProps } from 'react';
import { cx } from './cx';

export type PillTone = 'neutral' | 'secondary' | 'accent' | 'rec' | 'play' | 'success' | 'warn' | 'danger' | 'teamA' | 'teamB';

export interface PillProps extends ComponentProps<'span'> {
  tone?: PillTone;
}

const tones: Record<PillTone, string> = {
  neutral: 'bg-surface text-muted',
  secondary: 'bg-secondary text-secondary-ink',
  /** @deprecated spec 09: accent is reserved for the primary button; use 'secondary' for states. */
  accent: 'bg-accent text-accent-ink',
  rec: 'bg-rec text-rec-ink',
  play: 'bg-play text-play-ink',
  // Solid verdict fills use the *-fill tokens (success / warn / danger are text-and-border colours).
  success: 'bg-success-fill text-on-color',
  warn: 'bg-warn-fill text-on-color',
  danger: 'bg-danger-fill text-on-color',
  teamA: 'bg-team-a text-on-color',
  teamB: 'bg-team-b text-on-color',
};

/** Small rounded label (status, round counter, team tag). */
export function Pill({ tone = 'neutral', className, ...rest }: PillProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-sans text-base font-bold leading-tight',
        tones[tone],
        className,
      )}
      {...rest}
    />
  );
}

/** Alias of Pill. */
export const Badge = Pill;
export type BadgeProps = PillProps;
