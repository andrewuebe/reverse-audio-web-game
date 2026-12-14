'use client';

import type { Mode } from '@/game';
import { cx } from '@/components/ui';

export interface ModeToggleProps {
  value: Mode;
  onChange: (mode: Mode) => void;
}

const OPTIONS: { mode: Mode; emoji: string; label: string }[] = [
  { mode: 'solo', emoji: '🙋', label: 'Solo' },
  { mode: 'teams', emoji: '👯', label: 'Teams' },
];

/**
 * Two compact radio rows side by side (56px, emoji inline). Selected = stage fill +
 * secondary border + filled radio dot (spec 09: selection is lilac, never accent).
 */
export function ModeToggle({ value, onChange }: ModeToggleProps) {
  return (
    <div role="radiogroup" aria-label="Game mode" className="grid grid-cols-2 gap-3">
      {OPTIONS.map((o) => {
        const checked = o.mode === value;
        return (
          <button
            key={o.mode}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(o.mode)}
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
