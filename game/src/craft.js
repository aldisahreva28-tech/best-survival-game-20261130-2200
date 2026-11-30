// Crafting: the recipes that turn gathered wood and stone into the tools that
// answer the night — a torch, a spear, a campfire, and finally the shelter
// that wins the game. One clear job: own recipes and the inventory, nothing else.

import { dist } from './rng.js';
import { makeCampfire } from './world.js';

/** Every recipe: what it costs, what it does, and how the player makes it. */
export const RECIPES = [
  {
    id: 'torch',
    name: 'Torch',
    cost: { wood: 2 },
    desc: 'A small light you carry. Pushes the dark back at night.',
    canCraft: (p) => !p.torch,
    apply: (p) => { p.torch = true; },
    done: 'Torch crafted — press 3 to hold it up',
  },
  {
    id: 'spear',
    name: 'Spear',
    cost: { wood: 3, stone: 2 },
    desc: 'A sharpened stick. Space swings it at wolves.',
    canCraft: (p) => !p.spear,
    apply: (p) => { p.spear = true; },
    done: 'Spear crafted — Space to swing',
  },
  {
    id: 'campfire',
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    desc: 'Built where you stand. Light, warmth, cooking — wolves keep away.',
    canCraft: () => true,
    apply: (p, world) => { world.campfires.push(makeCampfire(p.x + 40, p.y + 30)); },
    done: 'Campfire built — cook meat near it with K',
  },
  {
    id: 'shelter',
    name: 'Shelter',
    cost: { wood: 10, stone: 6 },
    desc: 'A real roof. Build it, then survive 5 days to win.',
    canCraft: (p, world) => !world.shelter,
    apply: (p, world) => { world.shelter = { x: p.x + 70, y: p.y - 20 }; },
    done: 'Shelter built! Survive until the end of day 5 to win.',
  },
];

/** Whether the player can afford a recipe's cost. */
export function canAfford(player, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if ((player.inv[item] ?? 0) < n) return false;
  }
  return true;
}

/** Craft a recipe: pay the cost, apply the effect. Returns a log line or ''. */
export function craftRecipe(player, world, recipe) {
  if (!recipe.canCraft(player, world)) return `Already have: ${recipe.name}`;
  if (!canAfford(player, recipe)) {
    const missing = Object.entries(recipe.cost)
      .filter(([item, n]) => (player.inv[item] ?? 0) < n)
      .map(([item, n]) => `${n - (player.inv[item] ?? 0)} more ${item}`)
      .join(', ');
    return `Need ${missing} for ${recipe.name}`;
  }
  for (const [item, n] of Object.entries(recipe.cost)) player.inv[item] -= n;
  recipe.apply(player, world);
  return recipe.done;
}

/** The hotbar: the six slots the HUD shows, in order. */
export function hotbarSlots(player) {
  return [
    { id: 'wood', label: 'Wood', count: player.inv.wood, key: '1', use: null },
    { id: 'stone', label: 'Stone', count: player.inv.stone, key: '2', use: null },
    { id: 'berries', label: 'Berries', count: player.inv.berries, key: '3', use: 'berries' },
    { id: 'meat', label: 'Raw meat', count: player.inv.meat, key: '4', use: 'meat' },
    { id: 'cooked', label: 'Cooked', count: player.inv.cooked, key: '5', use: 'cooked' },
    { id: 'torch', label: player.torch ? 'Torch ✓' : 'Torch —', count: player.torch ? 1 : 0, key: '6', use: null },
  ];
}
