'use client';

import { cx } from '@/components/ui';

export interface ListenPipsProps {
  /** Listens left (clamped to 0…total). */
  remaining: number;
  /** Total listens (default 3). */
  total?: number;
  /** Show "N left" text after the dots (default true). */
  showLabel?: boolean;
  className?: string;
}

/** Remaining-listens dots: filled = still available. */
export function ListenPips({ remaining, total = 3, showLabel = true, className }: ListenPipsProps) {
  const left = Math.max(0, Math.min(total, Math.floor(remaining)));
  return (
    <div
      role="img"
      aria-label={`${left} of ${total} listens left`}
      className={cx('inline-flex items-center gap-2', className)}
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cx(
            'size-4 rounded-full border-2 transition-colors duration-200',
            i < left ? 'border-secondary bg-secondary' : 'border-line bg-transparent',
          )}
        />
      ))}
      {showLabel && (
        <span className={cx('ml-1 text-body font-semibold', left === 0 ? 'text-muted' : 'text-ink')}>
          {left === 0 ? 'No listens left' : `${left} left`}
        </span>
      )}
    </div>
  );
}
