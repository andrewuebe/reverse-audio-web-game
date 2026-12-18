'use client';

import { useCallback, useEffect, useRef } from 'react';
import { usePlayback, type PlaybackEndReason } from '@/audio';
import { Button, cx } from '@/components/ui';
import { PlayIcon, StopIcon } from './icons';

/** Which of a turn's four clips this button plays (spec 16): colours the idle icon disc. */
export type PlayButtonHue = 'original' | 'backwards' | 'copy' | 'flipped';

// Literal class strings so Tailwind can see them.
const HUE_DISC: Record<PlayButtonHue, string> = {
  original: 'bg-clip-original',
  backwards: 'bg-clip-backwards',
  copy: 'bg-clip-copy',
  flipped: 'bg-clip-flipped',
};

export interface PlayButtonProps {
  /** Clip to play. Missing buffer = disabled. */
  buffer: AudioBuffer | null | undefined;
  /** Idle label, e.g. "Play it back". */
  label: string;
  /** Label while playing (default "Playing…"). Tapping while playing stops. */
  playingLabel?: string;
  disabled?: boolean;
  /** Fired each time playback (tap or autoPlay) has actually started; never for a failed or instantly-stopped play. */
  onPlayStart?: () => void;
  /** Fired when this clip stops: `ended` (finished) or `stopped` (tap/other clip/unmount). */
  onEnded?: (reason: PlaybackEndReason) => void;
  /** Play once on mount (e.g. reveal step). */
  autoPlay?: boolean;
  /** Idle look (default `secondary`); playing always uses the `play` (lavender) colour, never the accent. */
  variant?: 'primary' | 'secondary';
  /** md = 48px (in-card / compact grids), lg = 56px, xl = 72px (64px on short viewports). */
  size?: 'md' | 'lg' | 'xl';
  /** Fuller accessible name when the visible label is abbreviated (e.g. "Copy" → "Sam’s copy"). */
  srLabel?: string;
  /**
   * Clip identity. When set and idle, the play icon sits in a small disc in that clip's
   * colour (navy glyph). No effect while playing or when omitted.
   */
  hue?: PlayButtonHue;
  block?: boolean;
  className?: string;
}

/** Large play/stop button with a progress bar and an unmistakable playing state. */
export function PlayButton({
  buffer,
  label,
  playingLabel = 'Playing…',
  disabled,
  onPlayStart,
  onEnded,
  autoPlay,
  variant = 'secondary',
  size = 'lg',
  srLabel,
  hue,
  block,
  className,
}: PlayButtonProps) {
  const { play, stop, isPlaying, progress } = usePlayback();
  const cbs = useRef({ onPlayStart, onEnded });
  useEffect(() => {
    cbs.current = { onPlayStart, onEnded };
  }, [onPlayStart, onEnded]);

  const start = useCallback(
    (buf: AudioBuffer) => {
      const handle = play(buf, { id: 'play-button', onEnded: (r) => cbs.current.onEnded?.(r) });
      // Only report a start once audio is really running (a failed play must not cost a listen).
      void handle?.started.then((ok) => {
        if (ok) cbs.current.onPlayStart?.();
      });
    },
    [play],
  );

  // Autoplay once per buffer. The ref is cleared on unmount so StrictMode's simulated
  // unmount/remount (which stops playback) plays again instead of staying silent.
  const autoPlayedFor = useRef<AudioBuffer | null>(null);
  useEffect(
    () => () => {
      autoPlayedFor.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!autoPlay || !buffer || autoPlayedFor.current === buffer) return;
    autoPlayedFor.current = buffer;
    start(buffer);
  }, [autoPlay, buffer, start]);

  const onClick = () => {
    if (isPlaying) {
      stop();
      return;
    }
    if (buffer) start(buffer);
  };

  const name = srLabel ?? label;
  const iconClass = size === 'md' ? 'size-5' : 'size-6';

  return (
    <Button
      // Playing never borrows the primary look: lavender slab + stop icon + label + progress bar.
      variant={isPlaying ? 'secondary' : variant}
      size={size}
      block={block}
      disabled={disabled || !buffer}
      onClick={onClick}
      aria-label={isPlaying ? `Stop: ${name}` : name}
      icon={
        isPlaying ? (
          <StopIcon className={iconClass} />
        ) : hue ? (
          <span className={cx('flex size-7 items-center justify-center rounded-full text-navy', HUE_DISC[hue])}>
            <PlayIcon className="size-4" />
          </span>
        ) : (
          <PlayIcon className={iconClass} />
        )
      }
      className={cx(
        'relative overflow-hidden whitespace-nowrap',
        isPlaying && 'border-play! bg-play! text-play-ink!',
        className,
      )}
    >
      <span className="relative min-w-0 truncate">{isPlaying ? playingLabel : label}</span>
      {isPlaying && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1.5 origin-left bg-play-ink/35"
          style={{ transform: `scaleX(${progress})` }}
        />
      )}
    </Button>
  );
}
