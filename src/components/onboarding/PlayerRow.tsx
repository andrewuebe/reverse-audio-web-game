'use client';

import type { KeyboardEvent, Ref } from 'react';
import { Cross2Icon, WidthIcon } from '@radix-ui/react-icons';
import { MAX_NAME_LENGTH, type Player } from '@/game';
import { Avatar, cx } from '@/components/ui';
import { isDefaultName } from './setupDraft';

export interface PlayerRowProps {
  player: Player;
  index: number;
  inputRef?: Ref<HTMLInputElement>;
  error?: string;
  canRemove: boolean;
  /** Teams mode: label of the other team; avatar becomes a "switch team" button. */
  switchTo?: string;
  onRename: (name: string) => void;
  onRemove: () => void;
  onSwitchTeam?: () => void;
  onEnter: () => void;
  isLast: boolean;
  onFocusChange: (focused: boolean) => void;
}

/** Big, thumb-friendly editable player row: avatar · name input · remove. */
export function PlayerRow({
  player,
  index,
  inputRef,
  error,
  canRemove,
  switchTo,
  onRename,
  onRemove,
  onSwitchTeam,
  onEnter,
  isLast,
  onFocusChange,
}: PlayerRowProps) {
  const label = `Player ${index + 1} name`;
  const errorId = `${player.id}-error`;

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onEnter();
    }
  };

  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        {onSwitchTeam ? (
          <button
            type="button"
            onClick={onSwitchTeam}
            aria-label={`Move ${player.name || label} to ${switchTo}`}
            className="relative flex size-14 shrink-0 items-center justify-center rounded-full active:scale-95"
          >
            <Avatar name={player.name} />
            <span
              aria-hidden="true"
              className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-bg bg-navy text-[0.8rem] font-bold text-bg"
            >
              <WidthIcon className="size-3.5" />
            </span>
          </button>
        ) : (
          <Avatar name={player.name} />
        )}
        <input
          ref={inputRef}
          type="text"
          value={player.name}
          maxLength={MAX_NAME_LENGTH}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          autoComplete="off"
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint={isLast ? 'done' : 'next'}
          placeholder="Name"
          onChange={(e) => onRename(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={(e) => {
            onFocusChange(true);
            const el = e.currentTarget;
            if (isDefaultName(el.value)) el.select(); // typing replaces "Player 3"
            // Keep the field clear of the on-screen keyboard once it has opened.
            window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
          }}
          onBlur={() => onFocusChange(false)}
          className={cx(
            'min-h-14 min-w-0 flex-1 rounded-button border-2 bg-surface-2 px-3 font-display text-lead text-ink',
            'outline-none placeholder:text-muted/70 focus:border-secondary',
            error ? 'border-danger' : 'border-line',
          )}
        />
        <button
          type="button"
          onClick={onRemove}
          disabled={!canRemove}
          aria-label={`Remove ${player.name || label}`}
          className="flex h-14 w-11 shrink-0 items-center justify-center rounded-button text-lead text-muted hover:bg-surface active:bg-surface disabled:opacity-25"
        >
          <Cross2Icon aria-hidden="true" className="size-5" />
        </button>
      </div>
      {error && (
        <p id={errorId} className="pl-16 text-body text-danger">
          {error}
        </p>
      )}
    </li>
  );
}
