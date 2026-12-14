// The narrow subpath, not the package root: the root index reaches the agent
// and tool runtimes, which drag the MCP SDK and its Node-only dependencies
// into a browser bundle that never runs any of them - and the build fails on
// `child_process` rather than on anything this app wrote.
import { defineEywarian } from '@eywaria/eywarian-core/define';
import {
  eywariaTplGame2dEywarianAPI,
  type EywariaTplGame2dEywarianAPI,
} from './EywariaTplGame2dEywarianAPI';
import { describeEcosystem } from './ecosystemDemo';
import { setEcosystem } from './eywariaTplGame2dEywarianEcosystem';

export type EywariaTplGame2dPrivateFields = Record<string, never>;

/**
 * The Eywaria-facing identity of this game.
 *
 * Every capability the server can reach goes through `api`; the task handler is
 * the narrow door for a one-shot instruction that does not deserve an API
 * method. Adding behavior here rather than to the core API is how a capability
 * ends up reachable from Eywaria and unreachable from the game's own UI.
 */
export const eywariaTplGame2dEywarianDef = defineEywarian<
  EywariaTplGame2dPrivateFields,
  EywariaTplGame2dEywarianAPI
>({
  id: 'eywaria-tpl-game2d',
  info: {
    name: '2D Game Template',
    description:
      'A browser 2D game — a deterministic fixed-step run simulation with a Phaser renderer ' +
      'and a HUD built from the Eywaria UI system.',
  },
  privateFields: {},
  api: eywariaTplGame2dEywarianAPI,
  /*
    Which hook an Eywarian implements is decided by **who registers it**, not by whether it runs in a
    browser. This app registers itself through its client, so the runtime that resolves the entity is
    the server, across LiteRPC — and a context cannot make that trip: `entityMap` is a `Map`,
    which LiteRPC refuses with its path (`LITE_RPC_UNSUPPORTED_VALUE`), so the activation fails
    rather than handing over a context that only looks right.

    `handleActivate(context)` is for a definition the server's own assembly imports and resolves
    in-process. Then, and only then, wrap the context: `new EywarianContextController(context)`.
  */
  async handleClientActivate(eywaria) {
    setEcosystem(eywaria);
    // Delete this line; it is here so the first run prints proof the ecosystem is reachable.
    console.log('eywariaTplGame2dEywarian activated —', await describeEcosystem(eywaria));
  },
  taskHandler: {
    async handle(task) {
      const summary = eywariaTplGame2dEywarianAPI.core.getSummary();
      return {
        type: 'text',
        data: `eywaria-tpl-game2d received task ${task.id}; run is ${summary.status} with ${summary.remaining} lanterns left`,
      };
    },
  },
});
