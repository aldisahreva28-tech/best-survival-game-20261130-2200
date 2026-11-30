// The night threat: grey wolves that hunt the castaway after dark, keep their
// distance from campfire light, and drop meat when driven off for good.
// One clear job: own the wolves, nothing else.

import { makeRng, randInt, clamp, dist } from './rng.js';
import { nearestCampfireDist } from './world.js';

const WOLF_SPEED = 96;
const WOLF_ATTACK_RANGE = 34;
const WOLF_ATTACK_COOLDOWN = 1.1;

/** A wolf, spawned at the island's edge at nightfall. */
export function makeWolf(x, y) {
  return {
    x,
    y,
    hp: 3,
    maxHp: 3,
    speed: WOLF_SPEED + randInt(makeRng((x | 0) + (y | 0) * 7 + 13), -12, 18),
    attackTimer: 0,
    flash: 0,
    phase: Math.random() * Math.PI * 2,
    state: 'hunt', // 'hunt' | 'flee'
  };
}

/** Spawn a pack of wolves at the island edge, away from the player. */
export function spawnWolfPack(wolves, world, player, rng, count) {
  const edge = [
    { x: 4 * 48, y: 4 * 48 },
    { x: 60 * 48, y: 5 * 48 },
    { x: 5 * 48, y: 40 * 48 },
    { x: 59 * 48, y: 39 * 48 },
  ];
  for (let i = 0; i < count; i++) {
    const spot = edge[randInt(rng, 0, edge.length - 1)];
    const w = makeWolf(spot.x + randInt(rng, -60, 60), spot.y + randInt(rng, -60, 60));
    if (dist(w.x, w.y, player.x, player.y) > 300) wolves.push(w);
  }
}

/** Move every wolf: hunt the player, shy away from campfire light, flee when hurt. */
export function wolvesTick(wolves, world, player, dt, onBite) {
  for (const w of wolves) {
    w.phase += dt * 6;
    if (w.attackTimer > 0) w.attackTimer -= dt;
    if (w.flash > 0) w.flash -= dt;
    const d = dist(w.x, w.y, player.x, player.y);
    const fireD = nearestCampfireDist(world, w.x, w.y);
    const fireNear = fireD < 190;
    if (w.state === 'flee') {
      // Run away from the player until far off, then leave the island.
      const away = Math.atan2(w.y - player.y, w.x - player.x);
      w.x += Math.cos(away) * w.speed * 1.4 * dt;
      w.y += Math.sin(away) * w.speed * 1.4 * dt;
      if (d > 520) w.gone = true;
      continue;
    }
    if (fireNear && d < 260) {
      // Circle the firelight warily instead of charging through it.
      const ang = Math.atan2(w.y - player.y, w.x - player.x) + 0.9;
      w.x += Math.cos(ang) * w.speed * 0.55 * dt;
      w.y += Math.sin(ang) * w.speed * 0.55 * dt;
      continue;
    }
    if (d > WOLF_ATTACK_RANGE) {
      const ang = Math.atan2(player.y - w.y, player.x - w.x);
      w.x += Math.cos(ang) * w.speed * dt;
      w.y += Math.sin(ang) * w.speed * dt;
    } else if (w.attackTimer <= 0) {
      w.attackTimer = WOLF_ATTACK_COOLDOWN;
      onBite(9);
    }
  }
  for (let i = wolves.length - 1; i >= 0; i--) {
    if (wolves[i].gone || wolves[i].hp <= 0) wolves.splice(i, 1);
  }
}

/** The player's spear swing: hit every wolf in the arc in front of them. */
export function spearHit(player, wolves, onKill) {
  if (!player.spear || player.swing > 0) return 0;
  player.swing = 0.32;
  player.swingAngle = player.face;
  let hits = 0;
  for (const w of wolves) {
    const d = dist(player.x, player.y, w.x, w.y);
    if (d > 78) continue;
    const ang = Math.atan2(w.y - player.y, w.x - player.x);
    let diff = Math.abs(ang - player.face);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.2) continue;
    w.hp -= 1;
    w.flash = 0.25;
    hits++;
    if (w.hp <= 0) {
      w.gone = true;
      player.inv.meat += 2;
      onKill();
    } else {
      w.state = 'flee';
    }
  }
  return hits;
}

/** Remove all wolves (dawn breaks, the pack melts away). */
export function clearWolves(wolves) {
  wolves.length = 0;
}
