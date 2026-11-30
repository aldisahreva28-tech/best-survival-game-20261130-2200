// Ember Isle — main loop and game state: title, play, game over and win.
// Wires input, player, wolves, crafting, day-night and rendering together.
// One clear job: own the loop and the state machine, nothing else.

import { makeRng, randInt, clamp } from './rng.js';
import { generateIsland, TILE } from './world.js';
import { makePlayer, movePlayer, gatherTick, eatFood, cookMeat, hurtPlayer, survivalTick } from './player.js';
import { spawnWolfPack, wolvesTick, spearHit, clearWolves } from './enemies.js';
import { RECIPES, craftRecipe, hotbarSlots } from './craft.js';
import { makeInput, wasPressed, endFrame, moveVector } from './input.js';
import { makeAudio, sfx } from './audio.js';
import { renderFrame, VIEW_W, VIEW_H } from './render.js';
import { applyShot } from './shots.js';

const DAY_LENGTH = 150; // seconds per full day (day + night)
const WIN_DAY = 5; // survive to the end of day 5 with a shelter to win
const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') || 7) || 7;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const lightCanvas = document.createElement('canvas');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = Math.round(VIEW_W * scale * window.devicePixelRatio);
  canvas.height = Math.round(VIEW_H * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.round(VIEW_H * scale)}px`;
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
  lightCanvas.width = VIEW_W;
  lightCanvas.height = VIEW_H;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const input = makeInput(canvas);
const audio = makeAudio();
const rng = makeRng(SEED);

/** A fresh game: a new island, a new castaway, day 1 at dawn. */
function newGame() {
  const world = generateIsland(SEED);
  const player = makePlayer(world.spawn);
  return {
    world,
    player,
    wolves: [],
    time: 0,
    timeOfDay: 0.06, // just after dawn
    day: 1,
    phase: 'title', // 'title' | 'play' | 'over' | 'win'
    paused: false,
    playTime: 0,
    score: 0,
    wolvesBeaten: 0,
    messages: ['Washed ashore on Ember Isle — gather, craft, survive!'],
    craftOpen: false,
    selected: 0,
    mouse: input.mouse,
    nightAnnounced: false,
    spawnedTonight: false,
  };
}

let game = newGame();

// A tiny read-only handle for play-testing (headless runs and the browser
// console): window.__ember.game exposes the live state, nothing more.
window.__ember = { get game() { return game; } };

// Screenshot scenes: ?shot=day|night|craft|shelter jumps straight into play
// in a real game state (no title screen), so the screenshots are real renders.
const shot = params.get('shot');
if (shot && applyShot(game, shot)) {
  game.phase = 'play';
  game.playTime = 99; // hide the controls hint in screenshots
}

function log(msg) {
  game.messages.push(msg);
  statusEl.textContent = msg;
  if (game.messages.length > 8) game.messages.shift();
}

function isNight() {
  return game.timeOfDay > 0.62 && game.timeOfDay < 0.97;
}

function startPlaying() {
  game.phase = 'play';
  log('Day 1 — gather wood and stone before dark');
}

function restart() {
  game = newGame();
  startPlaying();
}

function gameOver() {
  game.phase = 'over';
  sfx.lose(audio);
}

function winGame() {
  game.phase = 'win';
  game.score += 500;
  sfx.win(audio);
}

/** One frame of play: input, simulation, then render. */
function tick(dt) {
  const g = game;
  const p = g.player;

  // Title / end screens: Enter or click starts over.
  if (g.phase !== 'play') {
    if (wasPressed(input, 'Enter') || input.mouse.clicked) {
      if (g.phase === 'title') startPlaying();
      else restart();
    }
    renderFrame(ctx, g, lightCanvas);
    return;
  }

  if (wasPressed(input, 'p')) g.paused = !g.paused;
  if (g.paused) {
    renderFrame(ctx, g, lightCanvas);
    return;
  }

  // Mute toggle.
  if (wasPressed(input, 'm')) {
    audio.muted = !audio.muted;
    log(audio.muted ? 'Sound off' : 'Sound on');
  }

  // Crafting panel: C toggles, click a recipe to craft it.
  if (wasPressed(input, 'c')) g.craftOpen = !g.craftOpen;
  if (g.craftOpen && input.mouse.clicked) {
    const panelX = VIEW_W - 460 - 24;
    const panelY = 96;
    const mx = input.mouse.x * (VIEW_W / canvas.getBoundingClientRect().width);
    const my = input.mouse.y * (VIEW_H / canvas.getBoundingClientRect().height);
    RECIPES.forEach((r, i) => {
      const ry = panelY + 52 + i * 66;
      if (mx >= panelX + 10 && mx <= panelX + 450 && my >= ry && my <= ry + 58) {
        const msg = craftRecipe(p, g.world, r);
        if (msg) log(msg);
        if (r.id === 'campfire' || r.id === 'shelter') sfx.fire(audio);
        else sfx.craft(audio);
      }
    });
  }

  // Hotbar: number keys select a slot; Enter/E uses a consumable; click a slot uses it.
  const slotKeys = ['1', '2', '3', '4', '5', '6'];
  slotKeys.forEach((k, i) => {
    if (wasPressed(input, k)) g.selected = i;
  });
  const useSelected = () => {
    const slot = hotbarSlots(p)[g.selected];
    if (slot && slot.use) {
      const msg = eatFood(p, slot.use);
      if (msg) {
        log(msg);
        sfx.eat(audio);
      }
    }
  };
  if (wasPressed(input, 'e') && !g.craftOpen) {
    // E gathers when a resource is near, otherwise uses the selected food.
    const near = g.world.resources.some((r) => Math.hypot(r.x - p.x, r.y - p.y) < 64);
    if (!near) useSelected();
  }
  if (wasPressed(input, 'k')) {
    const msg = cookMeat(p, g.world);
    if (msg) log(msg);
  }
  if (input.mouse.clicked && !g.craftOpen) {
    // Click a hotbar slot to use it; click the world to face and attack that way.
    const rect = canvas.getBoundingClientRect();
    const mx = input.mouse.x * (VIEW_W / rect.width);
    const my = input.mouse.y * (VIEW_H / rect.height);
    const w = 74;
    const gap = 8;
    const total = 6 * w + 5 * gap;
    const hx = (VIEW_W - total) / 2;
    if (my >= VIEW_H - 74 && my <= VIEW_H - 16 && mx >= hx && mx <= hx + total) {
      g.selected = Math.min(5, Math.floor((mx - hx) / (w + gap)));
      useSelected();
    } else {
      p.face = Math.atan2(my - (p.y - clamp(p.y - VIEW_H / 2, 0, 44 * TILE - VIEW_H)), mx - (p.x - clamp(p.x - VIEW_W / 2, 0, 64 * TILE - VIEW_W)));
      if (p.spear) {
        const hits = spearHit(p, g.wolves, () => {
          g.wolvesBeaten += 1;
          g.score += 25;
          log('Wolf driven off! +2 meat');
        });
        if (hits > 0) sfx.swing(audio);
      }
    }
  }

  // Space swings the spear.
  if (wasPressed(input, ' ')) {
    if (p.spear) {
      const hits = spearHit(p, g.wolves, () => {
        g.wolvesBeaten += 1;
        g.score += 25;
        log('Wolf driven off! +2 meat');
      });
      if (hits > 0) sfx.swing(audio);
      else sfx.swing(audio);
    } else {
      log('No spear — craft one with C');
    }
  }

  // Movement (Shift sprints) and gathering.
  const mv = moveVector(input);
  const sprinting = input.keys.has('Shift');
  movePlayer(p, g.world, mv.dx, mv.dy, dt, sprinting);
  if (input.keys.has('e') && !g.craftOpen) {
    const msg = gatherTick(p, g.world, dt, (kind) => sfx.chop(audio));
    if (msg && !msg.endsWith('…')) {
      log(msg);
      g.score += 2;
      sfx.pickup(audio);
    }
  } else {
    p.gatherTarget = null;
    p.gatherProgress = 0;
  }

  // Day-night clock.
  g.time += dt;
  g.timeOfDay = (g.timeOfDay + dt / DAY_LENGTH) % 1;
  if (g.timeOfDay < 0.06 && g.time > 1) {
    // A new day dawned.
    g.day += 1;
    clearWolves(g.wolves);
    g.spawnedTonight = false;
    g.nightAnnounced = false;
    g.score += 100;
    log(`Day ${g.day} dawns — +100 score`);
    if (g.day > WIN_DAY && g.world.shelter) winGame();
  }
  if (isNight() && !g.nightAnnounced) {
    g.nightAnnounced = true;
    log('Night falls — wolves hunt in the dark');
    sfx.wolf(audio);
  }
  if (isNight() && !g.spawnedTonight) {
    g.spawnedTonight = true;
    spawnWolfPack(g.wolves, g.world, p, rng, g.day + 1);
  }

  // Wolves, hunger, and the win check.
  wolvesTick(g.wolves, g.world, p, dt, (dmg) => {
    if (hurtPlayer(p, dmg)) {
      log('A wolf brought you down…');
      gameOver();
    } else {
      log(`Bitten! -${dmg} health`);
      sfx.hurt(audio);
    }
  });
  survivalTick(p, dt, isNight());
  if (p.health <= 0 && g.phase === 'play') {
    log('You starved on Ember Isle…');
    gameOver();
  }
  if (g.world.shelter && g.day > WIN_DAY && g.phase === 'play') winGame();

  // Campfire fuel burns down; a spent fire goes out.
  for (let i = g.world.campfires.length - 1; i >= 0; i--) {
    const f = g.world.campfires[i];
    f.fuel -= dt * 0.4;
    if (f.fuel <= 0) {
      g.world.campfires.splice(i, 1);
      log('A campfire burned out');
    }
  }

  g.playTime += dt;
  renderFrame(ctx, g, lightCanvas);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try {
    tick(dt);
  } catch (err) {
    // Never leave a black screen: show the error on the page itself.
    ctx.fillStyle = '#20060a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Ember Isle hit an error: ${err.message}`, 40, 60);
    console.error(err);
  }
  endFrame(input);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
