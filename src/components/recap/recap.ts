/**
 * Pure helpers for the recap screen (spec 07): highlight selection, "clip of the game",
 * share metadata, winner copy. No React, no DOM.
 */
import { slugify, type ShareResult } from '@/audio';
import type { ClipKind, ScoreRow, Turn, Verdict } from '@/game';

/** Playback / share order of a turn's clips (P11). */
export const CLIP_ORDER: readonly ClipKind[] = ['original', 'reversed', 'imitation', 'imitationReversed'];

export const CLIP_LABELS: Record<ClipKind, string> = {
  original: 'Original',
  reversed: 'Backwards',
  imitation: 'The copy',
  imitationReversed: 'Flipped back',
};

export interface Highlight {
  turn: Turn;
  /** Clip kinds actually present for this turn, in CLIP_ORDER. */
  kinds: ClipKind[];
}

/** Keep only the kinds that exist, in canonical order. */
export function presentKinds(available: Iterable<ClipKind>): ClipKind[] {
  const set = new Set(available);
  return CLIP_ORDER.filter((k) => set.has(k));
}

/** A turn makes the reel once it was judged or has any audio. */
export function buildHighlights(turns: readonly Turn[], kindsFor: (turnIndex: number) => Iterable<ClipKind>): Highlight[] {
  return turns
    .map((turn) => ({ turn, kinds: presentKinds(kindsFor(turn.index)) }))
    .filter((h) => h.turn.verdict !== undefined || h.kinds.length > 0);
}

const VERDICT_FUN: Record<Verdict, number> = { miss: 3, close: 2, correct: 1 };

/**
 * Index (turn.index) of the funniest highlight: miss > close > correct, then more clips,
 * then more listens used, then the earlier turn. Null with fewer than two highlights or no audio.
 */
export function pickClipOfTheGame(highlights: readonly Highlight[]): number | null {
  if (highlights.length < 2) return null;
  let best: Highlight | null = null;
  const score = (h: Highlight) => [h.turn.verdict ? VERDICT_FUN[h.turn.verdict] : 0, h.kinds.length, h.turn.listensUsed];
  for (const h of highlights) {
    if (h.kinds.length === 0) continue;
    if (!best) {
      best = h;
      continue;
    }
    const a = score(h);
    const b = score(best);
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) {
        if (a[i] > b[i]) best = h;
        break;
      }
    }
  }
  return best ? best.turn.index : null;
}

/** Featured highlight first, the rest in play order. */
export function orderHighlights(highlights: readonly Highlight[], featured: number | null): Highlight[] {
  if (featured === null) return [...highlights];
  const first = highlights.filter((h) => h.turn.index === featured);
  return [...first, ...highlights.filter((h) => h.turn.index !== featured)];
}

/** "Ana", "Ana & Ben", "Ana, Ben & Cy". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

export interface ShareMetaText {
  filename: string;
  title: string;
  text: string;
}

/** Filename `backwords-{recorder}-{imitator}.wav` (slugified) + share sheet copy. */
export function shareMetaFor(recorderName: string | undefined, imitatorName: string | undefined): ShareMetaText {
  const a = recorderName?.trim() || 'Someone';
  const b = imitatorName?.trim() || 'their friend';
  return {
    filename: `backwords-${slugify(recorderName ?? '', 'recorder')}-${slugify(imitatorName ?? '', 'imitator')}.wav`,
    title: `BackWords: can you tell what ${a} said?`,
    text: `${a} said it, ${b} tried to say it backwards. Can you tell what ${a} said?`,
  };
}

export interface Headline {
  title: string;
  subtitle: string;
}

/** Banner copy for the winner(s). */
export function winnerHeadline(winners: readonly ScoreRow[]): Headline {
  if (winners.length === 0) return { title: 'Game over!', subtitle: 'Thanks for playing' };
  const pts = winners[0].points;
  const ptsLabel = `${pts} ${pts === 1 ? 'point' : 'points'}`;
  if (winners.length === 1) return { title: `${winners[0].name} wins!`, subtitle: ptsLabel };
  return { title: "It's a tie!", subtitle: `${joinNames(winners.map((w) => w.name))} · ${ptsLabel} each` };
}

/** Competition ranks for sorted rows (ties share a rank): [5,5,3] → [1,1,3]. */
export function rankScores(rows: readonly ScoreRow[]): number[] {
  return rows.map((r) => rows.findIndex((x) => x.points === r.points) + 1);
}

/** Feedback line after a share attempt; null = say nothing (user cancelled). */
export function shareFeedback(result: ShareResult): { text: string; tone: 'success' | 'danger' } | null {
  switch (result) {
    case 'shared':
      return { text: 'Shared!', tone: 'success' };
    case 'downloaded':
      return { text: 'Saved to downloads', tone: 'success' };
    case 'failed':
      return { text: "Couldn't share that one. Try again?", tone: 'danger' };
    default:
      return null;
  }
}

export type VerdictTone = 'success' | 'warn' | 'danger' | 'neutral';

export function verdictBadge(verdict: Verdict | undefined): { label: string; tone: VerdictTone } {
  switch (verdict) {
    case 'correct':
      return { label: 'Nailed it', tone: 'success' };
    case 'close':
      return { label: 'So close', tone: 'warn' };
    case 'miss':
      return { label: 'Missed it', tone: 'danger' };
    default:
      return { label: 'Not judged', tone: 'neutral' };
  }
}
