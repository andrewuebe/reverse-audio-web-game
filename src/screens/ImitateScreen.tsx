'use client';

import { useState } from 'react';
import { ListenPips, PlayButton } from '@/components/audio';
import { MAX_LISTENS, getClip, getCurrentTurn, getListensLeft, getTurnPeople, setClip, useGame } from '@/game';
import { BigTitle, Card, Screen, cx } from '@/components/ui';
import {
  RecordStage,
  TakeActions,
  TakeCard,
  TurnHeader,
  useStopPlaybackOnUnmount,
  useTurnRecorder,
} from '@/components/turn';

/**
 * Player B listens to the reversed original (max 3 plays, P7) and records an imitation.
 * Never shows the prompt text or plays the forward original.
 */
export default function ImitateScreen() {
  const { state, dispatch } = useGame();
  const turn = getCurrentTurn(state);
  const { imitator } = getTurnPeople(state);
  const { rec, take, problem } = useTurnRecorder();
  const [playing, setPlaying] = useState(false);
  useStopPlaybackOnUnmount();

  if (!turn) return null;
  const b = imitator?.name || 'Copycat';
  const reversed = getClip(state.gameId, turn.index, 'reversed');
  const left = getListensLeft(turn);
  const busy = rec.status === 'recording' || rec.status === 'processing';
  // No clip (e.g. dev skip) → nothing to listen to, so don't lock the mic.
  const unlocked = turn.listensUsed > 0 || !reversed;
  const outOfListens = left === 0 && !playing;

  const flip = () => {
    if (!take) return;
    // Store before dispatching: the dispatch unmounts this screen.
    setClip(state.gameId, turn.index, 'imitation', take.buffer);
    setClip(state.gameId, turn.index, 'imitationReversed', take.reversed);
    dispatch({ type: 'IMITATION_RECORDED' });
  };

  return (
    <Screen
      top={<TurnHeader who={b} />}
      actions={
        take ? (
          <TakeActions
            buffer={take.buffer}
            playLabel="Hear my take"
            confirmLabel="Flip it! 🔄"
            onRetake={rec.reset}
            onConfirm={flip}
          />
        ) : (
          <RecordStage
            rec={rec}
            problem={problem}
            hint="Copy every weird sound!"
            disabled={!unlocked}
            lockedHint="Listen first, then copy it"
          />
        )
      }
    >
      <div className="flex flex-col gap-4">
        <BigTitle kicker="🦜 Copycat">{b}, copy this backwards sound</BigTitle>

        <Card
          tone="raised"
          className={cx('flex flex-col items-center gap-4', playing && 'ring-4 ring-play')}
        >
          {reversed ? (
            <>
              <PlayButton
                buffer={reversed}
                label={left === MAX_LISTENS ? 'Listen' : 'Listen again'}
                playingLabel="Listening…"
                variant="primary"
                size="xl"
                block
                disabled={outOfListens || busy}
                onPlayStart={() => {
                  setPlaying(true);
                  dispatch({ type: 'LISTEN_USED' });
                }}
                onEnded={() => setPlaying(false)}
              />
              <ListenPips remaining={left} total={MAX_LISTENS} />
              {outOfListens && (
                <p className="text-center text-lead font-semibold text-muted">
                  No listens left, go with your gut 💪
                </p>
              )}
            </>
          ) : (
            <p className="text-center text-lead text-muted">No sound to copy this time, just wing it!</p>
          )}
        </Card>

        {take && <TakeCard buffer={take.buffer} durationSec={take.durationSec} title="Nice copy! 🦜" />}
      </div>
    </Screen>
  );
}
