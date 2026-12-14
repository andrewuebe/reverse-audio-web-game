'use client';

import type { Ref } from 'react';
import { PlayIcon, StopIcon } from '@/components/audio';
import { Avatar, cx } from '@/components/ui';

export interface ChainLinkRowProps {
  position: number;
  name: string;
  /** "backwards" (row 1, the target) or "copy". */
  sub: string;
  playing: boolean;
  disabled?: boolean;
  onTap(): void;
  ref?: Ref<HTMLLIElement>;
}

/**
 * One link of the chain (RV3): 56px row with number, avatar, name, sub-label and a round
 * play button. The playing row gets the play ring and its button turns into a lilac Stop.
 * The whole row is the tap target; the round button is its visual affordance.
 */
export function ChainLinkRow({ position, name, sub, playing, disabled, onTap, ref }: ChainLinkRowProps) {
  return (
    <li ref={ref} className="scroll-my-2">
      <button
        type="button"
        disabled={disabled}
        aria-pressed={playing}
        aria-label={playing ? `Stop link ${position}: ${name}, ${sub}` : `Play link ${position}: ${name}, ${sub}`}
        onClick={onTap}
        className={cx(
          'flex h-14 w-full min-w-0 items-center gap-3 rounded-button border-2 pr-1.5 pl-3 text-left',
          'transition-[transform,border-color,box-shadow] duration-150 active:translate-y-0.5 disabled:opacity-40',
          playing ? 'border-play bg-surface-2 ring-2 ring-inset ring-play' : 'border-line bg-surface',
        )}
      >
        <span aria-hidden="true" className="w-5 shrink-0 text-center font-display text-body font-bold text-muted">
          {position}
        </span>
        <Avatar name={name} size="sm" className="size-9!" />
        <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
          <span className="min-w-0 truncate font-display text-body font-bold">{name}</span>
          <span className="shrink-0 text-note text-muted">· {sub}</span>
        </span>
        <span
          aria-hidden="true"
          className={cx(
            'inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2',
            playing ? 'border-play bg-play text-play-ink' : 'border-line bg-surface-2 text-ink',
          )}
        >
          {playing ? <StopIcon className="size-5" /> : <PlayIcon className="size-5" />}
        </span>
      </button>
    </li>
  );
}
