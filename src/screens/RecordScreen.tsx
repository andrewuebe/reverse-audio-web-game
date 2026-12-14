'use client';

import { useState } from 'react';
import { getRandomPhrase } from '@/content/phrases';
import { getCurrentTurn, getTurnPeople, setClip, useGame } from '@/game';
import { BigTitle, Button, Card, Screen } from '@/components/ui';
import {
  RecordStage,
  TakeActions,
  TakeCard,
  TurnHeader,
  useStopPlaybackOnUnmount,
  useTurnRecorder,
} from '@/components/turn';

/** Player A records the secret phrase (optionally from an idea), reviews it, locks it in (P9). */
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
      top={<TurnHeader who={a} />}
      actions={
        take ? (
          <TakeActions
            buffer={take.buffer}
            playLabel="Play it back"
            confirmLabel="Lock it in 🔒"
            onRetake={rec.reset}
            onConfirm={lockIn}
          />
        ) : (
          <RecordStage rec={rec} problem={problem} hint="Hold, talk, let go" />
        )
      }
    >
      <div className="flex flex-col gap-4">
        <BigTitle kicker="🤫 Secret recorder">{a}, record a secret phrase</BigTitle>
        <p className="text-lead text-muted">
          Up to 5 seconds. Don’t let <strong className="text-ink">{b}</strong> hear!
        </p>

        {prompt ? (
          <Card tone="accent" className="flex flex-col gap-3 motion-safe:animate-pop-in">
            <p className="font-display text-body font-semibold uppercase tracking-widest opacity-70">Say this</p>
            <p className="font-display text-title font-bold text-balance">“{prompt}”</p>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="secondary" disabled={busy} onClick={newIdea}>
                🎲 Another
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => dispatch({ type: 'SET_PROMPT' })}
              >
                ✕ Clear
              </Button>
            </div>
          </Card>
        ) : (
          !take && (
            <Button variant="secondary" block disabled={busy} onClick={newIdea}>
              💡 Give me an idea
            </Button>
          )
        )}

        {take && <TakeCard buffer={take.buffer} durationSec={take.durationSec} title="Got it! 🎉" />}
      </div>
    </Screen>
  );
}
