/**
 * Remote play client engine (work package R3). Import from '@/remote/client'.
 * Safe to import during SSR: nothing touches browser APIs until a function is called.
 *
 * Screens normally need only: `useRemoteGame`, `startRemoteGame`, `seatStore` with
 * `useRemoteDevice` / `useYourGames` / `useStoredGame`, and `remoteApi.recordEvent`.
 */
export {
  createRemoteApi,
  isAmbiguousFailure,
  remoteApi,
  type ApiErrorCode,
  type ApiFailure,
  type ApiResult,
  type ClipBody,
  type ClipBytesResult,
  type CreateGameInput,
  type DoneResult,
  type FetchLike,
  type RemoteApi,
  type RemoteApiOptions,
  type SubmitAttemptInput,
  type SubmitOriginalInput,
  type ViewResult,
  type WriteResult,
} from './api';
export { newId, toBase64Url } from './ids';
export {
  EMPTY_DEVICE_STATE,
  REMOTE_STORAGE_KEY,
  createSeatStore,
  listGames,
  parseDeviceState,
  seatStore,
  type DeviceState,
  type GameListEntry,
  type PendingKind,
  type SeatStore,
  type SeatStoreOptions,
  type StorageLike,
  type StoredGame,
} from './seatStore';
export {
  clipFromBuffer,
  decodeClip,
  encodeClip,
  resampleOffline,
  type DecodedClip,
  type EncodeResult,
  type Resampler,
} from './codec';
export {
  clipCache,
  clipIdsOf,
  createClipCache,
  type ClipCache,
  type ClipCacheDeps,
  type ClipResult,
} from './clipCache';
export {
  LOADING_STATE,
  POLL_MAX_MS,
  POLL_MIN_MS,
  createRemoteGameSession,
  type ActionErrorCode,
  type ActionFailure,
  type EndResult,
  type EngineDeps,
  type RemoteBusy,
  type RemoteGameSession,
  type RemoteGameState,
  type RemoteGameStatus,
  type SendInput,
  type SendOriginalInput,
  type SendResult,
  type SessionDeps,
  type SessionEnv,
} from './session';
export { startRemoteGame, type StartGameDeps, type StartGameInput, type StartGameResult } from './startGame';
export { useRemoteDevice, useRemoteGame, useStoredGame, useYourGames, type UseRemoteGame } from './useRemoteGame';
