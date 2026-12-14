import { Scene } from 'phaser';
import type { GameCoreAPI, RunState } from '@eywaria-tpl-game2d/core';
import { findLevel } from '@eywaria-tpl-game2d/core';

export interface PlaySceneOptions {
  core: GameCoreAPI;
}

/**
 * The renderer.
 *
 * It reads `core.getSnapshot()` and draws it. It never decides where the player
 * is, whether a lantern was collected, or when the run ends — those are the
 * simulation's, and a renderer that keeps its own copy of them is a second
 * source of truth that will disagree under lag.
 *
 * Phaser earns its place here for the loader, the camera, the input plugin, and
 * the batched draw. The rules stay in `@eywaria-tpl-game2d/core` so they can be
 * tested, replayed, and one day moved to a server without touching this file.
 */
export class PlayScene extends Scene {
  static readonly KEY = 'play';

  private core!: GameCoreAPI;
  private player!: Phaser.GameObjects.Arc;
  private facing!: Phaser.GameObjects.Line;
  private readonly lanterns = new Map<string, Phaser.GameObjects.Arc>();
  private readonly wisps = new Map<string, Phaser.GameObjects.Arc>();
  private lastTickAt = 0;

  constructor(private readonly options: PlaySceneOptions) {
    super(PlayScene.KEY);
  }

  create(): void {
    this.core = this.options.core;
    const { state } = this.core.getSnapshot();
    const level = findLevel(state.levelId);

    this.cameras.main.setBackgroundColor('#080b16');
    this.add.rectangle(0, 0, level.width, level.height).setOrigin(0, 0).setStrokeStyle(2, 0x2b3a63);

    this.player = this.add.circle(state.player.x, state.player.y, 7, 0x7cc4ff);
    this.facing = this.add.line(0, 0, 0, 0, 0, 0, 0xffffff).setOrigin(0, 0).setLineWidth(2);

    this.syncEntities(state);
    this.lastTickAt = this.time.now;

    // Assets are loaded and the first frame is composed: the run may start.
    this.core.markReady();
  }

  override update(time: number): void {
    const elapsed = time - this.lastTickAt;
    this.lastTickAt = time;

    // One authoritative advance per frame; `advance` inside core decides how
    // many fixed steps that delta actually buys.
    const { state, phase } = this.core.tick(elapsed);
    if (phase !== 'playing' && phase !== 'paused' && phase !== 'ended') return;

    this.player.setPosition(state.player.x, state.player.y);
    // Blinking through the grace window is the in-world signal that a hit
    // registered and the next one will not.
    this.player.setAlpha(
      state.invulnerableMs > 0 && Math.floor(state.tick / 4) % 2 === 0 ? 0.4 : 1,
    );

    const radians = ((state.facingDeg - 90) * Math.PI) / 180;
    this.facing.setTo(
      state.player.x,
      state.player.y,
      state.player.x + Math.cos(radians) * 14,
      state.player.y + Math.sin(radians) * 14,
    );

    this.syncEntities(state);
  }

  /**
   * Reconciles the drawn objects against the state's collections.
   *
   * Addressed by id rather than rebuilt each frame: a lantern that is still
   * there keeps its game object, and only the ones that actually left are
   * destroyed. Rebuilding the whole set every frame is how a 2D scene starts
   * allocating in the hot path.
   */
  private syncEntities(state: RunState): void {
    for (const lantern of state.lanterns) {
      const existing = this.lanterns.get(lantern.id);
      if (existing) {
        existing.setPosition(lantern.x, lantern.y);
      } else {
        this.lanterns.set(lantern.id, this.add.circle(lantern.x, lantern.y, 6, 0xffd166));
      }
    }
    for (const [id, object] of this.lanterns) {
      if (!state.lanterns.some((lantern) => lantern.id === id)) {
        object.destroy();
        this.lanterns.delete(id);
      }
    }

    for (const wisp of state.wisps) {
      const existing = this.wisps.get(wisp.id);
      if (existing) {
        existing.setPosition(wisp.x, wisp.y);
      } else {
        this.wisps.set(wisp.id, this.add.circle(wisp.x, wisp.y, 7, 0xef476f));
      }
    }
  }
}
