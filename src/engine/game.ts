import {
  DeathCause,
  type Dir,
  type GameEvent,
  type GameSnapshot,
  GameState,
  type LevelConfig,
} from './types';
import { clearTrail, fillRatio } from './grid';
import { buildGrid, makeLevel } from './levels';
import { createPlayer, pushInput as bufferInput, respawnPlayer, stepPlayer } from './player';
import { createSnake, stepSnake } from './snake';
import { captureRegions } from './capture';
import { playerHitsSnake, snakeStepHitsTrail, stepCrossesPlayer } from './collision';
import { isLevelComplete, levelCompleteBonus, scoreForCapture } from './rules';
import { canTransition } from './machine';
import { createRng } from './rng';

export const TICK_MS = 1000 / 60;
/** Spiral-of-death guard: a backgrounded tab must not replay minutes of catch-up. */
export const MAX_STEPS_PER_FRAME = 5;

const LEVEL_INTRO_MS = 1500;
const DYING_MS = 1200;
const LEVEL_COMPLETE_MS = 2500;
const TIMER_WARNING_MS = 5000;
const START_LIVES = 3;

export interface GameOptions {
  startLevel?: number;
  lives?: number;
  seed?: number;
  /** Overrides the generated level - used by the editor to play a custom board. */
  level?: LevelConfig;
}

export interface Game {
  tick(dtMs: number): void;
  pushInput(dir: Dir): void;
  command(command: GameCommand): void;
  readonly snapshot: GameSnapshot;
  drainEvents(): GameEvent[];
}

export type GameCommand = 'start' | 'pause' | 'resume' | 'restart' | 'menu';

export function createGame(options: GameOptions = {}): Game {
  const seed = options.seed ?? (Date.now() & 0xffffffff);
  const customLevel = options.level;
  const startLevel = options.startLevel ?? 1;
  const startLives = options.lives ?? START_LIVES;

  let rng = createRng(seed);
  let config: LevelConfig = customLevel ?? makeLevel(startLevel);
  let events: GameEvent[] = [];

  let phaseTimer = 0;
  let warnedThisWeb = false;
  let accumulator = 0;

  const snapshot: GameSnapshot = {
    grid: buildGrid(config, rng),
    player: createPlayer(0, 0, config.playerSpeed),
    snakes: [],
    state: GameState.Menu,
    level: startLevel,
    score: 0,
    lives: startLives,
    webTimeLeftMs: config.webTimeMs,
    fillRatio: 0,
    targetFill: config.targetFill,
    deathCause: null,
    alpha: 0,
  };

  function emit(event: GameEvent): void {
    events.push(event);
  }

  function setState(to: GameState): void {
    const from = snapshot.state;
    if (from === to || !canTransition(from, to)) return;
    snapshot.state = to;
    phaseTimer = 0;
    emit({ type: 'stateChange', from, to });
  }

  function loadLevel(levelNumber: number): void {
    config = customLevel ?? makeLevel(levelNumber);
    rng = createRng(seed + levelNumber * 7919);

    snapshot.level = levelNumber;
    snapshot.grid = buildGrid(config, rng);
    snapshot.targetFill = config.targetFill;
    snapshot.webTimeLeftMs = config.webTimeMs;
    snapshot.deathCause = null;
    snapshot.fillRatio = fillRatio(snapshot.grid);

    const player = snapshot.player;
    player.cellsPerSecond = config.playerSpeed;
    player.x = 0;
    player.y = 0;
    player.anchor.x = 0;
    player.anchor.y = 0;
    respawnPlayer(snapshot.grid, player);

    snapshot.snakes = Array.from({ length: config.snakeCount }, () =>
      createSnake(snapshot.grid, rng, config.snakeLength, config.snakeSpeed),
    );

    warnedThisWeb = false;
  }

  function resetWebTimer(): void {
    snapshot.webTimeLeftMs = config.webTimeMs;
    warnedThisWeb = false;
  }

  function die(cause: DeathCause): void {
    if (snapshot.state !== GameState.Playing) return;

    clearTrail(snapshot.grid);
    snapshot.player.layingTrail = false;
    snapshot.deathCause = cause;
    snapshot.lives -= 1;
    emit({ type: 'death', cause });
    setState(GameState.Dying);
  }

  function onCapture(): void {
    const result = captureRegions(snapshot.grid, snapshot.snakes);
    const points = scoreForCapture(result, snapshot.level);
    snapshot.score += points;
    snapshot.fillRatio = fillRatio(snapshot.grid);
    resetWebTimer();

    emit({
      type: 'capture',
      cells: result.cellsCaptured,
      regions: result.regionsFilled,
      points,
    });
  }

  /**
   * One fixed simulation step. The ordering here is the fairness contract:
   * the web closes and captures before the snakes move, so a close that was
   * earned this tick cannot be retroactively severed.
   */
  function simulate(dtSeconds: number): void {
    const { grid, player, snakes } = snapshot;

    // 1 + 2. Timers.
    snapshot.webTimeLeftMs -= dtSeconds * 1000;
    if (!warnedThisWeb && snapshot.webTimeLeftMs <= TIMER_WARNING_MS) {
      warnedThisWeb = true;
      emit({ type: 'timerWarning' });
    }
    if (snapshot.webTimeLeftMs <= 0) {
      snapshot.webTimeLeftMs = 0;
      die(DeathCause.Timeout);
      return;
    }

    // 3. Player moves at most one cell.
    player.stepAccum += player.cellsPerSecond * dtSeconds;
    let closed = false;
    if (player.stepAccum >= 1) {
      player.stepAccum -= 1;
      const step = stepPlayer(grid, player);
      if (step.startedTrail) emit({ type: 'trailStart' });
      if (step.died !== null) {
        die(step.died);
        return;
      }
      closed = step.closed;
    }

    // 4. Capture while the board still has no snake movement applied.
    if (closed) onCapture();

    // 5. The player may have walked straight into a snake.
    if (playerHitsSnake(player, snakes)) {
      die(DeathCause.SnakeHitPlayer);
      return;
    }

    // 6 + 7. Snakes move, then are checked against the web and the player.
    for (const snake of snakes) {
      snake.stepAccum += snake.cellsPerSecond * dtSeconds;
      if (snake.stepAccum < 1) continue;
      snake.stepAccum -= 1;

      const step = stepSnake(grid, snake);

      if (snakeStepHitsTrail(grid, step)) {
        die(DeathCause.SnakeHitTrail);
        return;
      }
      if (stepCrossesPlayer(step, player)) {
        die(DeathCause.SnakeHitPlayer);
        return;
      }
    }

    // 8. Win check.
    snapshot.fillRatio = fillRatio(grid);
    if (isLevelComplete(grid, config.targetFill)) {
      const bonus = levelCompleteBonus(grid, config.targetFill, snapshot.lives, snapshot.level);
      snapshot.score += bonus;
      emit({ type: 'levelComplete', level: snapshot.level, bonus });
      setState(GameState.LevelComplete);
    }
  }

  function advancePhase(dtMs: number): void {
    phaseTimer += dtMs;

    switch (snapshot.state) {
      case GameState.LevelIntro:
        if (phaseTimer >= LEVEL_INTRO_MS) {
          resetWebTimer();
          setState(GameState.Playing);
        }
        break;

      case GameState.Dying:
        if (phaseTimer >= DYING_MS) {
          if (snapshot.lives > 0) {
            respawnPlayer(snapshot.grid, snapshot.player);
            resetWebTimer();
            setState(GameState.LevelIntro);
          } else {
            emit({ type: 'gameOver', score: snapshot.score, level: snapshot.level });
            setState(GameState.GameOver);
          }
        }
        break;

      case GameState.LevelComplete:
        if (phaseTimer >= LEVEL_COMPLETE_MS) {
          loadLevel(snapshot.level + 1);
          setState(GameState.LevelIntro);
        }
        break;

      default:
        break;
    }
  }

  return {
    snapshot,

    tick(dtMs: number): void {
      if (!Number.isFinite(dtMs) || dtMs <= 0) return;

      accumulator += Math.min(dtMs, TICK_MS * MAX_STEPS_PER_FRAME);

      let steps = 0;
      while (accumulator >= TICK_MS && steps < MAX_STEPS_PER_FRAME) {
        accumulator -= TICK_MS;
        steps++;

        if (snapshot.state === GameState.Playing) {
          simulate(TICK_MS / 1000);
        } else {
          advancePhase(TICK_MS);
        }
      }

      snapshot.alpha = snapshot.player.stepAccum;
    },

    pushInput(dir: Dir): void {
      if (snapshot.state !== GameState.Playing) return;
      bufferInput(snapshot.player, dir);
    },

    command(command: GameCommand): void {
      switch (command) {
        case 'start':
        case 'restart':
          snapshot.score = 0;
          snapshot.lives = startLives;
          snapshot.state = GameState.Menu;
          accumulator = 0;
          events = [];
          loadLevel(startLevel);
          setState(GameState.LevelIntro);
          break;

        case 'pause':
          setState(GameState.Paused);
          break;

        case 'resume':
          setState(GameState.Playing);
          break;

        case 'menu':
          setState(GameState.Menu);
          break;
      }
    },

    drainEvents(): GameEvent[] {
      const drained = events;
      events = [];
      return drained;
    },
  };
}
