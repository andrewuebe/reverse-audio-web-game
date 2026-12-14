'use client';

/**
 * App root (spec 03): <GameProvider> + phase → screen switch.
 * Screens are prop-less and read/dispatch through `useGame()` from '@/game'.
 */
import { useState, type ComponentType } from 'react';
import { GameProvider, defaultQuickPlaySettings, useGame, type GameAction, type Phase } from '@/game';
import HomeScreen from '@/screens/HomeScreen';
import SetupScreen from '@/screens/SetupScreen';
import MicPrimerScreen from '@/screens/MicPrimerScreen';
import PassScreen from '@/screens/PassScreen';
import RecordScreen from '@/screens/RecordScreen';
import ImitateScreen from '@/screens/ImitateScreen';
import RevealScreen from '@/screens/RevealScreen';
import TurnResultScreen from '@/screens/TurnResultScreen';
import RecapScreen from '@/screens/RecapScreen';

const SCREENS: Record<Phase, ComponentType> = {
  home: HomeScreen,
  setup: SetupScreen,
  micPrimer: MicPrimerScreen,
  passToRecorder: PassScreen,
  record: RecordScreen,
  passToImitator: PassScreen,
  imitate: ImitateScreen,
  reveal: RevealScreen,
  turnResult: TurnResultScreen,
  recap: RecapScreen,
};

const IS_DEV = process.env.NODE_ENV === 'development';

function PhaseSwitch() {
  const { state } = useGame();
  const Screen = SCREENS[state.phase];
  // Keyed so screen-local state (recording, playback, …) resets between phases and turns.
  return <Screen key={`${state.phase}-${state.currentTurn}`} />;
}

/** The natural next action(s) per phase, for the dev debug strip. */
const NEXT_ACTIONS: Record<Phase, Array<[string, () => GameAction]>> = {
  home: [
    ['Quick play', () => ({ type: 'QUICK_PLAY' })],
    ['Setup', () => ({ type: 'OPEN_SETUP' })],
  ],
  setup: [['Start (defaults)', () => ({ type: 'START_GAME', settings: defaultQuickPlaySettings() })]],
  micPrimer: [['Mic ready', () => ({ type: 'MIC_READY' })]],
  passToRecorder: [['Pass done', () => ({ type: 'PASS_CONFIRMED' })]],
  record: [
    ['Recorded', () => ({ type: 'ORIGINAL_RECORDED' })],
    ['Mic lost', () => ({ type: 'MIC_LOST' })],
  ],
  passToImitator: [['Pass done', () => ({ type: 'PASS_CONFIRMED' })]],
  imitate: [
    ['Listen', () => ({ type: 'LISTEN_USED' })],
    ['Imitated', () => ({ type: 'IMITATION_RECORDED' })],
    ['Mic lost', () => ({ type: 'MIC_LOST' })],
  ],
  reveal: [
    ['Correct', () => ({ type: 'JUDGE', verdict: 'correct' })],
    ['Close', () => ({ type: 'JUDGE', verdict: 'close' })],
    ['Miss', () => ({ type: 'JUDGE', verdict: 'miss' })],
  ],
  turnResult: [['Next turn', () => ({ type: 'NEXT_TURN' })]],
  recap: [
    ['Play again', () => ({ type: 'PLAY_AGAIN' })],
    ['New game', () => ({ type: 'NEW_GAME' })],
  ],
};

/** Development-only flow walker. Never rendered in production builds. */
function DebugStrip() {
  const { state, dispatch } = useGame();
  const [open, setOpen] = useState(false);
  const turn = state.turns[state.currentTurn];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-start p-1 text-xs">
      <div className="pointer-events-auto max-w-full rounded-lg border border-line bg-surface-2/95 text-muted shadow-pop-sm">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="px-2 py-1 font-mono"
          aria-expanded={open}
        >
          {open ? '▾' : '▸'} dev · {state.phase}
          {state.settings ? ` · ${state.currentTurn + 1}/${state.turns.length}` : ''}
        </button>
        {open && (
          <div className="flex flex-col gap-1 px-2 pb-2">
            <div className="font-mono">
              {state.gameId} · mic {state.micReady ? 'on' : 'off'}
              {turn ? ` · listens ${turn.listensUsed} · ${turn.recorderId}→${turn.imitatorId}` : ''}
            </div>
            <div className="flex flex-wrap gap-1">
              {NEXT_ACTIONS[state.phase].map(([label, make]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => dispatch(make())}
                  className="rounded border border-line bg-surface px-2 py-1 text-ink"
                >
                  {label}
                </button>
              ))}
              {state.phase !== 'home' && (
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'QUIT' })}
                  className="rounded border border-line bg-surface px-2 py-1 text-danger"
                >
                  Quit
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function GameApp() {
  return (
    <GameProvider>
      <PhaseSwitch />
      {IS_DEV && <DebugStrip />}
    </GameProvider>
  );
}

export default GameApp;
