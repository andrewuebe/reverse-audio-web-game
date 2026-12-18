'use client';

import { useState, type ReactNode } from 'react';
import { Cross2Icon, EyeNoneIcon, LockClosedIcon, MagicWandIcon, ShuffleIcon, StarFilledIcon } from '@radix-ui/react-icons';
import { getRandomPhrase } from '@/content/phrases';
import { getCurrentTurn, getTurnPeople, isChain, setClip, useGame } from '@/game';
import { BigTitle, Button, Card, ICON_INLINE, Screen, cx } from '@/components/ui';
import {
  RecordStage,
  TakeActions,
  TakeCard,
  TurnHeader,
  useStopPlaybackOnUnmount,
  useTurnRecorder,
} from '@/components/turn';

/**
 * Player A records the secret phrase (optionally from an idea), reviews it, locks it in (P9).
 *
 * Layout (spec 09, fits 360x600 without scrolling): compact title block, context block
 * (idea button or idea card), then the record stage as the flexible centre of the body.
 * After a good take the stage gives way to the take card and the footer holds the buttons.
 */
export default function RecordScreen() {
  const { state, dispatch } = useGame();
  const turn = getCurrentTurn(state);
  const { recorder, imitator } = getTurnPeople(state);
  const { rec, take, problem } = useTurnRecorder();
  const [seen, setSeen] = useState<string[]>([]);
  useStopPlaybackOnUnmount();

  if (!turn) return null;
  const a = recorder?.name || 'Recorder';
  const b = imitator?.name || 'the copycat';
  const prompt = turn.promptText;
  const busy = rec.status === 'recording' || rec.status === 'processing';
  // Chain link 1 (the starter): same screen, chain copy (UX-SPEC "Record (link 1)").
  const chain = isChain(state);

  const newIdea = () => {
    const text = getRandomPhrase(seen.slice(-20));
    setSeen((s) => [...s, text]);
    dispatch({ type: 'SET_PROMPT', text });
  };

  const lockIn = () => {
    if (!take) return;
    // Store before dispatching: the dispatch unmounts this screen.
    setClip(state.gameId, turn.index, 'original', take.buffer);
    setClip(state.gameId, turn.index, 'reversed', take.reversed);
    dispatch({ type: 'ORIGINAL_RECORDED' });
  };

  return (
    <Screen
      fit
      top={<TurnHeader who={a} />}
      bodyClassName="gap-5 short:gap-3"
      actions={
        take ? (
          <TakeActions
            buffer={take.buffer}
            playLabel="Play back"
            confirmLabel="Lock it in"
            confirmIcon={<LockClosedIcon aria-hidden="true" className="size-7 shrink-0 short:size-6" />}
            onRetake={rec.reset}
            onConfirm={lockIn}
          />
        ) : undefined
      }
    >
      <div className="flex shrink-0 flex-col gap-3 short:gap-2">
        {/* The header already names the recorder; the kicker is flavour and steps aside on tiny screens. */}
        <BigTitle
          kicker={
            <span className="inline-flex items-center gap-2 tiny:hidden">
              <EyeNoneIcon aria-hidden="true" className="size-[1.1em] shrink-0" />
              {chain ? 'Chain starter' : 'Secret recorder'}
            </span>
          }
          className="short:gap-1"
        >
          Record a secret phrase
        </BigTitle>
        {!prompt && !take && (
          <p className="text-body text-muted text-balance">
            Up to 5 seconds. Don’t let <strong className="text-ink">{chain ? 'anyone' : b}</strong> hear!
          </p>
        )}
      </div>

      {prompt ? (
        <Card tone="raised" className="flex shrink-0 flex-col gap-1 tiny:p-3 motion-safe:animate-[pop-in_220ms_ease-out_both]">
          {take ? (
            <p className="font-quote text-lead text-balance">
              <span className="sr-only">Say this: </span>“{prompt}”
            </p>
          ) : (
            <>
              <div className="-my-2 -mr-1 flex items-center gap-1">
                <p className="mr-auto font-display text-note font-semibold uppercase tracking-widest text-secondary">
                  Say this
                </p>
                <IconButton label="Another idea" disabled={busy} onClick={newIdea}>
                  <ShuffleIcon className="size-5" />
                </IconButton>
                <IconButton label="Clear idea" disabled={busy} onClick={() => dispatch({ type: 'SET_PROMPT' })}>
                  <Cross2Icon className="size-5" />
                </IconButton>
              </div>
              <p className="line-clamp-3 font-quote text-lead text-balance">“{prompt}”</p>
            </>
          )}
        </Card>
      ) : (
        !take && (
          <Button
            variant="secondary"
            block
            disabled={busy}
            onClick={newIdea}
            icon={<MagicWandIcon className="size-6" />}
            className="shrink-0"
          >
            Give me an idea
          </Button>
        )
      )}

      {take ? (
        <div className="flex min-h-0 flex-1 flex-col justify-center-safe">
          <TakeCard
            buffer={take.buffer}
            durationSec={take.durationSec}
            title={
              <>
                Got it! <StarFilledIcon aria-hidden="true" className={cx(ICON_INLINE, 'text-success')} />
              </>
            }
            className="tiny:p-3"
          />
        </div>
      ) : (
        <RecordStage rec={rec} problem={problem} hint="Hold, talk, let go" className="min-h-0 flex-1" />
      )}
    </Screen>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-12 min-h-12 min-w-12 shrink-0 items-center justify-center rounded-full bg-surface font-display text-lead text-ink transition-transform duration-100 active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-40"
    >
      <span aria-hidden="true" className="flex">
        {children}
      </span>
    </button>
  );
}
