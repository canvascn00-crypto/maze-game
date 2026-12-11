// Lumen Hollow — a lantern-lit maze descent.
// Carry one small lantern through five growing mazes: find the ember keys,
// open each Gilded Gate, dodge the wisps, and keep the map filling in.
// Every run is timed and counted — time, steps and score are always on show.
// Controls: WASD / arrows, hold mouse (or touch pad) to steer, Space to dash,
// P pause, R restart depth, M mute. No network, no assets, all vector art
// and synthesised sound.

import { TILE, LEVELS, buildLevel, bfsDistances, bfsPath, mulberry32 } from './maze.js';
import { draw, uiButtons, dpadButtons, objectiveText } from './render.js';
import { Sound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const shotSeed = Number(params.get('seed') || 1) || 1;

const sound = new Sound();
let W = 1280, H = 800, DPR = 1;

function resize() {
  DPR = shot ? 1 : Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
}
window.addEventListener('resize', resize);
resize();

const G = {
  state: 'title',
  seed: shot ? shotSeed : (Date.now() % 900000) + 17,
  levelIndex: 0,
  level: null,
  player: null,
  wisps: [],
  explored: null,
  exploredFloor: 0,
  keysHeld: 0,
  gateOpen: false,
  shardsGot: 0,
  shardsTotal: 0,
  shardsPossible: LEVELS.reduce((a, l) => a + l.shards, 0),
  hearts: 3,
  score: 0,
  steps: 0,
  runTime: 0,
  levelTime: 0,
  particles: [],
  floaters: [],
  ghosts: [],
  shake: 0,
  flash: 0,
  hurtFlash: 0,
  cam: { x: 0, y: 0 },
  muted: false,
  bestTime: null,
  newBest: false,
  winStars: 0,
  bannerT: 0,
  clearStats: { time: 0, bonus: 0 },
  nextLevelName: '',
  hoverId: null,
  padHeld: new Set(),
  frozen: false,
  playerDist: null,
  distTimer: 0,
  lockHintCd: 0,
  snapshot: { score: 0, shardsTotal: 0 },
};

try {
  const saved = Number(localStorage.getItem('lumen-hollow-best'));
  if (saved > 0) G.bestTime = saved;
} catch { /* storage may be unavailable from file:// — play on without it */ }

function setStatus(msg) { if (statusEl) statusEl.textContent = msg; }

function tileCenter(tx, ty) { return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 }; }
function playerTile() {
  return { x: Math.floor(G.player.x / TILE), y: Math.floor(G.player.y / TILE) };
}

// Fog of war: lantern light spills through corridors (BFS, not a plain
// circle), so the minimap reveals the passages you have actually lit.
function reveal() {
  const { level } = G;
  const t = playerTile();
  const dist = bfsDistances(level.grid, level.w, level.h, t.x, t.y);
  const R = 7;
  for (let y = Math.max(0, t.y - R); y <= Math.min(level.h - 1, t.y + R); y++) {
    for (let x = Math.max(0, t.x - R); x <= Math.min(level.w - 1, t.x + R); x++) {
      const i = y * level.w + x;
      const d = dist[i];
      const nearWall = d === -1 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return nx >= 0 && ny >= 0 && nx < level.w && ny < level.h &&
          dist[ny * level.w + nx] >= 0 && dist[ny * level.w + nx] <= R;
      });
      if ((d >= 0 && d <= R) || nearWall) {
        if (!G.explored[i]) {
          G.explored[i] = 1;
          if (level.grid[i] === 0) G.exploredFloor++;
        }
      }
    }
  }
}

function loadLevel(index, { snapshot = true } = {}) {
  G.levelIndex = index;
  G.level = buildLevel(index, G.seed);
  G.explored = new Uint8Array(G.level.w * G.level.h);
  G.exploredFloor = 0;
  G.keysHeld = 0;
  G.gateOpen = false;
  G.shardsGot = 0;
  G.levelTime = 0;
  G.particles = [];
  G.floaters = [];
  G.ghosts = [];
  G.playerDist = null;
  if (snapshot) G.snapshot = { score: G.score, shardsTotal: G.shardsTotal };
  const start = tileCenter(G.level.start.x, G.level.start.y);
  G.player = {
    x: start.x, y: start.y, kx: 0, ky: 0,
    faceX: 1, faceY: 0, walkPhase: 0, moving: false,
    invuln: 0, dashCd: 0, dashCdMax: 1.6, dashTime: 0, dashX: 1, dashY: 0,
    tileX: G.level.start.x, tileY: G.level.start.y,
  };
  G.wisps = G.level.wispSpawns.map((s, i) => {
    const c = tileCenter(s.x, s.y);
    return {
      x: c.x, y: c.y, tx: s.x, ty: s.y, prevX: s.x, prevY: s.y,
      phase: i * 1.7, faceX: -1, faceY: 0,
      speed: G.level.def.wispSpeed * (0.92 + i * 0.05),
    };
  });
  reveal();
  snapCamera();
}

function snapCamera() {
  const worldW = G.level.w * TILE, worldH = G.level.h * TILE;
  G.cam.x = worldW <= W ? (worldW - W) / 2 : clamp(G.player.x - W / 2, 0, worldW - W);
  G.cam.y = worldH <= H ? (worldH - H) / 2 : clamp(G.player.y - H / 2, 0, worldH - H);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function newRun(seed) {
  if (seed) G.seed = seed;
  G.score = 0;
  G.steps = 0;
  G.runTime = 0;
  G.hearts = 3;
  G.shardsTotal = 0;
  G.newBest = false;
  loadLevel(0);
  G.state = 'intro';
  G.bannerT = 0;
  setStatus(`Depth 1, ${G.level.name}. ${objectiveText(G)}`);
}

function burst(x, y, color, n = 16, speed = 130, size = 3) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      life: 0.55 + Math.random() * 0.5, maxLife: 1,
      size: size * (0.6 + Math.random() * 0.9), color, grav: 160, alpha: 0.95,
    });
    const p = G.particles[G.particles.length - 1];
    p.maxLife = p.life;
  }
}

function floater(x, y, str, color) {
  G.floaters.push({ x, y, str, color, life: 1.15 });
}

// ---------- gameplay ----------

const keysDown = new Set();
let dashQueued = false;
let steer = null; // {x, y} screen point while the mouse / finger is held

function inputVector() {
  let dx = 0, dy = 0;
  if (keysDown.has('left')) dx -= 1;
  if (keysDown.has('right')) dx += 1;
  if (keysDown.has('up')) dy -= 1;
  if (keysDown.has('down')) dy += 1;
  for (const b of dpadButtons(W, H)) {
    if (G.padHeld.has(b.id)) { dx += b.dx; dy += b.dy; }
  }
  if (dx === 0 && dy === 0 && steer) {
    const px = G.player.x - G.cam.x, py = G.player.y - G.cam.y;
    const vx = steer.x - px, vy = steer.y - py;
    const len = Math.hypot(vx, vy);
    if (len > 14) { dx = vx / len; dy = vy / len; }
  }
  const len = Math.hypot(dx, dy);
  return len > 0 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
}

function collides(x, y, r) {
  const { level } = G;
  const x0 = Math.floor((x - r) / TILE), x1 = Math.floor((x + r) / TILE);
  const y0 = Math.floor((y - r) / TILE), y1 = Math.floor((y + r) / TILE);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (tx < 0 || ty < 0 || tx >= level.w || ty >= level.h || level.grid[ty * level.w + tx] === 1) {
      const nx = clamp(x, tx * TILE, tx * TILE + TILE);
      const ny = clamp(y, ty * TILE, ty * TILE + TILE);
      if (Math.hypot(x - nx, y - ny) < r) return true;
    }
  }
  return false;
}

function movePlayer(dt) {
  const p = G.player;
  const v = inputVector();
  p.moving = v.x !== 0 || v.y !== 0;
  if (p.moving) { p.faceX = v.x; p.faceY = v.y; }
  if (dashQueued && p.dashCd <= 0 && G.state === 'play') {
    p.dashTime = 0.19;
    p.dashCd = p.dashCdMax;
    p.dashX = p.moving ? v.x : p.faceX;
    p.dashY = p.moving ? v.y : p.faceY;
    sound.dash();
    burst(p.x, p.y, '#fda4af', 8, 70, 2.4);
  }
  dashQueued = false;
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  let speed = 212;
  let mx = v.x, my = v.y;
  if (p.dashTime > 0) {
    p.dashTime -= dt;
    speed = 520;
    mx = p.dashX; my = p.dashY;
    p.moving = true;
    G.ghosts.push({ x: p.x, y: p.y, life: 0.32 });
  }
  const r = 13.5;
  const nx = p.x + (mx * speed + p.kx) * dt;
  if (!collides(nx, p.y, r)) p.x = nx;
  const ny = p.y + (my * speed + p.ky) * dt;
  if (!collides(p.x, ny, r)) p.y = ny;
  p.kx *= Math.exp(-dt * 7);
  p.ky *= Math.exp(-dt * 7);
  if (p.moving) p.walkPhase += dt * (p.dashTime > 0 ? 17 : 10.5);
  const t = playerTile();
  if (t.x !== p.tileX || t.y !== p.tileY) {
    p.tileX = t.x; p.tileY = t.y;
    G.steps++;
    reveal();
    if (G.state === 'play') sound.step();
  }
}

function updateWisps(dt) {
  const { level } = G;
  G.distTimer -= dt;
  if (G.distTimer <= 0) {
    G.distTimer = 0.4;
    const t = playerTile();
    G.playerDist = bfsDistances(level.grid, level.w, level.h, t.x, t.y);
  }
  for (const wisp of G.wisps) {
    const target = tileCenter(wisp.tx, wisp.ty);
    const dx = target.x - wisp.x, dy = target.y - wisp.y;
    const dist = Math.hypot(dx, dy);
    const step = wisp.speed * dt;
    if (dist <= step) {
      wisp.x = target.x; wisp.y = target.y;
      const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([ox, oy]) => ({ x: wisp.tx + ox, y: wisp.ty + oy }))
        .filter((c) => c.x >= 0 && c.y >= 0 && c.x < level.w && c.y < level.h && level.grid[c.y * level.w + c.x] === 0);
      const forward = options.filter((c) => !(c.x === wisp.prevX && c.y === wisp.prevY));
      const pool = forward.length ? forward : options;
      if (!pool.length) continue;
      let next;
      const myDist = G.playerDist ? G.playerDist[wisp.ty * level.w + wisp.tx] : -1;
      if (myDist > 0 && myDist <= 7 && Math.random() < 0.78) {
        next = pool.reduce((best, c) => {
          const d = G.playerDist[c.y * level.w + c.x];
          const bd = G.playerDist[best.y * level.w + best.x];
          return d >= 0 && (bd < 0 || d < bd) ? c : best;
        }, pool[0]);
      } else {
        next = pool[Math.floor(Math.random() * pool.length)];
      }
      wisp.prevX = wisp.tx; wisp.prevY = wisp.ty;
      wisp.tx = next.x; wisp.ty = next.y;
    } else {
      wisp.x += (dx / dist) * step;
      wisp.y += (dy / dist) * step;
      wisp.faceX = dx / dist;
      wisp.faceY = dy / dist;
    }
    // a wisp's touch snuffs a heart and steals five seconds
    if (G.state === 'play' && G.player.invuln <= 0 && p_dashSafe() &&
        Math.hypot(wisp.x - G.player.x, wisp.y - G.player.y) < 31) {
      hurtPlayer(wisp);
    }
  }
}
function p_dashSafe() { return G.player.dashTime <= 0; }

function hurtPlayer(wisp) {
  const p = G.player;
  G.hearts--;
  G.runTime += 5;
  G.shake = 15;
  G.hurtFlash = 0.65;
  p.invuln = 1.7;
  const ang = Math.atan2(p.y - wisp.y, p.x - wisp.x);
  p.kx = Math.cos(ang) * 330;
  p.ky = Math.sin(ang) * 330;
  burst(p.x, p.y - 8, '#c4b5fd', 20, 150, 3);
  floater(p.x, p.y - 44, '−1 ♥   +5s', '#fda4af');
  sound.hurt();
  if (G.hearts <= 0) {
    G.state = 'dead';
    sound.snuffed();
    setStatus('Your lantern went out. Retry this depth.');
  } else {
    setStatus(`A wisp stole a heart. ${G.hearts} left.`);
  }
}

function checkPickups() {
  const p = G.player;
  for (const shard of G.level.shards) {
    if (shard.taken) continue;
    const c = tileCenter(shard.x, shard.y);
    if (Math.hypot(c.x - p.x, c.y - p.y) < 30) {
      shard.taken = true;
      G.shardsGot++;
      G.shardsTotal++;
      G.score += 100;
      burst(c.x, c.y, '#67e8f9', 15, 120, 2.8);
      floater(c.x, c.y - 26, '+100', '#a5f3fc');
      sound.shard();
    }
  }
  for (const key of G.level.keys) {
    if (key.taken) continue;
    const c = tileCenter(key.x, key.y);
    if (Math.hypot(c.x - p.x, c.y - p.y) < 32) {
      key.taken = true;
      G.keysHeld++;
      G.score += 250;
      G.flash = Math.max(G.flash, 0.22);
      burst(c.x, c.y, '#f5c451', 26, 170, 3.4);
      floater(c.x, c.y - 30, 'EMBER KEY  +250', '#fde68a');
      sound.key();
      if (G.keysHeld >= G.level.keys.length && !G.gateOpen) {
        G.gateOpen = true;
        const e = tileCenter(G.level.exit.x, G.level.exit.y);
        burst(e.x, e.y, '#fde68a', 42, 220, 3.6);
        floater(p.x, p.y - 52, 'THE GILDED GATE IS OPEN!', '#fef08a');
        sound.gateOpen();
        setStatus('The Gilded Gate is open. Follow the gold arrow to the exit.');
      } else {
        setStatus(objectiveText(G));
      }
    }
  }
  const e = tileCenter(G.level.exit.x, G.level.exit.y);
  const gateDist = Math.hypot(e.x - p.x, e.y - p.y);
  if (G.gateOpen && gateDist < 27) {
    levelCleared();
  } else if (!G.gateOpen && gateDist < 52 && G.lockHintCd <= 0) {
    G.lockHintCd = 2.4;
    const left = G.level.keys.length - G.keysHeld;
    floater(e.x, e.y - 58, `Locked — ${left} key${left > 1 ? 's' : ''} to find`, '#f5c451');
    sound.click();
  }
}

function levelCleared() {
  const bonus = 500 + Math.max(0, Math.round(900 - G.levelTime * 3));
  G.score += bonus;
  G.clearStats = { time: G.levelTime, bonus };
  G.flash = 0.55;
  const e = tileCenter(G.level.exit.x, G.level.exit.y);
  burst(e.x, e.y, '#fde68a', 60, 260, 3.8);
  burst(e.x, e.y, '#67e8f9', 34, 190, 3);
  if (G.levelIndex >= LEVELS.length - 1) {
    G.state = 'win';
    const shardFrac = G.shardsTotal / G.shardsPossible;
    G.winStars = 1 + (shardFrac >= 0.55 ? 1 : 0) + (G.runTime <= 450 ? 1 : 0);
    G.newBest = !G.bestTime || G.runTime < G.bestTime;
    if (G.newBest) {
      G.bestTime = G.runTime;
      try { localStorage.setItem('lumen-hollow-best', String(G.runTime)); } catch { /* ignore */ }
    }
    sound.win();
    setStatus(`You lit the whole Hollow in ${Math.round(G.runTime)} seconds.`);
  } else {
    G.state = 'clear';
    G.nextLevelName = LEVELS[G.levelIndex + 1].name;
    sound.clear();
    setStatus(`Depth cleared. Next: ${G.nextLevelName}.`);
  }
}

function updateParticles(dt, t) {
  for (const p of G.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.grav || 0) * dt;
    p.vx *= Math.exp(-dt * 1.6);
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const f of G.floaters) { f.life -= dt; f.y -= dt * 34; }
  G.floaters = G.floaters.filter((f) => f.life > 0);
  for (const g of G.ghosts) g.life -= dt;
  G.ghosts = G.ghosts.filter((g) => g.life > 0);
  // ambient motes drifting in the lantern light
  if (Math.random() < dt * 14) {
    G.particles.push({
      x: G.cam.x + Math.random() * W,
      y: G.cam.y + Math.random() * H,
      vx: (Math.random() - 0.5) * 16, vy: -8 - Math.random() * 16,
      life: 2.6 + Math.random() * 2, maxLife: 4.6,
      size: 1.4 + Math.random() * 1.8, color: G.level.theme.mote, grav: -4, alpha: 0.5,
    });
  }
  // motes rising through the open gate
  if (G.gateOpen && Math.random() < dt * 22) {
    const e = tileCenter(G.level.exit.x, G.level.exit.y);
    G.particles.push({
      x: e.x + (Math.random() - 0.5) * 26, y: e.y + 18,
      vx: (Math.random() - 0.5) * 22, vy: -55 - Math.random() * 60,
      life: 1.1 + Math.random() * 0.8, maxLife: 1.9,
      size: 2 + Math.random() * 2.4, color: '#fde68a', grav: -30, alpha: 0.9,
    });
  }
  void t;
}

function updateCamera(dt) {
  const worldW = G.level.w * TILE, worldH = G.level.h * TILE;
  let tx = G.player.x - W / 2 + G.player.faceX * 34;
  let ty = G.player.y - H / 2 + G.player.faceY * 26;
  tx = worldW <= W ? (worldW - W) / 2 : clamp(tx, 0, worldW - W);
  ty = worldH <= H ? (worldH - H) / 2 : clamp(ty, 0, worldH - H);
  const k = 1 - Math.exp(-dt * 5.2);
  G.cam.x += (tx - G.cam.x) * k;
  G.cam.y += (ty - G.cam.y) * k;
}

function update(dt, t) {
  G.shake = Math.max(0, G.shake - dt * 46);
  G.flash = Math.max(0, G.flash - dt * 1.7);
  G.hurtFlash = Math.max(0, G.hurtFlash - dt * 1.5);
  G.lockHintCd = Math.max(0, G.lockHintCd - dt);
  if (G.state === 'pause') return;
  updateParticles(dt, t);
  sound.updateAmbient(dt, G.levelIndex, G.state === 'play' || G.state === 'intro' || G.state === 'title');
  if (G.state === 'intro') {
    G.bannerT += dt;
    updateCamera(dt);
    if (G.bannerT >= 1.7) { G.state = 'play'; setStatus(objectiveText(G)); }
    return;
  }
  if (G.state !== 'play') { updateCamera(dt); return; }
  G.runTime += dt;
  G.levelTime += dt;
  movePlayer(dt);
  updateWisps(dt);
  if (G.state === 'play') checkPickups();
  updateCamera(dt);
}

// ---------- actions & input ----------

function doAction(id) {
  sound.ensure();
  sound.click();
  if (id === 'start' || id === 'again') newRun(shot ? G.seed : (Date.now() % 900000) + 17);
  else if (id === 'next') {
    G.hearts = Math.min(3, G.hearts + 1);
    loadLevel(G.levelIndex + 1);
    G.state = 'intro';
    G.bannerT = 0;
    setStatus(`Depth ${G.levelIndex + 1}, ${G.level.name}. ${objectiveText(G)}`);
  } else if (id === 'retry') {
    G.score = G.snapshot.score;
    G.shardsTotal = G.snapshot.shardsTotal;
    G.runTime += 30;
    G.hearts = 3;
    loadLevel(G.levelIndex, { snapshot: false });
    G.state = 'intro';
    G.bannerT = 0;
  } else if (id === 'resume') G.state = 'play';
  else if (id === 'restart') newRun((Date.now() % 900000) + 17);
}

function restartDepth() {
  if (!['play', 'pause', 'dead'].includes(G.state)) return;
  G.score = G.snapshot.score;
  G.shardsTotal = G.snapshot.shardsTotal;
  G.hearts = 3;
  loadLevel(G.levelIndex, { snapshot: false });
  G.state = 'intro';
  G.bannerT = 0;
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
};

window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) { keysDown.add(KEYMAP[e.code]); e.preventDefault(); }
  if (e.repeat) return;
  sound.ensure();
  if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    dashQueued = true;
    e.preventDefault();
  } else if (e.code === 'KeyM') {
    G.muted = sound.toggleMute();
    setStatus(G.muted ? 'Sound off.' : 'Sound on.');
  } else if (e.code === 'KeyP' || e.code === 'Escape') {
    if (G.state === 'play') G.state = 'pause';
    else if (G.state === 'pause') G.state = 'play';
  } else if (e.code === 'KeyR') {
    restartDepth();
  } else if (e.code === 'Enter') {
    const btn = uiButtons(G, W, H)[0];
    if (btn) doAction(btn.id);
    else if (G.state === 'intro') { G.state = 'play'; }
  }
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) keysDown.delete(KEYMAP[e.code]);
});
window.addEventListener('blur', () => {
  keysDown.clear();
  G.padHeld.clear();
  steer = null;
  if (G.state === 'play') G.state = 'pause';
});

const pointerPad = new Map();
canvas.addEventListener('pointerdown', (e) => {
  sound.ensure();
  canvas.setPointerCapture(e.pointerId);
  const x = e.clientX, y = e.clientY;
  for (const b of uiButtons(G, W, H)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { doAction(b.id); return; }
  }
  if (G.state === 'intro') { G.state = 'play'; return; }
  if (G.state !== 'play') return;
  for (const b of dpadButtons(W, H)) {
    if (Math.hypot(x - b.x, y - b.y) <= b.r + 6) {
      if (b.id === 'dash') dashQueued = true;
      else { G.padHeld.add(b.id); pointerPad.set(e.pointerId, b.id); }
      return;
    }
  }
  steer = { x, y };
});
canvas.addEventListener('pointermove', (e) => {
  const x = e.clientX, y = e.clientY;
  G.hoverId = null;
  for (const b of uiButtons(G, W, H)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) G.hoverId = b.id;
  }
  canvas.style.cursor = G.hoverId ? 'pointer' : 'default';
  if (steer) steer = { x, y };
});
function endPointer(e) {
  const pad = pointerPad.get(e.pointerId);
  if (pad) { G.padHeld.delete(pad); pointerPad.delete(e.pointerId); }
  if (steer && e.type === 'pointerup') steer = null;
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

// ---------- screenshot staging (?shot=start|play|gate|win&seed=N) ----------
// Deterministic, attractive states rendered by the game's own code, so the
// entry screenshots are real frames of real gameplay situations.

function revealAlong(path, upto) {
  const saveX = G.player.x, saveY = G.player.y;
  for (let i = 0; i <= upto && i < path.length; i += 2) {
    const c = tileCenter(path[i][0], path[i][1]);
    G.player.x = c.x; G.player.y = c.y;
    reveal();
  }
  G.player.x = saveX; G.player.y = saveY;
  reveal();
}

function revealDetour(tx, ty) {
  const path = bfsPath(G.level.grid, G.level.w, G.level.h, G.level.start.x, G.level.start.y, tx, ty);
  revealAlong(path, path.length - 1);
}

function stageParticles(rng, n, colors, spread) {
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x: G.cam.x + rng() * W,
      y: G.cam.y + rng() * H * spread,
      vx: 0, vy: 0, life: 5, maxLife: 5,
      size: 1.6 + rng() * 2.8,
      color: colors[Math.floor(rng() * colors.length)],
      grav: 0, alpha: 0.55 + rng() * 0.45,
    });
  }
}

function placeOnSolution(frac) {
  const path = G.level.solution;
  const idx = clamp(Math.round(path.length * frac), 1, path.length - 2);
  const c = tileCenter(path[idx][0], path[idx][1]);
  G.player.x = c.x; G.player.y = c.y;
  const next = tileCenter(path[idx + 1][0], path[idx + 1][1]);
  const len = Math.hypot(next.x - c.x, next.y - c.y) || 1;
  G.player.faceX = (next.x - c.x) / len;
  G.player.faceY = (next.y - c.y) / len;
  G.player.moving = true;
  G.player.walkPhase = 2.1;
  G.player.tileX = path[idx][0];
  G.player.tileY = path[idx][1];
  return idx;
}

function stageShot(name) {
  G.frozen = true;
  const rng = mulberry32(shotSeed * 7919 + 13);
  if (name === 'start') {
    loadLevel(0);
    G.state = 'title';
    G.bestTime = 372.4;
    revealAlong(G.level.solution, 16);
    // frame the entrance corridors behind the title
    G.cam.x = (G.level.w * TILE - W) / 2;
    G.cam.y = (G.level.h * TILE - H) / 2;
    stageParticles(rng, 70, ['#b7f0c9', '#fde68a', '#ffffff'], 1);
  } else if (name === 'play') {
    G.score = 1750; G.steps = 342; G.runTime = 187.4; G.hearts = 3;
    G.shardsTotal = 11;
    loadLevel(1);
    G.state = 'play';
    G.levelTime = 64.2;
    const idx = placeOnSolution(0.56);
    revealAlong(G.level.solution, idx);
    G.level.keys[0].taken = true;
    G.keysHeld = 1;
    revealDetour(G.level.keys[0].x, G.level.keys[0].y);
    reveal();
    let marked = 0;
    for (const shard of G.level.shards) {
      if (marked >= 5) break;
      shard.taken = true; marked++;
    }
    G.shardsGot = 5;
    // one wisp drifting into view ahead of the lantern
    const path = G.level.solution;
    const ahead = path[Math.min(path.length - 2, idx + 6)];
    const wc = tileCenter(ahead[0], ahead[1]);
    G.wisps[0].x = wc.x; G.wisps[0].y = wc.y;
    G.wisps[0].faceX = -G.player.faceX; G.wisps[0].faceY = -G.player.faceY;
    snapCamera();
    stageParticles(rng, 46, ['#d8b4fe', '#fde68a', '#ffffff'], 1);
  } else if (name === 'gate') {
    G.score = 2980; G.steps = 611; G.runTime = 342.8; G.hearts = 2;
    G.shardsTotal = 21;
    loadLevel(2);
    G.state = 'play';
    G.levelTime = 96.3;
    const path = G.level.solution;
    const idx = placeOnSolution(1 - 5 / path.length);
    revealAlong(path, path.length - 1);
    for (const key of G.level.keys) { key.taken = true; revealDetour(key.x, key.y); }
    G.keysHeld = G.level.keys.length;
    G.gateOpen = true;
    reveal();
    let marked = 0;
    for (const shard of G.level.shards) {
      if (marked >= 7) break;
      shard.taken = true; marked++;
    }
    G.shardsGot = 7;
    const behind = path[Math.max(1, idx - 7)];
    const bc = tileCenter(behind[0], behind[1]);
    G.wisps[0].x = bc.x; G.wisps[0].y = bc.y;
    G.wisps[0].faceX = G.player.faceX; G.wisps[0].faceY = G.player.faceY;
    snapCamera();
    const e = tileCenter(G.level.exit.x, G.level.exit.y);
    G.cam.x = clamp((G.player.x + e.x) / 2 - W / 2, 0, Math.max(0, G.level.w * TILE - W));
    G.cam.y = clamp((G.player.y + e.y) / 2 - H / 2 + 40, 0, Math.max(0, G.level.h * TILE - H));
    stageParticles(rng, 60, ['#fdba74', '#fde68a', '#ffffff'], 1);
  } else if (name === 'win') {
    G.score = 6420; G.steps = 1048; G.runTime = 486.7; G.hearts = 2;
    G.shardsTotal = 41;
    loadLevel(4);
    G.state = 'win';
    G.levelTime = 132.5;
    const e = tileCenter(G.level.exit.x, G.level.exit.y);
    G.player.x = e.x; G.player.y = e.y + 30;
    G.player.faceX = 0; G.player.faceY = -1;
    revealAlong(G.level.solution, G.level.solution.length - 1);
    for (const key of G.level.keys) { key.taken = true; revealDetour(key.x, key.y); }
    G.keysHeld = G.level.keys.length;
    G.gateOpen = true;
    G.shardsGot = 12;
    G.winStars = 3;
    G.newBest = true;
    G.bestTime = G.runTime;
    snapCamera();
    stageParticles(rng, 150, ['#fde68a', '#67e8f9', '#f9a8d4', '#ffffff'], 0.92);
  }
  setStatus(`Lumen Hollow — ${name} screenshot state.`);
}

// ---------- boot & loop ----------

if (shot) {
  stageShot(shot);
} else {
  loadLevel(0);
  G.state = 'title';
  revealAlong(G.level.solution, 14);
  setStatus('Lumen Hollow. Press Enter or click Begin the descent.');
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = G.frozen ? 2.35 : now / 1000;
  if (!G.frozen) update(dt, t);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(ctx, G, W, H, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
