'use client';

import type { ReactNode } from 'react';
import { ClockIcon, ExclamationTriangleIcon, LockClosedIcon } from '@radix-ui/react-icons';
import type { UseRecorder } from '@/audio';
import { HoldToRecordButton, LevelMeter, MicIcon } from '@/components/audio';
import { ICON_INLINE, Pill, cx, type PillTone } from '@/components/ui';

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
  /** Leading status icon (decorative; inherits the pill's text colour). */
  icon?: ReactNode;
}

// 1em of the pill label, so the pill is no taller or wider than it was with an emoji.
const PILL_ICON = 'size-[1em] shrink-0';

function statusLook(rec: UseRecorder, disabled: boolean | undefined): StatusLook {
  if (disabled) return { label: 'Locked', tone: 'neutral', icon: <LockClosedIcon aria-hidden="true" className={PILL_ICON} /> };
  switch (rec.status) {
    case 'recording':
      return { label: 'Recording', tone: 'rec', dot: true };
    case 'processing':
      return { label: 'Processing…', tone: 'secondary', icon: <ClockIcon aria-hidden="true" className={PILL_ICON} /> };
    case 'preparing':
      return { label: 'Mic warming up…', tone: 'neutral', icon: <MicIcon className={PILL_ICON} /> };
    case 'error':
      return { label: 'Try again', tone: 'warn', icon: <ExclamationTriangleIcon aria-hidden="true" className={PILL_ICON} /> };
    default:
      return { label: 'Mic ready', tone: 'neutral', icon: <MicIcon className={PILL_ICON} /> };
  }
}

/**
 * The recording area shared by Record and Imitate: a status pill (so every state
 * reads without sound), live level meter, the big hold-to-record button and a one-line hint.
 *
 * Lives in the screen body as the flexible centre (spec 09): give it `min-h-0 flex-1`
 * and it sits at the bottom of whatever height is left (thumb arc), status + meter attached. Sizes step down on short viewports:
 * button 192 → 160 (`short:`) → 144 (`tiny:`), meter 48 → 32.
 */
export function RecordStage({ rec, problem, hint, disabled, lockedHint, className }: RecordStageProps) {
  const look = statusLook(rec, disabled);
  const recording = rec.status === 'recording';
  const showProblem = Boolean(problem) && !disabled;
  const message = disabled ? lockedHint : problem ?? (recording ? 'Let go when you’re done' : hint);

  return (
    <div className={cx('flex flex-col items-center justify-end-safe gap-4 pb-2 short:gap-3 short:pb-1 tiny:gap-2', className)}>
      <Pill
        tone={look.tone}
        aria-live="polite"
        className={cx('text-lead! short:text-body!', recording && 'ring-4 ring-rec/35')}
      >
        {look.dot && (
          <span aria-hidden="true" className="size-3 rounded-full bg-rec-ink motion-safe:animate-pulse" />
        )}
        {look.icon}
        {look.label}
      </Pill>
      <LevelMeter level={rec.level} tone={recording ? 'rec' : 'muted'} className="w-full" />
      <HoldToRecordButton recorder={rec} disabled={disabled} className="short:size-40 tiny:size-36" />
      {/* Always reserve one line so the stage doesn't jump between states. */}
      <p
        role={showProblem ? 'alert' : undefined}
        className={cx(
          'min-h-[1.45em] text-center text-lead font-semibold text-balance short:text-body',
          showProblem ? 'text-warn' : 'text-muted',
        )}
      >
        {showProblem && (
          <>
            <ExclamationTriangleIcon aria-hidden="true" className={ICON_INLINE} />{' '}
          </>
        )}
        {message || null}
      </p>
    </div>
  );
}
