'use client';

import { PersonIcon } from '@radix-ui/react-icons';
import type { Mode } from '@/game';
import { cx } from '@/components/ui';

export interface ModeToggleProps {
  value: Mode;
  onChange: (mode: Mode) => void;
}

// Radix has no "people" icon: Solo is one person, Teams two overlapping.
const OPTIONS: { mode: Mode; people: 1 | 2; label: string }[] = [
  { mode: 'solo', people: 1, label: 'Solo' },
  { mode: 'teams', people: 2, label: 'Teams' },
];

/**
 * Two compact radio rows side by side (56px, icon inline). Selected = lavender tint +
 * secondary border + filled radio dot (spec 16: selection is lavender, never accent).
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
              <PersonIcon className="size-[1em]" />
              {o.people === 2 && <PersonIcon className="-ml-[0.45em] size-[1em]" />}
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
