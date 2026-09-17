import { Cell, type Grid, type Snake, type Vec2 } from './types';
import { createGrid, recountGrid, setCell } from './grid';

/**
 * ASCII board fixtures. Used by the level definitions, the editor's share
 * format and - mainly - by the engine tests, where a readable board beats a
 * hand-built Uint8Array.
 */

const CHAR_TO_CELL: Record<string, Cell> = {
  '.': Cell.OPEN,
  '#': Cell.FILLED,
  '*': Cell.TRAIL,
  X: Cell.SOLID,
  S: Cell.OPEN, // snake stands on open space
  '@': Cell.FILLED, // player stands on solid ground
};

const CELL_TO_CHAR: Record<Cell, string> = {
  [Cell.OPEN]: '.',
  [Cell.FILLED]: '#',
  [Cell.TRAIL]: '*',
  [Cell.SOLID]: 'X',
};

export interface ParsedBoard {
  grid: Grid;
  snakes: Snake[];
  player: Vec2 | null;
}

/** Strips indentation and blank padding lines so template literals can be used inline. */
export function normalizeAscii(art: string): string {
  return art
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

export function parseAscii(art: string, snakeSpeed = 8): ParsedBoard {
  const lines = normalizeAscii(art).split('\n');
  const height = lines.length;
  const width = Math.max(...lines.map((l) => l.length));

  if (lines.some((l) => l.length !== width)) {
    throw new Error('parseAscii: all rows must have the same width');
  }

  const grid = createGrid(width, height);
  const snakes: Snake[] = [];
  let player: Vec2 | null = null;

  for (let y = 0; y < height; y++) {
    const line = lines[y] as string;
    for (let x = 0; x < width; x++) {
      const ch = line[x] as string;
      const cell = CHAR_TO_CELL[ch];
      if (cell === undefined) throw new Error(`parseAscii: unknown character '${ch}'`);

      setCell(grid, x, y, cell);
      if (cell === Cell.TRAIL) grid.trailPath.push(y * width + x);

      if (ch === 'S') {
        snakes.push({
          body: [{ x, y }],
          dx: 1,
          dy: 1,
          stepAccum: 0,
          cellsPerSecond: snakeSpeed,
        });
      } else if (ch === '@') {
        player = { x, y };
      }
    }
  }

  recountGrid(grid);
  return { grid, snakes, player };
}

/** Renders the grid back to ASCII. Entities are overlaid when provided. */
export function formatAscii(
  grid: Grid,
  snakes: readonly Snake[] = [],
  player?: Vec2 | null,
): string {
  const rows: string[] = [];
  for (let y = 0; y < grid.height; y++) {
    let row = '';
    for (let x = 0; x < grid.width; x++) {
      row += CELL_TO_CHAR[grid.cells[y * grid.width + x] as Cell];
    }
    rows.push(row);
  }

  const put = (p: Vec2, ch: string): void => {
    const row = rows[p.y];
    if (row === undefined) return;
    rows[p.y] = row.slice(0, p.x) + ch + row.slice(p.x + 1);
  };

  for (const snake of snakes) for (const seg of snake.body) put(seg, 'S');
  if (player) put(player, '@');

  return rows.join('\n');
}
