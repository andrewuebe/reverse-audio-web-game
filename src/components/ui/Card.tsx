'use client';

import type { ComponentProps } from 'react';
import { cx } from './cx';

export type CardTone = 'default' | 'raised' | 'stage' | 'accent' | 'rec' | 'play';

export interface CardProps extends ComponentProps<'div'> {
  tone?: CardTone;
}

const tones: Record<CardTone, string> = {
  default: 'bg-surface text-ink',
  raised: 'bg-surface-2 text-ink border-2 border-line',
  // Spotlight surface for big moments (spec 16): tinted-sun paper as a sticker (navy outline + extrusion).
  stage: 'bg-stage text-ink sticker',
  /** @deprecated spec 09: accent fills are reserved for the primary button. Use 'stage'. */
  accent: 'bg-accent text-accent-ink',
  rec: 'bg-rec text-rec-ink',
  play: 'bg-play text-play-ink',
};

/** Rounded surface block. */
export function Card({ tone = 'default', className, ...rest }: CardProps) {
  return <div className={cx('rounded-card p-5 short:p-4', tones[tone], className)} {...rest} />;
}
