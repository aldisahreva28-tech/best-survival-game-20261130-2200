# Ember Isle — a castaway survival game

![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)
![rank](https://make.fun/badge/best-survival-game-20261130-2200/aldisahreva28-tech/best-survival-game-20261130-2200/rank.svg)
![reward](https://make.fun/badge/best-survival-game-20261130-2200/aldisahreva28-tech/best-survival-game-20261130-2200/reward.svg)

An original survival game built for the [make.fun bounty "Make the best survival game"](https://make.fun/bounty/best-survival-game-20261130-2200).

You wash ashore on **Ember Isle**, a procedurally generated island. Gather
wood, stone and berries, craft a torch, a spear and a campfire, and finally
build a shelter — then survive five days. When night falls, grey wolves hunt
in the dark; campfire light is the only thing that keeps them at bay.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step, no files outside `game/`.

| Key | Action |
| --- | --- |
| WASD / arrows | Move (Shift to sprint, costs stamina) |
| E (hold) | Gather the nearest tree, rock or berry bush |
| Space | Swing your spear (craft one first) |
| C | Open / close the crafting panel (click a recipe) |
| 1–6 | Select a hotbar slot; E or click uses food in it |
| K | Cook raw meat at a nearby campfire |
| M | Mute / unmute sound |
| P | Pause |
| Enter | Start / restart |

## Survive

- **Health, hunger, stamina** — shown as big bars at the top left. Hunger
  drains all the time and faster at night; when it hits zero, health follows.
- **Day and night** — the sun/moon dial at the top shows the time. Days are
  for gathering; nights belong to the wolves.
- **Gathering → crafting → danger** — wood and stone become a campfire
  (light, warmth, cooking, wolf ward), a torch (light you carry) and a spear
  (the only way to drive a wolf off). Berries feed you; raw meat feeds you a
  little, cooked meat much more.
- **Win** — build a shelter and live to the end of day 5. **Lose** — your
  health reaches zero, to teeth or to hunger.

## Screenshots

The cover shows midday gathering; the others show a campfire night with
wolves closing in, the crafting panel, and the shelter standing at dawn on
day 5. Each is a real render of the game's own code, taken with
`?shot=day|night|craft|shelter` (same seed, `?seed=`).

## Tech

Plain HTML5 canvas + ES modules, no libraries, no assets: every tile, tree,
wolf and flame is drawn in code, and every sound is a small WebAudio synth
blip. Source is split by job — `src/world.js` (the island), `src/player.js`
(the castaway), `src/enemies.js` (the wolves), `src/craft.js` (recipes and
the hotbar), `src/render.js` (drawing and HUD), `src/input.js`,
`src/audio.js`, `src/shots.js` (screenshot scenes), `src/main.js` (the loop).

## License

MIT — see `LICENSE`.
