'use client';

import { SpeakerLoudIcon } from '@radix-ui/react-icons';
import { PlayIcon } from '@/components/audio';
import { Card, cx } from '@/components/ui';

export interface HeadlineTile {
  /** "The target" / "Where it ended". */
  title: string;
  /** "Ana, backwards" / "Dev's copy". */
  sub: string;
  playing: boolean;
  disabled?: boolean;
  onTap(): void;
}

export interface ChainHeadlineProps {
  target: HeadlineTile;
  ending: HeadlineTile;
}

// Clip identity for the idle play disc (spec 16): literal class strings so Tailwind can see them.
const DISC = { target: 'bg-clip-original', ending: 'bg-clip-flipped' } as const;

function Tile({ title, sub, playing, disabled, onTap, disc }: HeadlineTile & { disc: string }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={playing}
      aria-label={playing ? `Stop: ${title}, ${sub}` : `Play: ${title}, ${sub}`}
      onClick={onTap}
      className={cx(
        'flex min-h-0 min-w-0 flex-col items-start justify-between gap-1 rounded-button border-2 p-3 text-left tiny:p-2.5',
        // A floor, not a fixed height: a title that wraps grows the tile instead of clipping.
        'min-h-32 short:min-h-28 tiny:min-h-24',
        'transition-[transform,background-color,border-color] duration-150 active:translate-y-0.5 disabled:opacity-40',
        playing ? 'border-secondary bg-secondary-soft' : 'border-line bg-bg',
      )}
    >
      {playing ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-play px-2.5 py-0.5 font-display text-note font-bold text-play-ink">
          <SpeakerLoudIcon aria-hidden="true" className="size-[1.1em] shrink-0 motion-safe:animate-pulse" />
          Playing…
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={cx('inline-flex size-8 items-center justify-center rounded-full text-navy tiny:size-7', disc)}
        >
          <PlayIcon className="size-4" />
        </span>
      )}
      <span className="flex w-full min-w-0 flex-col">
        <span className="font-display text-body leading-tight font-bold text-balance tiny:text-note">{title}</span>
        {/* Ink while playing: muted drops under 4.5:1 on the lavender tint over stage. */}
        <span className={cx('truncate text-note', playing ? 'text-ink' : 'text-muted')}>{sub}</span>
      </span>
    </button>
  );
}

/**
 * The headline pair (RV1): the target (original reversed) next to where the chain ended
 * (last link raw). Both stay tappable after the auto-play; a playing tile gets the lavender
 * tint + border and the speaker + "Playing…" chip, an idle one a play disc in its clip colour (spec 16).
 * Reduced motion keeps the tint, drops the pulse.
 */
export function ChainHeadline({ target, ending }: ChainHeadlineProps) {
  return (
    <Card tone="stage" className="grid shrink-0 grid-cols-2 gap-2 p-2! short:p-2!" role="group" aria-label="Headline">
      <Tile {...target} disc={DISC.target} />
      <Tile {...ending} disc={DISC.ending} />
    </Card>
  );
}
