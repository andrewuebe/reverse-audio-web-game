'use client';

import { useMemo } from 'react';
import { computePeaks, samplesFromBuffer } from '@/audio';
import { cx } from '@/components/ui';

export interface WaveformProps {
  buffer: AudioBuffer | null | undefined;
  /** Number of bars (default 40). */
  bars?: number;
  /** 0–1: bars before this point are highlighted (playback progress). */
  progress?: number;
  /** Highlight colour for played bars (default `play` = lavender). Accent is reserved for the primary button. */
  tone?: 'play' | 'rec';
  className?: string;
}

const toneClass = { play: 'bg-play', rec: 'bg-rec' } as const;

/** Static bars from a buffer (cheap, memoised). Decorative. */
export function Waveform({ buffer, bars = 40, progress = 0, tone = 'play', className }: WaveformProps) {
  const peaks = useMemo(() => {
    if (!buffer) return new Float32Array(bars);
    const p = computePeaks(samplesFromBuffer(buffer), bars);
    let max = 0;
    for (const v of p) max = Math.max(max, v);
    if (max > 0) for (let i = 0; i < p.length; i++) p[i] /= max;
    return p;
  }, [buffer, bars]);

  return (
    <div aria-hidden="true" className={cx('flex h-12 items-center gap-[2px] short:h-10', className)}>
      {Array.from(peaks, (v, i) => (
        <span
          key={i}
          className={cx('min-w-[2px] flex-1 rounded-full', i / peaks.length < progress ? toneClass[tone] : 'bg-line-soft')}
          style={{ height: `${Math.max(8, Math.round(v * 100))}%` }}
        />
      ))}
    </div>
  );
}
