/** Pure helpers for the Chain reveal (spec 14). No React, no audio: unit-tested in chain.test.ts. */
import { chainShareFilename, type ShareMeta } from '@/audio';
import type { ClipRef } from '@/game';

/** Stable identity of one clip on the reveal screen (`turnIndex:kind`). */
export const refKey = (ref: ClipRef): string => `${ref.turnIndex}:${ref.kind}`;

/** Fallback when a player has no name (never expected: Setup requires names). */
export const nameOr = (name: string | null | undefined, fallback = 'Someone'): string =>
  name && name.trim() ? name.trim() : fallback;

/** Longest full "Ana → Ben → Cleo" line before the middle names collapse. Fits 320px at 18px. */
export const CHAIN_LINE_MAX = 26;

/**
 * Header chain line: every name joined with arrows, or "Ana → … → Dev" when the full line
 * would be longer than `max` characters (UX spec: middle names collapse when long).
 */
export function chainLine(names: readonly string[], max = CHAIN_LINE_MAX): string {
  if (names.length === 0) return '';
  const full = names.join(' → ');
  if (names.length <= 2 || full.length <= max) return full;
  return `${names[0]} → … → ${names[names.length - 1]}`;
}

/** Row sub-label: link 1 is the target (the original played backwards), everyone else a copy. */
export const linkSubLabel = (position: number): string => (position === 1 ? 'backwards' : 'copy');

/** `chain_clip_played.kind` for a single row / tile tap. */
export const clipKindForPosition = (position: number): 'target' | 'take' => (position === 1 ? 'target' : 'take');

/**
 * The phrase row's text. Before the original has played it asks the question; afterwards it
 * shows the idea text in quotes, or asks the starter to say it when no idea was used.
 */
export function phraseRowText(
  starter: string,
  phrase: string | null | undefined,
  originalHeard: boolean,
): { text: string; quoted: boolean } {
  if (!originalHeard) return { text: `What did ${starter} actually say?`, quoted: false };
  const p = phrase?.trim();
  if (p) return { text: `“${p}”`, quoted: true };
  return { text: `${starter}, tell everyone what you said`, quoted: false };
}

/** Share sheet metadata for the whole-chain WAV (SH1). */
export function chainShareMeta(starter: string, last: string): ShareMeta {
  return {
    filename: chainShareFilename(starter, last),
    title: 'BackWords chain',
    text: `${starter} → … → ${last}: how far did it drift?`,
  };
}

/** Names longer than this drop the "said" before the play icon in the footer so the label never wraps at 360px. */
export const HEAR_LABEL_FULL_MAX = 10;
