import { Cell, type Grid, type LevelConfig, type Rng } from './types';
import { createGrid, recountGrid, setCell } from './grid';
import { normalizeAscii, parseAscii } from './ascii';

export const BOARD_WIDTH = 60;
export const BOARD_HEIGHT = 38;
export const TARGET_FILL = 0.75;
export const WEB_TIME_MS = 30_000;

const MAX_SNAKES = 6;
const MAX_SNAKE_SPEED = 20;

export function makeLevel(level: number): LevelConfig {
  const n = Math.max(1, level);
  return {
    id: n,
    name: `Level ${n}`,
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    obstacleCount: Math.min(6, Math.floor((n - 1) / 2)),
    snakeCount: Math.min(MAX_SNAKES, 1 + Math.floor((n - 1) / 2)),
    snakeSpeed: Math.min(MAX_SNAKE_SPEED, 7 + (n - 1) * 1.2),
    snakeLength: Math.min(8, 3 + Math.floor(n / 3)),
    playerSpeed: 12 + Math.min(4, (n - 1) * 0.25),
    targetFill: TARGET_FILL,
    webTimeMs: WEB_TIME_MS,
  };
}

/** Wraps an editor board into a playable level config. */
export function levelFromLayout(layout: string, difficulty = 1): LevelConfig {
  const lines = normalizeAscii(layout).split('\n');
  return {
    ...makeLevel(difficulty),
    name: 'Eigenes Level',
    width: lines[0]?.length ?? BOARD_WIDTH,
    height: lines.length,
    layout,
    obstacleCount: 0,
  };
}

/**
 * Builds the starting board. Editor levels come from ASCII; built-in levels get
 * rectangular obstacles placed away from the border so the player always has
 * room to start a web.
 */
export function buildGrid(config: LevelConfig, rng: Rng): Grid {
  if (config.layout !== undefined) {
    const { grid } = parseAscii(config.layout);
    return grid;
  }

  const grid = createGrid(config.width, config.height);

  for (let placed = 0; placed < config.obstacleCount; placed++) {
    const w = 3 + rng.int(6);
    const h = 2 + rng.int(4);
    const x = 4 + rng.int(Math.max(1, config.width - w - 8));
    const y = 3 + rng.int(Math.max(1, config.height - h - 6));

    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        setCell(grid, x + dx, y + dy, Cell.SOLID);
      }
    }
  }

  recountGrid(grid);
  return grid;
}

/**
 * Compact, URL-safe level encoding for editor sharing: run-length over cell
 * states, then base64url. Keeps shared links short enough to paste anywhere.
 */
export function serializeLevel(grid: Grid): string {
  const runs: number[] = [];
  let current = grid.cells[0] as number;
  let length = 0;

  for (let i = 0; i < grid.cells.length; i++) {
    const cell = grid.cells[i] as number;
    if (cell === current && length < 0xffff) {
      length++;
    } else {
      runs.push(current, length);
      current = cell;
      length = 1;
    }
  }
  runs.push(current, length);

  const header = `${grid.width}x${grid.height}`;
  const body = runs.map((n) => n.toString(36)).join('.');
  return toBase64Url(`${header}:${body}`);
}

export function deserializeLevel(encoded: string): Grid {
  const text = fromBase64Url(encoded);
  const [header, body] = text.split(':');
  if (header === undefined || body === undefined) throw new Error('Invalid level code');

  const [wRaw, hRaw] = header.split('x');
  const width = Number(wRaw);
  const height = Number(hRaw);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 3 || height < 3) {
    throw new Error('Invalid level dimensions');
  }

  const grid = createGrid(width, height);
  const runs = body.split('.').map((n) => parseInt(n, 36));

  let i = 0;
  for (let r = 0; r + 1 < runs.length; r += 2) {
    const value = runs[r] as number;
    const length = runs[r + 1] as number;
    for (let k = 0; k < length && i < grid.cells.length; k++) {
      grid.cells[i++] = value === Cell.TRAIL ? Cell.OPEN : value;
    }
  }

  recountGrid(grid);
  return grid;
}

function toBase64Url(text: string): string {
  const base64 =
    typeof btoa === 'function'
      ? btoa(text)
      : Buffer.from(text, 'binary').toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  return typeof atob === 'function'
    ? atob(base64)
    : Buffer.from(base64, 'base64').toString('binary');
}
