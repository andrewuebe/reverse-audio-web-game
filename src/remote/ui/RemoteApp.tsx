'use client';

/**
 * Back & Forth: the screen router for `/r` and `/r/<id>` (work package R5).
 *
 * The game id is read in the browser from `window.location.pathname`, never from server params:
 * the service worker serves one cached `/r` page for every `/r/<id>`, so the HTML cannot know the
 * id. The server render and the first client render are both the loading screen.
 *
 * Which screen to show is decided by the pure `decideScreen` in ./route.ts; this file only keeps
 * the few flags that live for one page visit and wires the screens to the engine.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useRemoteGame } from '@/remote/client';
import { goToPath, useClientPath, useUiGame } from './hooks';
import { NewSoundBanner } from './parts';
import { DEFAULT_FRIEND_NAME, decideScreen, parseRemotePath, remotePath, type ServeKind } from './route';
import { ColdOpenScreen } from './screens/ColdOpenScreen';
import { CopierRevealScreen } from './screens/CopierRevealScreen';
import { CopyScreen } from './screens/CopyScreen';
import { DisplacedScreen, SeatPickerScreen } from './screens/SeatScreens';
import { SenderRevealScreen } from './screens/SenderRevealScreen';
import { StallScreen } from './screens/StallScreen';
import { ErrorScreen, ExpiredScreen, LoadingScreen } from './screens/StatusScreens';
import { ServeFlow } from './serve/ServeFlow';
import { WaitingScreen } from './serve/WaitingScreen';
import { uiStore } from './uiStore';

/** A sound this browser sent during this page visit ("Sent, now tell them"). */
interface FreshMark {
  gameId: string;
  round: number;
}

const startNewGame = () => goToPath(remotePath());

export function RemoteApp() {
  const path = useClientPath();
  const router = useRouter();
  const [fresh, setFresh] = useState<FreshMark | null>(null);

  // Server render and hydration: the URL is not known yet.
  if (path === null) return <LoadingScreen />;

  const target = parseRemotePath(path);
  if (target.kind === 'invalid') return <ExpiredScreen friend={null} onFresh={startNewGame} />;

  if (target.kind === 'new') {
    return (
      <ServeFlow
        kind="new"
        onDone={(gameId) => {
          setFresh({ gameId, round: 1 });
          // Same page, new URL: no reload, so the game opens on "Sent, now tell them".
          goToPath(remotePath(gameId), 'replace');
        }}
        onCancel={() => router.push('/')}
      />
    );
  }

  const gameId = target.id;
  return (
    <GameRoute
      key={gameId}
      gameId={gameId}
      freshRound={fresh?.gameId === gameId ? fresh.round : null}
      onServed={(round) => setFresh({ gameId, round })}
    />
  );
}

interface GameRouteProps {
  gameId: string;
  freshRound: number | null;
  /** This browser may have just sent round `round` (the view says whether it really did). */
  onServed: (round: number) => void;
}

function GameRoute({ gameId, freshRound, onServed }: GameRouteProps) {
  const game = useRemoteGame(gameId);
  const marks = useUiGame(gameId);
  const [heard, setHeard] = useState(false);
  const [revealing, setRevealing] = useState<{ round: number; autoPlay: boolean } | null>(null);
  const [serving, setServing] = useState<{ kind: ServeKind; fromRound: number } | null>(null);

  const decision = decideScreen(game, {
    heard,
    seenRound: marks.seen,
    revealing: revealing?.round ?? null,
    serving: serving?.kind ?? null,
    freshRound,
  });

  const view = game.view;
  const friend = game.friendName ?? DEFAULT_FRIEND_NAME;

  switch (decision.screen) {
    case 'loading':
      return <LoadingScreen />;

    case 'error':
      return <ErrorScreen onRetry={() => void game.refresh()} />;

    case 'expired':
      return <ExpiredScreen friend={game.friendName} onFresh={startNewGame} />;

    case 'displaced':
      return <DisplacedScreen gameId={gameId} game={game} onStartOwn={startNewGame} />;

    case 'seat-picker':
      return view ? <SeatPickerScreen game={game} view={view} onStartOwn={startNewGame} /> : <LoadingScreen />;

    case 'cold-open':
      return (
        <ColdOpenScreen
          game={game}
          round={decision.round}
          friend={friend}
          daysLeft={view?.daysLeft ?? 1}
          onHeard={() => setHeard(true)}
        />
      );

    case 'copy':
      return (
        <CopyScreen
          key={`copy-${decision.round.n}`}
          gameId={gameId}
          game={game}
          round={decision.round}
          friend={friend}
          alreadyHeard={heard}
          onSent={(round) => setRevealing({ round, autoPlay: true })}
        />
      );

    case 'copier-reveal': {
      const round = decision.round;
      return (
        <CopierRevealScreen
          key={`reveal-${round.n}`}
          gameId={gameId}
          game={game}
          round={round}
          friend={friend}
          autoPlay={revealing?.round === round.n && revealing.autoPlay}
          startRevealed={marks.revealed >= round.n}
          banner={decision.newSound ? <NewSoundBanner friend={friend} onGo={() => setRevealing(null)} /> : undefined}
          onEngage={() => setRevealing((held) => (held?.round === round.n ? held : { round: round.n, autoPlay: false }))}
          onSendBack={() => setServing({ kind: 'reply', fromRound: view?.round ?? round.n })}
        />
      );
    }

    case 'sender-reveal': {
      const round = decision.round;
      return (
        <SenderRevealScreen
          key={`theirs-${round.n}`}
          game={game}
          round={round}
          friend={friend}
          onContinue={() => uiStore.markSeen(gameId, round.n)}
        />
      );
    }

    case 'stall':
      return (
        <StallScreen
          gameId={gameId}
          game={game}
          friend={friend}
          round={view?.round ?? 1}
          daysLeft={view?.daysLeft ?? 1}
          onSendAnother={() => setServing({ kind: 'another', fromRound: view?.round ?? 1 })}
        />
      );

    case 'serve': {
      // ServeFlow settles a lost race (SB3) itself; afterwards the view says what to show.
      const close = () => {
        setServing(null);
        setRevealing(null);
      };
      return (
        <ServeFlow
          kind={decision.kind}
          gameId={gameId}
          game={game}
          onDone={() => {
            if (serving) onServed(serving.fromRound + 1);
            close();
          }}
          onCancel={() => setServing(null)}
        />
      );
    }

    case 'waiting':
      return <WaitingScreen gameId={gameId} game={game} fresh={decision.fresh} />;
  }
}
