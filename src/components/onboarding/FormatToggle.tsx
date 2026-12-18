'use client';

import type { ReactNode } from 'react';
import { Link2Icon, UpdateIcon } from '@radix-ui/react-icons';
import type { GameFormat } from '@/game';
import { cx } from '@/components/ui';

export interface FormatToggleProps {
  value: GameFormat;
  onChange: (format: GameFormat) => void;
  className?: string;
}

const OPTIONS: { format: GameFormat; icon: ReactNode; label: string }[] = [
  { format: 'classic', icon: <UpdateIcon className="size-[1em]" />, label: 'Classic' },
  { format: 'chain', icon: <Link2Icon className="size-[1em]" />, label: 'Chain' },
];

/**
 * Home's Classic | Chain choice (P14). Same visual pattern as ModeToggle: two 56px radio
 * rows side by side, selected = lavender tint + secondary border + filled dot (spec 16).
 */
export function FormatToggle({ value, onChange, className }: FormatToggleProps) {
  return (
    <div role="radiogroup" aria-label="Game format" className={cx('grid w-full grid-cols-2 gap-3', className)}>
      {OPTIONS.map((o) => {
        const checked = o.format === value;
        return (
          <button
            key={o.format}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(o.format)}
            className={cx(
              // Narrow phones (360px): tighter padding and an 18px label so it never runs into the radio dot.
              'flex min-h-14 items-center gap-2 rounded-button border-4 px-2.5 text-left font-display text-lead font-semibold leading-none text-ink max-[379px]:text-body',
              'transition-[transform,background-color,border-color] duration-100 active:translate-y-0.5',
              checked ? 'border-secondary bg-secondary/15' : 'border-line-soft bg-bg hover:bg-surface',
            )}
          >
            <span
              aria-hidden="true"
              className={cx('flex shrink-0 text-[1.5rem] leading-none max-[379px]:text-[1.25rem]', checked && 'text-secondary')}
            >
              {o.icon}
            </span>
            <span className="min-w-0 flex-1 whitespace-nowrap">{o.label}</span>
            <span
              aria-hidden="true"
              className={cx(
                'flex size-5 shrink-0 items-center justify-center rounded-full border-2',
                checked ? 'border-secondary' : 'border-line',
              )}
            >
              {checked && <span className="size-2.5 rounded-full bg-secondary" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
