'use client';

import { PlayIcon, StopIcon } from '@/components/audio';
import { Button, Card, cx } from '@/components/ui';

export interface PhraseRowProps {
  text: string;
  /** The idea text is showing (bigger, ink, the quote face) rather than a question/prompt (muted). */
  quoted: boolean;
  playing: boolean;
  disabled?: boolean;
  onTap(): void;
}

/** RV2: "What did Ana actually say?" → the phrase, with a small "Original" replay. */
export function PhraseRow({ text, quoted, playing, disabled, onTap }: PhraseRowProps) {
  return (
    <Card
      tone="raised"
      className={cx(
        'flex shrink-0 items-center gap-3 py-2! pr-2! pl-4! transition-shadow duration-150',
        playing && 'ring-2 ring-inset ring-play',
      )}
    >
      <p
        aria-live="polite"
        className={cx(
          'line-clamp-2 min-w-0 flex-1 leading-tight [overflow-wrap:anywhere]',
          quoted ? 'font-quote text-lead tracking-normal text-ink' : 'font-display text-body font-bold text-muted',
        )}
      >
        {text}
      </p>
      <Button
        variant="secondary"
        size="md"
        disabled={disabled}
        aria-pressed={playing}
        aria-label={playing ? 'Stop the original' : 'Play the original'}
        onClick={onTap}
        className={cx('min-w-24 shrink-0 px-3!', playing && 'border-play! bg-play! text-play-ink!')}
      >
        {/* Under 380px the idle play icon gives way so the question keeps two lines; playing always
            shows the stop icon (with the shorter "Stop" label, so the width holds). */}
        {playing ? (
          <StopIcon className="size-5 shrink-0" />
        ) : (
          <PlayIcon className="size-5 shrink-0 max-[379px]:hidden" />
        )}
        {playing ? 'Stop' : 'Original'}
      </Button>
    </Card>
  );
}
