export type Mode = 'solo' | 'teams';
export type Verdict = 'correct' | 'close' | 'miss';
export type TeamId = 'A' | 'B';
export type ClipKind = 'original' | 'reversed' | 'imitation' | 'imitationReversed';
/** Game format (T10). An absent `GameSettings.format` reads as 'classic'. */
export type GameFormat = 'classic' | 'chain';

/** One stored clip of the current game (the clip store key minus the gameId). */
export interface ClipRef { turnIndex: number; kind: ClipKind }

export interface Player { id: string; name: string; teamId?: TeamId }
export interface Team { id: TeamId; name: string }

export interface GameSettings {
  format?: GameFormat;    // absent = 'classic' (stored v1 data, old cached builds)
  mode: Mode;             // Classic: solo | teams. Chain: always 'solo'
  players: Player[];      // Classic: 2–8 solo; 4–8 teams (≥2 per team). Chain: 3–8, list order = chain order
  teams: Team[];          // [] in solo and in Chain; exactly 2 in teams
  rounds: number;         // Classic: 1–5 (see P1). Chain: always 1
  limitListens?: boolean; // true = MAX_LISTENS per turn (P26); absent/false = listen freely
}

export interface Turn {
  index: number;          // 0-based, across the whole game (Chain: hop k = players[k] → players[k+1])
  round: number;          // 0-based
  recorderId: string;
  imitatorId: string;
  promptText?: string;    // idea the recorder accepted, if any
  listensUsed: number;    // plays of the clip to copy; capped at MAX_LISTENS only with limitListens
  hasOriginal: boolean;
  hasImitation: boolean;
  verdict?: Verdict;      // never set in Chain
}

export type Phase =
  | 'home' | 'setup' | 'micPrimer'
  | 'passToRecorder' | 'record' | 'passToImitator' | 'imitate'
  | 'reveal' | 'turnResult' | 'recap'
  | 'chainReveal';                // Chain's single reveal + end screen

export interface GameState {
  phase: Phase;
  gameId: string;                 // changes every game; namespaces clips
  settings: GameSettings | null;
  turns: Turn[];                  // full plan, built at START_GAME
  currentTurn: number;
  micReady: boolean;
  lastSettings: GameSettings | null;        // Classic prefill for setup (persisted, P12)
  lastChainSettings: GameSettings | null;   // Chain prefill for setup (persisted, T12)
  selectedFormat: GameFormat | null;        // Home's choice; null until chosen/hydrated = 'classic'
}

export type GameAction =
  | { type: 'SELECT_FORMAT'; format: GameFormat }   // home only
  | { type: 'OPEN_SETUP' }
  | { type: 'QUICK_PLAY' }                          // always Classic
  | { type: 'START_GAME'; settings: GameSettings }  // format taken from settings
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
