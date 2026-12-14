'use client';

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { stopAllPlayback, type UseRecorder } from '@/audio';
import { cx } from '@/components/ui';
import { MicIcon, SpinnerIcon } from './icons';

export interface HoldToRecordLabels {
  idle: string;
  preparing: string;
  /** Shown under the big countdown number. */
  recording: string;
  processing: string;
  error: string;
}

export interface HoldToRecordButtonProps {
  /** The object returned by `useRecorder()`. */
  recorder: UseRecorder;
  disabled?: boolean;
  /** Override any of the state labels. */
  labels?: Partial<HoldToRecordLabels>;
  /** Fired when a press begins (before recording starts). */
  onPressStart?: () => void;
  /** Fired when the press ends (pointer up/cancel, key up, blur). */
  onPressEnd?: () => void;
  className?: string;
}

const DEFAULT_LABELS: HoldToRecordLabels = {
  idle: 'Hold to record',
  preparing: 'Get ready…',
  recording: 'Recording…',
  processing: 'Processing…',
  error: 'Hold to try again',
};

const R = 46;
const CIRC = 2 * Math.PI * R;

function vibrate(ms: number) {
  try {
    // Chrome logs a console error when vibrate() runs without user activation (e.g. Space before any tap).
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (ua && !ua.hasBeenActive) return;
    navigator.vibrate?.(ms);
  } catch {
    // ignore
  }
}

/**
 * Huge press-and-hold record button: pointer capture, Space/Enter hold, ring countdown,
 * red while recording. Drives the `useRecorder()` object passed in.
 */
export function HoldToRecordButton({
  recorder,
  disabled,
  labels,
  onPressStart,
  onPressEnd,
  className,
}: HoldToRecordButtonProps) {
  const l = { ...DEFAULT_LABELS, ...labels };
  const pressing = useRef(false);
  const [held, setHeld] = useState(false);
  const { status, remaining, elapsed, maxSeconds } = recorder;
  const recording = status === 'recording';
  const busy = status === 'processing';

  const begin = () => {
    if (pressing.current || disabled || busy) return;
    pressing.current = true;
    setHeld(true);
    onPressStart?.();
    stopAllPlayback();
    vibrate(15);
    void recorder.start();
  };

  const end = () => {
    if (!pressing.current) return;
    pressing.current = false;
    setHeld(false);
    onPressEnd?.();
    vibrate(8);
    void recorder.stop();
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    begin();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (!e.repeat) begin();
  };

  const onKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    end();
  };

  const progress = recording ? Math.min(1, elapsed / maxSeconds) : 0;
  const secondsLeft = Math.max(1, Math.ceil(remaining - 0.05));

  let label = l.idle;
  if (status === 'preparing') label = l.preparing;
  else if (recording) label = l.recording;
  else if (busy) label = l.processing;
  else if (status === 'error') label = l.error;

  const ariaLabel = recording ? `${l.recording} ${secondsLeft} seconds left` : label;

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      aria-pressed={recording}
      aria-busy={busy || status === 'preparing'}
      onPointerDown={onPointerDown}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onBlur={end}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={cx(
        'relative grid size-48 shrink-0 touch-none select-none place-items-center rounded-full',
        '[-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] [-webkit-user-select:none]',
        'disabled:pointer-events-none disabled:opacity-40',
        className,
      )}
    >
      {/* Countdown ring */}
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={R} fill="none" strokeWidth="6" className="stroke-line" />
        <circle
          cx="50"
          cy="50"
          r={R}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          className="stroke-rec transition-[stroke-dashoffset] duration-100 ease-linear"
          strokeDasharray={CIRC}
          strokeDashoffset={CIRC * (1 - progress)}
        />
      </svg>
      {/* Pulsing halo while recording (currentColor = rec) */}
      {recording && (
        <span
          aria-hidden="true"
          className="absolute size-[80%] rounded-full text-rec motion-safe:animate-pulse-ring"
        />
      )}
      {/* Face */}
      <span
        className={cx(
          'relative flex size-[84%] flex-col items-center justify-center gap-1 rounded-full font-display font-semibold leading-none',
          'transition-[transform,background-color] duration-150',
          recording
            ? 'bg-rec text-rec-ink'
            : busy
              ? 'bg-surface text-muted'
              : disabled
                ? 'bg-surface text-muted'
                : // Idle reads as "press me" without the accent: rec-tinted rim + rec mic badge.
                  'border-2 border-rec/60 bg-surface-2 text-ink shadow-pop',
          (held || recording) && 'scale-95',
        )}
      >
        {recording ? (
          <>
            <span className="text-hero tabular-nums" aria-hidden="true">
              {secondsLeft}
            </span>
            <span className="text-body">{label}</span>
          </>
        ) : (
          <>
            {busy || status === 'preparing' ? (
              <SpinnerIcon className="size-12 short:size-10 motion-safe:animate-spin" />
            ) : (
              <span
                aria-hidden="true"
                className={cx(
                  'grid size-14 shrink-0 place-items-center rounded-full short:size-12',
                  disabled ? 'bg-line text-muted' : 'bg-rec text-rec-ink',
                )}
              >
                <MicIcon className="size-8 short:size-7" />
              </span>
            )}
            <span className="max-w-[80%] text-center text-lead">{label}</span>
          </>
        )}
      </span>
    </button>
  );
}
