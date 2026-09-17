import { Cell, DIR_VECTOR, DeathCause, type Dir, OPPOSITE, type Grid, type Player } from './types';
import { at, inBounds, isSolid, setCell } from './grid';

export const INPUT_BUFFER_SIZE = 2;

export interface PlayerStepResult {
  moved: boolean;
  startedTrail: boolean;
  /** The web reconnected to solid ground - the caller must run captureRegions. */
  closed: boolean;
  died: DeathCause | null;
}

const IDLE: PlayerStepResult = Object.freeze({
  moved: false,
  startedTrail: false,
  closed: false,
  died: null,
});

export function createPlayer(x: number, y: number, cellsPerSecond: number): Player {
  return {
    x,
    y,
    dir: null,
    queued: [],
    stepAccum: 0,
    cellsPerSecond,
    layingTrail: false,
    anchor: { x, y },
  };
}

/**
 * A two-slot buffer is what makes "up, then immediately left" register at a
 * corner. One slot swallows the second input; a longer queue feels laggy.
 */
export function pushInput(player: Player, dir: Dir): void {
  if (player.queued.length >= INPUT_BUFFER_SIZE) player.queued.shift();
  player.queued.push(dir);
}

function nextDir(player: Player): Dir | null {
  while (player.queued.length > 0) {
    const candidate = player.queued.shift();
    if (candidate === undefined) break;

    // Reversing into your own web is instant death, so a mistaken double-tap
    // would feel broken. Discard it rather than executing it.
    if (player.layingTrail && player.dir !== null && candidate === OPPOSITE[player.dir]) continue;

    return candidate;
  }
  return player.dir;
}

/** Advances the player by at most one cell. */
export function stepPlayer(grid: Grid, player: Player): PlayerStepResult {
  const dir = nextDir(player);
  if (dir === null) return IDLE;
  player.dir = dir;

  const vec = DIR_VECTOR[dir];
  const tx = player.x + vec.x;
  const ty = player.y + vec.y;

  if (!inBounds(grid, tx, ty)) return IDLE;

  const target = at(grid, tx, ty);

  if (target === Cell.TRAIL) {
    player.x = tx;
    player.y = ty;
    return { moved: true, startedTrail: false, closed: false, died: DeathCause.SelfIntersect };
  }

  const wasLayingTrail = player.layingTrail;
  let startedTrail = false;

  if (target === Cell.OPEN) {
    if (!wasLayingTrail) {
      player.layingTrail = true;
      player.anchor.x = player.x;
      player.anchor.y = player.y;
      startedTrail = true;
    }
    setCell(grid, tx, ty, Cell.TRAIL);
    grid.trailPath.push(ty * grid.width + tx);
  }

  player.x = tx;
  player.y = ty;

  const closed = wasLayingTrail && isSolid(grid, tx, ty);
  if (closed) player.layingTrail = false;

  return { moved: true, startedTrail, closed, died: null };
}

/** Puts the player back on solid ground after a death. */
export function respawnPlayer(grid: Grid, player: Player): void {
  player.dir = null;
  player.queued.length = 0;
  player.stepAccum = 0;
  player.layingTrail = false;

  if (isSolid(grid, player.anchor.x, player.anchor.y)) {
    player.x = player.anchor.x;
    player.y = player.anchor.y;
    return;
  }

  // The anchor was claimed away or never set; fall back to the nearest solid cell.
  let best = -1;
  let bestDistance = Infinity;
  for (let i = 0; i < grid.cells.length; i++) {
    const cell = grid.cells[i] as Cell;
    if (cell !== Cell.FILLED && cell !== Cell.SOLID) continue;

    const x = i % grid.width;
    const y = (i / grid.width) | 0;
    const distance = Math.abs(x - player.anchor.x) + Math.abs(y - player.anchor.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  }

  if (best >= 0) {
    player.x = best % grid.width;
    player.y = (best / grid.width) | 0;
    player.anchor.x = player.x;
    player.anchor.y = player.y;
  }
}
