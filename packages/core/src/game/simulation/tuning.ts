/**
 * Every number that decides how the game feels.
 *
 * Its own module because these are the values a designer changes and the rules
 * are not: separating them means a balance pass touches one small file whose
 * whole diff is numbers, and a rules change never hides inside one.
 */

/**
 * The simulation step, in milliseconds.
 *
 * Fixed, and not a parameter anywhere in this package. A variable step makes
 * collision outcomes depend on frame rate, which is the single most common way
 * a browser game stops being the same game on a slow phone.
 */
export const STEP_MS = 1000 / 60;

/** Whole steps one frame may catch up on before the remainder is dropped. */
export const MAX_CATCHUP_STEPS = 8;

export const PLAYER_RADIUS = 7;
export const LANTERN_RADIUS = 6;
export const WISP_RADIUS = 7;

export const WALK_SPEED = 92;
export const DASH_SPEED = 240;
export const DASH_DURATION_MS = 160;
export const DASH_COST = 34;
export const DASH_COOLDOWN_MS = 700;
export const STAMINA_REGEN_PER_SECOND = 26;

export const COMBO_WINDOW_MS = 2400;
export const WISP_DAMAGE = 16;
export const INVULNERABLE_MS = 950;
export const HEALTH_TRAIL_DECAY_PER_SECOND = 46;

/** The default seed, so an unseeded run is still reproducible. */
export const DEFAULT_SEED = 20260830;
