// render.js — the night-market stage, fighters, projectiles, sparks and
// screen shake. The stage is dark and dim so the fighters pop; the floor
// is bright enough to read footing; nothing bright sits at eye level.
// All stage decoration is seeded, so a staged shot renders identically.

import { CANVAS_W, CANVAS_H, GROUND_Y, STAGE_LEFT, STAGE_RIGHT, PALETTE } from './config.js';
import { drawFighter } from './sprites.js';
import { drawParticles } from './particles.js';
import { mulberry32 } from './rng.js';

// Seeded lantern/roof layout, computed once per load.
const stageRng = mulberry32(20261129);
const LANTERNS = [];
for (let i = 0; i < 9; i++) {
  LANTERNS.push({ x: 60 + stageRng() * (CANVAS_W - 120), y: 90 + stageRng() * 130, r: 12 + stageRng() * 10, sway: stageRng() * 6.28 });
}
const STARS = [];
for (let i = 0; i < 40; i++) {
  STARS.push({ x: stageRng() * CANVAS_W, y: stageRng() * 220, r: 0.8 + stageRng() * 1.4 });
}

export function drawStage(ctx, game, t) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, GROUND_Y + 4);
  // Stars + moon.
  ctx.fillStyle = '#e8e0ff';
  for (const s of STARS) {
    ctx.globalAlpha = 0.5 + Math.sin(t * 0.05 + s.x) * 0.3;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath();
  ctx.arc(1050, 90, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.skyTop;
  ctx.beginPath();
  ctx.arc(1064, 82, 30, 0, Math.PI * 2);
  ctx.fill();
  // Distant rooftops (dark, low contrast).
  ctx.fillStyle = '#241d45';
  const roofs = [[0, 300, 220, 120], [200, 340, 260, 90], [700, 320, 240, 110], [940, 300, 340, 130]];
  for (const [x, y, w, h] of roofs) {
    ctx.fillRect(x, GROUND_Y - h - 60, w, h + 60);
    ctx.beginPath();
    ctx.moveTo(x - 12, GROUND_Y - h - 60);
    ctx.lineTo(x + w / 2, GROUND_Y - h - 96);
    ctx.lineTo(x + w + 12, GROUND_Y - h - 60);
    ctx.closePath();
    ctx.fill();
  }
  // Lanterns: warm, swaying gently, two depths.
  for (const l of LANTERNS) {
    const sway = Math.sin(t * 0.03 + l.sway) * 6;
    const depth = l.y > 160 ? 1 : 0.6;
    ctx.globalAlpha = 0.25 + depth * 0.5;
    ctx.fillStyle = PALETTE.lanternGlow;
    ctx.beginPath();
    ctx.arc(l.x + sway, l.y, l.r + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.ellipse(l.x + sway, l.y, l.r * 0.7, l.r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a2a1a';
    ctx.fillRect(l.x + sway - l.r * 0.7, l.y - l.r - 3, l.r * 1.4, 4);
    ctx.fillRect(l.x + sway - l.r * 0.7, l.y + l.r - 1, l.r * 1.4, 4);
  }
  // Stalls: Sari's wok cart (left) and Besi's forge (right), dark wood.
  ctx.fillStyle = PALETTE.stallWood;
  ctx.fillRect(28, GROUND_Y - 118, 120, 118);
  ctx.fillStyle = PALETTE.stallAwning;
  ctx.fillRect(16, GROUND_Y - 150, 144, 34);
  ctx.fillStyle = '#c8a060';
  ctx.fillRect(48, GROUND_Y - 96, 80, 8);
  ctx.fillStyle = PALETTE.stallWood;
  ctx.fillRect(1130, GROUND_Y - 128, 122, 128);
  ctx.fillStyle = PALETTE.stallAwning;
  ctx.fillRect(1118, GROUND_Y - 160, 146, 34);
  // Forge glow.
  ctx.fillStyle = '#ff7a1e';
  ctx.globalAlpha = 0.55 + Math.sin(t * 0.09) * 0.15;
  ctx.beginPath();
  ctx.arc(1191, GROUND_Y - 40, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Floor: warm stone, brighter than the background so footing reads.
  ctx.fillStyle = PALETTE.floor;
  ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  ctx.fillStyle = PALETTE.floorLine;
  for (let x = 0; x < CANVAS_W; x += 80) ctx.fillRect(x, GROUND_Y, 2, CANVAS_H - GROUND_Y);
  ctx.fillRect(0, GROUND_Y + 44, CANVAS_W, 2);
  // Lane markers.
  ctx.strokeStyle = 'rgba(245,233,200,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(STAGE_LEFT, GROUND_Y + 8);
  ctx.lineTo(STAGE_LEFT, GROUND_Y + 110);
  ctx.moveTo(STAGE_RIGHT, GROUND_Y + 8);
  ctx.lineTo(STAGE_RIGHT, GROUND_Y + 110);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(245,233,200,0.5)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LAPAK EMAS', CANVAS_W / 2, GROUND_Y + 104);
}

// Projectiles: Sari's chili (spinning red ball) and Besi's hook chain.
export function drawProjectiles(ctx, game) {
  for (const p of game.projectiles) {
    if (p.kind === 'chili') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.fillStyle = '#d43a2f';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f8f3f';
      ctx.fillRect(-2, -16, 4, 8);
      ctx.fillStyle = '#f5e9c8';
      ctx.fillRect(-5, -3, 3, 3);
      ctx.restore();
    } else if (p.kind === 'hook') {
      // Chain from Besi's hand to the hook head.
      ctx.strokeStyle = '#b0b0c0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.fromX, p.fromY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.fillStyle = '#8a8a9a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a8a9a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x + 6, p.y + 4, 7, -0.6, 1.8);
      ctx.stroke();
    }
  }
}

// Floating combat text: COUNTER!, BLOCK, damage numbers, DIZZY!.
export function drawFloaters(ctx, game) {
  ctx.textAlign = 'center';
  for (const fl of game.floaters) {
    const age = 1 - fl.frames / fl.maxFrames;
    ctx.globalAlpha = Math.max(0, 1 - age);
    ctx.font = `bold ${fl.size || 26}px system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1a1a1a';
    ctx.strokeText(fl.text, fl.x, fl.y - age * 30);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y - age * 30);
  }
  ctx.globalAlpha = 1;
}

// Dizzy stars circling above a stunned fighter's head.
export function drawDizzyStars(ctx, f, t) {
  if (f.state !== 'dizzy') return;
  const h = f.def.height;
  const cx = f.x;
  const cy = GROUND_Y - h - f.y - 40;
  ctx.fillStyle = '#ffd94a';
  for (let i = 0; i < 3; i++) {
    const a = t * 0.18 + (i * Math.PI * 2) / 3;
    const x = cx + Math.cos(a) * 26;
    const y = cy + Math.sin(a) * 8;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }
}

// Range-measurement overlay (shot 2): a ruler line between the fighters
// with the move's range and the current distance printed on it.
export function drawRangeOverlay(ctx, game) {
  const ov = game.shotOverlay;
  if (!ov || ov.type !== 'range') return;
  const [a, b] = game.fighters;
  const y = 470;
  ctx.strokeStyle = '#7ec8ff';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(a.x, y);
  ctx.lineTo(b.x, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#7ec8ff';
  ctx.beginPath();
  ctx.moveTo(a.x, y - 6);
  ctx.lineTo(a.x, y + 6);
  ctx.moveTo(b.x, y - 6);
  ctx.lineTo(b.x, y + 6);
  ctx.stroke();
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7ec8ff';
  ctx.fillText(`DIST ${ov.dist}px`, (a.x + b.x) / 2, y - 12);
  ctx.fillStyle = '#ffd94a';
  ctx.fillText('RANGE 260px', b.x - 90, y + 34);
}

// Full fight frame: stage, projectiles, fighters, particles, floaters.
export function drawFightFrame(ctx, game, t) {
  ctx.save();
  // Screen shake: small seeded offset while shaking.
  if (game.shake > 0) {
    const s = game.shake;
    const ox = (game.rng() - 0.5) * s * 2;
    const oy = (game.rng() - 0.5) * s * 2;
    ctx.translate(ox, oy);
  }
  // K.O. zoom pulse: the frame breathes once during the freeze.
  if (game.koFreeze > 0) {
    const pulse = 1 + 0.03 * Math.sin((30 - game.koFreeze) * 0.3);
    ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
    ctx.scale(pulse, pulse);
    ctx.translate(-CANVAS_W / 2, -CANVAS_H / 2);
  }
  drawStage(ctx, game, t);
  drawProjectiles(ctx, game);
  for (const f of game.fighters) drawFighter(ctx, f, t);
  for (const f of game.fighters) drawDizzyStars(ctx, f, t);
  drawParticles(ctx, game);
  drawFloaters(ctx, game);
  drawRangeOverlay(ctx, game);
  ctx.restore();
  // White flash on K.O. burst, capped so it never washes the frame out.
  if (game.flashFrames > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.3, game.flashFrames * 0.12).toFixed(3)})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }
}
