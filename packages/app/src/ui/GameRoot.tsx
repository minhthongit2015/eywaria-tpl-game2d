import { createEffect, createMemo, createSignal, onCleanup, onMount } from 'solid-js';
import type { Component } from 'solid-js';
import { Stack, scrollNetworkOf } from '@eywaria-libs/ui-library';
import { GameShell } from '@eywaria-libs/ui-prebuilt/layouts/game';
import { TouchControls } from '@eywaria-libs/ui-prebuilt/patterns/game';
import {
  GameLoadingScreen,
  GameMenuScreen,
  GameResultScreen,
} from '@eywaria-libs/ui-prebuilt/templates/game';
import type { Game } from 'phaser';
import { findLevel, gameCoreAPI } from '@eywaria-tpl-game2d/core';
import { createPhaserGame } from '../phaser/createPhaserGame';
import { createKeyboardInput } from './createKeyboardInput';
import { createRunNotices } from './createRunNotices';
import { RunHud } from './RunHud';
import { AccountEntry } from '../account/index';

/**
 * The application frame.
 *
 * It owns the screen: which phase is shown, where the renderer mounts, and the
 * browser lifecycle around both. Keyboard translation is `createKeyboardInput`,
 * the floating numbers and the feed are `createRunNotices`, the run is
 * `gameCoreAPI`'s, and the pixels are Phaser's.
 */
export const GameRoot: Component = () => {
  const [snapshot, setSnapshot] = createSignal(gameCoreAPI.getSnapshot());
  const notices = createRunNotices();

  // The account pages are another route, so reaching them unmounts this screen: the renderer, the keyboard
  // listeners and the clock go with it, and a run that outlived them would resume with no renderer. Leaving
  // for the account pages therefore ends the run, as "Abandon run" does, and the player returns to the menu.
  onCleanup(() => gameCoreAPI.abandonRun());
  const input = createKeyboardInput();

  let host: HTMLDivElement | undefined;
  let phaserGame: Game | undefined;

  // The core publishes; this component only mirrors. Subscribing rather than
  // polling is what keeps the HUD and the canvas showing the same tick.
  onMount(() => {
    const unsubscribe = gameCoreAPI.subscribeToRun((next, events) => {
      setSnapshot({ ...next });
      notices.consume(events);
    });
    onCleanup(unsubscribe);
  });

  // Phaser drives its own frame callback and calls `core.tick`, so the shell
  // re-reads the snapshot on the same cadence rather than running a second loop.
  onMount(() => {
    // The page's paced frames (60 a second, 30 while the machine is short of resources, set once by the app frame).
    const frames = scrollNetworkOf(document).pacedFrames;
    let frame = 0;
    const pump = () => {
      setSnapshot({ ...gameCoreAPI.getSnapshot() });
      frame = frames.request(pump);
    };
    frame = frames.request(pump);
    onCleanup(() => frames.cancel(frame));
  });

  // The renderer is created once and kept for the life of the page. Destroying
  // it between runs would drop the WebGL context, and rebuilding one is the
  // most expensive thing a browser game can be asked to do.
  createEffect(() => {
    if (snapshot().phase !== 'loading' || phaserGame || !host) return;
    phaserGame = createPhaserGame({ parent: host, core: gameCoreAPI });
    onCleanup(() => {
      phaserGame?.destroy(true);
      phaserGame = undefined;
    });
  });

  const level = createMemo(() => findLevel(snapshot().state.levelId));

  const renderOverlay = () => {
    const { phase, state } = snapshot();
    switch (phase) {
      case 'menu':
        return (
          <GameMenuScreen
            title="Lantern Run"
            subtitle="Light every lantern before the dark closes in."
            items={gameCoreAPI.listLevels().map((entry, index) => ({
              id: entry.id,
              label: entry.name,
              description: `${entry.lanternCount} lanterns · ${entry.wispCount} wisps`,
              primary: index === 0,
            }))}
            footer={<>Seed and level fully determine the run.</>}
            onSelect={(item) => gameCoreAPI.startRun(item.id)}
          />
        );
      case 'loading':
        return <GameLoadingScreen title={level().name} stage="Placing lanterns" />;
      case 'paused':
        return (
          <GameMenuScreen
            title="Paused"
            items={[
              { id: 'resume', label: 'Resume', keybind: 'Esc', primary: true },
              { id: 'abandon', label: 'Abandon run' },
            ]}
            onSelect={(item) =>
              item.id === 'resume' ? gameCoreAPI.resumeRun() : gameCoreAPI.abandonRun()
            }
          />
        );
      case 'ended':
        return (
          <GameResultScreen
            outcome={state.status === 'cleared' ? 'victory' : 'defeat'}
            score={state.score}
            summary={
              state.status === 'cleared' ? 'Every lantern is lit.' : 'The dark got there first.'
            }
            stats={[
              { id: 'lanterns', label: 'Lanterns', value: state.collected },
              {
                id: 'time',
                label: 'Time left',
                value: `${Math.ceil(state.timeRemainingMs / 1000)}s`,
              },
            ]}
            actions={[
              { id: 'again', label: 'Run again', primary: true },
              { id: 'menu', label: 'Level select' },
            ]}
            onAction={(action) =>
              action.id === 'again' ? gameCoreAPI.startRun(state.levelId) : gameCoreAPI.abandonRun()
            }
          />
        );
      default:
        return undefined;
    }
  };

  return (
    <GameShell
      header={
        <Stack direction="row" justifyContent="flex-end" sx={{ px: 1, py: 0.5 }}>
          <AccountEntry />
        </Stack>
      }
      phase={snapshot().phase}
      fit="contain"
      aspectRatio={level().width / level().height}
      label={`${level().name} playfield`}
      stateDescription={`Health ${Math.round(snapshot().state.health)} of ${
        snapshot().state.healthMax
      }. ${snapshot().state.lanterns.length} lanterns left. Score ${snapshot().state.score}.`}
      renderSurface={
        <div ref={(element) => (host = element)} style={{ width: '100%', height: '100%' }} />
      }
      overlay={renderOverlay()}
      footer={
        <TouchControls
          movement="joystick"
          hidden={snapshot().phase !== 'playing'}
          actions={[
            {
              id: 'dash',
              label: 'Dash',
              primary: true,
              cooldownRatio: snapshot().state.dashCooldownMs / 700,
            },
          ]}
          onMove={(vector) => input.move(vector)}
          onAction={() => input.tapDash()}
        />
      }
      onRequestPause={() => gameCoreAPI.pauseRun()}
      hud={
        <RunHud
          state={snapshot().state}
          floating={notices.floating()}
          feed={notices.feed()}
          onFloatingDone={(id) => notices.dismissFloating(id)}
        />
      }
    />
  );
};
