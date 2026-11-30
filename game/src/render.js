// Rendering for Ember Isle: the island, its creatures and buildings, the
// day-night light, and the whole HUD (health, hunger, stamina, day clock,
// hotbar, messages, crafting panel, title and end screens). One clear job:
// own everything drawn on the canvas, nothing else.

import { clamp, lerp, dist } from './rng.js';
import { TILE, WORLD_W, WORLD_H, T } from './world.js';
import { RECIPES, canAfford, hotbarSlots } from './craft.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

/** A deterministic per-tile shade so the grass and sand never look flat. */
function tileHash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

/** Draw one terrain tile. */
function drawTile(ctx, kind, x, y, hash) {
  const px = x * TILE;
  const py = y * TILE;
  if (kind === T.WATER) {
    ctx.fillStyle = '#1d6f8e';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 6 + hash * 8, py + 14 + hash * 20);
    ctx.quadraticCurveTo(px + 24, py + 10 + hash * 24, px + 42, py + 16 + hash * 18);
    ctx.stroke();
    return;
  }
  if (kind === T.SAND) {
    ctx.fillStyle = hash > 0.5 ? '#e3c98f' : '#dec186';
    ctx.fillRect(px, py, TILE, TILE);
    return;
  }
  if (kind === T.GRASS) {
    ctx.fillStyle = hash > 0.66 ? '#5da244' : hash > 0.33 ? '#57a047' : '#4f9a41';
    ctx.fillRect(px, py, TILE, TILE);
    if (hash > 0.75) {
      ctx.fillStyle = '#6db457';
      ctx.fillRect(px + 10 + hash * 14, py + 12 + hash * 16, 3, 7);
      ctx.fillRect(px + 22, py + 26, 3, 7);
    }
    return;
  }
  if (kind === T.FOREST) {
    ctx.fillStyle = '#3f7d33';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#4c8f3d';
    ctx.fillRect(px + 8, py + 10, 6, 6);
    ctx.fillRect(px + 30, py + 28, 6, 6);
    return;
  }
  ctx.fillStyle = '#8d8d84';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = '#7a7a72';
  ctx.fillRect(px + 10, py + 12, 10, 8);
  ctx.fillRect(px + 28, py + 28, 12, 8);
}

/** Draw a tree, a rock or a berry bush. */
function drawResource(ctx, r, time) {
  const sway = Math.sin(time * 1.4 + r.sway) * 2;
  if (r.kind === 'tree') {
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(r.x - 4, r.y - 6, 8, 22);
    ctx.fillStyle = r.hp < r.maxHp ? '#5c8a3c' : '#2f7a2e';
    ctx.beginPath();
    ctx.arc(r.x + sway, r.y - 22, 24, 0, Math.PI * 2);
    ctx.arc(r.x - 14 + sway, r.y - 8, 15, 0, Math.PI * 2);
    ctx.arc(r.x + 15 + sway, r.y - 8, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f9a3a';
    ctx.beginPath();
    ctx.arc(r.x - 6 + sway, r.y - 28, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (r.kind === 'rock') {
    ctx.fillStyle = '#9a9a92';
    ctx.beginPath();
    ctx.moveTo(r.x - 20, r.y + 12);
    ctx.lineTo(r.x - 12, r.y - 14);
    ctx.lineTo(r.x + 10, r.y - 18);
    ctx.lineTo(r.x + 20, r.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b5b5ac';
    ctx.beginPath();
    ctx.moveTo(r.x - 12, r.y - 14);
    ctx.lineTo(r.x + 10, r.y - 18);
    ctx.lineTo(r.x + 4, r.y - 2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#2e6b2a';
    ctx.beginPath();
    ctx.arc(r.x - 10, r.y + 4, 13, 0, Math.PI * 2);
    ctx.arc(r.x + 10, r.y + 6, 12, 0, Math.PI * 2);
    ctx.arc(r.x, r.y - 8, 13, 0, Math.PI * 2);
    ctx.fill();
    if (r.hp > 0) {
      ctx.fillStyle = '#e33e4a';
      ctx.beginPath();
      ctx.arc(r.x - 12, r.y - 2, 3.5, 0, Math.PI * 2);
      ctx.arc(r.x + 6, r.y - 10, 3.5, 0, Math.PI * 2);
      ctx.arc(r.x + 12, r.y + 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Gathering progress ring over the target.
  if (r.hp < r.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(r.x - 16, r.y - 40, 32, 5);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(r.x - 16, r.y - 40, 32 * (1 - r.hp / r.maxHp), 5);
  }
}

/** Draw a campfire: stone ring, logs, animated flame and smoke. */
function drawCampfire(ctx, f, time) {
  ctx.fillStyle = '#8a8a82';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 16, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5d3a1e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(f.x - 12, f.y + 6);
  ctx.lineTo(f.x + 12, f.y - 4);
  ctx.moveTo(f.x - 12, f.y - 4);
  ctx.lineTo(f.x + 12, f.y + 6);
  ctx.stroke();
  const fl = 1 + Math.sin(time * 9 + f.flame) * 0.18;
  ctx.fillStyle = '#ff7b1c';
  ctx.beginPath();
  ctx.moveTo(f.x, f.y - 26 * fl);
  ctx.quadraticCurveTo(f.x + 13, f.y - 4, f.x, f.y + 4);
  ctx.quadraticCurveTo(f.x - 13, f.y - 4, f.x, f.y - 26 * fl);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(f.x, f.y - 16 * fl);
  ctx.quadraticCurveTo(f.x + 7, f.y - 2, f.x, f.y + 3);
  ctx.quadraticCurveTo(f.x - 7, f.y - 2, f.x, f.y - 16 * fl);
  ctx.fill();
  // Smoke.
  ctx.fillStyle = 'rgba(200,200,200,0.35)';
  const sy = f.y - 34 - ((time * 22 + f.flame * 10) % 40);
  ctx.beginPath();
  ctx.arc(f.x + Math.sin(time * 2 + f.flame) * 6, sy, 5 + ((time * 22) % 40) * 0.12, 0, Math.PI * 2);
  ctx.fill();
}

/** Draw the shelter: a canvas tent with poles and a rope line. */
function drawShelter(ctx, s) {
  ctx.strokeStyle = '#5d3a1e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(s.x - 34, s.y + 18);
  ctx.lineTo(s.x - 10, s.y - 26);
  ctx.moveTo(s.x + 34, s.y + 18);
  ctx.lineTo(s.x + 10, s.y - 26);
  ctx.stroke();
  ctx.fillStyle = '#c98f4e';
  ctx.beginPath();
  ctx.moveTo(s.x - 40, s.y + 20);
  ctx.lineTo(s.x, s.y - 34);
  ctx.lineTo(s.x + 40, s.y + 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a86f36';
  ctx.beginPath();
  ctx.moveTo(s.x - 40, s.y + 20);
  ctx.lineTo(s.x, s.y - 34);
  ctx.lineTo(s.x, s.y + 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2410';
  ctx.beginPath();
  ctx.moveTo(s.x - 12, s.y + 20);
  ctx.lineTo(s.x, s.y - 6);
  ctx.lineTo(s.x + 12, s.y + 20);
  ctx.closePath();
  ctx.fill();
}

/** Draw a wolf: grey body, head, ears, tail, red eyes at night. */
function drawWolf(ctx, w, isNight) {
  const run = Math.sin(w.phase) * 3;
  ctx.fillStyle = w.flash > 0 ? '#ffffff' : '#6f6f74';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w.x + 24, w.y - 4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w.x + 18, w.y - 12);
  ctx.lineTo(w.x + 22, w.y - 22);
  ctx.lineTo(w.x + 27, w.y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#565659';
  ctx.beginPath();
  ctx.moveTo(w.x - 22, w.y - 2);
  ctx.quadraticCurveTo(w.x - 34, w.y - 10 + run, w.x - 30, w.y + 6);
  ctx.closePath();
  ctx.fill();
  // Legs.
  ctx.strokeStyle = w.flash > 0 ? '#ffffff' : '#5a5a5e';
  ctx.lineWidth = 4;
  for (const lx of [-14, -4, 6, 16]) {
    ctx.beginPath();
    ctx.moveTo(w.x + lx, w.y + 8);
    ctx.lineTo(w.x + lx + (lx % 2 === 0 ? run : -run), w.y + 18);
    ctx.stroke();
  }
  // Eyes.
  ctx.fillStyle = isNight ? '#ff2e2e' : '#1c1c1c';
  ctx.beginPath();
  ctx.arc(w.x + 28, w.y - 6, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Health pips above a hurt wolf.
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(w.x - 18, w.y - 34, 36, 5);
    ctx.fillStyle = '#ff4d4d';
    ctx.fillRect(w.x - 18, w.y - 34, 36 * (w.hp / w.maxHp), 5);
  }
}

/** Draw the castaway: tunic, straw hat, and the spear swing when attacking. */
function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(time * 2) * 1;
  const flash = p.hurtFlash > 0;
  ctx.fillStyle = flash ? '#ff6b6b' : '#3a6ea5';
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, 15, 0, Math.PI * 2);
  ctx.fill();
  // Face and hat.
  ctx.fillStyle = flash ? '#ffb0a0' : '#e8b98a';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 4 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9b64a';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 10 + bob, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b8933a';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 11 + bob, 7, Math.PI, 0);
  ctx.fill();
  // Facing tick.
  ctx.strokeStyle = '#1c1c1c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + bob);
  ctx.lineTo(p.x + Math.cos(p.face) * 20, p.y + bob + Math.sin(p.face) * 20);
  ctx.stroke();
  // Torch in hand.
  if (p.torch) {
    const tx = p.x + Math.cos(p.face + 0.9) * 20;
    const ty = p.y + bob + Math.sin(p.face + 0.9) * 20;
    ctx.strokeStyle = '#5d3a1e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + bob);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = '#ffb62e';
    ctx.beginPath();
    ctx.arc(tx, ty - 4, 5 + Math.sin(time * 10) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Spear swing arc.
  if (p.swing > 0) {
    const a0 = p.swingAngle - 1.1 + (0.32 - p.swing) * 6;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 52, a0, a0 + 1.1);
    ctx.stroke();
  }
  // Gathering progress ring.
  if (p.gatherTarget && p.gatherProgress > 0) {
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 24, -Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.gatherProgress);
    ctx.stroke();
  }
}

/** One HUD bar: label, fill, and numbers, big enough to read when shrunk. */
function drawBar(ctx, x, y, w, label, value, max, color, bg) {
  ctx.fillStyle = 'rgba(10,18,26,0.72)';
  ctx.fillRect(x - 8, y - 6, w + 16, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + 8);
  ctx.fillStyle = bg;
  ctx.fillRect(x + 88, y, w - 88, 18);
  ctx.fillStyle = color;
  ctx.fillRect(x + 88, y, (w - 88) * clamp(value / max, 0, 1), 18);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(value)}`, x + w - 4, y + 9);
}

/** The sun/moon clock: a dial showing where the day is. */
function drawClock(ctx, x, y, timeOfDay, day) {
  ctx.fillStyle = 'rgba(10,18,26,0.72)';
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.stroke();
  const ang = -Math.PI / 2 + timeOfDay * Math.PI * 2;
  const sx = x + Math.cos(ang) * 24;
  const sy = y + Math.sin(ang) * 24;
  const isNight = timeOfDay > 0.62 && timeOfDay < 0.97;
  ctx.fillStyle = isNight ? '#e8e8f0' : '#ffd23f';
  ctx.beginPath();
  ctx.arc(sx, sy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${day}`, x, y + 52);
}

/** The hotbar at the bottom: six slots with keys, icons and counts. */
function drawHotbar(ctx, player, selected) {
  const slots = hotbarSlots(player);
  const w = 74;
  const gap = 8;
  const total = slots.length * w + (slots.length - 1) * gap;
  let x = (VIEW_W - total) / 2;
  const y = VIEW_H - 74;
  ctx.font = 'bold 13px sans-serif';
  slots.forEach((slot, i) => {
    const isSel = i === selected;
    ctx.fillStyle = isSel ? 'rgba(255,210,63,0.9)' : 'rgba(10,18,26,0.78)';
    ctx.fillRect(x - 2, y - 2, w + 4, 62);
    ctx.fillStyle = '#1b2a36';
    ctx.fillRect(x, y, w, 58);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(slot.key, x + 5, y + 12);
    // Simple drawn icon per item.
    ctx.save();
    ctx.translate(x + w / 2, y + 30);
    if (slot.id === 'wood') {
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(-14, -4, 28, 8);
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(-14, -4, 6, 8);
    } else if (slot.id === 'stone') {
      ctx.fillStyle = '#9a9a92';
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.lineTo(-6, -10);
      ctx.lineTo(10, -8);
      ctx.lineTo(13, 8);
      ctx.closePath();
      ctx.fill();
    } else if (slot.id === 'berries') {
      ctx.fillStyle = '#e33e4a';
      ctx.beginPath();
      ctx.arc(-6, 2, 5, 0, Math.PI * 2);
      ctx.arc(6, -2, 5, 0, Math.PI * 2);
      ctx.arc(1, 6, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (slot.id === 'meat') {
      ctx.fillStyle = '#c96a5a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 8, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f0e6d2';
      ctx.beginPath();
      ctx.arc(12, -8, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (slot.id === 'cooked') {
      ctx.fillStyle = '#8a4a2b';
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 8, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.arc(0, -10, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#d9b64a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-8, 10);
      ctx.lineTo(8, -8);
      ctx.stroke();
      ctx.fillStyle = '#ffb62e';
      ctx.beginPath();
      ctx.arc(10, -10, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = slot.count > 0 ? '#ffffff' : '#8a97a3';
    ctx.textAlign = 'center';
    ctx.fillText(slot.label, x + w / 2, y + 48);
    ctx.textAlign = 'right';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(String(slot.count), x + w - 5, y + 14);
    ctx.font = 'bold 13px sans-serif';
    x += w + gap;
  });
}

/** The crafting panel: every recipe, its cost, and whether you can afford it. */
function drawCraftPanel(ctx, player, world, mouse) {
  const panelW = 460;
  const panelH = 330;
  const x = VIEW_W - panelW - 24;
  const y = 96;
  ctx.fillStyle = 'rgba(8,16,24,0.92)';
  ctx.fillRect(x, y, panelW, panelH);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, panelW, panelH);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRAFT — click a recipe (C to close)', x + 16, y + 32);
  RECIPES.forEach((r, i) => {
    const ry = y + 52 + i * 66;
    const afford = canAfford(player, r);
    const owned = !r.canCraft(player, world);
    ctx.fillStyle = owned ? 'rgba(120,140,120,0.35)' : afford ? 'rgba(255,210,63,0.18)' : 'rgba(255,80,80,0.14)';
    ctx.fillRect(x + 10, ry, panelW - 20, 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px sans-serif';
    const cost = Object.entries(r.cost).map(([k, n]) => `${n} ${k}`).join(' + ');
    ctx.fillText(`${r.name}  —  ${cost}`, x + 22, ry + 20);
    ctx.fillStyle = '#c8d4de';
    ctx.font = '15px sans-serif';
    ctx.fillText(owned ? 'Already built / owned' : r.desc, x + 22, ry + 44);
    ctx.fillStyle = afford && !owned ? '#7dff8a' : '#8a97a3';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(owned ? 'DONE' : afford ? 'CLICK TO CRAFT' : 'NEED MORE', x + panelW - 22, ry + 20);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#c8d4de';
  ctx.font = '15px sans-serif';
  ctx.fillText('Tip: cook raw meat at a campfire with K.', x + 16, y + panelH - 12);
}

/** The full frame: world, entities, light, HUD, panels and screens. */
export function renderFrame(ctx, game, lightCanvas) {
  const { world, player, wolves, time, timeOfDay, day, phase, messages, craftOpen, selected, mouse } = game;
  const isNight = timeOfDay > 0.62 && timeOfDay < 0.97;
  const W = VIEW_W;
  const H = VIEW_H;

  // Camera follows the player, clamped to the island.
  const camX = clamp(player.x - W / 2, 0, WORLD_W * TILE - W);
  const camY = clamp(player.y - H / 2, 0, WORLD_H * TILE - H);

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(-camX, -camY);

  // Sky-tinted backdrop beyond the island edges.
  ctx.fillStyle = '#1d6f8e';
  ctx.fillRect(camX - 10, camY - 10, W + 20, H + 20);

  // Terrain.
  const x0 = Math.max(0, Math.floor(camX / TILE));
  const x1 = Math.min(WORLD_W - 1, Math.ceil((camX + W) / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE));
  const y1 = Math.min(WORLD_H - 1, Math.ceil((camY + H) / TILE));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      drawTile(ctx, world.tiles[y * WORLD_W + x], x, y, tileHash(x, y));
    }
  }

  // Shelter, campfires, resources, wolves, player — sorted by y for depth.
  const drawables = [];
  if (world.shelter) drawables.push({ y: world.shelter.y, f: () => drawShelter(ctx, world.shelter) });
  for (const f of world.campfires) drawables.push({ y: f.y, f: () => drawCampfire(ctx, f, time) });
  for (const r of world.resources) {
    if (r.x < camX - 80 || r.x > camX + W + 80 || r.y < camY - 80 || r.y > camY + H + 80) continue;
    drawables.push({ y: r.y, f: () => drawResource(ctx, r, time) });
  }
  for (const w of wolves) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, isNight) });
  drawables.push({ y: player.y, f: () => drawPlayer(ctx, player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  // Fireflies and drifting leaves for mood.
  if (isNight) {
    ctx.fillStyle = 'rgba(255,240,120,0.8)';
    for (let i = 0; i < 24; i++) {
      const fx = ((i * 173 + time * 12) % (WORLD_W * TILE));
      const fy = ((i * 311 + time * 7) % (WORLD_H * TILE));
      ctx.globalAlpha = 0.4 + 0.4 * Math.sin(time * 3 + i);
      ctx.fillRect(fx, fy, 3, 3);
    }
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = 'rgba(120,180,90,0.7)';
    for (let i = 0; i < 10; i++) {
      const lx = ((i * 251 + time * 30) % (WORLD_W * TILE));
      const ly = ((i * 197 + time * 18) % (WORLD_H * TILE));
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(time + i);
      ctx.fillRect(-3, -1, 6, 2);
      ctx.restore();
    }
  }

  ctx.restore();

  // ---- Night darkness with light pools (player, torch, campfires) ----
  const darkness = isNight ? 0.72 : timeOfDay > 0.55 && timeOfDay <= 0.62 ? lerp(0, 0.72, (timeOfDay - 0.55) / 0.07) : timeOfDay >= 0.97 ? lerp(0.72, 0, (timeOfDay - 0.97) / 0.03) : 0;
  if (darkness > 0.02) {
    const lctx = lightCanvas.getContext('2d');
    lctx.clearRect(0, 0, W, H);
    lctx.fillStyle = `rgba(6,10,32,${darkness})`;
    lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    const punch = (sx, sy, radius, strength) => {
      const g = lctx.createRadialGradient(sx, sy, 10, sx, sy, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, radius, 0, Math.PI * 2);
      lctx.fill();
    };
    const px = player.x - camX;
    const py = player.y - camY;
    punch(px, py, player.torch ? 200 : 110, 0.95);
    for (const f of world.campfires) punch(f.x - camX, f.y - camY, 230, 0.97);
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
  }

  // ---- HUD ----
  drawBar(ctx, 20, 18, 250, 'HEALTH', player.health, player.maxHealth, '#e33e4a', '#5a1f24');
  drawBar(ctx, 20, 52, 250, 'HUNGER', player.hunger, player.maxHunger, '#ff9f1c', '#5a3a14');
  drawBar(ctx, 20, 86, 250, 'STAMINA', player.stamina, player.maxStamina, '#4ecb5d', '#1c4a24');
  drawClock(ctx, W / 2, 44, timeOfDay, day);

  // Objective, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(10,18,26,0.72)';
  ctx.fillRect(W - 330, 14, 310, 58);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(world.shelter ? 'Shelter built — survive to day 5!' : 'GOAL: build a shelter, survive 5 days', W - 32, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px sans-serif';
  ctx.fillText(`Score ${game.score}   •   Wolves driven off ${game.wolvesBeaten}`, W - 32, 60);

  // Message log, bottom left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 16px sans-serif';
  messages.slice(-4).forEach((m, i) => {
    ctx.fillStyle = `rgba(10,18,26,${0.75 - i * 0.12})`;
    const wdt = ctx.measureText(m).width + 18;
    ctx.fillRect(20, H - 178 + i * 26, wdt, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(m, 29, H - 163 + i * 26);
  });

  drawHotbar(ctx, player, selected);

  // Controls hint, first seconds of play.
  if (phase === 'play' && game.playTime < 9) {
    ctx.fillStyle = 'rgba(10,18,26,0.72)';
    ctx.fillRect(20, 130, 430, 96);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('WASD move  •  E gather  •  Space attack (spear)', 32, 152);
    ctx.fillText('C craft  •  1–6 hotbar, click to use  •  K cook meat', 32, 178);
    ctx.fillText('Wolves hunt at night — campfire light keeps them off.', 32, 204);
  }

  if (craftOpen) drawCraftPanel(ctx, player, world, mouse);

  // Night warning banner (below the day clock, so it never covers DAY n).
  if (isNight && phase === 'play' && wolves.length > 0) {
    ctx.fillStyle = 'rgba(120,10,20,0.8)';
    ctx.fillRect(W / 2 - 190, 148, 380, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ WOLVES ON THE ISLAND — ${wolves.length} hunting`, W / 2, 171);
    ctx.textAlign = 'left';
  }

  // ---- Screens ----
  if (phase === 'title') {
    ctx.fillStyle = 'rgba(6,14,22,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('EMBER ISLE', W / 2, 210);
    ctx.fillStyle = '#ffffff';
    ctx.font = '28px sans-serif';
    ctx.fillText('A castaway survival game', W / 2, 258);
    ctx.font = '20px sans-serif';
    ctx.fillText('Gather wood, stone and berries. Craft a torch, a spear,', W / 2, 320);
    ctx.fillText('a campfire — and a shelter. Survive 5 days. Beware the wolves.', W / 2, 350);
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('Press ENTER or click to begin', W / 2, 430);
    ctx.fillStyle = '#c8d4de';
    ctx.font = '17px sans-serif';
    ctx.fillText('WASD move · E gather · Space attack · C craft · K cook · M mute', W / 2, 480);
    ctx.textAlign = 'left';
  } else if (phase === 'over') {
    ctx.fillStyle = 'rgba(20,4,8,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a5a';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('THE ISLAND WINS', W / 2, 280);
    ctx.fillStyle = '#ffffff';
    ctx.font = '26px sans-serif';
    ctx.fillText(`You survived ${day} day${day === 1 ? '' : 's'} — score ${game.score}`, W / 2, 340);
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Press ENTER to try again', W / 2, 410);
    ctx.textAlign = 'left';
  } else if (phase === 'win') {
    ctx.fillStyle = 'rgba(6,20,10,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('YOU SURVIVED!', W / 2, 280);
    ctx.fillStyle = '#ffffff';
    ctx.font = '26px sans-serif';
    ctx.fillText(`Five days on Ember Isle — score ${game.score}`, W / 2, 340);
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Press ENTER to play again', W / 2, 410);
    ctx.textAlign = 'left';
  }

  if (game.paused && phase === 'play') {
    ctx.fillStyle = 'rgba(6,14,22,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText('PAUSED — press P', W / 2, H / 2);
    ctx.textAlign = 'left';
  }
}
