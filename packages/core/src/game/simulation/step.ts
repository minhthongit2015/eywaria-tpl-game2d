import { findLevel } from '../levels';
import {
  IDLE_INPUT,
  type Lantern,
  type RunEvent,
  type RunInput,
  type RunState,
  type Vec2,
  type Wisp,
} from '../types';
import { clamp } from './random';
import {
  COMBO_WINDOW_MS,
  DASH_COOLDOWN_MS,
  DASH_COST,
  DASH_DURATION_MS,
  DASH_SPEED,
  HEALTH_TRAIL_DECAY_PER_SECOND,
  INVULNERABLE_MS,
  LANTERN_RADIUS,
  PLAYER_RADIUS,
  STAMINA_REGEN_PER_SECOND,
  STEP_MS,
  WALK_SPEED,
  WISP_DAMAGE,
  WISP_RADIUS,
} from './tuning';

/**
 * Advances the run by exactly one fixed step: the game's rules, and nothing else.
 *
 * Pure: same state and same input in, same state out, every time and on every
 * machine. Nothing here reads a clock, the DOM, or an unseeded random source -
 * driving the clock is `advance`'s job, and the numbers it balances against are
 * `tuning`'s.
 */
export function step(state: RunState, input: RunInput = IDLE_INPUT): RunState {
  if (state.status !== 'running') return { ...state, events: [] };

  const level = findLevel(state.levelId);
  const dt = STEP_MS / 1000;
  const events: RunEvent[] = [];

  // Movement, with dash as a state the rules own rather than a speed the input
  // can ask for.
  const magnitude = Math.hypot(input.move.x, input.move.y);
  const throttle = magnitude > 1 ? 1 / magnitude : 1;
  const direction: Vec2 = {
    x: input.move.x * throttle,
    y: input.move.y * throttle,
  };

  let stamina = state.stamina;
  let dashCooldownMs = Math.max(state.dashCooldownMs - STEP_MS, 0);
  let speed = WALK_SPEED;

  const dashing = state.dashCooldownMs > DASH_COOLDOWN_MS - DASH_DURATION_MS;
  if (dashing) {
    speed = DASH_SPEED;
  } else if (input.dash && dashCooldownMs === 0 && stamina >= DASH_COST && magnitude > 0.1) {
    stamina -= DASH_COST;
    dashCooldownMs = DASH_COOLDOWN_MS;
    speed = DASH_SPEED;
    events.push({ kind: 'dash', at: { ...state.player } });
  } else {
    stamina = Math.min(state.staminaMax, stamina + STAMINA_REGEN_PER_SECOND * dt);
  }

  const velocity: Vec2 = { x: direction.x * speed, y: direction.y * speed };
  const player: Vec2 = {
    x: clamp(state.player.x + velocity.x * dt, PLAYER_RADIUS, level.width - PLAYER_RADIUS),
    y: clamp(state.player.y + velocity.y * dt, PLAYER_RADIUS, level.height - PLAYER_RADIUS),
  };

  const facingDeg =
    magnitude > 0.01
      ? ((Math.atan2(direction.x, -direction.y) * 180) / Math.PI + 360) % 360
      : state.facingDeg;

  // Wisps bounce off the walls. Reflection happens before the overlap test, so a
  // wisp can never strike the player from outside the playfield.
  const wisps: Wisp[] = state.wisps.map((wisp) => {
    let { x, y } = wisp;
    const next = { ...wisp.velocity };
    x += next.x * dt;
    y += next.y * dt;
    if (x < WISP_RADIUS || x > level.width - WISP_RADIUS) {
      next.x = -next.x;
      x = clamp(x, WISP_RADIUS, level.width - WISP_RADIUS);
    }
    if (y < WISP_RADIUS || y > level.height - WISP_RADIUS) {
      next.y = -next.y;
      y = clamp(y, WISP_RADIUS, level.height - WISP_RADIUS);
    }
    return { ...wisp, x, y, velocity: next };
  });

  // Collection and combo.
  let combo = state.combo;
  let comboWindowMs = Math.max(state.comboWindowMs - STEP_MS, 0);
  if (comboWindowMs === 0) combo = 0;

  let score = state.score;
  let collected = state.collected;
  const lanterns: Lantern[] = state.lanterns.filter((lantern) => {
    const reached =
      Math.hypot(lantern.x - player.x, lantern.y - player.y) < PLAYER_RADIUS + LANTERN_RADIUS;
    if (!reached) return true;
    combo += 1;
    comboWindowMs = COMBO_WINDOW_MS;
    const value = lantern.value * combo;
    score += value;
    collected += 1;
    events.push({ kind: 'collect', at: { x: lantern.x, y: lantern.y }, value, combo });
    return false;
  });

  // Damage, with a grace window. Without one a wisp resting on the player empties
  // the bar in a third of a second, which reads as a bug.
  let health = state.health;
  let invulnerableMs = Math.max(state.invulnerableMs - STEP_MS, 0);
  if (invulnerableMs === 0 && !dashing) {
    const struckBy = wisps.find(
      (wisp) => Math.hypot(wisp.x - player.x, wisp.y - player.y) < PLAYER_RADIUS + WISP_RADIUS,
    );
    if (struckBy) {
      health = Math.max(health - WISP_DAMAGE, 0);
      invulnerableMs = INVULNERABLE_MS;
      combo = 0;
      comboWindowMs = 0;
      events.push({ kind: 'hit', at: { x: struckBy.x, y: struckBy.y }, amount: WISP_DAMAGE });
    }
  }

  // The trail chases the live value at a fixed rate, so the gap between the two
  // edges of the health bar is proportional to how much was just lost.
  const healthTrail =
    state.healthTrail > health
      ? Math.max(health, state.healthTrail - HEALTH_TRAIL_DECAY_PER_SECOND * dt)
      : health;

  const timeRemainingMs = Math.max(state.timeRemainingMs - STEP_MS, 0);

  let status: RunState['status'] = 'running';
  if (lanterns.length === 0) {
    status = 'cleared';
    events.push({ kind: 'cleared' });
  } else if (health <= 0) {
    status = 'failed';
    events.push({ kind: 'failed', reason: 'health' });
  } else if (timeRemainingMs <= 0) {
    status = 'failed';
    events.push({ kind: 'failed', reason: 'time' });
  }

  return {
    ...state,
    tick: state.tick + 1,
    status,
    player,
    velocity,
    facingDeg,
    stamina,
    dashCooldownMs,
    health,
    healthTrail,
    invulnerableMs,
    score,
    combo,
    comboWindowMs,
    collected,
    timeRemainingMs,
    lanterns,
    wisps,
    events,
  };
}
