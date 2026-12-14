import { describe, expect, it } from 'vitest';
import {
  advance,
  createRun,
  findLevel,
  IDLE_INPUT,
  replay,
  step,
  STEP_MS,
  type RunInput,
} from '@eywaria-tpl-game2d/core';

const RIGHT: RunInput = { move: { x: 1, y: 0 }, dash: false };
const DASH_RIGHT: RunInput = { move: { x: 1, y: 0 }, dash: true };

const run = (steps: number, input: RunInput, seed?: number) => {
  let state = createRun({ seed });
  for (let index = 0; index < steps; index += 1) state = step(state, input);
  return state;
};

describe('simulation determinism', () => {
  it('produces the same run from the same seed and inputs', () => {
    const a = run(300, RIGHT, 4242);
    const b = run(300, RIGHT, 4242);

    expect(a.player).toEqual(b.player);
    expect(a.wisps).toEqual(b.wisps);
    expect(a.score).toBe(b.score);
    expect(a.tick).toBe(b.tick);
  });

  it('lays out a different playfield for a different seed', () => {
    expect(createRun({ seed: 1 }).lanterns).not.toEqual(createRun({ seed: 2 }).lanterns);
  });

  it('replays an input sequence to the same final state', () => {
    const inputs = Array.from({ length: 120 }, (_, index) =>
      index % 3 === 0 ? RIGHT : IDLE_INPUT,
    );

    // A saved replay is only worth keeping if it is verifiable, and it is only
    // verifiable if this holds.
    expect(replay({ seed: 99 }, inputs)).toEqual(replay({ seed: 99 }, inputs));
  });
});

describe('simulation rules', () => {
  it('keeps the player inside the playfield however hard it is pushed', () => {
    const level = findLevel(createRun().levelId);
    const state = run(2000, { move: { x: 6, y: 6 }, dash: false });

    expect(state.player.x).toBeGreaterThanOrEqual(0);
    expect(state.player.x).toBeLessThanOrEqual(level.width);
    expect(state.player.y).toBeGreaterThanOrEqual(0);
    expect(state.player.y).toBeLessThanOrEqual(level.height);
  });

  it('clamps an over-length input vector to full throttle', () => {
    const single = step(createRun({ seed: 7 }), RIGHT);
    const doubled = step(createRun({ seed: 7 }), { move: { x: 3, y: 0 }, dash: false });

    // A caller cannot buy extra speed by handing in a longer vector.
    expect(doubled.player.x).toBeCloseTo(single.player.x, 6);
  });

  it('spends stamina on a dash and refuses a second one until it recovers', () => {
    const first = step(createRun({ seed: 7 }), DASH_RIGHT);
    expect(first.events.some((event) => event.kind === 'dash')).toBe(true);
    expect(first.stamina).toBeLessThan(100);

    const second = step(first, DASH_RIGHT);
    expect(second.events.some((event) => event.kind === 'dash')).toBe(false);
  });

  it('moves further during a dash than during a walk', () => {
    const walked = step(createRun({ seed: 7 }), RIGHT);
    const dashed = step(createRun({ seed: 7 }), DASH_RIGHT);
    expect(dashed.player.x).toBeGreaterThan(walked.player.x);
  });

  it('scores a lantern and opens the combo window', () => {
    const base = createRun({ seed: 7 });
    const target = base.lanterns[0]!;
    const state = step({ ...base, player: { x: target.x, y: target.y } }, IDLE_INPUT);

    expect(state.collected).toBe(1);
    expect(state.combo).toBe(1);
    expect(state.score).toBe(target.value);
    expect(state.lanterns).toHaveLength(base.lanterns.length - 1);
  });

  it('multiplies a second collection inside the combo window', () => {
    const base = createRun({ seed: 7 });
    const [first, second] = base.lanterns;
    let state = step({ ...base, player: { x: first!.x, y: first!.y } }, IDLE_INPUT);
    state = step({ ...state, player: { x: second!.x, y: second!.y } }, IDLE_INPUT);

    expect(state.combo).toBe(2);
    expect(state.score).toBe(first!.value + second!.value * 2);
  });

  it('grants a grace window so one wisp cannot empty the bar', () => {
    const base = createRun({ seed: 7 });
    const wisp = base.wisps[0]!;
    let state = step({ ...base, player: { x: wisp.x, y: wisp.y } }, IDLE_INPUT);

    const afterFirstHit = state.health;
    expect(afterFirstHit).toBeLessThan(100);

    for (let index = 0; index < 6; index += 1) state = step(state, IDLE_INPUT);
    expect(state.health).toBe(afterFirstHit);
  });

  it('decays the health trail toward the live value and never below it', () => {
    const base = createRun({ seed: 7 });
    const wisp = base.wisps[0]!;
    let state = step({ ...base, player: { x: wisp.x, y: wisp.y } }, IDLE_INPUT);
    expect(state.healthTrail).toBeGreaterThan(state.health);

    for (let index = 0; index < 300; index += 1) state = step(state, IDLE_INPUT);
    expect(state.healthTrail).toBe(state.health);
  });

  it('clears the run when the last lantern is lit', () => {
    const base = createRun({ seed: 7 });
    const last = base.lanterns[0]!;
    const state = step({ ...base, lanterns: [last], player: { x: last.x, y: last.y } }, IDLE_INPUT);

    expect(state.status).toBe('cleared');
    expect(state.events).toContainEqual({ kind: 'cleared' });
  });

  it('fails the run when the timer expires, naming the reason', () => {
    const state = step({ ...createRun({ seed: 7 }), timeRemainingMs: STEP_MS }, IDLE_INPUT);

    expect(state.status).toBe('failed');
    expect(state.events).toContainEqual({ kind: 'failed', reason: 'time' });
  });

  it('freezes once the run has ended', () => {
    const ended = { ...createRun({ seed: 7 }), status: 'cleared' as const };
    expect(step(ended, RIGHT)).toEqual({ ...ended, events: [] });
  });
});

describe('advance', () => {
  it('runs whole steps and carries the remainder', () => {
    const result = advance(createRun({ seed: 7 }), RIGHT, STEP_MS * 2.5, 0);

    expect(result.state.tick).toBe(2);
    expect(result.carryMs).toBeCloseTo(STEP_MS * 0.5, 6);
  });

  it('caps catch-up so a backgrounded tab cannot lock the page', () => {
    // A minute in the background would otherwise be 3,600 steps in one frame.
    expect(advance(createRun({ seed: 7 }), IDLE_INPUT, 60_000, 0).state.tick).toBeLessThanOrEqual(
      8,
    );
  });

  it('reports every event produced across the steps it ran', () => {
    const base = createRun({ seed: 7 });
    const target = base.lanterns[0]!;
    const result = advance(
      { ...base, player: { x: target.x, y: target.y } },
      IDLE_INPUT,
      STEP_MS * 3,
      0,
    );

    expect(result.events.filter((event) => event.kind === 'collect')).toHaveLength(1);
  });
});
