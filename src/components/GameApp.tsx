'use client';

/**
 * App root (spec 03): <GameProvider> + phase → screen switch.
 * Screens are prop-less and read/dispatch through `useGame()` from '@/game'.
 */
import { useState, type ComponentType } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@radix-ui/react-icons';
import {
  GameProvider,
  defaultChainSettings,
  defaultQuickPlaySettings,
  getLinkPosition,
  useGame,
  type GameAction,
  type Phase,
} from '@/game';
import { cx } from '@/components/ui';
import HomeScreen from '@/screens/HomeScreen';
import SetupScreen from '@/screens/SetupScreen';
import MicPrimerScreen from '@/screens/MicPrimerScreen';
import PassScreen from '@/screens/PassScreen';
import RecordScreen from '@/screens/RecordScreen';
import ImitateScreen from '@/screens/ImitateScreen';
import RevealScreen from '@/screens/RevealScreen';
import TurnResultScreen from '@/screens/TurnResultScreen';
import RecapScreen from '@/screens/RecapScreen';
import ChainRevealScreen from '@/screens/ChainRevealScreen';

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
  chainReveal: ChainRevealScreen,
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
    ['Chain (defaults)', () => ({ type: 'START_GAME', settings: defaultChainSettings() })],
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
  chainReveal: [
    ['Play again', () => ({ type: 'PLAY_AGAIN' })],
    ['New game', () => ({ type: 'NEW_GAME' })],
  ],
};

/**
 * Development-only flow walker. Never rendered in production builds.
 * Collapsed: a 20x56 low-opacity tab on the right edge, vertically centred. It sits
 * inside the screen's 20px side padding, so it never covers header, content or thumb
 * zone. Tap it to slide a panel out to its left.
 */
function DebugStrip() {
  const { state, dispatch } = useGame();
  const [open, setOpen] = useState(false);
  const turn = state.turns[state.currentTurn];
  const link = getLinkPosition(state); // Chain only

  return (
    <div className="pointer-events-none fixed top-1/2 right-0 z-50 flex -translate-y-1/2 items-center text-xs">
      {open && (
        <div
          id="dev-panel"
          className="pointer-events-auto mr-1 flex w-60 max-w-[calc(100vw-2rem)] flex-col gap-1.5 rounded-lg border border-bg/30 bg-navy p-2 font-mono text-bg/80"
        >
          <div className="font-mono text-bg">
            dev · {state.phase}
            {state.settings ? ` · ${state.currentTurn + 1}/${state.turns.length}` : ''}
            {link ? ` · link ${link.position}/${link.total}` : ''}
          </div>
          <div className="font-mono break-all">
            {state.gameId} · mic {state.micReady ? 'on' : 'off'}
            {turn ? ` · listens ${turn.listensUsed} · ${turn.recorderId}→${turn.imitatorId}` : ''}
          </div>
          <div className="flex flex-wrap gap-1">
            {NEXT_ACTIONS[state.phase].map(([label, make]) => (
              <button
                key={label}
                type="button"
                onClick={() => dispatch(make())}
                className="rounded border border-bg/40 px-2 py-1 text-bg"
              >
                {label}
              </button>
            ))}
            {state.phase !== 'home' && (
              <button
                type="button"
                onClick={() => dispatch({ type: 'QUIT' })}
                className="rounded border border-bg/40 px-2 py-1 text-danger-fill"
              >
                Quit
              </button>
            )}
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="dev-panel"
        aria-label={open ? 'Close dev tools' : 'Open dev tools'}
        className={cx(
          'pointer-events-auto flex h-14 w-5 items-center justify-center rounded-l-md bg-navy font-mono text-sm text-bg transition-opacity',
          open ? 'opacity-100' : 'opacity-40 hover:opacity-80',
        )}
      >
        {open ? <ChevronRightIcon aria-hidden="true" /> : <ChevronLeftIcon aria-hidden="true" />}
      </button>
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
