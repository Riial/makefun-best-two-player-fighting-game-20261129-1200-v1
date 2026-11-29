// sprites.js — procedural fighter art, drawn fresh every frame from state.
// Sari: tall + thin, vertical lines (chef hat, ladle). Besi: short + wide,
// horizontal lines (broad shoulders, hammer). Silhouettes stay readable
// even as pure black shapes. Squash & stretch + 2-frame anticipation sell
// the weight; bandana and apron flutter with a 2-frame lag.

import { GROUND_Y } from './config.js';

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function rr(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// Pose parameters from state: lean (radians, + = forward), arm reach,
// crouch amount, and whether the body is lying down.
export function poseForState(f) {
  const p = { lean: 0, reach: 0, crouch: 0, lying: false, armUp: 0, windup: 0 };
  const sf = f.stateFrame;
  switch (f.state) {
    case 'walk': p.lean = 0.08; break;
    case 'crouch': p.crouch = 1; break;
    case 'jump': p.lean = 0.1; break;
    case 'blockstun': p.lean = -0.22; break;
    case 'hitstun': p.lean = -0.18; break;
    case 'dizzy': p.lean = Math.sin(sf * 0.25) * 0.12; break;
    case 'down': case 'ko': p.lying = true; break;
    case 'win': p.armUp = 1; p.lean = -0.06; break;
    case 'attack': {
      if (!f.move) break;
      const m = f.move;
      const mf = f.moveFrame;
      if (mf <= m.startup) {
        // Anticipation: 2-frame wind-up, body pulls back before the blow.
        p.windup = 1;
        p.lean = -0.14;
      } else if (mf <= m.startup + m.active) {
        p.reach = 1;
        p.lean = 0.22;
      } else {
        p.reach = 0.45;
        p.lean = 0.1;
      }
      break;
    }
    default: break;
  }
  return p;
}

// Draw Sari, the wok chef. Origin at the feet, +x is the facing direction.
export function drawSari(ctx, f, t) {
  const c = f.palette;
  const pose = poseForState(f);
  const H = f.def.height;
  const bob = f.state === 'idle' ? Math.sin(t * 0.08) * 2 : 0;
  const walkSwing = f.state === 'walk' ? Math.sin(t * 0.5) * 14 : 0;
  ctx.save();
  ctx.translate(f.x, GROUND_Y - f.y);
  ctx.scale(f.facing * f.squash, 1 / Math.sqrt(f.squash));
  ctx.rotate(pose.lean);
  if (pose.lying) {
    // Lying flat: rotate the whole body onto the floor.
    ctx.rotate(Math.PI / 2 * 0.94);
    ctx.translate(0, -H * 0.32);
  }
  const crouchDrop = pose.crouch ? 34 : 0;
  ctx.translate(0, crouchDrop + bob);
  // Legs (dark pants).
  const legSpread = f.state === 'walk' ? walkSwing : 8;
  limb(ctx, -6, -72, -14 - legSpread * 0.4, 0, 11, c.pants);
  limb(ctx, 6, -72, 14 + legSpread * 0.4, 0, 11, c.pants);
  // Coat: tall white body, slightly tapered.
  rr(ctx, -22, -138, 44, 72, 10, c.coat);
  // Apron front with red stripes.
  rr(ctx, -16, -128, 32, 56, 6, '#ffffff');
  ctx.fillStyle = c.bandana;
  ctx.fillRect(-16, -112, 32, 4);
  ctx.fillRect(-16, -98, 32, 4);
  // Head + tall chef hat.
  circle(ctx, 0, -152, 15, c.skin);
  rr(ctx, -13, -188, 26, 34, 6, '#f8f4ea');
  circle(ctx, -9, -190, 9, '#f8f4ea');
  circle(ctx, 9, -190, 9, '#f8f4ea');
  circle(ctx, 0, -194, 10, '#f8f4ea');
  // Red bandana band + fluttering tails (2-frame lag).
  ctx.fillStyle = c.bandana;
  ctx.fillRect(-15, -160, 30, 7);
  const flutter = Math.sin(t * 0.3) * 4;
  limb(ctx, -14, -156, -26, -146 + flutter, 5, c.bandana);
  limb(ctx, -14, -156, -24, -140 + flutter, 5, c.bandana);
  // Eyes (angry when attacking, X when KO).
  ctx.fillStyle = '#1a1a1a';
  if (f.state === 'ko' || f.state === 'down') {
    limb(ctx, -8, -156, -2, -150, 2, '#1a1a1a');
    limb(ctx, -2, -156, -8, -150, 2, '#1a1a1a');
    limb(ctx, 4, -156, 10, -150, 2, '#1a1a1a');
    limb(ctx, 10, -156, 4, -150, 2, '#1a1a1a');
  } else {
    circle(ctx, -6, -153, 2, '#1a1a1a');
    circle(ctx, 6, -153, 2, '#1a1a1a');
  }
  // Arms. Front arm holds the ladle; back arm holds the wok.
  const reach = pose.reach * 34;
  const wind = pose.windup ? -16 : 0;
  if (pose.armUp) {
    limb(ctx, 10, -128, 34, -172, 9, c.coat);
    circle(ctx, 38, -178, 12, c.wok); // wok raised in victory
  } else if (f.state === 'blockstun' || (f.blocking && f.state !== 'attack')) {
    // Guard: both arms crossed in front.
    limb(ctx, 8, -128, 26, -104, 9, c.coat);
    limb(ctx, -8, -128, 22, -118, 9, c.coat);
  } else {
    limb(ctx, 10, -128, 26 + reach + wind, -118 - reach * 0.25, 9, c.coat);
    // Ladle: handle + bowl.
    limb(ctx, 26 + reach + wind, -118 - reach * 0.25, 44 + reach + wind, -112 - reach * 0.25, 4, c.ladle);
    circle(ctx, 48 + reach + wind, -110 - reach * 0.25, 6, c.ladle);
    // Back arm + wok at the hip.
    limb(ctx, -10, -128, -24, -100, 9, c.coat);
    circle(ctx, -28, -96, 11, c.wok);
  }
  ctx.restore();
}

// Draw Besi, the scrap smith. Origin at the feet, +x is the facing direction.
export function drawBesi(ctx, f, t) {
  const c = f.palette;
  const pose = poseForState(f);
  const H = f.def.height;
  const bob = f.state === 'idle' ? Math.sin(t * 0.06 + 2) * 1.5 : 0;
  const walkSwing = f.state === 'walk' ? Math.sin(t * 0.4) * 10 : 0;
  ctx.save();
  ctx.translate(f.x, GROUND_Y - f.y);
  ctx.scale(f.facing * f.squash, 1 / Math.sqrt(f.squash));
  ctx.rotate(pose.lean);
  if (pose.lying) {
    ctx.rotate(Math.PI / 2 * 0.94);
    ctx.translate(0, -H * 0.3);
  }
  const crouchDrop = pose.crouch ? 26 : 0;
  ctx.translate(0, crouchDrop + bob);
  // Legs: short, thick.
  limb(ctx, -14, -58, -22 - walkSwing * 0.4, 0, 14, c.pants);
  limb(ctx, 14, -58, 22 + walkSwing * 0.4, 0, 14, c.pants);
  // Broad shoulders + dark coat.
  rr(ctx, -34, -112, 68, 58, 12, c.coat);
  circle(ctx, -30, -106, 12, c.coat);
  circle(ctx, 30, -106, 12, c.coat);
  // Leather apron.
  rr(ctx, -24, -104, 48, 48, 6, c.apron);
  ctx.fillStyle = c.accent;
  ctx.fillRect(-24, -88, 48, 3);
  // Shoulder ember: a tiny glow that pulses.
  const glow = 3 + Math.sin(t * 0.12) * 1.5;
  circle(ctx, -30, -112, glow, '#ff7a1e');
  circle(ctx, 30, -112, glow, '#ff7a1e');
  // Head + orange bandana.
  circle(ctx, 0, -126, 16, c.skin);
  ctx.fillStyle = c.accent;
  ctx.fillRect(-16, -136, 32, 8);
  const flutter = Math.sin(t * 0.3 + 1) * 3;
  limb(ctx, -15, -132, -26, -124 + flutter, 5, c.accent);
  // Beard.
  rr(ctx, -10, -118, 20, 12, 5, '#3a2a1a');
  // Eyes.
  ctx.fillStyle = '#1a1a1a';
  if (f.state === 'ko' || f.state === 'down') {
    limb(ctx, -9, -130, -3, -124, 2, '#1a1a1a');
    limb(ctx, -3, -130, -9, -124, 2, '#1a1a1a');
    limb(ctx, 3, -130, 9, -124, 2, '#1a1a1a');
    limb(ctx, 9, -130, 3, -124, 2, '#1a1a1a');
  } else {
    circle(ctx, -6, -128, 2.2, '#1a1a1a');
    circle(ctx, 6, -128, 2.2, '#1a1a1a');
  }
  // Arms. Front arm holds the hammer; back arm holds the tongs.
  const reach = pose.reach * 30;
  const wind = pose.windup ? -18 : 0;
  if (pose.armUp) {
    limb(ctx, 18, -104, 40, -150, 11, c.coat);
    limb(ctx, 40, -150, 52, -166, 5, c.hammer);
    rr(ctx, 42, -178, 22, 16, 4, c.hammer);
  } else if (f.state === 'blockstun' || (f.blocking && f.state !== 'attack')) {
    limb(ctx, 16, -104, 34, -84, 11, c.coat);
    limb(ctx, -16, -104, 30, -96, 11, c.coat);
  } else {
    // Hammer arm: heavy swing reaches far forward on active frames.
    const hammerX = 30 + reach + wind;
    limb(ctx, 16, -104, hammerX, -96 - reach * 0.5, 11, c.coat);
    limb(ctx, hammerX, -96 - reach * 0.5, hammerX + 16, -112 - reach * 0.5, 5, c.hammer);
    rr(ctx, hammerX + 8, -128 - reach * 0.5, 26, 18, 4, c.hammer);
    // Tongs arm at the hip.
    limb(ctx, -16, -104, -30, -82, 11, c.coat);
    limb(ctx, -30, -82, -42, -76, 4, c.tongs);
    limb(ctx, -30, -82, -40, -68, 4, c.tongs);
  }
  ctx.restore();
}

// Dispatch by fighter id.
export function drawFighter(ctx, f, t) {
  if (f.def.id === 'sari') drawSari(ctx, f, t);
  else drawBesi(ctx, f, t);
  if (f.flash > 0) {
    // Hit flash: a light tint + bright outline over the body, so the
    // fighter stays visible through the flash instead of turning into a
    // white box.
    ctx.save();
    ctx.globalAlpha = Math.min(0.22, f.flash * 0.05);
    ctx.fillStyle = '#ffffff';
    const h = f.def.height;
    ctx.fillRect(f.x - f.def.width / 2 - 4, GROUND_Y - h - f.y - 30, f.def.width + 8, h + 30);
    ctx.globalAlpha = Math.min(0.7, f.flash * 0.18);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(f.x - f.def.width / 2 - 4, GROUND_Y - h - f.y - 30, f.def.width + 8, h + 30);
    ctx.restore();
  }
}
