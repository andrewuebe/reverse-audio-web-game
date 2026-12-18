'use client';

import type { ReactNode } from 'react';
import { cx } from './cx';

export interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  /** Accessible name, e.g. "Rounds". Shown above unless hideLabel. */
  label: string;
  min?: number;
  max?: number;
  step?: number;
  hideLabel?: boolean;
  /** Custom rendering of the value, e.g. (n) => `${n} rounds`. */
  format?: (value: number) => ReactNode;
  className?: string;
}

/** − n + control. */
export function Stepper({
  value,
  onChange,
  label,
  min = -Infinity,
  max = Infinity,
  step = 1,
  hideLabel,
  format,
  className,
}: StepperProps) {
  const set = (next: number) => onChange(Math.min(max, Math.max(min, next)));
  const btn =
    'flex size-12 shrink-0 items-center justify-center rounded-button bg-bg border-4 border-muted font-sans text-title font-bold leading-none text-ink active:translate-y-0.5 active:bg-surface disabled:opacity-40 disabled:pointer-events-none';

  return (
    <div className={cx('flex flex-col gap-2', className)} role="group" aria-label={label}>
      {!hideLabel && <span className="font-sans text-body font-bold text-muted">{label}</span>}
      <div className="flex items-center gap-4">
        <button type="button" className={btn} onClick={() => set(value - step)} disabled={value <= min} aria-label={`Decrease ${label}`}>
          −
        </button>
        <output aria-live="polite" className="min-w-16 text-center font-sans text-title font-bold tabular-nums">
          {format ? format(value) : value}
        </output>
        <button type="button" className={btn} onClick={() => set(value + step)} disabled={value >= max} aria-label={`Increase ${label}`}>
          +
        </button>
      </div>
    </div>
  );
}
