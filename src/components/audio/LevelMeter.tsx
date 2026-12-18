'use client';

import { cx } from '@/components/ui';

export interface LevelMeterProps {
  /** Live level 0–1 (e.g. `useRecorder().level`). */
  level: number;
  /** Bar colour: `rec` (default, recording), `play`, or `muted` (idle). */
  tone?: 'rec' | 'play' | 'muted';
  /** Number of bars (default 15). */
  bars?: number;
  className?: string;
}

const toneClass = { rec: 'bg-rec', play: 'bg-play', muted: 'bg-line-soft' } as const;

/** Symmetric live bars driven by a 0–1 level. Decorative (aria-hidden). */
export function LevelMeter({ level, tone = 'rec', bars = 15, className }: LevelMeterProps) {
  const v = Math.max(0, Math.min(1, level || 0));
  const mid = (bars - 1) / 2;
  return (
    <div aria-hidden="true" className={cx('flex h-12 items-center justify-center gap-1.5 short:h-8', className)}>
      {Array.from({ length: bars }, (_, i) => {
        // Taller in the middle, with a little per-bar variation so it looks alive.
        const shape = 1 - (Math.abs(i - mid) / (mid + 1)) * 0.65;
        const jitter = 0.85 + 0.15 * Math.sin(i * 2.3 + v * 9);
        const h = Math.max(0.1, Math.min(1, v * shape * jitter * 1.15));
        return (
          <span
            key={i}
            className={cx('w-2 rounded-full transition-[height] duration-75 ease-out', toneClass[tone])}
            style={{ height: `${Math.round(h * 100)}%` }}
          />
        );
      })}
    </div>
  );
}
