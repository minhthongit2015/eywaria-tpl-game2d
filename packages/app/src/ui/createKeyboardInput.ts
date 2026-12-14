import { onCleanup, onMount } from 'solid-js';
import { gameCoreAPI, IDLE_INPUT } from '@eywaria-tpl-game2d/core';

/** Movement keys, as the eight vectors two of them can combine into. */
const KEY_AXIS: Record<string, { x: number; y: number }> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  w: { x: 0, y: -1 },
  s: { x: 0, y: 1 },
  a: { x: -1, y: 0 },
  d: { x: 1, y: 0 },
};

export interface RunInputControls {
  /** Points the run somewhere from a device other than the keyboard. */
  move(vector: { x: number; y: number }): void;
  /** One frame of dash intent. The rules decide whether it is legal. */
  tapDash(): void;
}

/**
 * Turns held keys into the run's input, for as long as the caller is mounted.
 *
 * Its own module because keyboard handling is neither rendering nor game rules:
 * it is a translation from one device to the input contract, and a second
 * source - touch, a gamepad, a replay - is the same translation with a different
 * front end. Keeping it inside the screen component is what made adding one
 * mean editing the screen.
 *
 * The keys held are deliberately not reactive state: nothing renders them, and a
 * signal per key press would re-run the whole screen sixty times a second.
 */
export function createKeyboardInput(): RunInputControls {
  const held = new Set<string>();
  let dashHeld = false;

  const applyInput = () => {
    let x = 0;
    let y = 0;
    for (const key of held) {
      const axis = KEY_AXIS[key];
      if (axis) {
        x += axis.x;
        y += axis.y;
      }
    }
    gameCoreAPI.setInput({ move: { x, y }, dash: dashHeld });
  };

  const normalize = (event: KeyboardEvent): string =>
    event.key.length === 1 ? event.key.toLowerCase() : event.key;

  const controls: RunInputControls = {
    move(vector) {
      gameCoreAPI.setInput({ move: vector, dash: dashHeld });
    },
    tapDash() {
      dashHeld = true;
      applyInput();
      queueMicrotask(() => {
        dashHeld = false;
        applyInput();
      });
    },
  };

  onMount(() => {
    const down = (event: KeyboardEvent) => {
      const key = normalize(event);
      if (key === 'Escape') {
        gameCoreAPI.pauseRun();
        return;
      }
      if (key === 'Shift') {
        dashHeld = true;
        applyInput();
        return;
      }
      if (!KEY_AXIS[key]) return;
      event.preventDefault();
      held.add(key);
      applyInput();
    };
    const up = (event: KeyboardEvent) => {
      const key = normalize(event);
      if (key === 'Shift') {
        dashHeld = false;
        applyInput();
        return;
      }
      if (held.delete(key)) applyInput();
    };

    document.addEventListener('keydown', down);
    document.addEventListener('keyup', up);
    onCleanup(() => {
      document.removeEventListener('keydown', down);
      document.removeEventListener('keyup', up);
      // Releasing the keys is not enough: an unmount mid-press would otherwise
      // leave the run walking in the direction it was last told to.
      held.clear();
      dashHeld = false;
      gameCoreAPI.setInput(IDLE_INPUT);
    });
  });

  return controls;
}
