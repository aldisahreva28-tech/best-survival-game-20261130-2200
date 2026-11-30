// The island of Ember Isle: a procedurally generated tile map, its resources
// (trees, rocks, berry bushes), and the things the player builds on it
// (campfires, the shelter). One clear job: own the world, nothing else.

import { makeRng, randInt, clamp, dist } from './rng.js';

export const TILE = 48;
export const WORLD_W = 64;
export const WORLD_H = 44;

// Tile kinds. Water surrounds the island; sand rims it; grass is walkable;
// forest and rock tiles hold the resources you gather.
export const T = { WATER: 0, SAND: 1, GRASS: 2, FOREST: 3, ROCK: 4 };

/** A gatherable thing on the island: a tree, a rock or a berry bush. */
export function makeResource(kind, tx, ty) {
  return {
    kind, // 'tree' | 'rock' | 'bush'
    x: tx * TILE + TILE / 2,
    y: ty * TILE + TILE / 2,
    hp: kind === 'tree' ? 3 : kind === 'rock' ? 4 : 2,
    maxHp: kind === 'tree' ? 3 : kind === 'rock' ? 4 : 2,
    sway: Math.random() * Math.PI * 2,
  };
}

/** A campfire the player built: light, warmth and a wolf ward at night. */
export function makeCampfire(x, y) {
  return { x, y, fuel: 100, flame: Math.random() * Math.PI * 2 };
}

/** Generate the island from a seed. Returns tiles, resources and a spawn point. */
export function generateIsland(seed) {
  const rng = makeRng(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const resources = [];
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;

  // A blobby island: distance from centre plus noise decides the shore.
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const dx = (x - cx) / (WORLD_W / 2);
      const dy = (y - cy) / (WORLD_H / 2);
      const d = Math.sqrt(dx * dx + dy * dy);
      const wobble = Math.sin(x * 0.55 + seed) * 0.06 + Math.cos(y * 0.7 - seed * 2) * 0.06;
      if (d + wobble > 0.98) tiles[y * WORLD_W + x] = T.WATER;
      else if (d + wobble > 0.86) tiles[y * WORLD_W + x] = T.SAND;
      else tiles[y * WORLD_W + x] = T.GRASS;
    }
  }
  // Forest patches and rock outcrops on the grass.
  for (let i = 0; i < 26; i++) {
    const px = randInt(rng, 6, WORLD_W - 7);
    const py = randInt(rng, 5, WORLD_H - 6);
    for (let j = 0; j < 14; j++) {
      const x = clamp(px + randInt(rng, -3, 3), 2, WORLD_W - 3);
      const y = clamp(py + randInt(rng, -2, 2), 2, WORLD_H - 3);
      if (tiles[y * WORLD_W + x] === T.GRASS) tiles[y * WORLD_W + x] = T.FOREST;
    }
  }
  for (let i = 0; i < 10; i++) {
    const px = randInt(rng, 6, WORLD_W - 7);
    const py = randInt(rng, 5, WORLD_H - 6);
    for (let j = 0; j < 5; j++) {
      const x = clamp(px + randInt(rng, -2, 2), 2, WORLD_W - 3);
      const y = clamp(py + randInt(rng, -1, 1), 2, WORLD_H - 3);
      if (tiles[y * WORLD_W + x] === T.GRASS) tiles[y * WORLD_W + x] = T.ROCK;
    }
  }

  // Scatter the resources the player gathers.
  const tryPlace = (kind, count) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < 4000) {
      const x = randInt(rng, 3, WORLD_W - 4);
      const y = randInt(rng, 3, WORLD_H - 4);
      const t = tiles[y * WORLD_W + x];
      if (t !== T.GRASS && t !== T.FOREST) continue;
      if (resources.some((r) => dist(r.x, r.y, x * TILE + 24, y * TILE + 24) < TILE)) continue;
      resources.push(makeResource(kind, x, y));
      placed++;
    }
  };
  tryPlace('tree', 46);
  tryPlace('rock', 30);
  tryPlace('bush', 26);

  // Spawn on a sandy beach at the south shore, facing the island.
  let spawn = { x: cx * TILE, y: (WORLD_H - 6) * TILE };
  for (let y = WORLD_H - 4; y > 4; y--) {
    if (tiles[y * WORLD_W + Math.floor(cx)] === T.SAND) {
      spawn = { x: cx * TILE, y: y * TILE };
      break;
    }
  }
  return { tiles, resources, spawn, campfires: [], shelter: null };
}

/** Tile kind at pixel coordinates (water outside the map). */
export function tileAt(world, px, py) {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return T.WATER;
  return world.tiles[ty * WORLD_W + tx];
}

/** Whether a pixel point is walkable (not water). */
export function isWalkable(world, px, py) {
  return tileAt(world, px, py) !== T.WATER;
}

/** The nearest resource within `range` of a point, or null. */
export function nearestResource(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const r of world.resources) {
    const d = dist(x, y, r.x, r.y);
    if (d < bestD) {
      best = r;
      bestD = d;
    }
  }
  return best;
}

/** Remove a resource that has been gathered out. */
export function removeResource(world, resource) {
  const i = world.resources.indexOf(resource);
  if (i >= 0) world.resources.splice(i, 1);
}

/** Distance from a point to the nearest lit campfire, or Infinity. */
export function nearestCampfireDist(world, x, y) {
  let best = Infinity;
  for (const f of world.campfires) best = Math.min(best, dist(x, y, f.x, f.y));
  return best;
}
