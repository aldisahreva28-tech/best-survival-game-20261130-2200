// Screenshot scenes for Ember Isle: URL ?shot=day|night|craft|shelter sets the
// game into a real, playable state (a real render of the game's own code —
// nothing is drawn just for the camera). Each scene shows a different part
// of the survival game: gathering by day, a campfire night with wolves, the
// crafting panel, and a built shelter at dawn.

import { makeCampfire } from './world.js';
import { makeWolf } from './enemies.js';

/** Put `game` into the named screenshot state. Returns true when known. */
export function applyShot(game, shot) {
  const { world, player } = game;
  if (shot === 'day') {
    // Midday: the castaway chopping a tree, wood already gathered.
    game.timeOfDay = 0.3;
    game.day = 1;
    player.inv.wood = 6;
    player.inv.stone = 2;
    player.inv.berries = 5;
    player.x = world.spawn.x;
    player.y = world.spawn.y - 140;
    const tree = world.resources.find((r) => r.kind === 'tree');
    if (tree) {
      // Stand beside the tree (within gather range), clear of its canopy,
      // so the cover shot shows the castaway chopping it.
      player.x = tree.x - 58;
      player.y = tree.y + 34;
      player.face = Math.atan2(tree.y - player.y, tree.x - player.x);
      player.gatherTarget = tree;
      player.gatherProgress = 0.6;
    }
    game.messages = ['Gathered wood from the pines', 'Berries found — eat with key 3'];
    return true;
  }
  if (shot === 'night') {
    // Deep night: a campfire burning, a torch in hand, wolves closing in.
    game.timeOfDay = 0.8;
    game.day = 2;
    player.torch = true;
    player.spear = true;
    player.inv.wood = 4;
    player.inv.stone = 3;
    player.inv.berries = 3;
    player.inv.meat = 2;
    world.campfires.push(makeCampfire(player.x + 90, player.y - 40));
    game.wolves.push(makeWolf(player.x + 260, player.y - 60));
    game.wolves.push(makeWolf(player.x + 300, player.y + 80));
    game.wolves.push(makeWolf(player.x - 280, player.y + 40));
    player.health = 82;
    player.hunger = 64;
    game.messages = ['Night falls — the wolves are hunting', 'Stay near the campfire light'];
    return true;
  }
  if (shot === 'craft') {
    // Afternoon: the crafting panel open, a campfire already built, shelter affordable.
    game.timeOfDay = 0.45;
    game.day = 3;
    player.inv.wood = 12;
    player.inv.stone = 8;
    player.inv.berries = 6;
    player.inv.meat = 1;
    player.torch = true;
    world.campfires.push(makeCampfire(player.x + 110, player.y - 30));
    game.craftOpen = true;
    game.messages = ['Campfire built — cook meat near it with K', 'Shelter needs 10 wood + 6 stone'];
    return true;
  }
  if (shot === 'shelter') {
    // Dawn of day 5: the shelter stands, a campfire glows, the goal is nearly won.
    game.timeOfDay = 0.06;
    game.day = 5;
    player.inv.wood = 3;
    player.inv.stone = 2;
    player.inv.berries = 8;
    player.inv.cooked = 2;
    player.torch = true;
    player.spear = true;
    world.shelter = { x: player.x + 130, y: player.y - 60 };
    world.campfires.push(makeCampfire(player.x + 60, player.y + 40));
    player.health = 94;
    player.hunger = 78;
    game.messages = ['Shelter built! Survive until the end of day 5 to win', 'Dawn breaks over Ember Isle'];
    return true;
  }
  return false;
}
