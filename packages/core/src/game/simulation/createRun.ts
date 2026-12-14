import { DEFAULT_LEVEL_ID, findLevel } from '../levels';
import type { RunState } from '../types';
import { scatter } from './random';
import { DEFAULT_SEED } from './tuning';

export interface CreateRunOptions {
  levelId?: string;
  seed?: number;
}

/**
 * Builds the starting state of a run.
 *
 * Separate from `step` because the two answer different questions - what a run
 * begins as, and what one tick does to it - and because this is the only place
 * level data turns into runtime entities.
 */
export function createRun(options: CreateRunOptions = {}): RunState {
  const level = findLevel(options.levelId ?? DEFAULT_LEVEL_ID);
  const seed = options.seed ?? DEFAULT_SEED;

  const lanterns = scatter(seed, level.lanternCount, level, 'lantern');
  const wisps = scatter(lanterns.seed, level.wispCount, level, 'wisp');

  return {
    tick: 0,
    seed: wisps.seed,
    levelId: level.id,
    status: 'running',

    player: { x: level.width / 2, y: level.height / 2 },
    velocity: { x: 0, y: 0 },
    facingDeg: 0,

    stamina: 100,
    staminaMax: 100,
    dashCooldownMs: 0,

    health: 100,
    healthMax: 100,
    healthTrail: 100,
    invulnerableMs: 0,

    score: 0,
    combo: 0,
    comboWindowMs: 0,
    collected: 0,

    timeRemainingMs: level.durationMs,
    lanterns: lanterns.points.map((point, index) => ({
      ...point,
      // Later lanterns are worth more, so a run has a shape beyond "collect
      // everything" - the order the player takes them in matters.
      value: 100 + index * 10,
    })),
    wisps: wisps.points.map((point, index) => ({
      ...point,
      velocity: {
        x: (index % 2 === 0 ? 1 : -1) * level.wispSpeed,
        y: (index % 3 === 0 ? -1 : 1) * level.wispSpeed * 0.8,
      },
    })),
    events: [],
  };
}
