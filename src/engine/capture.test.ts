import { describe, expect, it } from 'vitest';
import { captureRegions } from './capture';
import { formatAscii, normalizeAscii, parseAscii } from './ascii';
import { countCells } from './grid';
import { Cell, type Grid, type Snake } from './types';
import { createRng } from './rng';

function run(art: string): { grid: Grid; snakes: Snake[]; result: ReturnType<typeof captureRegions> } {
  const { grid, snakes } = parseAscii(art);
  const result = captureRegions(grid, snakes);
  return { grid, snakes, result };
}

describe('captureRegions', () => {
  it('claims a region with no snake in it', () => {
    const { grid, snakes, result } = run(`
      XXXXXXXXXX
      X..*...S.X
      X..*.....X
      X..*.....X
      XXXXXXXXXX
    `);

    expect(formatAscii(grid, snakes)).toBe(
      normalizeAscii(`
        XXXXXXXXXX
        X###...S.X
        X###.....X
        X###.....X
        XXXXXXXXXX
      `),
    );
    expect(result.cellsCaptured).toBe(6);
    expect(result.trailLength).toBe(3);
    expect(result.regionsFilled).toBe(1);
  });

  it('spares the region holding a snake and claims the other one', () => {
    const { grid, snakes, result } = run(`
      XXXXXXXXXXX
      X...*.....X
      X.S.*.....X
      X...*.....X
      XXXXXXXXXXX
    `);

    expect(formatAscii(grid, snakes)).toBe(
      normalizeAscii(`
        XXXXXXXXXXX
        X...######X
        X.S.######X
        X...######X
        XXXXXXXXXXX
      `),
    );
    expect(result.regionsFilled).toBe(1);
    expect(result.cellsCaptured).toBe(15);
  });

  it('claims two disjoint regions in one close', () => {
    // The web spans the full height twice, cutting the board into three parts.
    // The snake sits in the middle one, so both outer regions fall.
    const { grid, snakes, result } = run(`
      XXXXXXXXXXX
      X.*.....*.X
      X.*..S..*.X
      X.*.....*.X
      XXXXXXXXXXX
    `);

    expect(formatAscii(grid, snakes)).toBe(
      normalizeAscii(`
        XXXXXXXXXXX
        X##.....##X
        X##..S..##X
        X##.....##X
        XXXXXXXXXXX
      `),
    );
    expect(result.regionsFilled).toBe(2);
    expect(result.cellsCaptured).toBe(6);
  });

  it('captures nothing when every region holds a snake, but still solidifies the web', () => {
    const { grid, snakes, result } = run(`
      XXXXXXXXXXX
      X.S.*.S...X
      X...*.....X
      X...*.....X
      XXXXXXXXXXX
    `);

    expect(result.cellsCaptured).toBe(0);
    expect(result.trailLength).toBe(3);
    expect(result.regionsFilled).toBe(0);
    expect(countCells(grid, Cell.TRAIL)).toBe(0);
    expect(grid.trailPath).toHaveLength(0);
  });

  it('does not leak through a web the snake body straddles', () => {
    // The snake is on one side; the trail cell next to it must still wall it off.
    const { grid, snakes } = run(`
      XXXXXXXX
      X.S*...X
      X..*...X
      X..*...X
      XXXXXXXX
    `);

    expect(formatAscii(grid, snakes)).toBe(
      normalizeAscii(`
        XXXXXXXX
        X.S####X
        X..####X
        X..####X
        XXXXXXXX
      `),
    );
  });

  it('claims around a solid obstacle without swallowing it', () => {
    const { grid, snakes } = run(`
      XXXXXXXXX
      X...*...X
      X.XX*...X
      X...*.S.X
      XXXXXXXXX
    `);

    expect(formatAscii(grid, snakes)).toBe(
      normalizeAscii(`
        XXXXXXXXX
        X####...X
        X#XX#...X
        X####.S.X
        XXXXXXXXX
      `),
    );
    // 24 border cells plus the two obstacle cells, none of them claimable.
    expect(countCells(grid, Cell.SOLID)).toBe(26);
    expect(grid.claimableTotal).toBe(9 * 5 - 26);
  });

  it('handles a spiral web', () => {
    const { grid, snakes } = run(`
      XXXXXXXXXX
      X********X
      X*......*X
      X*.****.*X
      X*.*..*.*X
      X*.****.*X
      X*......*X
      X********X
      XXXXXXXXXX
    `);

    // The snake is absent, so everything open is enclosed.
    expect(snakes).toHaveLength(0);
    expect(countCells(grid, Cell.OPEN)).toBe(0);
    expect(countCells(grid, Cell.TRAIL)).toBe(0);
  });

  it('keeps filledCount in sync with the board', () => {
    const { grid } = run(`
      XXXXXXXXXX
      X..*...S.X
      X..*.....X
      X..*.....X
      XXXXXXXXXX
    `);

    expect(grid.filledCount).toBe(countCells(grid, Cell.FILLED));
  });
});

describe('captureRegions invariants', () => {
  /** Independent reference check: BFS from every snake over OPEN cells. */
  function reachableFromSnakes(grid: Grid, snakes: readonly Snake[]): Set<number> {
    const seen = new Set<number>();
    const queue: number[] = [];
    for (const s of snakes) {
      for (const seg of s.body) {
        const i = seg.y * grid.width + seg.x;
        if (grid.cells[i] === Cell.OPEN && !seen.has(i)) {
          seen.add(i);
          queue.push(i);
        }
      }
    }
    while (queue.length > 0) {
      const i = queue.pop() as number;
      const x = i % grid.width;
      const y = (i / grid.width) | 0;
      const neighbours = [
        x > 0 ? i - 1 : -1,
        x < grid.width - 1 ? i + 1 : -1,
        y > 0 ? i - grid.width : -1,
        y < grid.height - 1 ? i + grid.width : -1,
      ];
      for (const j of neighbours) {
        if (j >= 0 && grid.cells[j] === Cell.OPEN && !seen.has(j)) {
          seen.add(j);
          queue.push(j);
        }
      }
    }
    return seen;
  }

  it('never claims a cell a snake could still reach, over 200 random boards', () => {
    const rng = createRng(0xc0ffee);

    for (let iteration = 0; iteration < 200; iteration++) {
      const width = 8 + rng.int(14);
      const height = 8 + rng.int(10);
      const { grid } = parseAscii(
        Array.from({ length: height }, (_, y) =>
          Array.from({ length: width }, (_, x) => {
            if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return 'X';
            const r = rng();
            if (r < 0.12) return '*';
            if (r < 0.2) return '#';
            if (r < 0.24) return 'X';
            return '.';
          }).join(''),
        ).join('\n'),
      );

      // Place snakes only on open cells so the seeds are valid.
      const openCells: number[] = [];
      for (let i = 0; i < grid.cells.length; i++) {
        if (grid.cells[i] === Cell.OPEN) openCells.push(i);
      }
      if (openCells.length === 0) continue;

      const snakes: Snake[] = Array.from({ length: 1 + rng.int(3) }, () => {
        const i = rng.pick(openCells);
        return {
          body: [{ x: i % grid.width, y: (i / grid.width) | 0 }],
          dx: 1 as const,
          dy: 1 as const,
          stepAccum: 0,
          cellsPerSecond: 8,
        };
      });

      const before = grid.cells.slice();
      const expectedSurvivors = reachableFromSnakes(grid, snakes);

      captureRegions(grid, snakes);

      for (let i = 0; i < grid.cells.length; i++) {
        const wasOpen = before[i] === Cell.OPEN;
        const isOpen = grid.cells[i] === Cell.OPEN;

        if (wasOpen && !isOpen) {
          expect(
            expectedSurvivors.has(i),
            `cell ${i} was claimed although a snake could reach it`,
          ).toBe(false);
        }
        if (wasOpen && isOpen) {
          expect(expectedSurvivors.has(i), `cell ${i} survived although no snake reaches it`).toBe(
            true,
          );
        }
      }

      expect(grid.filledCount).toBe(countCells(grid, Cell.FILLED));
      expect(countCells(grid, Cell.TRAIL)).toBe(0);
    }
  });
});
