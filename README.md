# 2D Game Template

A browser 2D game, scaffolded as a five-package Eywarian workspace.

```
pnpm install
pnpm dev        # http://localhost:4240
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build
```

Linting and formatting are owned once at the root — `eslint .` and `prettier` run over the whole
workspace from `eslint.config.mjs` / `.prettierrc`, so no package carries its own copy of either
config or its devDependencies. Only `build`, `typecheck`, and `test` fan out per package.

## The one structural decision

**The rules are not in the renderer.** `@eywaria-tpl-game2d/core` owns the entire
run as plain data plus pure functions — `createRun(seed)`, `step(state, input)`,
`advance(state, input, elapsedMs)`. It reads no clock, no DOM, and no unseeded
random source, so a run is completely described by its seed and its input
sequence.

That is not architectural taste. It is what makes four things possible that
cannot be retrofitted later:

- **Replays** — `replay(options, inputs)` reproduces a run exactly.
- **Deterministic tests** — the suite in `packages/test` drives real rules, not
  a mock of them, and never needs a browser.
- **A server-authoritative variant** — the same `step` runs on a server when
  cheating starts to matter.
- **The same game on every device** — a fixed step means collision outcomes do
  not change because a phone dropped to 30fps.

Phaser is the renderer, the loader, and the input plugin. It is not the game.
`PlayScene` reads `core.getSnapshot()` and draws it; delete it and the run still
runs.

## Packages

| Package | Owns |
| --- | --- |
| `app` | Vite entry, the Phaser scene, the SolidJS HUD, keyboard/touch input, phase screens |
| `core` | The run simulation, levels, settings, and the single exported `gameCoreAPI` instance |
| `eywarian` | `defineEywarian`, the materialized API the Eywaria server reaches, and this app’s handle on the ecosystem (agents, brains, tools, peers) |
| `client` | Eywaria transport, connection lifecycle, and definition registration |
| `test` | Every test in the workspace; no production package ships its own |

## Settings that follow the player

Settings sit behind `SettingsStorage`, which keeps nothing past the page by default. Once a person is
signed in, `preferencesSettingsStorage` keeps them in that person's own Eywaria store through
`preferencesKit` of `@eywaria-libs/data-kits` - a shared, versioned shape rather than one this game
writes again:

```ts
const store = await eywaria.store({ for: 'person' });
const { preferences } = await preferencesKit.open(store, { namespace: eywariaTplGame2dEywarianDef.id });
new GameCoreService({ settingsStorage: await preferencesSettingsStorage(preferences) });
```

`packages/test/src/core/preferencesSettingsStorage.test.ts` runs it over a bare LiteStore in memory
(`@eywaria-libs/data-kits/testing`). Inventories, profiles, friends and purchases have kits of their
own; see the library's README before writing one.

## The UI is the shared system, not a local one

The HUD is assembled from `@eywaria-libs/ui-library`'s HUD primitives
(`HudLayer`, `HudRegion`, `RadialGauge`, `ScoreReadout`, `HotBar`, `AbilitySlot`,
`Minimap`, `Crosshair`, `FloatingText`, `Countdown`), the `game` patterns in
`@eywaria-libs/ui-prebuilt`, and `GameShell` for the frame. Nothing here
re-implements a bar, a meter, or a menu.

That buys the accessibility work for free: severity is spoken as well as
coloured, the minimap emits a hidden bearing-and-distance list beside its blips,
`GameShell` publishes a live text description of the canvas, and every control
answers to a keyboard.

## Where to start editing

1. `packages/core/src/game/levels.ts` — levels are data; add one.
2. `packages/core/src/game/simulation.ts` — the rules. Change these and the
   tests tell you what broke.
3. `packages/app/src/phaser/PlayScene.ts` — swap shapes for sprites and an
   atlas. Nothing else has to know.
4. `packages/app/src/ui/RunHud.tsx` — the HUD composition.

## What is deliberately not here

- **No asset pipeline.** The scene draws primitives so the template runs with
  zero binary files. Add a Phaser loader call and a texture atlas when you have
  art; the manifest and cache policy are a per-project decision.
- **No physics.** The escalation path is queries → Phaser Arcade → Matter, and
  starting at the top costs you determinism you have not needed yet.
- **No multiplayer.** `step` being pure is what leaves that door open.

## Accounts

Several accounts can be signed in at once, through the shared account kit and nothing written here.
`AccountsRoot` (`packages/app/src/account`) mounts the shared `MultiAccountApp` around the game (`sessionRequired={false}`: the accounts and the menu's context, no gate); the shell
header's `AccountEntry` is the account menu (Profile, Sign out, Switch, Add account) for someone with an
account in this browser and a Sign in link for everyone else, so the game plays the same with no account
and no server. The sign-in, register, forgot and reset password, verify email, confirm email change,
profile and provider-return pages are drawn by the kit at `/account/*` (`AppRoot` renders `AccountPagesRoute` on it beside the game's route, and `AccountRouterRoot` tells the mount where the router is), and a sign-in returns to where it started. Opening the account pages leaves the game's route and unmounts it - the renderer, the keyboard listeners and the clock - so it abandons the run, as "Abandon run" does, and the player returns to the menu.
`account-access.json` records why the game never waits for a session.

## Registering with Eywaria

An Eywaria server admits only programs someone registered, and this one is an **app** eywarian: an
application people use. It holds no key — a bundle is not a place a secret can live — and reaches
the system only through a person who signs in to it, never further than that person. Its eywarian
id is the id its definition declares (`eywarian:<id>`), and it is the `clientId` its sign-in names.

It is declared in `eywaria.registration.json` at this project's root, with the origins its dev
server is reached at — set `eywarianId` to its definition's id and the origins to its ports when you
rename it. A native app (Capacitor, Tauri) lists its webview's origins; one with no browser origin
lists none.

- **Locally**, the development Eywaria server applies every manifest of the container on start;
  after a database reset or a new manifest, run
  `devhub run @eywaria/registry-cli eywaria-registry -- apply`.
- **Anywhere else**, run `eywaria-registry apply --endpoint <wss url>` signed in with your own key, or
  register it on the console's Eywarians page.

A sign-in from an origin it does not list is refused `EYWARIAN_ORIGIN_REFUSED`.

**Who can register: `"users": "owner-reach"`.** The manifest entry admits only the accounts its owner can reach: a person who registers on their own is refused at sign-in, and the sign-in and register pages ask the server whether registration is open for this app's `clientId`, so they show no Register link and the register form says it is closed. That is the right start for an app still being built, and nobody can sign up to it by accident. To let anyone create an account, set `"users": "any"` on the entry and run the `apply` above; the Register link, the form and the social "create account" buttons then appear with no change to the code.

## Users, permissions and data from Eywaria

Eywaria is its user system; it writes none of it. Every call is decided as the signed-in person AND
this app's layer, and the server refuses whatever they do not hold — so hiding a control the person
lacks (in a SolidJS app, `useCaller()` and `useEywarianAccess(id)` from
`@eywaria/eywaria-client-solidjs`) is a convenience, not the protection. Its tables come from its store:
`(await eywaria.store()).table(name, spec)` is the signed-in person's own; data every user shares
is in the app's, `eywaria.store({ for: 'app' })`. People see their access on every eywarian at the Eywaria console's
`/account/access`. The guide, with worked examples:
`eywaria/technical-docs/best-practices/eywarian-authoring.md` in the Pandora container.
