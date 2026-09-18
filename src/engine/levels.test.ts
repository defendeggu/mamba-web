import { describe, expect, it } from 'vitest';
import { buildGrid, deserializeLevel, levelFromLayout, makeLevel, serializeLevel } from './levels';
import { createGrid, countCells } from './grid';
import { formatAscii, parseAscii } from './ascii';
import { createRng } from './rng';
import { Cell } from './types';

describe('level codes', () => {
  it('round-trips a painted board', () => {
    const grid = createGrid(40, 26);
    for (let i = 0; i < 300; i += 7) grid.cells[grid.width * 5 + (i % 30) + 1] = Cell.SOLID;
    grid.cells[grid.width * 9 + 12] = Cell.SOLID;

    const restored = deserializeLevel(serializeLevel(grid));

    expect(restored.width).toBe(grid.width);
    expect(restored.height).toBe(grid.height);
    expect(Array.from(restored.cells)).toEqual(Array.from(grid.cells));
  });

  it('produces a URL-safe code', () => {
    const code = serializeLevel(createGrid(60, 38));
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(code).toBe(encodeURIComponent(code));
  });

  it('normalises leftover web cells back to open space', () => {
    const { grid } = parseAscii(`
      XXXXXX
      X.**.X
      X....X
      XXXXXX
    `);

    const restored = deserializeLevel(serializeLevel(grid));

    expect(countCells(restored, Cell.TRAIL)).toBe(0);
    expect(countCells(restored, Cell.OPEN)).toBe(countCells(grid, Cell.OPEN) + 2);
  });

  it('rejects a malformed code instead of producing a broken board', () => {
    expect(() => deserializeLevel('nicht-base64!!')).toThrow();
    expect(() => deserializeLevel(btoa('1x1:0.1'))).toThrow();
  });
});

describe('levelFromLayout', () => {
  it('takes its dimensions from the drawn board', () => {
    const grid = createGrid(40, 26);
    grid.cells[grid.width * 8 + 9] = Cell.SOLID;

    const config = levelFromLayout(formatAscii(grid));

    expect(config.width).toBe(40);
    expect(config.height).toBe(26);
    expect(config.obstacleCount).toBe(0);

    const built = buildGrid(config, createRng(1));
    expect(built.width).toBe(40);
    expect(built.cells[built.width * 8 + 9]).toBe(Cell.SOLID);
  });
});

describe('makeLevel difficulty curve', () => {
  it('grows snake count and speed, then holds at a ceiling', () => {
    const first = makeLevel(1);
    const middle = makeLevel(8);
    const far = makeLevel(200);

    expect(first.snakeCount).toBe(1);
    expect(middle.snakeCount).toBeGreaterThan(first.snakeCount);
    expect(middle.snakeSpeed).toBeGreaterThan(first.snakeSpeed);

    expect(far.snakeCount).toBeLessThanOrEqual(6);
    expect(far.snakeSpeed).toBeLessThanOrEqual(20);
    expect(far.targetFill).toBe(0.75);
  });

  it('leaves room to play after placing obstacles', () => {
    for (const level of [1, 5, 12, 30]) {
      const config = makeLevel(level);
      const grid = buildGrid(config, createRng(level));
      expect(countCells(grid, Cell.OPEN)).toBeGreaterThan(500);
    }
  });
});
