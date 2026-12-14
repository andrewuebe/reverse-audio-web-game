export type Mode = 'solo' | 'teams';
export type Verdict = 'correct' | 'close' | 'miss';
export type TeamId = 'A' | 'B';
export type ClipKind = 'original' | 'reversed' | 'imitation' | 'imitationReversed';

export interface Player { id: string; name: string; teamId?: TeamId }
export interface Team { id: TeamId; name: string }

export interface GameSettings {
  mode: Mode;
  players: Player[];      // 2–8 solo; 4–8 teams (≥2 per team)
  teams: Team[];          // [] in solo; exactly 2 in teams
  rounds: number;         // 1–5 (see P1)
}

export interface Turn {
  index: number;          // 0-based, across the whole game
  round: number;          // 0-based
  recorderId: string;
  imitatorId: string;
  promptText?: string;    // idea the recorder accepted, if any
  listensUsed: number;    // 0–3
  hasOriginal: boolean;
  hasImitation: boolean;
  verdict?: Verdict;
}

export type Phase =
  | 'home' | 'setup' | 'micPrimer'
  | 'passToRecorder' | 'record' | 'passToImitator' | 'imitate'
  | 'reveal' | 'turnResult' | 'recap';

export interface GameState {
  phase: Phase;
  gameId: string;                 // changes every game; namespaces clips
  settings: GameSettings | null;
  turns: Turn[];                  // full plan, built at START_GAME
  currentTurn: number;
  micReady: boolean;
  lastSettings: GameSettings | null;   // prefill for setup (persisted, P12)
}

export type GameAction =
  | { type: 'OPEN_SETUP' }
  | { type: 'QUICK_PLAY' }
  | { type: 'START_GAME'; settings: GameSettings }
  | { type: 'MIC_READY' }
  | { type: 'MIC_LOST' }                       // back to micPrimer, resume same turn after
  | { type: 'SET_PROMPT'; text?: string }
  | { type: 'ORIGINAL_RECORDED' }
  | { type: 'PASS_CONFIRMED' }
  | { type: 'LISTEN_USED' }
  | { type: 'IMITATION_RECORDED' }
  | { type: 'JUDGE'; verdict: Verdict }
  | { type: 'NEXT_TURN' }
  | { type: 'PLAY_AGAIN' }
  | { type: 'NEW_GAME' }
  | { type: 'QUIT' };

export interface ScoreRow { id: string; name: string; points: number; isTeam: boolean }
