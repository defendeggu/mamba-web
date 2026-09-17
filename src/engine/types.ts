/**
 * Plain const objects instead of `enum`: the build runs with `erasableSyntaxOnly`
 * and `isolatedModules`, under which TypeScript enums are not valid.
 */

export const Cell = {
  OPEN: 0,
  FILLED: 1,
  TRAIL: 2,
  SOLID: 3,
} as const;
export type Cell = (typeof Cell)[keyof typeof Cell];

export const Dir = {
  Up: 0,
  Right: 1,
  Down: 2,
  Left: 3,
} as const;
export type Dir = (typeof Dir)[keyof typeof Dir];

export interface Vec2 {
  x: number;
  y: number;
}

export const DIR_VECTOR: Record<Dir, Readonly<Vec2>> = {
  [Dir.Up]: { x: 0, y: -1 },
  [Dir.Right]: { x: 1, y: 0 },
  [Dir.Down]: { x: 0, y: 1 },
  [Dir.Left]: { x: -1, y: 0 },
};

export const OPPOSITE: Record<Dir, Dir> = {
  [Dir.Up]: Dir.Down,
  [Dir.Right]: Dir.Left,
  [Dir.Down]: Dir.Up,
  [Dir.Left]: Dir.Right,
};

export interface Grid {
  readonly width: number;
  readonly height: number;
  /** Cell states, row-major: `idx = y * width + x`. */
  readonly cells: Uint8Array;
  /** Scratch: flood-fill visit generation, compared against `stampGen`. */
  readonly stamp: Int32Array;
  /** Scratch: preallocated BFS queue, sized `width * height`. */
  readonly queue: Int32Array;
  stampGen: number;
  /** Active web in draw order. Mirrors the TRAIL cells in `cells`. */
  readonly trailPath: number[];
  /** Cells that were OPEN at level start - the denominator of the win condition. */
  claimableTotal: number;
  /** FILLED cells only; SOLID is excluded so obstacles never count as progress. */
  filledCount: number;
}

export interface Player {
  x: number;
  y: number;
  dir: Dir | null;
  /** Input buffer, capped at 2 - see `pushInput`. */
  readonly queued: Dir[];
  stepAccum: number;
  cellsPerSecond: number;
  layingTrail: boolean;
  /** Solid cell the current web started from; respawn point after a death. */
  anchor: Vec2;
}

export interface Snake {
  /** `body[0]` is the head. */
  readonly body: Vec2[];
  dx: -1 | 1;
  dy: -1 | 1;
  stepAccum: number;
  cellsPerSecond: number;
}

export const GameState = {
  Menu: 'menu',
  LevelIntro: 'levelIntro',
  Playing: 'playing',
  Paused: 'paused',
  Dying: 'dying',
  LevelComplete: 'levelComplete',
  GameOver: 'gameOver',
} as const;
export type GameState = (typeof GameState)[keyof typeof GameState];

export const DeathCause = {
  SnakeHitPlayer: 'snakeHitPlayer',
  SnakeHitTrail: 'snakeHitTrail',
  SelfIntersect: 'selfIntersect',
  Timeout: 'timeout',
} as const;
export type DeathCause = (typeof DeathCause)[keyof typeof DeathCause];

export type GameEvent =
  | { type: 'trailStart' }
  | { type: 'capture'; cells: number; regions: number; points: number }
  | { type: 'death'; cause: DeathCause }
  | { type: 'levelComplete'; level: number; bonus: number }
  | { type: 'gameOver'; score: number; level: number }
  | { type: 'timerWarning' }
  | { type: 'stateChange'; from: GameState; to: GameState };

export interface LevelConfig {
  readonly id: number;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  /** ASCII layout for editor levels; see `parseAscii`. Omit for a generated field. */
  readonly layout?: string;
  /** Rectangular SOLID blocks placed for built-in levels. */
  readonly obstacleCount: number;
  readonly snakeCount: number;
  readonly snakeSpeed: number;
  readonly snakeLength: number;
  readonly playerSpeed: number;
  /** Fraction of claimable cells needed to finish, e.g. 0.75. */
  readonly targetFill: number;
  readonly webTimeMs: number;
}

export interface CaptureResult {
  /** Newly FILLED cells, excluding the trail itself. */
  cellsCaptured: number;
  trailLength: number;
  /** Connected components among the newly captured cells - drives the split bonus. */
  regionsFilled: number;
}

export interface GameSnapshot {
  /** Swapped out on every level change, so the renderer must re-read it. */
  grid: Grid;
  player: Player;
  snakes: Snake[];
  state: GameState;
  level: number;
  score: number;
  lives: number;
  /** Milliseconds left on the 30s web timer. */
  webTimeLeftMs: number;
  fillRatio: number;
  targetFill: number;
  deathCause: DeathCause | null;
  /** 0..1 progress of the current cell step, for render interpolation only. */
  alpha: number;
}

export interface Rng {
  (): number;
  int(maxExclusive: number): number;
  pick<T>(items: readonly T[]): T;
}
