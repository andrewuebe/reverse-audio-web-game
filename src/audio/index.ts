/**
 * Public audio API (spec 02). Import from '@/audio'. Safe to import during SSR:
 * nothing touches browser APIs until a function is called.
 */
export {
  getAudioContext,
  isAudioSupported,
  peekAudioContext,
  resumeAudio,
  setAudioSessionType,
  unlockAudio,
  type AudioSessionType,
} from './context';
export {
  acquireMicStream,
  getMicPermission,
  isFakeMic,
  mapMicError,
  requestMic,
  type AcquireResult,
  type MicErrorReason,
  type MicPermission,
  type MicResult,
  type MicStream,
} from './mic';
export {
  createRecorder,
  isIOS,
  type MicMode,
  type Recorder,
  type RecorderOptions,
  type RecorderState,
  type RecordingFailReason,
  type RecordingResult,
} from './recorder';
export {
  currentPlaybackId,
  playBuffer,
  playSequence,
  stopAllPlayback,
  type PlaybackEndReason,
  type PlaybackHandle,
  type PlayOptions,
} from './player';
export { bufferFromSamples, reverseBuffer } from './buffers';
export {
  computePeaks,
  encodeWav,
  reverseSamples,
  samplesFromBuffer,
  type AudioBufferLike,
} from './processing';
export {
  buildSequenceClip,
  buildShareClip,
  chainShareFilename,
  shareClip,
  slugify,
  type ShareClipOptions,
  type ShareClipParts,
  type ShareMeta,
  type ShareResult,
} from './share';
export {
  isMicFailure,
  usePlayback,
  useRecorder,
  type PlayClipOptions,
  type RecorderErrorReason,
  type RecorderStatus,
  type UsePlayback,
  type UseRecorder,
  type UseRecorderOptions,
} from './hooks';
