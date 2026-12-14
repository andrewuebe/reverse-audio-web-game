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
 *
 * Layout (spec 09): compact title, listen card, record stage as the flexible centre.
 * Listen is the accent action while the mic is locked; once unlocked it drops to
 * secondary so the record button leads, and after a take the confirm is the only accent.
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
      fit
      top={<TurnHeader who={b} />}
      bodyClassName="gap-5 short:gap-3"
      actions={
        take ? (
          <TakeActions
            buffer={take.buffer}
            playLabel="Play back"
            confirmLabel="Flip it! 🔄"
            onRetake={rec.reset}
            onConfirm={flip}
          />
        ) : undefined
      }
    >
      {/* The header already names the copycat; the kicker is flavour and steps aside on tiny screens. */}
      <BigTitle kicker={<span className="tiny:hidden">🦜 Copycat</span>} className="shrink-0 short:gap-1">
        Copy this backwards sound
      </BigTitle>

      <Card
        tone="raised"
        className={cx(
          'flex shrink-0 flex-col items-center gap-3 short:gap-2 tiny:p-3',
          'transition-shadow duration-150',
          playing && 'ring-4 ring-inset ring-play',
        )}
      >
        {reversed ? (
          <>
            <PlayButton
              buffer={reversed}
              label={left === MAX_LISTENS ? 'Listen' : 'Listen again'}
              playingLabel="Listening…"
              variant={unlocked ? 'secondary' : 'primary'}
              size={unlocked ? 'lg' : 'xl'}
              block
              disabled={outOfListens || busy}
              onPlayStart={() => {
                setPlaying(true);
                dispatch({ type: 'LISTEN_USED' });
              }}
              onEnded={() => setPlaying(false)}
            />
            <div className="flex items-center gap-3">
              <ListenPips remaining={left} total={MAX_LISTENS} showLabel={!outOfListens} />
              {outOfListens && <p className="text-body font-semibold text-muted">Go with your gut 💪</p>}
            </div>
          </>
        ) : (
          <p className="text-center text-body text-muted">No sound to copy this time, just wing it!</p>
        )}
      </Card>

      {take ? (
        <div className="flex min-h-0 flex-1 flex-col justify-center-safe">
          <TakeCard buffer={take.buffer} durationSec={take.durationSec} title="Nice copy! 🦜" className="tiny:p-3" />
        </div>
      ) : (
        <RecordStage
          rec={rec}
          problem={problem}
          hint="Copy every weird sound!"
          disabled={!unlocked}
          lockedHint="Listen first, then copy it"
          className="min-h-0 flex-1"
        />
      )}
    </Screen>
  );
}
