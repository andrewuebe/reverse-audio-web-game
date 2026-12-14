'use client';

import type { Mode } from '@/game';
import { cx } from '@/components/ui';

export interface ModeToggleProps {
  value: Mode;
  onChange: (mode: Mode) => void;
}

const OPTIONS: { mode: Mode; emoji: string; label: string }[] = [
  { mode: 'solo', emoji: '🙋', label: 'Everyone for themselves' },
  { mode: 'teams', emoji: '👯', label: 'Teams' },
];

/** Two chunky radio cards. */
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
              'flex min-h-24 flex-col items-center justify-center gap-1 rounded-card border-2 px-3 py-3 text-center font-display text-body font-semibold leading-tight',
              'transition-[transform,background-color] duration-100 active:translate-y-0.5',
              checked
                ? 'border-accent bg-accent text-accent-ink shadow-pop-sm'
                : 'border-line bg-surface text-ink',
            )}
          >
            <span aria-hidden="true" className="text-[2rem] leading-none">
              {o.emoji}
            </span>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
