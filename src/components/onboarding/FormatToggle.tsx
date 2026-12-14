'use client';

import type { GameFormat } from '@/game';
import { cx } from '@/components/ui';

export interface FormatToggleProps {
  value: GameFormat;
  onChange: (format: GameFormat) => void;
  className?: string;
}

const OPTIONS: { format: GameFormat; emoji: string; label: string }[] = [
  { format: 'classic', emoji: '🔄', label: 'Classic' },
  { format: 'chain', emoji: '🔗', label: 'Chain' },
];

/**
 * Home's Classic | Chain choice (P14). Same visual pattern as ModeToggle: two 56px radio
 * rows side by side, selected = stage fill + secondary border + filled dot (spec 09).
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
              'flex min-h-14 items-center gap-2.5 rounded-button border-2 px-3.5 text-left font-display text-lead font-semibold leading-none text-ink',
              'transition-[transform,background-color,border-color] duration-100 active:translate-y-0.5',
              checked ? 'border-secondary bg-stage shadow-pop-sm' : 'border-line bg-surface hover:bg-surface-2',
            )}
          >
            <span aria-hidden="true" className="text-[1.5rem] leading-none">
              {o.emoji}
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
