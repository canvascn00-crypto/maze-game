// Lumen Hollow — all drawing. Canvas 2D, vector art only: stone walls with
// bevelled tops, a lantern light that punches through darkness, torch pools,
// a swirling gate, and a fog-of-war minimap that fills in as you explore.

import { TILE, tileHash } from './maze.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const GOLD = '#f5c451';
const INK = '#e8ecf6';
const DIM = '#a7b0c6';

export function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx, x, y, w, h, alpha = 0.8) {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = `rgba(9, 13, 26, ${alpha})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  rr(ctx, x + 3, y + 3, w - 6, h - 6, 11);
  ctx.stroke();
}

function label(ctx, text, x, y, { size = 11, color = DIM, align = 'left', spacing = 2, weight = 700 } = {}) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${SANS}`;
  try { ctx.letterSpacing = `${spacing}px`; } catch { /* older engines */ }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function text(ctx, str, x, y, { size = 16, color = INK, align = 'left', font = SANS, weight = 600, spacing = 0 } = {}) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  try { ctx.letterSpacing = `${spacing}px`; } catch { /* older engines */ }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

// ---------- icons ----------

export function drawHeart(ctx, x, y, s, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 16, s / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -6, -11, 0, -6);
  ctx.bezierCurveTo(6, -11, 9, -3, 0, 5);
  if (filled) {
    const g = ctx.createLinearGradient(0, -10, 0, 6);
    g.addColorStop(0, '#fb7185'); g.addColorStop(1, '#e11d48');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(244,63,94,0.8)'; ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-3.4, -5.4, 2.1, 1.3, -0.6, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(120,130,155,0.25)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,170,195,0.5)';
    ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.restore();
}

export function drawKeyIcon(ctx, x, y, s, filled, angle = -0.6) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s / 20, s / 20);
  const col = filled ? GOLD : 'rgba(150,160,185,0.45)';
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  if (filled) { ctx.shadowColor = 'rgba(245,196,81,0.9)'; ctx.shadowBlur = 9; }
  ctx.beginPath(); ctx.arc(-6, 0, 4.6, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-1.6, 0); ctx.lineTo(10, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6.5, 0); ctx.lineTo(6.5, 4.6); ctx.moveTo(10, 0); ctx.lineTo(10, 5.6); ctx.stroke();
  ctx.restore();
}

export function drawShardIcon(ctx, x, y, s, t = 0) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 2.4 + x) * 1.6);
  ctx.scale(s / 18, s / 18);
  ctx.shadowColor = 'rgba(103,232,249,0.95)';
  ctx.shadowBlur = 10;
  const g = ctx.createLinearGradient(0, -10, 0, 10);
  g.addColorStop(0, '#ecfeff'); g.addColorStop(0.45, '#67e8f9'); g.addColorStop(1, '#0891b2');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(5.5, -2); ctx.lineTo(3, 10); ctx.lineTo(-3, 10); ctx.lineTo(-5.5, -2);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 10); ctx.moveTo(-5.5, -2); ctx.lineTo(5.5, -2); ctx.stroke();
  ctx.restore();
}

function drawStar(ctx, x, y, r, color, filled = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (filled) { ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 12; ctx.fill(); }
  else { ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); }
  ctx.restore();
}

// ---------- world ----------

function drawFloorTile(ctx, level, tx, ty, t) {
  const th = level.theme;
  const x = tx * TILE, y = ty * TILE;
  ctx.fillStyle = (tx + ty) % 2 === 0 ? th.floorA : th.floorB;
  ctx.fillRect(x, y, TILE, TILE);
  const h1 = tileHash(tx, ty, 1), h2 = tileHash(tx, ty, 2), h3 = tileHash(tx, ty, 3);
  // worn stone speckles and the odd crack
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(x + 6 + h1 * 32, y + 8 + h2 * 30, 3, 2);
  ctx.fillRect(x + 10 + h2 * 26, y + 12 + h3 * 24, 2, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x + 8 + h3 * 28, y + 26 + h1 * 12, 4, 2);
  if (h2 > 0.86) {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 34);
    ctx.lineTo(x + 18 + h1 * 8, y + 24);
    ctx.lineTo(x + 30, y + 30 + h3 * 6);
    ctx.stroke();
  }
  if (h3 > 0.93) { // a faint glowing inlay diamond in the flagstones
    ctx.save();
    ctx.translate(x + TILE / 2, y + TILE / 2);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = th.accent;
    ctx.globalAlpha = 0.16 + 0.08 * Math.sin(t * 2 + tx * 3 + ty);
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
  // shadow cast by a wall to the north — sells the depth
  if (ty > 0 && level.grid[(ty - 1) * level.w + tx] === 1) {
    const g = ctx.createLinearGradient(0, y, 0, y + 16);
    g.addColorStop(0, 'rgba(0,0,0,0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, TILE, 16);
  }
}

function drawWallTile(ctx, level, tx, ty, t) {
  const th = level.theme;
  const { grid, w, h } = level;
  const x = tx * TILE, y = ty * TILE;
  const openBelow = ty + 1 < h && grid[(ty + 1) * w + tx] === 0;
  const openAbove = ty > 0 && grid[(ty - 1) * w + tx] === 0;
  const openLeft = tx > 0 && grid[ty * w + tx - 1] === 0;
  const openRight = tx + 1 < w && grid[ty * w + tx + 1] === 0;

  ctx.fillStyle = th.wallFace;
  ctx.fillRect(x, y, TILE, TILE);
  // bevelled top face
  const topH = openBelow ? 15 : 10;
  const g = ctx.createLinearGradient(0, y, 0, y + topH + 8);
  g.addColorStop(0, th.wallTop);
  g.addColorStop(1, th.wallFace);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, TILE, topH + 6);
  if (openAbove) { ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x, y, TILE, 2.5); }
  // stone courses on the face
  const h1 = tileHash(tx, ty, 11), h2 = tileHash(tx, ty, 12);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 3, y + topH + 12 + h1 * 4);
  ctx.lineTo(x + TILE - 3, y + topH + 12 + h2 * 4);
  ctx.stroke();
  const seamX = x + 12 + h2 * 22;
  ctx.beginPath(); ctx.moveTo(seamX, y + topH + 3); ctx.lineTo(seamX + (h1 - 0.5) * 5, y + TILE - 4); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(x + 5 + h1 * 30, y + topH + 5, 5, 3);
  // lit edges where the wall meets open floor
  ctx.fillStyle = th.wallEdge;
  if (openBelow) { ctx.globalAlpha = 0.85; ctx.fillRect(x, y + TILE - 3, TILE, 3); ctx.globalAlpha = 1; }
  if (openLeft) { ctx.globalAlpha = 0.4; ctx.fillRect(x, y, 2.5, TILE); ctx.globalAlpha = 1; }
  if (openRight) { ctx.globalAlpha = 0.4; ctx.fillRect(x + TILE - 2.5, y, 2.5, TILE); ctx.globalAlpha = 1; }
  // rare carved rune that catches the light
  if (tileHash(tx, ty, 21) > 0.94 && openBelow) {
    ctx.save();
    ctx.translate(x + TILE / 2, y + TILE - 13);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = th.accent;
    ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 2.6 + tx + ty * 2);
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-4.5, -4.5, 9, 9);
    ctx.restore();
  }
}

function drawTorch(ctx, torch, t) {
  const x = torch.x * TILE + TILE / 2;
  const y = torch.y * TILE + TILE - 4;
  const flick = Math.sin(t * 11 + torch.phase) * 1.6 + Math.sin(t * 23 + torch.phase * 2) * 0.9;
  ctx.save();
  ctx.strokeStyle = '#5b3a1e';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.lineTo(x, y - 6); ctx.stroke();
  ctx.fillStyle = '#2b2f3a';
  ctx.fillRect(x - 4.5, y - 10, 9, 6);
  const flame = ctx.createRadialGradient(x, y - 16, 1, x, y - 16, 15);
  flame.addColorStop(0, '#fff7d6');
  flame.addColorStop(0.4, '#fbbf24');
  flame.addColorStop(1, 'rgba(234,88,12,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 8);
  ctx.quadraticCurveTo(x - 5, y - 22 - flick, x + flick * 0.7, y - 30 - flick);
  ctx.quadraticCurveTo(x + 5, y - 22 - flick, x + 6, y - 8);
  ctx.quadraticCurveTo(x, y - 4, x - 6, y - 8);
  ctx.fill();
  ctx.restore();
}

function drawPortal(ctx, G, t) {
  const { level } = G;
  const cx = level.exit.x * TILE + TILE / 2;
  const cy = level.exit.y * TILE + TILE / 2;
  const open = G.gateOpen;
  ctx.save();
  ctx.translate(cx, cy);
  // stone arch
  ctx.fillStyle = level.theme.wallTop;
  ctx.fillRect(-24, -26, 10, 52);
  ctx.fillRect(14, -26, 10, 52);
  ctx.fillRect(-27, -34, 54, 12);
  ctx.fillStyle = level.theme.wallEdge;
  ctx.globalAlpha = 0.8;
  ctx.fillRect(-27, -34, 54, 3);
  ctx.fillRect(-24, 22, 10, 4);
  ctx.fillRect(14, 22, 10, 4);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-24, -22, 3, 48);
  ctx.fillRect(21, -22, 3, 48);
  // the swirling doorway
  const swirl = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  if (open) {
    swirl.addColorStop(0, '#fffbe6');
    swirl.addColorStop(0.35, '#fde68a');
    swirl.addColorStop(0.7, '#f59e0b');
    swirl.addColorStop(1, 'rgba(120,53,15,0.9)');
  } else {
    swirl.addColorStop(0, '#475569');
    swirl.addColorStop(0.6, '#1e293b');
    swirl.addColorStop(1, '#0b1120');
  }
  ctx.fillStyle = swirl;
  ctx.beginPath();
  ctx.moveTo(-14, 26);
  ctx.lineTo(-14, -8);
  ctx.quadraticCurveTo(-14, -24, 0, -24);
  ctx.quadraticCurveTo(14, -24, 14, -8);
  ctx.lineTo(14, 26);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = open ? 'rgba(255,255,255,0.75)' : 'rgba(148,163,184,0.35)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) {
    const r = 7 + i * 7;
    const a0 = t * (open ? 2.2 : 0.5) * (i % 2 ? -1 : 1) + i * 2.1;
    ctx.beginPath();
    ctx.arc(0, 2, r, a0, a0 + Math.PI * 1.25);
    ctx.stroke();
  }
  ctx.restore();
  if (!open) {
    // iron bars and a padlock that counts the missing keys
    ctx.fillStyle = '#334155';
    for (const bx of [-9, -3, 3, 9]) ctx.fillRect(bx - 1.6, -20, 3.2, 46);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-15, -2, 30, 5);
    ctx.save();
    ctx.translate(0, 8);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(0, -5, 6, Math.PI, 0); ctx.stroke();
    const lg = ctx.createLinearGradient(0, -6, 0, 12);
    lg.addColorStop(0, '#fde68a'); lg.addColorStop(1, '#d97706');
    ctx.fillStyle = lg;
    rr(ctx, -8, -5, 16, 15, 3); ctx.fill();
    ctx.fillStyle = '#451a03';
    ctx.beginPath(); ctx.arc(0, 1.5, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-1.3, 1.5, 2.6, 5);
    ctx.restore();
  }
  ctx.restore();
  // floating marker so the way out is always worth finding
  const bob = Math.sin(t * 2.2) * 3;
  ctx.save();
  ctx.shadowColor = open ? 'rgba(253,224,71,0.95)' : 'rgba(245,196,81,0.7)';
  ctx.shadowBlur = 14;
  label(ctx, open ? 'EXIT — OPEN' : 'EXIT', cx, cy - 52 + bob, { size: 14, color: open ? '#fef08a' : GOLD, align: 'center', spacing: 3 });
  ctx.restore();
  drawStar(ctx, cx, cy - 70 + bob, 7, GOLD);
}

function drawPlayer(ctx, G, t) {
  const p = G.player;
  const bob = Math.abs(Math.sin(p.walkPhase)) * (p.moving ? 3.2 : 0.8);
  const blink = p.invuln > 0 && Math.floor(t * 14) % 2 === 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (blink) ctx.globalAlpha = 0.35;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(0, 17, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, -bob);
  const sway = Math.sin(p.walkPhase) * (p.moving ? 0.09 : 0.03);
  ctx.rotate(sway);
  // cloak
  const cloak = ctx.createLinearGradient(0, -22, 0, 20);
  cloak.addColorStop(0, '#f0764a');
  cloak.addColorStop(0.55, '#d94f2b');
  cloak.addColorStop(1, '#9c2b12');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.bezierCurveTo(13, -22, 16, -6, 15, 8);
  ctx.quadraticCurveTo(14, 18, 8, 18);
  ctx.quadraticCurveTo(4, 14, 0, 18);
  ctx.quadraticCurveTo(-4, 14, -8, 18);
  ctx.quadraticCurveTo(-14, 18, -15, 8);
  ctx.bezierCurveTo(-16, -6, -13, -22, 0, -24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,160,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-13, -4); ctx.quadraticCurveTo(-14, 8, -9, 16); ctx.stroke();
  // hood opening and face
  ctx.fillStyle = '#7c2410';
  ctx.beginPath(); ctx.ellipse(0, -13, 9.5, 10, 0, 0, Math.PI * 2); ctx.fill();
  const face = ctx.createRadialGradient(-2, -16, 1, 0, -13, 9);
  face.addColorStop(0, '#fff3d6'); face.addColorStop(1, '#f2c184');
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.ellipse(0, -13, 7.6, 8.2, 0, 0, Math.PI * 2); ctx.fill();
  const lookX = p.faceX * 2.2, lookY = p.faceY * 1.6;
  ctx.fillStyle = '#33231a';
  ctx.beginPath(); ctx.ellipse(-3 + lookX, -13.5 + lookY, 1.5, 2.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(3 + lookX, -13.5 + lookY, 1.5, 2.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(244,114,182,0.5)';
  ctx.beginPath(); ctx.ellipse(-5.2, -9.6, 2, 1.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(5.2, -9.6, 2, 1.3, 0, 0, Math.PI * 2); ctx.fill();
  // scarf
  ctx.fillStyle = '#f5c451';
  rr(ctx, -8, -5.5, 16, 5, 2.5); ctx.fill();
  ctx.fillStyle = '#d9a62e';
  ctx.beginPath();
  ctx.moveTo(5, -1); ctx.lineTo(11 + Math.sin(t * 6) * 2, 8); ctx.lineTo(6, 9); ctx.lineTo(2, 0);
  ctx.closePath(); ctx.fill();
  // lantern arm, swinging as you walk
  const swing = Math.sin(p.walkPhase * 0.9) * (p.moving ? 0.35 : 0.08);
  const handX = 14 + Math.sin(swing) * 7;
  const handY = 2 + Math.cos(swing) * 3;
  ctx.strokeStyle = '#b23c1c';
  ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(9, -2); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.save();
  ctx.translate(handX, handY + 9);
  ctx.rotate(swing * 0.7);
  ctx.strokeStyle = '#3f3a30'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, -4); ctx.stroke();
  const lampGlow = ctx.createRadialGradient(0, 2, 1, 0, 2, 13);
  lampGlow.addColorStop(0, '#fffbe6');
  lampGlow.addColorStop(0.45, '#fcd34d');
  lampGlow.addColorStop(1, 'rgba(245,158,11,0.15)');
  ctx.fillStyle = lampGlow;
  rr(ctx, -6, -4, 12, 14, 3); ctx.fill();
  ctx.strokeStyle = '#292524'; ctx.lineWidth = 2;
  rr(ctx, -6, -4, 12, 14, 3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6, 3); ctx.lineTo(6, 3); ctx.stroke();
  ctx.fillStyle = '#292524';
  ctx.fillRect(-4, -7, 8, 3);
  ctx.restore();
  ctx.restore();
}

function drawWisp(ctx, wisp, t) {
  const flick = Math.sin(t * 9 + wisp.phase) * 2;
  ctx.save();
  ctx.translate(wisp.x, wisp.y + Math.sin(t * 3.1 + wisp.phase) * 3);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(0, 18, 12, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(-3, -8, 2, 0, 0, 24);
  body.addColorStop(0, '#f5f3ff');
  body.addColorStop(0.35, '#c4b5fd');
  body.addColorStop(0.75, '#7c3aed');
  body.addColorStop(1, 'rgba(76,29,149,0.55)');
  ctx.fillStyle = body;
  ctx.shadowColor = 'rgba(167,139,250,0.9)';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(0, -22 - flick);
  ctx.bezierCurveTo(13, -14, 15, 2, 11, 12);
  ctx.quadraticCurveTo(7, 7, 4, 15 + flick);
  ctx.quadraticCurveTo(1, 8, -3, 16 - flick);
  ctx.quadraticCurveTo(-7, 8, -11, 12);
  ctx.bezierCurveTo(-15, 2, -13, -14, 0, -22 - flick);
  ctx.fill();
  ctx.shadowBlur = 0;
  // hungry eyes, always watching the lantern
  const ex = wisp.faceX * 2.4, ey = wisp.faceY * 1.8;
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath(); ctx.ellipse(-4.6 + ex, -6 + ey, 2.2, 3.2, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(4.6 + ex, -6 + ey, 2.2, 3.2, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath(); ctx.arc(-4.6 + ex, -6.6 + ey, 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4.6 + ex, -6.6 + ey, 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(ex, 3.4 + ey, 3.6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  ctx.restore();
}

// ---------- scene assembly ----------

let lightCanvas = null;

function drawWorld(ctx, G, W, H, t) {
  const { level, cam } = G;
  // backdrop beyond the maze walls
  const bg = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, Math.max(W, H) * 0.75);
  bg.addColorStop(0, '#101827');
  bg.addColorStop(1, '#05080f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // rough cavern stone beyond the maze walls
  ctx.save();
  ctx.strokeStyle = 'rgba(120,140,180,0.07)';
  ctx.lineWidth = 2;
  const offX = -((cam.x % 92) + 92) % 92, offY = -((cam.y % 92) + 92) % 92;
  for (let x = offX; x < W; x += 92) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = offY; y < H; y += 92) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();

  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.strokeStyle = 'rgba(245,196,81,0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(-2, -2, level.w * TILE + 4, level.h * TILE + 4);
  const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
  const x1 = Math.min(level.w - 1, Math.ceil((cam.x + W) / TILE) + 1);
  const y1 = Math.min(level.h - 1, Math.ceil((cam.y + H) / TILE) + 1);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (level.grid[ty * level.w + tx] === 0) drawFloorTile(ctx, level, tx, ty, t);
  }
  // entrance rug marks where each depth begins
  ctx.save();
  ctx.translate(level.start.x * TILE + TILE / 2, level.start.y * TILE + TILE / 2);
  ctx.strokeStyle = 'rgba(245,196,81,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  for (const shard of level.shards) {
    if (!shard.taken) drawShardIcon(ctx, shard.x * TILE + TILE / 2, shard.y * TILE + TILE / 2, 30, t + shard.x);
  }
  for (const key of level.keys) {
    if (key.taken) continue;
    const kx = key.x * TILE + TILE / 2, ky = key.y * TILE + TILE / 2 + Math.sin(t * 2.6 + key.x) * 3;
    ctx.save();
    ctx.strokeStyle = 'rgba(245,196,81,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(kx, ky, 17 + Math.sin(t * 3.4) * 2.5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    drawKeyIcon(ctx, kx, ky, 34, true, -0.6 + Math.sin(t * 2) * 0.14);
    label(ctx, 'EMBER KEY', kx, ky + 30, { size: 9.5, color: GOLD, align: 'center', spacing: 2 });
  }
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (level.grid[ty * level.w + tx] === 1) drawWallTile(ctx, level, tx, ty, t);
  }
  drawPortal(ctx, G, t);
  for (const torch of level.torches) {
    if (torch.x >= x0 && torch.x <= x1 && torch.y >= y0 && torch.y <= y1) drawTorch(ctx, torch, t);
  }
  // dash after-images
  for (const ghost of G.ghosts) {
    ctx.save();
    ctx.globalAlpha = ghost.life * 0.4;
    ctx.fillStyle = '#fda4af';
    ctx.beginPath(); ctx.ellipse(ghost.x, ghost.y - 4, 13, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const wisp of G.wisps) drawWisp(ctx, wisp, t);
  drawPlayer(ctx, G, t);
  ctx.restore();
}

function drawLighting(ctx, G, W, H, t) {
  if (!lightCanvas) lightCanvas = document.createElement('canvas');
  if (lightCanvas.width !== W || lightCanvas.height !== H) { lightCanvas.width = W; lightCanvas.height = H; }
  const lc = lightCanvas.getContext('2d');
  const darkness = G.state === 'title' ? 0.42 : G.state === 'win' ? 0.5 : 0.6;
  lc.globalCompositeOperation = 'source-over';
  lc.clearRect(0, 0, W, H);
  lc.fillStyle = `rgba(4, 7, 18, ${darkness})`;
  lc.fillRect(0, 0, W, H);
  lc.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, strength = 1) => {
    const sx = x - G.cam.x, sy = y - G.cam.y;
    if (sx < -r || sy < -r || sx > W + r || sy > H + r) return;
    const g = lc.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.72})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath(); lc.arc(sx, sy, r, 0, Math.PI * 2); lc.fill();
  };
  const flick = Math.sin(t * 9.3) * 7 + Math.sin(t * 23.7) * 4;
  hole(G.player.x, G.player.y - 6, 315 + flick, 1);
  for (const torch of G.level.torches) {
    hole(torch.x * TILE + TILE / 2, torch.y * TILE + TILE - 18, 128 + Math.sin(t * 11 + torch.phase) * 9, 0.92);
  }
  const ex = G.level.exit.x * TILE + TILE / 2, ey = G.level.exit.y * TILE + TILE / 2;
  hole(ex, ey, G.gateOpen ? 215 : 140, 0.95);
  for (const key of G.level.keys) if (!key.taken) hole(key.x * TILE + TILE / 2, key.y * TILE + TILE / 2, 82, 0.9);
  for (const shard of G.level.shards) if (!shard.taken) hole(shard.x * TILE + TILE / 2, shard.y * TILE + TILE / 2, 54, 0.85);
  for (const wisp of G.wisps) hole(wisp.x, wisp.y, 86, 0.8);
  ctx.drawImage(lightCanvas, 0, 0);

  // warm lantern halo + gate beacon, drawn over the darkness
  ctx.save();
  ctx.translate(-G.cam.x, -G.cam.y);
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(G.player.x, G.player.y - 6, 8, G.player.x, G.player.y - 6, 190);
  halo.addColorStop(0, 'rgba(255, 214, 130, 0.34)');
  halo.addColorStop(0.5, 'rgba(245, 170, 60, 0.13)');
  halo.addColorStop(1, 'rgba(245, 170, 60, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(G.player.x, G.player.y - 6, 190, 0, Math.PI * 2); ctx.fill();
  const beamH = 230;
  const beam = ctx.createLinearGradient(0, ey - beamH, 0, ey);
  const beamAlpha = G.gateOpen ? 0.4 : 0.17;
  beam.addColorStop(0, 'rgba(253,224,71,0)');
  beam.addColorStop(1, `rgba(253,224,71,${beamAlpha})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(ex - 9, ey - 20);
  ctx.lineTo(ex - 26, ey - beamH);
  ctx.lineTo(ex + 26, ey - beamH);
  ctx.lineTo(ex + 9, ey - 20);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, G) {
  ctx.save();
  ctx.translate(-G.cam.x, -G.cam.y);
  ctx.globalCompositeOperation = 'lighter';
  for (const p of G.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a * (p.alpha ?? 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(-G.cam.x, -G.cam.y);
  for (const f of G.floaters) {
    const a = Math.min(1, f.life / 0.5);
    ctx.globalAlpha = a;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 6;
    text(ctx, f.str, f.x, f.y, { size: 17, color: f.color, align: 'center', weight: 800 });
  }
  ctx.restore();
}

// ---------- minimap: the map that fills in as you explore ----------

function drawMinimap(ctx, G, W, t) {
  const pw = 224, ph = 196;
  const px = W - pw - 16, py = 16;
  panel(ctx, px, py, pw, ph, 0.84);
  label(ctx, 'MAP', px + 16, py + 19, { size: 12, color: GOLD, spacing: 3 });
  const pct = Math.round((G.exploredFloor / G.level.totalFloor) * 100);
  text(ctx, `${pct}% explored`, px + pw - 14, py + 19, { size: 12.5, color: DIM, align: 'right', weight: 600 });
  const mapX = px + 14, mapY = py + 34, mapW = pw - 28, mapH = ph - 62;
  rr(ctx, mapX, mapY, mapW, mapH, 8);
  ctx.fillStyle = 'rgba(3,6,14,0.92)';
  ctx.fill();
  ctx.save();
  rr(ctx, mapX, mapY, mapW, mapH, 8);
  ctx.clip();
  const { level } = G;
  const cell = Math.min(mapW / level.w, mapH / level.h);
  const ox = mapX + (mapW - cell * level.w) / 2;
  const oy = mapY + (mapH - cell * level.h) / 2;
  for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) {
    const i = y * level.w + x;
    if (!G.explored[i]) continue;
    if (level.grid[i] === 0) {
      ctx.fillStyle = level.theme.wallEdge;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    } else {
      ctx.fillStyle = 'rgba(100,116,150,0.4)';
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  ctx.globalAlpha = 1;
  // keys you have seen but not yet taken
  for (const key of level.keys) {
    if (key.taken || !G.explored[key.y * level.w + key.x]) continue;
    ctx.fillStyle = GOLD;
    ctx.shadowColor = GOLD; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.arc(ox + (key.x + 0.5) * cell, oy + (key.y + 0.5) * cell, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  // the gate's star is always marked — its light is known, the path is not
  const gx = ox + (level.exit.x + 0.5) * cell;
  const gy = oy + (level.exit.y + 0.5) * cell;
  drawStar(ctx, gx, gy, 6.5 + Math.sin(t * 3.2) * 1.1, G.gateOpen ? '#fef08a' : GOLD);
  // you
  const mx = ox + (G.player.x / TILE) * cell;
  const my = oy + (G.player.y / TILE) * cell;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(mx, my, 5.5 + Math.sin(t * 4) * 1.2, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#fff'; ctx.shadowBlur = 7;
  ctx.beginPath(); ctx.arc(mx, my, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
  rr(ctx, mapX, mapY, mapW, mapH, 8);
  ctx.strokeStyle = 'rgba(245,196,81,0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
  label(ctx, '★ GATE', px + 16, py + ph - 14, { size: 10, color: GOLD, spacing: 1.5 });
  label(ctx, '● YOU', px + 86, py + ph - 14, { size: 10, color: INK, spacing: 1.5 });
  label(ctx, '● KEY SEEN', px + 140, py + ph - 14, { size: 10, color: DIM, spacing: 1.5 });
}

// ---------- HUD ----------

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

export function objectiveText(G) {
  const need = G.level.keys.length;
  if (G.gateOpen) return 'The Gilded Gate is open — reach the EXIT star!';
  const left = need - G.keysHeld;
  return left === 1
    ? 'Find the last ember key to open the Gilded Gate.'
    : `Find ${left} ember keys to open the Gilded Gate.`;
}

function drawHUD(ctx, G, W, H, t) {
  // left: depth, objective, hearts / keys / shards
  panel(ctx, 16, 16, 318, 122);
  label(ctx, `DEPTH ${ROMAN[G.levelIndex]} OF V`, 34, 38, { size: 11, color: GOLD, spacing: 3 });
  text(ctx, G.level.name, 34, 62, { size: 22, font: SERIF, weight: 700, color: '#fff7e0' });
  text(ctx, objectiveText(G), 34, 88, { size: 13.5, color: G.gateOpen ? '#fef08a' : DIM, weight: 600 });
  for (let i = 0; i < 3; i++) drawHeart(ctx, 44 + i * 30, 117, 21, i < G.hearts);
  const need = G.level.keys.length;
  for (let i = 0; i < need; i++) drawKeyIcon(ctx, 150 + i * 30, 117, 24, i < G.keysHeld);
  label(ctx, 'KEYS', 150 + need * 30 + 2, 117, { size: 10, spacing: 2 });
  drawShardIcon(ctx, 262, 117, 20, t);
  text(ctx, `${G.shardsGot}/${G.level.shards.length}`, 278, 117, { size: 14, weight: 700 });

  // centre: the timed, counted run
  const cw = 408, cx = (W - cw) / 2;
  panel(ctx, cx, 16, cw, 74);
  const cols = [
    ['TIME', fmtTime(G.runTime), '#fff7e0'],
    ['STEPS', String(G.steps), INK],
    ['SCORE', String(G.score), GOLD],
  ];
  cols.forEach(([name, value, color], i) => {
    const x = cx + cw * (i / 3) + cw / 6;
    label(ctx, name, x, 36, { size: 10.5, align: 'center', spacing: 3 });
    text(ctx, value, x, 64, { size: 27, align: 'center', font: MONO, weight: 700, color });
    if (i > 0) {
      ctx.strokeStyle = 'rgba(245,196,81,0.22)';
      ctx.beginPath(); ctx.moveTo(cx + (cw * i) / 3, 28); ctx.lineTo(cx + (cw * i) / 3, 78); ctx.stroke();
    }
  });
  if (G.state === 'play' && G.levelTime > 0) {
    label(ctx, `DEPTH TIME ${fmtTime(G.levelTime)}`, W / 2, 106, { size: 10.5, align: 'center', spacing: 2.5, color: 'rgba(199,208,230,0.85)' });
  }

  drawMinimap(ctx, G, W, t);

  // bottom hint pill + dash meter
  const hint = 'WASD / arrows move   ·   hold mouse to steer   ·   SPACE dash   ·   P pause   ·   R restart   ·   M sound';
  ctx.font = `600 12.5px ${SANS}`;
  const hw = ctx.measureText(hint).width + 36;
  panel(ctx, (W - hw) / 2, H - 44, hw, 30, 0.62);
  text(ctx, hint, W / 2, H - 28.5, { size: 12.5, color: DIM, align: 'center', weight: 600 });
  const dashReady = G.player.dashCd <= 0;
  label(ctx, dashReady ? 'DASH READY' : 'DASH', W / 2 - 16, H - 60, { size: 10, color: dashReady ? '#fda4af' : DIM, spacing: 2, align: 'right' });
  rr(ctx, W / 2 - 6, H - 65, 92, 8, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  const frac = dashReady ? 1 : 1 - G.player.dashCd / G.player.dashCdMax;
  if (frac > 0) {
    rr(ctx, W / 2 - 6, H - 65, 92 * frac, 8, 4);
    ctx.fillStyle = dashReady ? '#fb7185' : '#9f6b76'; ctx.fill();
  }
  if (G.muted) label(ctx, 'SOUND OFF (M)', W - 16, H - 28, { size: 10.5, align: 'right', color: DIM, spacing: 2 });
}

// On-screen pad for mouse / touch steering.
export function dpadButtons(W, H) {
  const r = 27, cx = 94, cy = H - 112, gap = 60;
  return [
    { id: 'up', x: cx, y: cy - gap, r, dx: 0, dy: -1, glyph: '▲' },
    { id: 'left', x: cx - gap, y: cy, r, dx: -1, dy: 0, glyph: '◀' },
    { id: 'right', x: cx + gap, y: cy, r, dx: 1, dy: 0, glyph: '▶' },
    { id: 'down', x: cx, y: cy + gap, r, dx: 0, dy: 1, glyph: '▼' },
    { id: 'dash', x: W - 92, y: H - 112, r: 34, dx: 0, dy: 0, glyph: 'DASH' },
  ];
}

function drawDpad(ctx, G, W, H) {
  for (const b of dpadButtons(W, H)) {
    const active = G.padHeld.has(b.id);
    ctx.save();
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = active ? 'rgba(245,196,81,0.4)' : 'rgba(10,15,28,0.45)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,196,81,0.5)';
    ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, b.glyph, b.x, b.y + 1, { size: b.id === 'dash' ? 12 : 16, color: active ? '#fff7e0' : DIM, align: 'center', weight: 800 });
    ctx.restore();
  }
}

// ---------- overlays ----------

export function uiButtons(G, W, H) {
  const bw = 280, bh = 56, bx = (W - bw) / 2;
  if (G.state === 'title') return [{ id: 'start', x: bx, y: H * 0.665, w: bw, h: bh, label: 'Begin the descent' }];
  if (G.state === 'win') return [{ id: 'again', x: bx, y: H - 212, w: bw, h: bh, label: 'Play again' }];
  if (G.state === 'clear') return [{ id: 'next', x: bx, y: H / 2 + 118, w: bw, h: bh, label: 'Descend deeper' }];
  if (G.state === 'dead') return [{ id: 'retry', x: bx, y: H / 2 + 58, w: bw, h: bh, label: 'Relight the lantern' }];
  if (G.state === 'pause') return [
    { id: 'resume', x: bx, y: H / 2 - 8, w: bw, h: bh, label: 'Resume' },
    { id: 'restart', x: bx, y: H / 2 + 62, w: bw, h: bh, label: 'Restart run' },
  ];
  return [];
}

function drawButton(ctx, b, t, hovered) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.save();
  ctx.shadowColor = `rgba(245,176,65,${hovered ? 0.85 : 0.45 + pulse * 0.25})`;
  ctx.shadowBlur = hovered ? 30 : 20;
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, hovered ? '#ffd97a' : '#f5c451');
  g.addColorStop(1, '#d97706');
  rr(ctx, b.x, b.y, b.w, b.h, 16);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,247,224,0.9)';
  ctx.lineWidth = 1.6;
  rr(ctx, b.x + 2.5, b.y + 2.5, b.w - 5, b.h - 5, 13);
  ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, { size: 20, color: '#3a2203', align: 'center', font: SERIF, weight: 700, spacing: 0.5 });
  ctx.restore();
}

function ornament(ctx, cx, y, halfW) {
  ctx.save();
  ctx.strokeStyle = 'rgba(245,196,81,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(cx - halfW, y); ctx.lineTo(cx - 16, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 16, y); ctx.lineTo(cx + halfW, y); ctx.stroke();
  ctx.translate(cx, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = GOLD;
  ctx.shadowColor = GOLD; ctx.shadowBlur = 10;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();
}

function drawTitle(ctx, G, W, H, t) {
  const veil = ctx.createLinearGradient(0, 0, 0, H);
  veil.addColorStop(0, 'rgba(4,7,16,0.55)');
  veil.addColorStop(0.45, 'rgba(4,7,16,0.28)');
  veil.addColorStop(1, 'rgba(4,7,16,0.68)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, W, H);

  label(ctx, 'A LANTERN-LIT MAZE DESCENT', W / 2, H * 0.155, { size: 14, color: '#fde9b8', align: 'center', spacing: 6 });
  ctx.save();
  ctx.shadowColor = 'rgba(245,176,65,0.55)';
  ctx.shadowBlur = 34;
  const titleGrad = ctx.createLinearGradient(0, H * 0.19, 0, H * 0.36);
  titleGrad.addColorStop(0, '#fff7e0');
  titleGrad.addColorStop(0.55, '#f5c451');
  titleGrad.addColorStop(1, '#b45309');
  ctx.font = `700 104px ${SERIF}`;
  try { ctx.letterSpacing = '10px'; } catch { /* older engines */ }
  ctx.fillStyle = titleGrad;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LUMEN HOLLOW', W / 2 + 5, H * 0.285);
  ctx.restore();
  ornament(ctx, W / 2, H * 0.395, 240);
  text(ctx, 'Five dark depths. One small lantern. Find the ember keys,', W / 2, H * 0.44, { size: 20, color: INK, align: 'center', font: SERIF, weight: 500 });
  text(ctx, 'open each Gilded Gate, and carry the light all the way down.', W / 2, H * 0.44 + 30, { size: 20, color: INK, align: 'center', font: SERIF, weight: 500 });

  const chips = ['5 depths, growing mazes', 'Ember keys & locked gates', 'Fog-of-war map', 'Timed & counted runs'];
  ctx.font = `700 13.5px ${SANS}`;
  const widths = chips.map((c) => ctx.measureText(c).width + 34);
  const total = widths.reduce((a, b) => a + b, 0) + (chips.length - 1) * 12;
  let chipX = (W - total) / 2;
  chips.forEach((chip, i) => {
    panel(ctx, chipX, H * 0.545, widths[i], 36, 0.66);
    drawStar(ctx, chipX + 18, H * 0.545 + 18, 6, GOLD);
    text(ctx, chip, chipX + 30, H * 0.545 + 18.5, { size: 13.5, color: INK, weight: 700 });
    chipX += widths[i] + 12;
  });

  for (const b of uiButtons(G, W, H)) drawButton(ctx, b, t, G.hoverId === b.id);
  label(ctx, 'WASD / ARROWS OR HOLD MOUSE TO STEER · SPACE TO DASH', W / 2, H * 0.665 + 88, { size: 12, color: DIM, align: 'center', spacing: 2.5 });
  label(ctx, 'MIND THE WISPS — THEY STEAL HEARTS AND SECONDS', W / 2, H * 0.665 + 114, { size: 12, color: 'rgba(196,181,253,0.9)', align: 'center', spacing: 2.5 });
  if (G.bestTime) {
    text(ctx, `Best clear: ${fmtTime(G.bestTime)}`, W / 2, H - 34, { size: 14, color: GOLD, align: 'center', font: MONO, weight: 700 });
  }
}

function statGrid(ctx, stats, cx, y, colW = 250, rowH = 58) {
  stats.forEach(([name, value], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = cx + (col === 0 ? -colW : 24);
    label(ctx, name, x, y + row * rowH, { size: 11, spacing: 2.5 });
    text(ctx, value, x, y + row * rowH + 26, { size: 27, font: MONO, weight: 700, color: '#fff7e0' });
  });
}

function drawWin(ctx, G, W, H, t) {
  ctx.fillStyle = 'rgba(4,7,16,0.42)';
  ctx.fillRect(0, 0, W, H);
  const pw = 700, ph = 560, px = (W - pw) / 2, py = (H - ph) / 2 - 18;
  panel(ctx, px, py, pw, ph, 0.88);
  label(ctx, 'ALL FIVE DEPTHS LIT', W / 2, py + 48, { size: 13, color: GOLD, align: 'center', spacing: 5 });
  ctx.save();
  ctx.shadowColor = 'rgba(245,176,65,0.6)';
  ctx.shadowBlur = 26;
  text(ctx, 'The Hollow, Lit', W / 2, py + 102, { size: 58, font: SERIF, weight: 700, color: '#fff7e0', align: 'center' });
  ctx.restore();
  ornament(ctx, W / 2, py + 142, 190);
  for (let i = 0; i < 3; i++) {
    const filled = i < G.winStars;
    drawStar(ctx, W / 2 + (i - 1) * 64, py + 186, i === 1 ? 27 : 22, filled ? GOLD : 'rgba(150,160,185,0.55)', filled);
  }
  statGrid(ctx, [
    ['TOTAL TIME', fmtTime(G.runTime)],
    ['TOTAL STEPS', String(G.steps)],
    ['STAR SHARDS', `${G.shardsTotal} / ${G.shardsPossible}`],
    ['FINAL SCORE', String(G.score)],
  ], W / 2, py + 248);
  if (G.newBest) {
    text(ctx, '★ New best time! ★', W / 2, py + 248 + 2 * 58 + 22, { size: 17, color: GOLD, align: 'center', weight: 800 });
  } else if (G.bestTime) {
    text(ctx, `Best clear: ${fmtTime(G.bestTime)}`, W / 2, py + 248 + 2 * 58 + 22, { size: 14.5, color: DIM, align: 'center', font: MONO, weight: 700 });
  }
  for (const b of uiButtons(G, W, H)) drawButton(ctx, b, t, G.hoverId === b.id);
  label(ctx, 'ENTER TO PLAY AGAIN', W / 2, H - 62, { size: 11.5, color: DIM, align: 'center', spacing: 2.5 });
}

function drawClear(ctx, G, W, H, t) {
  ctx.fillStyle = 'rgba(4,7,16,0.38)';
  ctx.fillRect(0, 0, W, H);
  const pw = 620, ph = 400, px = (W - pw) / 2, py = H / 2 - 216;
  panel(ctx, px, py, pw, ph, 0.88);
  label(ctx, `DEPTH ${ROMAN[G.levelIndex]} CLEARED`, W / 2, py + 44, { size: 13, color: GOLD, align: 'center', spacing: 5 });
  text(ctx, G.level.name, W / 2, py + 88, { size: 42, font: SERIF, weight: 700, color: '#fff7e0', align: 'center' });
  ornament(ctx, W / 2, py + 122, 160);
  statGrid(ctx, [
    ['DEPTH TIME', fmtTime(G.clearStats.time)],
    ['TIME BONUS', `+${G.clearStats.bonus}`],
    ['SHARDS', `${G.shardsGot} / ${G.level.shards.length}`],
    ['MAP EXPLORED', `${Math.round((G.exploredFloor / G.level.totalFloor) * 100)}%`],
  ], W / 2, py + 152, 230, 54);
  const nextName = G.nextLevelName ? `Next: Depth ${ROMAN[G.levelIndex + 1]} — ${G.nextLevelName}` : '';
  text(ctx, nextName, W / 2, py + ph - 92, { size: 16, color: DIM, align: 'center', font: SERIF, weight: 600 });
  for (const b of uiButtons(G, W, H)) drawButton(ctx, b, t, G.hoverId === b.id);
}

function drawDead(ctx, G, W, H, t) {
  ctx.fillStyle = 'rgba(6,4,14,0.55)';
  ctx.fillRect(0, 0, W, H);
  const pw = 600, ph = 320, px = (W - pw) / 2, py = H / 2 - 196;
  panel(ctx, px, py, pw, ph, 0.9);
  label(ctx, 'THE WISPS PREVAIL — FOR NOW', W / 2, py + 48, { size: 12.5, color: '#c4b5fd', align: 'center', spacing: 4 });
  text(ctx, 'Your lantern went out', W / 2, py + 98, { size: 42, font: SERIF, weight: 700, color: '#ede9fe', align: 'center' });
  text(ctx, `Depth ${ROMAN[G.levelIndex]} — ${G.level.name} · ${fmtTime(G.runTime)} · ${G.steps} steps`, W / 2, py + 146, { size: 16, color: DIM, align: 'center', weight: 600 });
  text(ctx, 'Retry this depth with a fresh lantern (+30s on the clock).', W / 2, py + 178, { size: 15.5, color: DIM, align: 'center', weight: 600 });
  for (const b of uiButtons(G, W, H)) drawButton(ctx, b, t, G.hoverId === b.id);
}

function drawPause(ctx, G, W, H, t) {
  ctx.fillStyle = 'rgba(4,7,16,0.55)';
  ctx.fillRect(0, 0, W, H);
  const pw = 460, ph = 360, px = (W - pw) / 2, py = H / 2 - 216;
  panel(ctx, px, py, pw, ph, 0.9);
  text(ctx, 'Paused', W / 2, py + 58, { size: 44, font: SERIF, weight: 700, color: '#fff7e0', align: 'center' });
  ornament(ctx, W / 2, py + 98, 130);
  text(ctx, `${fmtTime(G.runTime)} · ${G.steps} steps · score ${G.score}`, W / 2, py + 130, { size: 15.5, color: DIM, align: 'center', font: MONO, weight: 700 });
  for (const b of uiButtons(G, W, H)) drawButton(ctx, b, t, G.hoverId === b.id);
  label(ctx, 'WASD MOVE · SPACE DASH · M SOUND', W / 2, py + ph - 26, { size: 11, color: DIM, align: 'center', spacing: 2 });
}

function drawIntro(ctx, G, W, H) {
  const a = Math.min(1, G.bannerT / 0.35, Math.max(0, (1.7 - G.bannerT) / 0.45));
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(4,7,16,0.35)';
  ctx.fillRect(0, H * 0.3, W, H * 0.3);
  label(ctx, `DEPTH ${ROMAN[G.levelIndex]} OF V`, W / 2, H * 0.385, { size: 14, color: GOLD, align: 'center', spacing: 6 });
  ctx.shadowColor = 'rgba(245,176,65,0.6)';
  ctx.shadowBlur = 26;
  text(ctx, G.level.name, W / 2, H * 0.46, { size: 62, font: SERIF, weight: 700, color: '#fff7e0', align: 'center' });
  ctx.shadowBlur = 0;
  ornament(ctx, W / 2, H * 0.525, 180);
  text(ctx, objectiveText(G), W / 2, H * 0.565, { size: 18, color: INK, align: 'center', weight: 600 });
  ctx.restore();
}

// Gate-open compass: a small gold arrow orbiting the lantern toward the exit.
function drawCompass(ctx, G, t) {
  if (!G.gateOpen || G.state !== 'play') return;
  const ex = G.level.exit.x * TILE + TILE / 2 - G.cam.x;
  const ey = G.level.exit.y * TILE + TILE / 2 - G.cam.y;
  const px = G.player.x - G.cam.x, py = G.player.y - G.cam.y;
  const ang = Math.atan2(ey - py, ex - px);
  const ax = px + Math.cos(ang) * 52, ay = py + Math.sin(ang) * 52 + Math.sin(t * 4) * 2;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.fillStyle = GOLD;
  ctx.shadowColor = GOLD; ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3.5, 0); ctx.lineTo(-7, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function draw(ctx, G, W, H, t) {
  ctx.save();
  if (G.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  drawWorld(ctx, G, W, H, t);
  drawLighting(ctx, G, W, H, t);
  drawParticles(ctx, G);
  ctx.restore();

  if (G.state === 'title') { drawTitle(ctx, G, W, H, t); return; }
  if (G.state === 'play' || G.state === 'intro' || G.state === 'pause') drawHUD(ctx, G, W, H, t);
  else drawMinimap(ctx, G, W, t);
  if (G.state === 'play' || G.state === 'intro') drawDpad(ctx, G, W, H);
  drawCompass(ctx, G, t);
  if (G.state === 'intro') drawIntro(ctx, G, W, H);
  else if (G.state === 'pause') drawPause(ctx, G, W, H, t);
  else if (G.state === 'clear') drawClear(ctx, G, W, H, t);
  else if (G.state === 'dead') drawDead(ctx, G, W, H, t);
  else if (G.state === 'win') drawWin(ctx, G, W, H, t);
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255, 240, 200, ${Math.min(0.55, G.flash)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (G.hurtFlash > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.75);
    g.addColorStop(0, 'rgba(220,38,38,0)');
    g.addColorStop(1, `rgba(220,38,38,${Math.min(0.5, G.hurtFlash)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}
