'use client';

import type { ReactNode } from 'react';
import { PlayButton, Waveform } from '@/components/audio';
import { Button, Card } from '@/components/ui';

export interface TakeCardProps {
  buffer: AudioBuffer;
  durationSec: number;
  title: ReactNode;
}

/** "Got it!" card shown after a good take. */
export function TakeCard({ buffer, durationSec, title }: TakeCardProps) {
  return (
    <Card tone="raised" className="flex flex-col items-center gap-3 motion-safe:animate-pop-in">
      <p className="font-display text-title font-bold">{title}</p>
      <Waveform buffer={buffer} tone="accent" progress={1} className="w-full" />
      <p className="text-body text-muted tabular-nums">{durationSec.toFixed(1)} seconds</p>
    </Card>
  );
}

export interface TakeActionsProps {
  buffer: AudioBuffer;
  playLabel: string;
  confirmLabel: string;
  onRetake: () => void;
  onConfirm: () => void;
}

/** Thumb-zone actions after a good take: play back, retake, confirm (primary, last = lowest). */
export function TakeActions({ buffer, playLabel, confirmLabel, onRetake, onConfirm }: TakeActionsProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <PlayButton buffer={buffer} label={playLabel} playingLabel="Playing…" block />
        <Button variant="secondary" block onClick={onRetake} icon={<span>↺</span>}>
          Retake
        </Button>
      </div>
      <Button size="xl" block onClick={onConfirm}>
        {confirmLabel}
      </Button>
    </>
  );
}
