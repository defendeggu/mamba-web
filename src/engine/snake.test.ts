import { describe, expect, it } from 'vitest';
import { parseAscii } from './ascii';
import { stepSnake } from './snake';
import { Cell, type Grid, type Snake } from './types';
import { createRng } from './rng';
import { createSnake } from './snake';

const OPEN_BOX = `
  XXXXXX
  X....X
  X....X
  X....X
  X....X
  XXXXXX
`;

/** Same box, with a single obstacle at (3,3) to trigger the diagonal-only bounce. */
const BOX_WITH_PILLAR = `
  XXXXXX
  X....X
  X....X
  X..X.X
  X....X
  XXXXXX
`;

function snakeAt(x: number, y: number, dx: -1 | 1, dy: -1 | 1): Snake {
  return { body: [{ x, y }], dx, dy, stepAccum: 0, cellsPerSecond: 8 };
}

describe('stepSnake bounce', () => {
  const cases: {
    name: string;
    board: string;
    start: [number, number];
    dir: [-1 | 1, -1 | 1];
    expectedDir: [-1 | 1, -1 | 1];
    expectedPos: [number, number];
  }[] = [
    {
      name: 'both axes blocked in a corner flips both',
      board: OPEN_BOX,
      start: [1, 1],
      dir: [-1, -1],
      expectedDir: [1, 1],
      expectedPos: [2, 2],
    },
    {
      name: 'horizontal wall flips only dx',
      board: OPEN_BOX,
      start: [1, 2],
      dir: [-1, 1],
      expectedDir: [1, 1],
      expectedPos: [2, 3],
    },
    {
      name: 'vertical wall flips only dy',
      board: OPEN_BOX,
      start: [2, 1],
      dir: [1, -1],
      expectedDir: [1, 1],
      expectedPos: [3, 2],
    },
    {
      name: 'a pillar hit diagonally flips both',
      board: BOX_WITH_PILLAR,
      start: [2, 2],
      dir: [1, 1],
      expectedDir: [-1, -1],
      expectedPos: [1, 1],
    },
  ];

  for (const testCase of cases) {
    it(testCase.name, () => {
      const { grid } = parseAscii(testCase.board);
      const snake = snakeAt(...testCase.start, ...testCase.dir);

      const step = stepSnake(grid, snake);

      expect([snake.dx, snake.dy]).toEqual(testCase.expectedDir);
      expect([step.to.x, step.to.y]).toEqual(testCase.expectedPos);
      expect([snake.body[0]?.x, snake.body[0]?.y]).toEqual(testCase.expectedPos);
    });
  }

  it('passes straight through a web without being blocked by it', () => {
    const { grid } = parseAscii(`
      XXXXXX
      X....X
      X.**.X
      X....X
      XXXXXX
    `);
    const snake = snakeAt(1, 1, 1, 1);

    const step = stepSnake(grid, snake);

    expect([step.to.x, step.to.y]).toEqual([2, 2]);
    expect(grid.cells[2 * grid.width + 2]).toBe(Cell.TRAIL);
  });

  it('never leaves the playable area over a long run', () => {
    const { grid } = parseAscii(OPEN_BOX);
    const snake = snakeAt(2, 2, 1, 1);

    for (let i = 0; i < 500; i++) {
      stepSnake(grid, snake);
      const head = snake.body[0] as { x: number; y: number };
      expect(grid.cells[head.y * grid.width + head.x]).not.toBe(Cell.SOLID);
    }
  });
});

describe('createSnake', () => {
  it('spawns on open space with a full-length body', () => {
    const { grid } = parseAscii(OPEN_BOX) as { grid: Grid };
    const snake = createSnake(grid, createRng(42), 4, 9);

    expect(snake.body).toHaveLength(4);
    const head = snake.body[0] as { x: number; y: number };
    expect(grid.cells[head.y * grid.width + head.x]).toBe(Cell.OPEN);
  });

  it('is reproducible for a given seed', () => {
    const a = createSnake(parseAscii(OPEN_BOX).grid, createRng(7), 3, 9);
    const b = createSnake(parseAscii(OPEN_BOX).grid, createRng(7), 3, 9);
    expect(a.body[0]).toEqual(b.body[0]);
    expect([a.dx, a.dy]).toEqual([b.dx, b.dy]);
  });
});
