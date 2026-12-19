/**
 * Starting a game: seat 1 uploads sound 1 (PRD SV3). Not part of `useRemoteGame`, because there
 * is no game to watch until this succeeds; afterwards open `/r/<gameId>`.
 */
import { cleanName, cleanPrompt, isId, type GameView } from '../types';
import { isAmbiguousFailure } from './api';
import { newId } from './ids';
import {
  defaultEngineDeps,
  encodeForUpload,
  type ActionFailure,
  type EngineDeps,
  type SendOriginalInput,
} from './session';

export interface StartGameInput extends SendOriginalInput {
  /**
   * Only for a retry: the `gameId` a failed call returned. The same id, token and idempotency
   * key are sent again, so a create whose answer was lost is not made twice.
   */
  gameId?: string;
}

export type StartGameResult =
  | { ok: true; gameId: string; view: GameView }
  /** `gameId` is the id to pass back in when retrying. */
  | (ActionFailure & { gameId: string });

export interface StartGameDeps extends EngineDeps {
  makeId(): string;
}

/**
 * Create a game from a recorded take. On success the game is in "Your games", its clip is in the
 * clip cache and the name is remembered. Never throws. Call from an event handler.
 */
export async function startRemoteGame(
  input: StartGameInput,
  overrides: Partial<StartGameDeps> = {},
): Promise<StartGameResult> {
  const { api, store, cache, encode, toClip, makeId } = { ...defaultEngineDeps(), makeId: newId, ...overrides };
  const gameId = input.gameId && isId(input.gameId) ? input.gameId : makeId();

  const encoded = await encodeForUpload({ encode }, input.buffer);
  if (!encoded.ok) return { ...encoded, gameId };

  const token = store.ensureToken(gameId);
  const { key, reused } = store.pendingKey(gameId, 'create', 1);
  const name = cleanName(input.name);
  let result;
  try {
    result = await api.createGame({
      gameId,
      token,
      key,
      wav: encoded.bytes,
      name,
      promptText: cleanPrompt(input.promptText),
    });
  } catch {
    return { ok: false, error: 'network', status: 0, gameId };
  }

  if (!result.ok) {
    // A definite refusal: nothing exists under this id, so forget it. Otherwise keep it for the retry.
    if (!isAmbiguousFailure(result.error)) store.removeGame(gameId);
    return { ...result, gameId };
  }

  store.clearPending(gameId, 'create', 1);
  store.recordView(result.view, { touch: true });
  if (name) store.setName(name);
  const clipId = result.view.rounds[0]?.original;
  if (clipId && !reused) cache.seed(gameId, clipId, toClip(input.buffer, input.reversed));
  return { ok: true, gameId, view: result.view };
}
