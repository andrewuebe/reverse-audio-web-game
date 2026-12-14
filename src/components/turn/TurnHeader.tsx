'use client';

import { useState } from 'react';
import { getTurnPeople, useGame } from '@/game';
import { Avatar, Button, Pill, Sheet, cx } from '@/components/ui';

export interface TurnHeaderProps {
  /** Whose moment it is (shown with an avatar). Omit to show only the counter. */
  who?: string;
  className?: string;
}

/**
 * Compact header for every turn screen: "Turn x of y", whose turn, and a quit
 * button that asks for confirmation before dropping the game.
 */
export function TurnHeader({ who, className }: TurnHeaderProps) {
  const { state, dispatch } = useGame();
  const [confirmQuit, setConfirmQuit] = useState(false);
  const total = state.turns.length;
  const { team } = getTurnPeople(state);

  return (
    <div className={cx('flex w-full items-center gap-2', className)}>
      {total > 0 && (
        <Pill tone="neutral" className="shrink-0 tabular-nums">
          Turn {state.currentTurn + 1}/{total}
        </Pill>
      )}
      {team && (
        <Pill tone={team.id === 'A' ? 'teamA' : 'teamB'} className="min-w-0 shrink truncate">
          {team.name}
        </Pill>
      )}
      {who && (
        <span className="flex min-w-0 items-center gap-2">
          <Avatar name={who} size="sm" />
          <span className="truncate font-display text-body font-semibold">{who}</span>
        </span>
      )}
      <button
        type="button"
        onClick={() => setConfirmQuit(true)}
        aria-label="Quit game"
        className="ml-auto -mr-2 flex size-14 shrink-0 items-center justify-center rounded-full font-display text-lead text-muted active:bg-surface-2 short:size-11"
      >
        ✕
      </button>
      <Sheet
        open={confirmQuit}
        onClose={() => setConfirmQuit(false)}
        title="Quit this game?"
        actions={
          <>
            <Button block onClick={() => setConfirmQuit(false)}>
              Keep playing
            </Button>
            <Button block variant="danger" onClick={() => dispatch({ type: 'QUIT' })}>
              Quit game
            </Button>
          </>
        }
      >
        <p className="text-muted">Scores and recordings from this game will be lost.</p>
      </Sheet>
    </div>
  );
}
