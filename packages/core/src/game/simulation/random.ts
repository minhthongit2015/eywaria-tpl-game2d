import type { LevelDefinition, Vec2 } from '../types';

/**
 * The determinism primitives: a seeded sequence and the placement built on it.
 *
 * Separate from the rules because determinism is a property of the whole game
 * rather than of any one rule - a replay, a test fixture, and a shared run all
 * depend on this file and on nothing else in the simulation.
 */

/**
 * Mulberry32.
 *
 * Chosen for being small and fully specified rather than for statistical
 * quality: the whole requirement is that the sequence is a pure function of the
 * seed, so a run reproduces from its seed alone.
 */
export function nextRandom(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) | 0;
  let mixed = next;
  mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
  mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
  return { value: ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296, seed: next };
}

/** Places `count` identified points inside the level, away from its edges. */
export function scatter(
  seed: number,
  count: number,
  level: LevelDefinition,
  prefix: string,
): { points: (Vec2 & { id: string })[]; seed: number } {
  const points: (Vec2 & { id: string })[] = [];
  let cursor = seed;
  const margin = 24;
  for (let index = 0; index < count; index += 1) {
    const rx = nextRandom(cursor);
    const ry = nextRandom(rx.seed);
    cursor = ry.seed;
    points.push({
      id: `${prefix}-${index}`,
      x: margin + rx.value * (level.width - margin * 2),
      y: margin + ry.value * (level.height - margin * 2),
    });
  }
  return { points, seed: cursor };
}

/** Keeps a value inside an inclusive range. */
export const clamp = (value: number, low: number, high: number) =>
  value < low ? low : value > high ? high : value;
