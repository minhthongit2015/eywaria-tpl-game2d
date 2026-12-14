import type { LevelDefinition } from './types';

/**
 * The shipped levels.
 *
 * Data, not code: adding a level is a new entry here, and a level a designer
 * tunes never becomes a diff in the rules. The fields are deliberately the
 * small set the simulation actually reads — anything a level cannot change is
 * a constant in `simulation.ts` where it can be reasoned about once.
 */
export const LEVELS: readonly LevelDefinition[] = Object.freeze([
  Object.freeze({
    id: 'grove',
    name: 'The Grove',
    width: 480,
    height: 270,
    lanternCount: 8,
    wispCount: 3,
    wispSpeed: 38,
    durationMs: 75_000,
  }),
  Object.freeze({
    id: 'hollow',
    name: 'Sunken Hollow',
    width: 480,
    height: 270,
    lanternCount: 12,
    wispCount: 5,
    wispSpeed: 52,
    durationMs: 70_000,
  }),
  Object.freeze({
    id: 'spire',
    name: 'The Spire',
    width: 560,
    height: 320,
    lanternCount: 16,
    wispCount: 8,
    wispSpeed: 66,
    durationMs: 65_000,
  }),
]);

export const DEFAULT_LEVEL_ID = LEVELS[0]!.id;

export function findLevel(levelId: string): LevelDefinition {
  const level = LEVELS.find((candidate) => candidate.id === levelId);
  if (!level) throw new Error(`Unknown level: ${levelId}`);
  return level;
}
