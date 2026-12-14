'use client';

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

function Tile({ title, sub, playing, disabled, onTap }: HeadlineTile) {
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
        'transition-[transform,box-shadow,border-color] duration-150 active:translate-y-0.5 disabled:opacity-40',
        playing ? 'border-play bg-surface ring-4 ring-play' : 'border-stage-line bg-surface/70',
      )}
    >
      {playing ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-play px-2.5 py-0.5 font-display text-note font-bold text-play-ink">
          <span aria-hidden="true" className="motion-safe:animate-pulse">
            🔊
          </span>
          Playing…
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="inline-flex size-8 items-center justify-center rounded-full bg-surface-2 text-ink tiny:size-7"
        >
          <PlayIcon className="size-4" />
        </span>
      )}
      <span className="flex w-full min-w-0 flex-col">
        <span className="font-display text-body leading-tight font-bold text-balance tiny:text-note">{title}</span>
        <span className="truncate text-note text-muted">{sub}</span>
      </span>
    </button>
  );
}

/**
 * The headline pair (RV1): the target (original reversed) next to where the chain ended
 * (last link raw). Both stay tappable after the auto-play; a playing tile gets the play ring
 * and "🔊 Playing…" label, an idle one a play icon. Reduced motion keeps the ring, drops the pulse.
 */
export function ChainHeadline({ target, ending }: ChainHeadlineProps) {
  return (
    <Card tone="stage" className="grid shrink-0 grid-cols-2 gap-2 p-2! short:p-2!" role="group" aria-label="Headline">
      <Tile {...target} />
      <Tile {...ending} />
    </Card>
  );
}
