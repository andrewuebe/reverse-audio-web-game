'use client';

/**
 * Spec 01 placeholder: design-system showcase + placeholder screen list.
 * Spec 03 replaces this with <GameProvider> + phase → screen switch.
 */
import { useState, type ComponentType } from 'react';
import { Avatar, BigTitle, Button, Card, Pill, Screen, Sheet, Stepper, TextField } from '@/components/ui';
import HomeScreen from '@/screens/HomeScreen';
import SetupScreen from '@/screens/SetupScreen';
import MicPrimerScreen from '@/screens/MicPrimerScreen';
import PassScreen from '@/screens/PassScreen';
import RecordScreen from '@/screens/RecordScreen';
import ImitateScreen from '@/screens/ImitateScreen';
import RevealScreen from '@/screens/RevealScreen';
import TurnResultScreen from '@/screens/TurnResultScreen';
import RecapScreen from '@/screens/RecapScreen';

const SCREENS: Array<[string, ComponentType]> = [
  ['HomeScreen', HomeScreen],
  ['SetupScreen', SetupScreen],
  ['MicPrimerScreen', MicPrimerScreen],
  ['PassScreen', PassScreen],
  ['RecordScreen', RecordScreen],
  ['ImitateScreen', ImitateScreen],
  ['RevealScreen', RevealScreen],
  ['TurnResultScreen', TurnResultScreen],
  ['RecapScreen', RecapScreen],
];

const SWATCHES = [
  ['bg-bg border-2 border-line', 'bg'],
  ['bg-surface', 'surface'],
  ['bg-surface-2', 'surface-2'],
  ['bg-accent', 'accent'],
  ['bg-rec', 'rec'],
  ['bg-play', 'play'],
  ['bg-success', 'success'],
  ['bg-warn', 'warn'],
  ['bg-danger', 'danger'],
  ['bg-team-a', 'team-a'],
  ['bg-team-b', 'team-b'],
  ['bg-muted', 'muted'],
] as const;

export function GameApp() {
  const [preview, setPreview] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [rounds, setRounds] = useState(2);
  const [name, setName] = useState('');

  if (preview !== null) {
    const [, Preview] = SCREENS[preview];
    return (
      <div className="relative">
        <Preview />
        <Button variant="secondary" className="fixed right-5 bottom-[max(env(safe-area-inset-bottom),1rem)]" onClick={() => setPreview(null)}>
          ← Showcase
        </Button>
      </div>
    );
  }

  return (
    <Screen
      top={
        <>
          <span className="font-display text-lead font-bold">Backtalk</span>
          <Pill tone="accent" className="ml-auto">
            Design system
          </Pill>
        </>
      }
      actions={
        <>
          <Button size="xl" block onClick={() => setSheetOpen(true)}>
            Quick play
          </Button>
          <Button variant="ghost" block>
            Set up a game
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-8 pb-4">
        <section className="flex flex-col gap-4 pt-4">
          <BigTitle size="hero" kicker="Say it. Flip it. Say it back.">
            <span className="text-accent">Back</span>talk
          </BigTitle>
          <p className="text-lead text-muted">Imitate your friends’ voices played backwards. Hilarity guaranteed.</p>
        </section>

        <section className="flex flex-col gap-3" aria-label="Audio states">
          <h2 className="font-display text-lead font-bold">Audio states</h2>
          <div className="flex flex-wrap gap-2">
            <Pill tone="rec">
              <span className="size-2.5 rounded-full bg-rec-ink motion-safe:animate-pulse" aria-hidden="true" /> Recording
            </Pill>
            <Pill tone="play">▶ Playing</Pill>
            <Pill>Idle</Pill>
            <Pill tone="success">✅ Nailed it</Pill>
            <Pill tone="warn">🤏 Close</Pill>
            <Pill tone="danger">❌ Miss</Pill>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Card tone="rec" className="flex flex-col items-start gap-1">
              <span className="font-display text-title font-bold leading-none">REC</span>
              <span className="text-body">Hold to record</span>
            </Card>
            <Card tone="play" className="flex flex-col items-start gap-1">
              <span className="font-display text-title font-bold leading-none">▶ 3</span>
              <span className="text-body">Listens left</span>
            </Card>
          </div>
        </section>

        <section className="flex flex-col gap-3" aria-label="Colour tokens">
          <h2 className="font-display text-lead font-bold">Tokens</h2>
          <div className="grid grid-cols-4 gap-3">
            {SWATCHES.map(([cls, label]) => (
              <div key={label} className="flex flex-col items-center gap-1">
                <span className={`h-12 w-full rounded-2xl ${cls}`} />
                <span className="text-sm text-muted">{label}</span>
              </div>
            ))}
          </div>
        </section>

        <Card className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            {['Player 1', 'Player 2', 'Sam', 'Zoë', 'Max'].map((n) => (
              <Avatar key={n} name={n} />
            ))}
          </div>
          <TextField label="Player name" placeholder="Who’s playing?" value={name} onChange={(e) => setName(e.target.value)} hint="Up to 12 letters" maxLength={12} />
          <Stepper label="Rounds" value={rounds} onChange={setRounds} min={1} max={5} />
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary">Secondary</Button>
            <Button variant="danger">Danger</Button>
            <Button disabled>Disabled</Button>
          </div>
        </Card>

        <section className="flex flex-col gap-3" aria-label="Placeholder screens">
          <h2 className="font-display text-lead font-bold">Screens</h2>
          <ul className="flex flex-col gap-2">
            {SCREENS.map(([label], i) => (
              <li key={label}>
                <button
                  type="button"
                  onClick={() => setPreview(i)}
                  className="flex min-h-14 w-full items-center justify-between rounded-button bg-surface px-5 text-left font-display text-lead font-semibold active:bg-surface-2"
                >
                  {label}
                  <span aria-hidden="true" className="text-muted">
                    →
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="How it works"
        actions={
          <Button block onClick={() => setSheetOpen(false)}>
            Got it
          </Button>
        }
      >
        <ol className="flex list-decimal flex-col gap-2 pl-6 text-lead">
          <li>Record a silly phrase.</li>
          <li>Your friend hears it backwards and copies it.</li>
          <li>We flip their copy. Did they say it?</li>
        </ol>
      </Sheet>
    </Screen>
  );
}

export default GameApp;
