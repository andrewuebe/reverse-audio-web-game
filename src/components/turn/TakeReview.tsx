'use client';

import type { ReactNode } from 'react';
import { ReloadIcon } from '@radix-ui/react-icons';
import { PlayButton, Waveform } from '@/components/audio';
import { Button, Card, cx } from '@/components/ui';

export interface TakeCardProps {
  buffer: AudioBuffer;
  durationSec: number;
  title: ReactNode;
  className?: string;
}

/** "Got it!" card shown after a good take; replaces the record stage in the body. */
export function TakeCard({ buffer, durationSec, title, className }: TakeCardProps) {
  return (
    <Card
      tone="raised"
      className={cx('flex flex-col items-center gap-3 short:gap-2 motion-safe:animate-[pop-in_220ms_ease-out_both]', className)}
    >
      <p className="font-display text-title font-bold">{title}</p>
      <Waveform buffer={buffer} tone="play" progress={1} className="w-full" />
      <p className="text-body text-muted tabular-nums">{durationSec.toFixed(1)} seconds</p>
    </Card>
  );
}

export interface TakeActionsProps {
  buffer: AudioBuffer;
  playLabel: string;
  confirmLabel: string;
  /** Decorative icon after the confirm label (size it like the xl label: `size-7 short:size-6`). */
  confirmIcon?: ReactNode;
  onRetake: () => void;
  onConfirm: () => void;
}

/**
 * Thumb-zone actions after a good take: play back + retake (secondary row), then the
 * confirm button (the screen's only accent, lowest). Row buttons use the compact type
 * size so labels never wrap in a 154px column, but keep the 56px tap height.
 */
export function TakeActions({ buffer, playLabel, confirmLabel, confirmIcon, onRetake, onConfirm }: TakeActionsProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 short:gap-2">
        <PlayButton buffer={buffer} label={playLabel} playingLabel="Playing…" size="md" block className="min-h-14!" />
        <Button variant="secondary" size="md" block onClick={onRetake} icon={<ReloadIcon className="size-5" />} className="min-h-14!">
          Retake
        </Button>
      </div>
      <Button size="xl" block onClick={onConfirm}>
        {confirmLabel}
        {confirmIcon}
      </Button>
    </>
  );
}
