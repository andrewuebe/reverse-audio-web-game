'use client';

import type { UseRecorder } from '@/audio';
import { HoldToRecordButton, LevelMeter } from '@/components/audio';
import { Pill, cx, type PillTone } from '@/components/ui';

export interface RecordStageProps {
  rec: UseRecorder;
  /** Friendly copy for the last bad take (from `useTurnRecorder`). */
  problem?: string | null;
  /** Shown under the button when idle and nothing went wrong. */
  hint?: string;
  /** Lock the button (e.g. imitator hasn't listened yet). */
  disabled?: boolean;
  /** Copy shown instead of the hint while locked. */
  lockedHint?: string;
  className?: string;
}

interface StatusLook {
  label: string;
  tone: PillTone;
  dot?: boolean;
}

function statusLook(rec: UseRecorder, disabled: boolean | undefined): StatusLook {
  if (disabled) return { label: '🔒 Locked', tone: 'neutral' };
  switch (rec.status) {
    case 'recording':
      return { label: 'Recording', tone: 'rec', dot: true };
    case 'processing':
      return { label: '⏳ Processing…', tone: 'accent' };
    case 'preparing':
      return { label: '🎙️ Mic warming up…', tone: 'neutral' };
    case 'error':
      return { label: '⚠️ Try again', tone: 'warn' };
    default:
      return { label: '🎙️ Mic ready', tone: 'neutral' };
  }
}

/**
 * The recording area shared by Record and Imitate: a status pill (so every state
 * reads without sound), live level meter and the big hold-to-record button.
 */
export function RecordStage({ rec, problem, hint, disabled, lockedHint, className }: RecordStageProps) {
  const look = statusLook(rec, disabled);
  const recording = rec.status === 'recording';
  const message = disabled ? lockedHint : problem ?? (recording ? 'Let go when you’re done' : hint);

  return (
    <div className={cx('flex flex-col items-center gap-4', className)}>
      <Pill tone={look.tone} className="text-lead" aria-live="polite">
        {look.dot && (
          <span aria-hidden="true" className="size-3 rounded-full bg-rec-ink motion-safe:animate-pulse" />
        )}
        {look.label}
      </Pill>
      <LevelMeter level={rec.level} tone={recording ? 'rec' : 'muted'} className="w-full" />
      <HoldToRecordButton recorder={rec} disabled={disabled} />
      {message && (
        <p
          role={problem && !disabled ? 'alert' : undefined}
          className={cx(
            'min-h-[1.5em] text-center text-lead font-semibold',
            problem && !disabled ? 'text-warn' : 'text-muted',
          )}
        >
          {problem && !disabled ? `⚠️ ${message}` : message}
        </p>
      )}
    </div>
  );
}
