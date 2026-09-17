import type { Rng } from './types';

/** mulberry32 - small, fast, good enough for gameplay, and reproducible across runs. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;

  const next = (() => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng;

  next.int = (maxExclusive: number) => Math.floor(next() * maxExclusive);

  next.pick = <T,>(items: readonly T[]): T => {
    const item = items[next.int(items.length)];
    if (item === undefined) throw new Error('pick() called on an empty array');
    return item;
  };

  return next;
}
