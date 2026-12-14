import { For, Show } from 'solid-js';
import type { Component } from 'solid-js';
import {
  AbilitySlot,
  Countdown,
  Crosshair,
  FloatingText,
  HotBar,
  HudLayer,
  HudRegion,
  Minimap,
  RadialGauge,
  ScoreReadout,
} from '@eywaria-libs/ui-library';
import { EventFeed, ObjectiveTracker, PlayerVitals } from '@eywaria-libs/ui-prebuilt/patterns/game';
import type { GameEvent } from '@eywaria-libs/ui-prebuilt/patterns/game';
import { findLevel, type RunState } from '@eywaria-tpl-game2d/core';

/** One piece of combat text alive on the overlay. */
export interface FloatingEntry {
  id: number;
  text: string;
  tone: 'damage' | 'crit' | 'heal';
  drift: number;
}

export interface RunHudProps {
  state: RunState;
  floating: FloatingEntry[];
  feed: GameEvent[];
  onFloatingDone: (id: number) => void;
}

/**
 * The heads-up display.
 *
 * Every component here is a display over `props.state` — nothing holds a clock,
 * a counter, or a copy of the run. That is what keeps the HUD from drifting out
 * of sync with the simulation under a paused tab or a dropped frame: it has
 * nothing of its own to drift.
 */
export const RunHud: Component<RunHudProps> = (props) => {
  const level = () => findLevel(props.state.levelId);
  const dashReady = () => props.state.dashCooldownMs <= 0;

  return (
    <HudLayer label="Run HUD">
      <HudRegion anchor="top-left" gap={1}>
        <PlayerVitals
          compact
          tracks={[
            {
              id: 'health',
              label: 'Health',
              value: props.state.health,
              max: props.state.healthMax,
              tone: 'health',
              trailValue: props.state.healthTrail,
            },
            {
              id: 'stamina',
              label: 'Stamina',
              value: props.state.stamina,
              max: props.state.staminaMax,
              tone: 'stamina',
            },
          ]}
        />
      </HudRegion>

      <HudRegion anchor="top-center" align="center">
        <Countdown
          valueMs={props.state.timeRemainingMs}
          label={level().name}
          ariaLabel="Time remaining"
        />
      </HudRegion>

      <HudRegion anchor="top-right" align="end" gap={1}>
        <ScoreReadout
          value={props.state.score}
          label="Score"
          ariaLabel="Score"
          size="lg"
          showDelta
        />
        <Minimap
          size={128}
          bounds={{ minX: 0, minY: 0, maxX: level().width, maxY: level().height }}
          viewport={{
            x: props.state.player.x,
            y: props.state.player.y,
            headingDeg: props.state.facingDeg,
          }}
          blips={[
            ...props.state.lanterns.map((lantern) => ({
              id: lantern.id,
              x: lantern.x,
              y: lantern.y,
              kind: 'objective' as const,
              label: 'Lantern',
            })),
            ...props.state.wisps.map((wisp) => ({
              id: wisp.id,
              x: wisp.x,
              y: wisp.y,
              kind: 'enemy' as const,
              label: 'Wisp',
            })),
          ]}
        />
      </HudRegion>

      <HudRegion anchor="middle-left">
        <ObjectiveTracker
          title="Objectives"
          activeOnly
          objectives={[
            {
              id: 'lanterns',
              title: 'Light every lantern',
              state: props.state.lanterns.length === 0 ? 'complete' : 'active',
              progress: props.state.collected,
              target: props.state.collected + props.state.lanterns.length,
              pinned: true,
            },
            {
              id: 'survive',
              title: 'Outlast the wisps',
              state: props.state.status === 'failed' ? 'failed' : 'active',
            },
          ]}
        />
      </HudRegion>

      <HudRegion anchor="middle-center" align="center">
        <Crosshair state={props.state.invulnerableMs > 0 ? 'blocked' : 'idle'} spread={5} />
        <For each={props.floating}>
          {(entry) => (
            <FloatingText
              tone={entry.tone}
              drift={entry.drift}
              onDone={() => props.onFloatingDone(entry.id)}
            >
              {entry.text}
            </FloatingText>
          )}
        </For>
      </HudRegion>

      <HudRegion anchor="bottom-left">
        <EventFeed events={props.feed} limit={4} />
      </HudRegion>

      <HudRegion anchor="bottom-center" interactive align="center">
        <HotBar label="Abilities">
          <AbilitySlot
            name="Dash"
            keybind="Shift"
            cooldownRemainingMs={props.state.dashCooldownMs}
            cooldownTotalMs={700}
            description="Costs stamina. Passes through a wisp without taking a hit."
          />
          <AbilitySlot name="Lantern sense" keybind="Q" disabled description="Not wired up yet." />
        </HotBar>
      </HudRegion>

      <HudRegion anchor="bottom-right" align="end">
        <Show when={!dashReady()}>
          <RadialGauge
            value={props.state.dashCooldownMs}
            max={700}
            direction="counterclockwise"
            color="warning"
            size={44}
            caption="dash"
            ariaLabel="Dash cooldown"
          />
        </Show>
      </HudRegion>
    </HudLayer>
  );
};
