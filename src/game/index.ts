// Public API of the game engine (spec 03; Chain additions spec 10). Screens import from '@/game' only.
export type * from './types';

export {
  MAX_LISTENS,
  MIN_ROUNDS,
  MAX_ROUNDS,
  DEFAULT_ROUNDS,
  MIN_SOLO_PLAYERS,
  MIN_TEAM_PLAYERS,
  MIN_PLAYERS_PER_TEAM,
  MAX_PLAYERS,
  MAX_NAME_LENGTH,
  VERDICT_POINTS,
  RECORDER_BONUS,
  MIN_CHAIN_PLAYERS,
  DEFAULT_CHAIN_PLAYERS,
  CHAIN_ROUNDS,
} from './constants';

export { GameProvider, useGame, type GameContextValue, type GameProviderProps } from './GameProvider';
export { gameReducer, initialState } from './reducer';

export {
  getCurrentTurn,
  getNextTurn,
  isLastTurn,
  isFirstTurn,
  getPlayer,
  getTeam,
  getTurnPeople,
  getListensLeft,
  isListenLimited,
  // Chain
  isChain,
  getSelectedFormat,
  getListenSource,
  getChainLinks,
  getChainHeadline,
  getChainPlaylist,
  getChainShareOrder,
  getLinkPosition,
  type ChainLink,
} from './selectors';
export { getTurnPoints, getScores, getWinners, type PointsAward } from './scoring';
export { buildTurns, totalTurns } from './turnPlan';
export {
  makePlayer,
  defaultTeams,
  defaultQuickPlaySettings,
  splitIntoTeams,
  teamMembers,
  withMode,
  normalizeSettings,
  validateSettings,
  isValidSettings,
  loadLastSettings,
  saveLastSettings,
  // Chain
  formatOf,
  defaultChainSettings,
  rotateStarter,
  validateChain,
  CHAIN_TOO_FEW_MESSAGE,
  loadLastChainSettings,
  saveLastChainSettings,
  loadLastFormat,
  saveLastFormat,
} from './settings';
export { setClip, getClip, getClipByRef, getTurnClips, clearClips } from './clipStore';
