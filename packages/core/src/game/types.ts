/** Two-dimensional world coordinates, in world units. */
export interface Vec2 {
  x: number;
  y: number;
}

/**
 * Everything a player can ask the run to do, named as intent rather than as a
 * key or a button.
 *
 * This is the seam that makes the run driveable by a keyboard, a gamepad, a
 * touch stick, and a replay file without any of them appearing in the rules.
 */
export interface RunInput {
  /** Desired movement. Length is throttle; anything above 1 is clamped. */
  move: Vec2;
  /** Held this tick. The rules decide what a dash costs and when it is legal. */
  dash: boolean;
}

export const IDLE_INPUT: RunInput = Object.freeze({
  move: Object.freeze({ x: 0, y: 0 }) as Vec2,
  dash: false,
});

export type RunStatus = 'running' | 'cleared' | 'failed';

export interface Lantern extends Vec2 {
  id: string;
  /** Points this lantern is worth before the combo multiplier. */
  value: number;
}

export interface Wisp extends Vec2 {
  id: string;
  velocity: Vec2;
}

/**
 * The authoritative state of a run.
 *
 * Every field is plain data and every transition is a pure function of
 * `(state, input)`, so a run is fully described by its seed and its input
 * sequence. Replay, deterministic tests, and a server-authoritative variant all
 * depend on that, and none of them can be added later to a loop that reads the
 * clock or the random source from inside the rules.
 */
export interface RunState {
  /** Fixed steps elapsed. The only clock the rules read. */
  tick: number;
  /** PRNG cursor. Advancing it is part of the state transition. */
  seed: number;
  levelId: string;
  status: RunStatus;

  player: Vec2;
  velocity: Vec2;
  facingDeg: number;

  stamina: number;
  staminaMax: number;
  dashCooldownMs: number;

  health: number;
  healthMax: number;
  /** Pre-hit health, decayed toward `health` so the HUD can draw a damage trail. */
  healthTrail: number;
  invulnerableMs: number;

  score: number;
  combo: number;
  comboWindowMs: number;
  collected: number;

  timeRemainingMs: number;
  lanterns: Lantern[];
  wisps: Wisp[];

  /** Produced by the last step, for presentation to consume and then forget. */
  events: RunEvent[];
}

export type RunEvent =
  | { kind: 'collect'; at: Vec2; value: number; combo: number }
  | { kind: 'hit'; at: Vec2; amount: number }
  | { kind: 'dash'; at: Vec2 }
  | { kind: 'cleared' }
  | { kind: 'failed'; reason: 'health' | 'time' };

/** A level is data, so a new one is a fixture rather than a code change. */
export interface LevelDefinition {
  id: string;
  name: string;
  /** Playfield extent in world units. The renderer scales this to the canvas. */
  width: number;
  height: number;
  lanternCount: number;
  wispCount: number;
  wispSpeed: number;
  durationMs: number;
}
