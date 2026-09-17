import { Cell, type Grid, type Rng, type Snake, type Vec2 } from './types';
import { isSolid } from './grid';

export interface SnakeStep {
  from: Vec2;
  to: Vec2;
}

export function createSnake(
  grid: Grid,
  rng: Rng,
  length: number,
  cellsPerSecond: number,
): Snake {
  const open: number[] = [];
  for (let i = 0; i < grid.cells.length; i++) {
    if (grid.cells[i] === Cell.OPEN) open.push(i);
  }
  if (open.length === 0) throw new Error('createSnake: no open cell to spawn on');

  const spawn = rng.pick(open);
  const x = spawn % grid.width;
  const y = (spawn / grid.width) | 0;

  return {
    body: Array.from({ length: Math.max(1, length) }, () => ({ x, y })),
    dx: rng() < 0.5 ? -1 : 1,
    dy: rng() < 0.5 ? -1 : 1,
    stepAccum: 0,
    cellsPerSecond,
  };
}

/**
 * One diagonal step with the standard two-probe bounce. TRAIL is deliberately
 * not solid here: the snake sails straight through the web and cuts it.
 */
export function stepSnake(grid: Grid, snake: Snake): SnakeStep {
  const head = snake.body[0] as Vec2;
  const from = { x: head.x, y: head.y };

  const horizontalBlocked = isSolid(grid, head.x + snake.dx, head.y);
  const verticalBlocked = isSolid(grid, head.x, head.y + snake.dy);
  const diagonalBlocked = isSolid(grid, head.x + snake.dx, head.y + snake.dy);

  if (horizontalBlocked && verticalBlocked) {
    snake.dx = -snake.dx as -1 | 1;
    snake.dy = -snake.dy as -1 | 1;
  } else if (horizontalBlocked) {
    snake.dx = -snake.dx as -1 | 1;
  } else if (verticalBlocked) {
    snake.dy = -snake.dy as -1 | 1;
  } else if (diagonalBlocked) {
    snake.dx = -snake.dx as -1 | 1;
    snake.dy = -snake.dy as -1 | 1;
  }

  const tx = from.x + snake.dx;
  const ty = from.y + snake.dy;

  // A bounce can still aim into solid ground in a tight pocket; stay put rather
  // than tunnelling through it.
  if (isSolid(grid, tx, ty)) return { from, to: from };

  advanceBody(snake, tx, ty);
  return { from, to: { x: tx, y: ty } };
}

/** Recycles the tail segment as the new head - no allocation per step. */
function advanceBody(snake: Snake, x: number, y: number): void {
  const tail = snake.body.pop();
  if (tail === undefined) return;
  tail.x = x;
  tail.y = y;
  snake.body.unshift(tail);
}

export function snakeOccupies(snake: Snake, x: number, y: number): boolean {
  for (const seg of snake.body) {
    if (seg.x === x && seg.y === y) return true;
  }
  return false;
}
