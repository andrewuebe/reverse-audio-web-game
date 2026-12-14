'use client';

import type { ComponentProps } from 'react';
import { cx } from './cx';

export type CardTone = 'default' | 'raised' | 'accent' | 'rec' | 'play';

export interface CardProps extends ComponentProps<'div'> {
  tone?: CardTone;
}

const tones: Record<CardTone, string> = {
  default: 'bg-surface text-ink',
  raised: 'bg-surface-2 text-ink border-2 border-line',
  accent: 'bg-accent text-accent-ink',
  rec: 'bg-rec text-rec-ink',
  play: 'bg-play text-play-ink',
};

/** Rounded surface block. */
export function Card({ tone = 'default', className, ...rest }: CardProps) {
  return <div className={cx('rounded-card p-5', tones[tone], className)} {...rest} />;
}
