'use client';

import type { ReactNode } from 'react';
import { cx } from './cx';

export interface BigTitleProps {
  children: ReactNode;
  /** Heading level (default h1). */
  as?: 'h1' | 'h2' | 'h3';
  /** title = 40px (default), hero = 60px, mega = 96px (scores, countdowns). */
  size?: 'title' | 'hero' | 'mega';
  /** Small line above the title, e.g. "Round 2 of 3". */
  kicker?: ReactNode;
  className?: string;
}

const sizes = { title: 'text-title', hero: 'text-hero', mega: 'text-mega' } as const;

export function BigTitle({ children, as: Tag = 'h1', size = 'title', kicker, className }: BigTitleProps) {
  return (
    <div className={cx('flex max-w-full flex-col gap-2', className)}>
      {kicker != null && (
        <p className="font-display text-body font-semibold uppercase tracking-widest text-muted">{kicker}</p>
      )}
      <Tag className={cx('font-brand tracking-normal pr-[0.08em] text-ink text-balance [overflow-wrap:anywhere]', sizes[size])}>{children}</Tag>
    </div>
  );
}
