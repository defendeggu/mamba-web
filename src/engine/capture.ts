import { Cell, type CaptureResult, type Grid, type Snake } from './types';
import { inBounds } from './grid';

/**
 * Closes the active web and claims every open region the snakes cannot reach.
 *
 * Multi-source BFS seeded from all snake cells: whatever the flood fails to
 * reach is enclosed, so multiple snakes and multiple disjoint regions both fall
 * out for free. O(width * height), iterative, allocation-free.
 */
export function captureRegions(grid: Grid, snakes: readonly Snake[]): CaptureResult {
  const { cells, stamp, queue, width, height } = grid;
  const gen = ++grid.stampGen;

  // The web must solidify BEFORE the flood runs - it is the wall that separates
  // the regions. Filling it afterwards would let the flood leak straight through.
  let trailLength = 0;
  for (const i of grid.trailPath) {
    if (cells[i] === Cell.TRAIL) {
      cells[i] = Cell.FILLED;
      trailLength++;
    }
  }
  grid.trailPath.length = 0;

  let head = 0;
  let tail = 0;

  for (const snake of snakes) {
    for (const seg of snake.body) {
      if (!inBounds(grid, seg.x, seg.y)) continue;
      const i = seg.y * width + seg.x;
      if (cells[i] === Cell.OPEN && stamp[i] !== gen) {
        stamp[i] = gen;
        queue[tail++] = i;
      }
    }
  }

  while (head < tail) {
    const i = queue[head++] as number;
    const x = i % width;
    const y = (i / width) | 0;

    if (x > 0) seed(i - 1);
    if (x < width - 1) seed(i + 1);
    if (y > 0) seed(i - width);
    if (y < height - 1) seed(i + width);
  }

  function seed(j: number): void {
    if (cells[j] === Cell.OPEN && stamp[j] !== gen) {
      stamp[j] = gen;
      queue[tail++] = j;
    }
  }

  // Every open cell the flood missed is enclosed. Claim it, counting connected
  // components on the way so a board-splitting close can be rewarded.
  let cellsCaptured = 0;
  let regionsFilled = 0;

  for (let start = 0; start < cells.length; start++) {
    if (cells[start] !== Cell.OPEN || stamp[start] === gen) continue;

    regionsFilled++;
    head = 0;
    tail = 0;
    cells[start] = Cell.FILLED;
    cellsCaptured++;
    queue[tail++] = start;

    while (head < tail) {
      const i = queue[head++] as number;
      const x = i % width;
      const y = (i / width) | 0;

      if (x > 0) claim(i - 1);
      if (x < width - 1) claim(i + 1);
      if (y > 0) claim(i - width);
      if (y < height - 1) claim(i + width);
    }
  }

  // Converting to FILLED on enqueue is what prevents a cell being claimed twice,
  // so this pass needs no stamp of its own.
  function claim(j: number): void {
    if (cells[j] === Cell.OPEN && stamp[j] !== gen) {
      cells[j] = Cell.FILLED;
      cellsCaptured++;
      queue[tail++] = j;
    }
  }

  grid.filledCount += cellsCaptured + trailLength;
  return { cellsCaptured, trailLength, regionsFilled };
}
