import { Cell, type Grid, type Player, type Snake } from './types';
import { at } from './grid';
import { type SnakeStep, snakeOccupies } from './snake';

export function playerHitsSnake(player: Player, snakes: readonly Snake[]): boolean {
  for (const snake of snakes) {
    if (snakeOccupies(snake, player.x, player.y)) return true;
  }
  return false;
}

export function snakeHitsPlayer(snakes: readonly Snake[], player: Player): boolean {
  return playerHitsSnake(player, snakes);
}

/**
 * Checks whether a snake's diagonal step cut the web.
 *
 * Testing only the destination would let a snake slip diagonally between two
 * trail cells that touch at a corner, so both flanking cells of the step count
 * as a hit too.
 */
export function snakeStepHitsTrail(grid: Grid, step: SnakeStep): boolean {
  const { from, to } = step;
  if (from.x === to.x && from.y === to.y) return at(grid, to.x, to.y) === Cell.TRAIL;

  return (
    at(grid, to.x, to.y) === Cell.TRAIL ||
    at(grid, to.x, from.y) === Cell.TRAIL ||
    at(grid, from.x, to.y) === Cell.TRAIL
  );
}

/** Catches a head-on swap, where snake and player would trade places in one tick. */
export function stepCrossesPlayer(step: SnakeStep, player: Player): boolean {
  return (
    (step.to.x === player.x && step.to.y === player.y) ||
    (step.from.x === player.x && step.from.y === player.y)
  );
}
