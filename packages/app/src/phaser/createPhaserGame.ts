import { AUTO, Game, Scale, type Types } from 'phaser';
import { findLevel, type GameCoreAPI } from '@eywaria-tpl-game2d/core';
import { PlayScene } from './PlayScene';

export interface CreatePhaserGameOptions {
  parent: HTMLElement;
  core: GameCoreAPI;
}

/**
 * Boots the renderer against a host element.
 *
 * `AUTO` picks WebGL and falls back to canvas, which is the whole capability
 * story a 2D game needs: there is no configuration a player can be in where the
 * page renders nothing. `FIT` letterboxes the fixed world extent so a level's
 * geometry means the same thing on every screen — a camera that shows more of
 * the world on a wide monitor is a different game, not a wider one.
 */
export function createPhaserGame(options: CreatePhaserGameOptions): Game {
  const { state } = options.core.getSnapshot();
  const level = findLevel(state.levelId);

  const config: Types.Core.GameConfig = {
    type: AUTO,
    parent: options.parent,
    width: level.width,
    height: level.height,
    backgroundColor: '#080b16',
    scale: {
      mode: Scale.FIT,
      autoCenter: Scale.CENTER_BOTH,
    },
    // The browser throttles frame callbacks in a hidden tab to nothing, and
    // Phaser's own pause-on-blur would fight the shell's phase machine for
    // ownership of that decision. The shell owns it; see `GameRoot`.
    autoFocus: false,
    scene: [new PlayScene({ core: options.core })],
  };

  return new Game(config);
}
