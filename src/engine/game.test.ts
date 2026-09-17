import { describe, expect, it } from 'vitest';
import { createGame, TICK_MS, type Game } from './game';
import { createRng } from './rng';
import { countCells } from './grid';
import { Cell, DeathCause, type Dir, type GameEvent, GameState } from './types';

function advance(game: Game, ms: number): void {
  const frames = Math.round(ms / TICK_MS);
  for (let i = 0; i < frames; i++) game.tick(TICK_MS);
}

function runToPlaying(game: Game): void {
  game.command('start');
  advance(game, 1600);
}

function fnv1a(cells: Uint8Array): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < cells.length; i++) {
    hash ^= cells[i] as number;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

describe('game lifecycle', () => {
  it('moves from menu through the intro into play', () => {
    const game = createGame({ seed: 1 });
    expect(game.snapshot.state).toBe(GameState.Menu);

    game.command('start');
    expect(game.snapshot.state).toBe(GameState.LevelIntro);

    advance(game, 1600);
    expect(game.snapshot.state).toBe(GameState.Playing);
    expect(game.snapshot.lives).toBe(3);
    expect(game.snapshot.webTimeLeftMs).toBeGreaterThan(29_000);
  });

  it('spawns the player on solid ground with snakes on open space', () => {
    const game = createGame({ seed: 5 });
    runToPlaying(game);

    const { grid, player, snakes } = game.snapshot;
    expect(grid.cells[player.y * grid.width + player.x]).not.toBe(Cell.OPEN);
    expect(snakes.length).toBeGreaterThan(0);
    for (const snake of snakes) {
      const head = snake.body[0] as { x: number; y: number };
      expect(grid.cells[head.y * grid.width + head.x]).not.toBe(Cell.SOLID);
    }
  });

  it('kills the player when the web timer runs out', () => {
    const game = createGame({ seed: 2 });
    runToPlaying(game);
    game.drainEvents();

    advance(game, 31_000);

    const causes = game
      .drainEvents()
      .filter((e): e is Extract<GameEvent, { type: 'death' }> => e.type === 'death')
      .map((e) => e.cause);

    expect(causes).toContain(DeathCause.Timeout);
    expect(game.snapshot.lives).toBe(2);
  });

  it('ends the run after the last life', () => {
    const game = createGame({ seed: 3, lives: 1 });
    runToPlaying(game);

    advance(game, 31_000); // timeout death
    advance(game, 1400); // dying phase

    expect(game.snapshot.state).toBe(GameState.GameOver);
    expect(game.snapshot.lives).toBe(0);
  });

  it('pauses and resumes without consuming the web timer', () => {
    const game = createGame({ seed: 4 });
    runToPlaying(game);

    const before = game.snapshot.webTimeLeftMs;
    game.command('pause');
    advance(game, 3000);
    expect(game.snapshot.state).toBe(GameState.Paused);
    expect(game.snapshot.webTimeLeftMs).toBe(before);

    game.command('resume');
    advance(game, 1000);
    expect(game.snapshot.state).toBe(GameState.Playing);
    expect(game.snapshot.webTimeLeftMs).toBeLessThan(before);
  });

  it('ignores input outside of play', () => {
    const game = createGame({ seed: 6 });
    game.command('start');
    game.pushInput(1);
    expect(game.snapshot.player.queued).toHaveLength(0);
  });

  it('scores and resets the timer when a web closes', () => {
    const game = createGame({ seed: 8 });
    runToPlaying(game);
    game.drainEvents();

    const { player, snakes } = game.snapshot;
    // Park the snake out of reach so the run is about the capture path alone.
    for (const seg of snakes[0]?.body ?? []) {
      seg.x = 50;
      seg.y = 30;
    }
    player.x = 0;
    player.y = 5;

    game.pushInput(1); // Right, off the border into open space
    let capture: Extract<GameEvent, { type: 'capture' }> | null = null;
    let timerAtCapture = 0;

    for (let tick = 0; tick < 200 && capture === null; tick++) {
      if (tick === 6) game.pushInput(0); // Up, back towards the top border
      game.tick(TICK_MS);

      for (const event of game.drainEvents()) {
        if (event.type === 'capture') {
          capture = event;
          timerAtCapture = game.snapshot.webTimeLeftMs;
        }
        expect(event.type).not.toBe('death');
      }
    }

    expect(capture).not.toBeNull();
    expect(capture?.points).toBeGreaterThan(0);
    expect(game.snapshot.score).toBeGreaterThan(0);
    expect(timerAtCapture).toBe(30_000);
  });
});

describe('deterministic replay', () => {
  /** Drives a fixed input script and returns a fingerprint of the whole run. */
  function replay(seed: number): { hash: number; score: number; state: GameState } {
    const game = createGame({ seed, startLevel: 1 });
    runToPlaying(game);

    const scriptRng = createRng(0xbeef);
    for (let tick = 0; tick < 4000; tick++) {
      if (tick % 23 === 0) game.pushInput(scriptRng.int(4) as Dir);
      game.tick(TICK_MS);
    }

    const { grid, score, state } = game.snapshot;
    return { hash: fnv1a(grid.cells), score, state };
  }

  it('produces identical runs for identical seeds', () => {
    expect(replay(1234)).toEqual(replay(1234));
  });

  it('produces different runs for different seeds', () => {
    expect(replay(1234).hash).not.toBe(replay(4321).hash);
  });

  /**
   * Golden fingerprint. It exists to fail loudly if the tick pipeline is
   * reordered - capture must run before the snakes move, or the outcome shifts.
   * Re-baseline it deliberately, never reflexively.
   */
  it('matches the recorded fingerprint', () => {
    expect(replay(1234).hash).toBe(2_554_321_569);
  });
});

describe('grid bookkeeping', () => {
  it('keeps filledCount consistent across a long session', () => {
    const game = createGame({ seed: 99 });
    runToPlaying(game);

    const scriptRng = createRng(7);
    for (let tick = 0; tick < 3000; tick++) {
      if (tick % 17 === 0) game.pushInput(scriptRng.int(4) as Dir);
      game.tick(TICK_MS);

      if (tick % 500 === 0) {
        const { grid } = game.snapshot;
        expect(grid.filledCount).toBe(countCells(grid, Cell.FILLED));
      }
    }
  });
});
