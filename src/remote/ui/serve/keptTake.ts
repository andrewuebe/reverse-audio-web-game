/**
 * SB3: when both players send at once, the loser's take is kept for their next serve. It lives
 * in memory only (an `AudioBuffer` cannot go in `localStorage`), keyed by game, for the life of
 * the page. Generic over the buffer type so it runs in tests without Web Audio.
 */
export interface KeptTake<B = AudioBuffer> {
  buffer: B;
  reversed: B;
  durationSec: number;
  /** The idea-card phrase, if the take was recorded from one. */
  promptText?: string;
}

const kept = new Map<string, KeptTake<unknown>>();

/** Keep a take for this game's next serve, replacing any earlier one. */
export function keepTake<B = AudioBuffer>(gameId: string, take: KeptTake<B>): void {
  kept.set(gameId, take);
}

/** The take kept for this game, if any. Does not remove it. */
export function peekKeptTake<B = AudioBuffer>(gameId: string): KeptTake<B> | null {
  return (kept.get(gameId) as KeptTake<B> | undefined) ?? null;
}

/** Forget the kept take: it was sent, or the game ended. */
export function clearKeptTake(gameId: string): void {
  kept.delete(gameId);
}
