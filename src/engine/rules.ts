import type { CaptureResult, Grid } from './types';
import { fillRatio } from './grid';

export const POINTS_PER_CELL = 8;
export const POINTS_PER_CELL_PER_LEVEL = 2;
export const POINTS_PER_TRAIL_CELL = 2;
/** Cutting the board into pieces in one close is the skill move - pay for it. */
export const SPLIT_BONUS_MULTIPLIER = 2;

export function scoreForCapture(result: CaptureResult, level: number): number {
  const perCell = POINTS_PER_CELL + level * POINTS_PER_CELL_PER_LEVEL;
  const base = result.cellsCaptured * perCell + result.trailLength * POINTS_PER_TRAIL_CELL;
  const multiplier = result.regionsFilled >= 2 ? SPLIT_BONUS_MULTIPLIER : 1;
  return base * multiplier;
}

export function isLevelComplete(grid: Grid, targetFill: number): boolean {
  return fillRatio(grid) >= targetFill;
}

/** Rewards finishing with lives in hand and with more than the required area. */
export function levelCompleteBonus(grid: Grid, targetFill: number, lives: number, level: number): number {
  const overfill = Math.max(0, fillRatio(grid) - targetFill);
  return Math.round(500 * level + lives * 250 + overfill * 100 * 25);
}
