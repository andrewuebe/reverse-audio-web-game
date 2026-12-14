'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { unlockAudio } from '@/audio';
import {
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MAX_ROUNDS,
  MIN_ROUNDS,
  MIN_SOLO_PLAYERS,
  MIN_TEAM_PLAYERS,
  normalizeSettings,
  useGame,
  validateSettings,
  type GameSettings,
  type Player,
  type TeamId,
} from '@/game';
import { Badge, Button, Screen, Stepper, cx } from '@/components/ui';
import { ModeToggle, PlayerRow } from '@/components/onboarding';
import {
  addPlayer,
  initialDraft,
  removePlayer,
  renamePlayer,
  renameTeam,
  setMode,
  setRounds,
  shuffleTeams,
  summarize,
  togglePlayerTeam,
} from '@/components/onboarding/setupDraft';

// Team colour is identity only (spec 09): card border + count pill, never text or fills.
const TEAM_STYLE: Record<TeamId, { border: string; tone: 'teamA' | 'teamB' }> = {
  A: { border: 'border-team-a', tone: 'teamA' },
  B: { border: 'border-team-b', tone: 'teamB' },
};

/** Spec 05: game setup (mode, players, teams, rounds). */
export default function SetupScreen() {
  const { state, dispatch } = useGame();
  const [draft, setDraft] = useState<GameSettings>(() => initialDraft(state.lastSettings));
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const inputs = useRef(new Map<string, HTMLInputElement>());
  const pendingFocus = useRef<string | null>(null);

  const teams = draft.mode === 'teams';
  const problems = useMemo(() => validateSettings(normalizeSettings(draft)), [draft]);
  const valid = problems.length === 0;
  const minPlayers = teams ? MIN_TEAM_PLAYERS : MIN_SOLO_PLAYERS;
  const full = draft.players.length >= MAX_PLAYERS;

  // Per-field name errors (empty only once the field is left).
  const nameErrors = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of draft.players) {
      const key = p.name.trim().toLowerCase();
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const errors = new Map<string, string>();
    for (const p of draft.players) {
      const key = p.name.trim().toLowerCase();
      if (!key) {
        if (p.id !== focusedId) errors.set(p.id, 'Needs a name');
      } else if ((counts.get(key) ?? 0) > 1) errors.set(p.id, 'Someone already has that name');
    }
    return errors;
  }, [draft.players, focusedId]);

  // Players in on-screen order (grouped by team in teams mode) for Enter-to-next.
  const ordered = useMemo<Player[]>(
    () =>
      teams
        ? [...draft.players.filter((p) => p.teamId === 'A'), ...draft.players.filter((p) => p.teamId === 'B')]
        : draft.players,
    [draft.players, teams],
  );

  useEffect(() => {
    const id = pendingFocus.current;
    if (!id) return;
    pendingFocus.current = null;
    inputs.current.get(id)?.focus();
  }, [draft.players]);

  const update = (fn: (d: GameSettings) => GameSettings) => setDraft((d) => fn(d));

  const add = () => {
    if (full) return;
    const next = addPlayer(draft);
    pendingFocus.current = next.players.at(-1)?.id ?? null;
    setDraft(next);
  };

  const onEnter = (id: string) => {
    const i = ordered.findIndex((p) => p.id === id);
    const nextPlayer = ordered[i + 1];
    if (nextPlayer) inputs.current.get(nextPlayer.id)?.focus();
    else if (!full) add();
    else inputs.current.get(id)?.blur();
  };

  const start = () => {
    if (!valid) return;
    void unlockAudio();
    dispatch({ type: 'START_GAME', settings: normalizeSettings(draft) });
  };

  const renderRow = (p: Player) => (
    <PlayerRow
      key={p.id}
      player={p}
      index={draft.players.indexOf(p)}
      inputRef={(el) => {
        if (el) inputs.current.set(p.id, el);
        else inputs.current.delete(p.id);
      }}
      error={nameErrors.get(p.id)}
      canRemove={draft.players.length > minPlayers}
      switchTo={teams ? teamName(draft, p.teamId === 'A' ? 'B' : 'A') : undefined}
      onSwitchTeam={teams ? () => update((d) => togglePlayerTeam(d, p.id)) : undefined}
      onRename={(name) => update((d) => renamePlayer(d, p.id, name))}
      onRemove={() => update((d) => removePlayer(d, p.id))}
      onEnter={() => onEnter(p.id)}
      isLast={ordered.at(-1)?.id === p.id && full}
      onFocusChange={(f) => setFocusedId((cur) => (f ? p.id : cur === p.id ? null : cur))}
    />
  );

  return (
    <Screen
      top={
        <>
          <Button variant="ghost" size="md" onClick={() => dispatch({ type: 'QUIT' })} className="-ml-3 px-3 text-lead" aria-label="Back to home">
            <span aria-hidden="true">←</span> Back
          </Button>
          <h1 className="font-display text-lead font-bold">New game</h1>
        </>
      }
      bodyClassName="gap-7 pb-10 short:gap-4 short:pb-3"
      actions={
        <>
          <p
            aria-live="polite"
            className={cx('text-center text-body', valid ? 'text-muted' : 'text-warn')}
          >
            {valid ? summarize(draft) : problems[0]}
          </p>
          <Button size="xl" block onClick={start} disabled={!valid}>
            Let&apos;s play!
          </Button>
        </>
      }
    >
      <section className="flex flex-col gap-3 short:gap-2" aria-labelledby="setup-mode">
        <h2 id="setup-mode" className="font-display text-body font-semibold text-muted">
          How are you playing?
        </h2>
        <ModeToggle value={draft.mode} onChange={(m) => update((d) => setMode(d, m))} />
      </section>

      <section className="flex flex-col gap-3 short:gap-2" aria-labelledby="setup-players">
        <div className="flex items-center justify-between gap-3">
          <h2 id="setup-players" className="font-display text-body font-semibold text-muted">
            Players <span className="tabular-nums">({draft.players.length}/{MAX_PLAYERS})</span>
          </h2>
          {teams && (
            <Button variant="secondary" size="md" onClick={() => update((d) => shuffleTeams(d))} icon="🔀" className="px-3 shadow-pop-sm">
              Shuffle teams
            </Button>
          )}
        </div>

        {teams ? (
          (['A', 'B'] as const).map((id) => {
            const members = ordered.filter((p) => p.teamId === id);
            const style = TEAM_STYLE[id];
            return (
              <div key={id} className={cx('flex flex-col gap-3 rounded-card border-l-8 bg-surface p-4 short:gap-2 short:p-3', style.border)}>
                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    value={teamName(draft, id, false)}
                    maxLength={MAX_NAME_LENGTH}
                    aria-label={`Team ${id} name`}
                    autoComplete="off"
                    autoCapitalize="words"
                    spellCheck={false}
                    placeholder={`Team ${id}`}
                    onChange={(e) => update((d) => renameTeam(d, id, e.target.value))}
                    onFocus={(e) => {
                      const el = e.currentTarget;
                      window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
                    }}
                    className="min-h-12 min-w-0 flex-1 rounded-button border-2 border-transparent bg-transparent px-2 font-display text-lead font-bold text-ink outline-none focus:border-secondary focus:bg-surface-2"
                  />
                  <Badge tone={style.tone} className="shrink-0 tabular-nums">
                    {members.length}
                  </Badge>
                </div>
                {members.length > 0 ? (
                  <ul className="flex flex-col gap-3 short:gap-2">{members.map(renderRow)}</ul>
                ) : (
                  <p className="text-body text-muted">Tap a player&apos;s face to move them here.</p>
                )}
              </div>
            );
          })
        ) : (
          <ul className="flex flex-col gap-3 short:gap-2">{draft.players.map(renderRow)}</ul>
        )}

        {teams && <p className="text-note text-muted">Tap a face to switch teams.</p>}

        <Button variant="secondary" block onClick={add} disabled={full} icon="＋">
          {full ? `${MAX_PLAYERS} players max` : 'Add player'}
        </Button>
      </section>

      {/* One compact card (spec 09): label left, stepper right, explainer under it. */}
      <section className="flex flex-col gap-1 rounded-card bg-surface p-4 short:p-3" aria-labelledby="setup-rounds">
        <div className="flex items-center justify-between gap-3">
          <h2 id="setup-rounds" className="font-display text-body font-semibold text-ink">
            Rounds
          </h2>
          <Stepper
            label="Rounds"
            hideLabel
            value={draft.rounds}
            min={MIN_ROUNDS}
            max={MAX_ROUNDS}
            onChange={(r) => update((d) => setRounds(d, r))}
          />
        </div>
        <p className="text-note text-muted">
          {teams ? 'Each team records' : 'Everyone records'} {draft.rounds === 1 ? 'once' : `${draft.rounds} times`}.
        </p>
      </section>

      {problems.length > 1 && (
        <ul className="flex flex-col gap-1 rounded-card border-2 border-warn/60 p-4 text-body text-warn" aria-label="Fix these to start">
          {problems.map((p) => (
            <li key={p}>• {p}</li>
          ))}
        </ul>
      )}
    </Screen>
  );
}

function teamName(draft: GameSettings, id: TeamId, fallback = true): string {
  const name = draft.teams.find((t) => t.id === id)?.name ?? '';
  return fallback ? name.trim() || `Team ${id}` : name;
}
