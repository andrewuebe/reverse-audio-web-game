// Public API of the game engine (spec 03). Screens import from '@/game' only.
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
} from './settings';
export { setClip, getClip, getTurnClips, clearClips } from './clipStore';
