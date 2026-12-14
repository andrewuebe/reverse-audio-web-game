'use client';

import { useCallback, useEffect, useRef } from 'react';
import { usePlayback, type PlaybackEndReason } from '@/audio';
import { Button, cx } from '@/components/ui';
import { PlayIcon, StopIcon } from './icons';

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
  /** Idle look (default `secondary`); playing always uses the `play` (lilac) colour, never the accent. */
  variant?: 'primary' | 'secondary';
  /** md = 48px (in-card / compact grids), lg = 56px, xl = 72px (64px on short viewports). */
  size?: 'md' | 'lg' | 'xl';
  /** Fuller accessible name when the visible label is abbreviated (e.g. "Copy" → "Sam’s copy"). */
  srLabel?: string;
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
      // Playing never borrows the primary look: lilac fill + stop icon + label + progress bar.
      variant={isPlaying ? 'secondary' : variant}
      size={size}
      block={block}
      disabled={disabled || !buffer}
      onClick={onClick}
      aria-label={isPlaying ? `Stop: ${name}` : name}
      icon={isPlaying ? <StopIcon className={iconClass} /> : <PlayIcon className={iconClass} />}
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
