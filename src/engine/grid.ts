import { Cell, type Grid } from './types';

export function idx(grid: Grid, x: number, y: number): number {
  return y * grid.width + x;
}

export function inBounds(grid: Grid, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < grid.width && y < grid.height;
}

/** Reads a cell. Out-of-bounds reads as SOLID so callers need no extra guard. */
export function at(grid: Grid, x: number, y: number): Cell {
  if (!inBounds(grid, x, y)) return Cell.SOLID;
  return grid.cells[y * grid.width + x] as Cell;
}

export function setCell(grid: Grid, x: number, y: number, value: Cell): void {
  grid.cells[y * grid.width + x] = value;
}

/** Solid ground for movement and a wall for flood fill. TRAIL is deliberately not solid. */
export function isSolid(grid: Grid, x: number, y: number): boolean {
  const c = at(grid, x, y);
  return c === Cell.FILLED || c === Cell.SOLID;
}

export function fillRatio(grid: Grid): number {
  return grid.claimableTotal === 0 ? 1 : grid.filledCount / grid.claimableTotal;
}

/** Walks the whole board. Only for level setup and test invariants, never per tick. */
export function countCells(grid: Grid, value: Cell): number {
  let n = 0;
  for (let i = 0; i < grid.cells.length; i++) if (grid.cells[i] === value) n++;
  return n;
}

export function createGrid(width: number, height: number): Grid {
  const size = width * height;
  const grid: Grid = {
    width,
    height,
    cells: new Uint8Array(size),
    stamp: new Int32Array(size),
    queue: new Int32Array(size),
    stampGen: 0,
    trailPath: [],
    claimableTotal: 0,
    filledCount: 0,
  };

  for (let x = 0; x < width; x++) {
    setCell(grid, x, 0, Cell.SOLID);
    setCell(grid, x, height - 1, Cell.SOLID);
  }
  for (let y = 0; y < height; y++) {
    setCell(grid, 0, y, Cell.SOLID);
    setCell(grid, width - 1, y, Cell.SOLID);
  }

  grid.claimableTotal = countCells(grid, Cell.OPEN);
  return grid;
}

/** Call after mutating cells outside the normal game flow (level load, editor). */
export function recountGrid(grid: Grid): void {
  grid.filledCount = countCells(grid, Cell.FILLED);
  grid.claimableTotal = grid.filledCount + countCells(grid, Cell.OPEN) + countCells(grid, Cell.TRAIL);
}

/** Erases the active web after a death. Trail cells go back to OPEN. */
export function clearTrail(grid: Grid): void {
  for (const i of grid.trailPath) {
    if (grid.cells[i] === Cell.TRAIL) grid.cells[i] = Cell.OPEN;
  }
  grid.trailPath.length = 0;
}
