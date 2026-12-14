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
  /** Idle look (default `secondary`); playing always uses the `play` colour. */
  variant?: 'primary' | 'secondary';
  size?: 'lg' | 'xl';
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

  return (
    <Button
      variant={isPlaying ? 'primary' : variant}
      size={size}
      block={block}
      disabled={disabled || !buffer}
      onClick={onClick}
      aria-label={isPlaying ? `Stop: ${label}` : label}
      icon={isPlaying ? <StopIcon className="size-6" /> : <PlayIcon className="size-6" />}
      className={cx('relative overflow-hidden', isPlaying && 'bg-play text-play-ink', className)}
    >
      <span className="relative">{isPlaying ? playingLabel : label}</span>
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
