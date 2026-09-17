import { beforeEach, describe, expect, it } from 'vitest';
import { parseAscii } from './ascii';
import { createPlayer, pushInput, respawnPlayer, stepPlayer } from './player';
import { captureRegions } from './capture';
import { at } from './grid';
import { Cell, DeathCause, Dir, type Grid, type Player } from './types';

const BOARD = `
  XXXXXXX
  @.....X
  X.....X
  X.....X
  XXXXXXX
`;

describe('stepPlayer', () => {
  let grid: Grid;
  let player: Player;

  beforeEach(() => {
    const parsed = parseAscii(BOARD);
    grid = parsed.grid;
    const spawn = parsed.player;
    if (spawn === null) throw new Error('fixture has no player');
    player = createPlayer(spawn.x, spawn.y, 12);
  });

  it('does nothing without a direction', () => {
    expect(stepPlayer(grid, player).moved).toBe(false);
    expect(player.layingTrail).toBe(false);
  });

  it('starts a web when stepping from solid ground into open space', () => {
    pushInput(player, Dir.Right);
    const step = stepPlayer(grid, player);

    expect(step).toMatchObject({ moved: true, startedTrail: true, closed: false, died: null });
    expect(player.layingTrail).toBe(true);
    expect(at(grid, 1, 1)).toBe(Cell.TRAIL);
    expect(player.anchor).toEqual({ x: 0, y: 1 });
    expect(grid.trailPath).toHaveLength(1);
  });

  it('keeps moving in the last direction once input runs out', () => {
    pushInput(player, Dir.Right);
    stepPlayer(grid, player);
    stepPlayer(grid, player);

    expect(player.x).toBe(2);
    expect(grid.trailPath).toHaveLength(2);
  });

  it('closes the web on reaching solid ground again', () => {
    pushInput(player, Dir.Right);
    for (let i = 0; i < 5; i++) {
      expect(stepPlayer(grid, player).closed).toBe(false);
    }

    // x = 6 is the right border.
    const step = stepPlayer(grid, player);
    expect(step.closed).toBe(true);
    expect(player.layingTrail).toBe(false);
    expect(player.x).toBe(6);
  });

  it('dies when walking into its own web', () => {
    pushInput(player, Dir.Right);
    stepPlayer(grid, player);
    stepPlayer(grid, player);
    pushInput(player, Dir.Down);
    stepPlayer(grid, player);
    pushInput(player, Dir.Left);
    stepPlayer(grid, player);
    pushInput(player, Dir.Up);

    expect(stepPlayer(grid, player).died).toBe(DeathCause.SelfIntersect);
  });

  it('discards a reversal while laying web instead of killing the player', () => {
    pushInput(player, Dir.Right);
    stepPlayer(grid, player);

    pushInput(player, Dir.Left);
    const step = stepPlayer(grid, player);

    expect(step.died).toBeNull();
    expect(player.dir).toBe(Dir.Right);
    expect(player.x).toBe(2);
  });

  it('allows a reversal while on solid ground', () => {
    pushInput(player, Dir.Down);
    stepPlayer(grid, player);
    stepPlayer(grid, player);
    expect(player.y).toBe(3);

    pushInput(player, Dir.Up);
    stepPlayer(grid, player);
    expect(player.y).toBe(2);
  });
});

describe('respawnPlayer', () => {
  it('returns to the anchor and drops the pending input', () => {
    const { grid, player: spawn } = parseAscii(BOARD);
    if (spawn === null) throw new Error('fixture has no player');
    const player = createPlayer(spawn.x, spawn.y, 12);

    pushInput(player, Dir.Right);
    stepPlayer(grid, player);
    stepPlayer(grid, player);
    pushInput(player, Dir.Down);

    respawnPlayer(grid, player);

    expect({ x: player.x, y: player.y }).toEqual({ x: 0, y: 1 });
    expect(player.queued).toHaveLength(0);
    expect(player.dir).toBeNull();
    expect(player.layingTrail).toBe(false);
  });

  it('falls back to the nearest solid cell when the anchor was claimed away', () => {
    const { grid, snakes, player: spawn } = parseAscii(BOARD);
    if (spawn === null) throw new Error('fixture has no player');
    const player = createPlayer(spawn.x, spawn.y, 12);

    player.anchor.x = 3;
    player.anchor.y = 2;
    captureRegions(grid, snakes);

    respawnPlayer(grid, player);
    expect(at(grid, player.x, player.y)).not.toBe(Cell.OPEN);
  });
});
