// The castaway: movement, gathering, eating, health, hunger and stamina.
// One clear job: own the player, nothing else.

import { clamp, dist } from './rng.js';
import { TILE, isWalkable, nearestResource, removeResource } from './world.js';

export const PLAYER_RADIUS = 16;
export const GATHER_RANGE = 64;

/** A fresh castaway at the spawn point. */
export function makePlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    face: -Math.PI / 2,
    health: 100,
    maxHealth: 100,
    hunger: 100,
    maxHunger: 100,
    stamina: 100,
    maxStamina: 100,
    // Inventory counts. Wood and stone build; berries and meat feed.
    inv: { wood: 0, stone: 0, berries: 2, meat: 0, cooked: 0 },
    torch: false, // crafted torch equipped: a small light at night
    spear: false, // crafted spear equipped: Space attacks
    gatherTarget: null,
    gatherProgress: 0,
    swing: 0, // attack swing timer (0 = not swinging)
    swingAngle: 0,
    hurtFlash: 0,
    walkPhase: 0,
    moving: false,
  };
}

/** Move the player with a direction vector; returns whether they moved. */
export function movePlayer(player, world, dx, dy, dt, sprinting) {
  const speed = sprinting && player.stamina > 1 ? 175 : 120;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    player.moving = false;
    return false;
  }
  const nx = dx / len;
  const ny = dy / len;
  player.face = Math.atan2(ny, nx);
  player.moving = true;
  player.walkPhase += dt * 10;
  const step = speed * dt;
  const tryX = player.x + nx * step;
  const tryY = player.y + ny * step;
  if (isWalkable(world, tryX, player.y)) player.x = tryX;
  if (isWalkable(world, player.x, tryY)) player.y = tryY;
  player.x = clamp(player.x, TILE, (64 - 1) * TILE);
  player.y = clamp(player.y, TILE, (44 - 1) * TILE);
  if (sprinting && player.stamina > 0) player.stamina = Math.max(0, player.stamina - 14 * dt);
  return true;
}

/** Start or continue gathering the nearest resource. Returns a log line or ''. */
export function gatherTick(player, world, dt, onChop) {
  const target = nearestResource(world, player.x, player.y, GATHER_RANGE);
  if (!target) {
    player.gatherTarget = null;
    player.gatherProgress = 0;
    return '';
  }
  player.gatherTarget = target;
  player.face = Math.atan2(target.y - player.y, target.x - player.x);
  const rate = target.kind === 'tree' ? 0.55 : target.kind === 'rock' ? 0.45 : 0.7;
  player.gatherProgress += rate * dt;
  if (player.gatherProgress >= 1) {
    player.gatherProgress = 0;
    target.hp -= 1;
    onChop(target.kind);
    if (target.hp <= 0) {
      removeResource(world, target);
      const gain = target.kind === 'tree' ? 3 : target.kind === 'rock' ? 3 : 4;
      if (target.kind === 'tree') player.inv.wood += gain;
      else if (target.kind === 'rock') player.inv.stone += gain;
      else player.inv.berries += gain;
      player.stamina = Math.max(0, player.stamina - 4);
      return target.kind === 'tree'
        ? `+${gain} wood — the tree is down`
        : target.kind === 'rock'
          ? `+${gain} stone — the rock is broken`
          : `+${gain} berries — the bush is picked clean`;
    }
    return target.kind === 'tree' ? 'Chop… chop…' : target.kind === 'rock' ? 'Crack… crack…' : 'Picking berries…';
  }
  return '';
}

/** Eat a consumable from the inventory. Returns a log line or ''. */
export function eatFood(player, kind) {
  if (kind === 'berries' && player.inv.berries > 0) {
    player.inv.berries -= 1;
    player.hunger = clamp(player.hunger + 22, 0, player.maxHunger);
    player.health = clamp(player.health + 3, 0, player.maxHealth);
    return 'Ate berries (+22 food)';
  }
  if (kind === 'meat' && player.inv.meat > 0) {
    player.inv.meat -= 1;
    player.hunger = clamp(player.hunger + 14, 0, player.maxHunger);
    return 'Ate raw meat (+14 food) — cook it at a campfire for more';
  }
  if (kind === 'cooked' && player.inv.cooked > 0) {
    player.inv.cooked -= 1;
    player.hunger = clamp(player.hunger + 38, 0, player.maxHunger);
    player.health = clamp(player.health + 10, 0, player.maxHealth);
    return 'Ate cooked meat (+38 food, +10 health)';
  }
  return '';
}

/** Cook one raw meat at a campfire into cooked meat. Returns a log line or ''. */
export function cookMeat(player, world) {
  if (player.inv.meat <= 0) return '';
  let nearFire = false;
  for (const f of world.campfires) {
    if (dist(player.x, player.y, f.x, f.y) < 120) nearFire = true;
  }
  if (!nearFire) return 'No campfire nearby to cook on';
  player.inv.meat -= 1;
  player.inv.cooked += 1;
  return 'Cooked meat at the campfire (+1 cooked meat)';
}

/** Hurt the player; returns true when the hit kills them. */
export function hurtPlayer(player, amount) {
  player.health = clamp(player.health - amount, 0, player.maxHealth);
  player.hurtFlash = 0.35;
  return player.health <= 0;
}

/** Drain hunger and stamina over time; starving drains health. dt is seconds. */
export function survivalTick(player, dt, isNight) {
  player.hunger = Math.max(0, player.hunger - dt * (isNight ? 0.55 : 0.42));
  if (player.hunger <= 0) player.health = Math.max(0, player.health - dt * 2.2);
  if (!player.moving) player.stamina = Math.min(player.maxStamina, player.stamina + 9 * dt);
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  if (player.swing > 0) player.swing -= dt;
}
