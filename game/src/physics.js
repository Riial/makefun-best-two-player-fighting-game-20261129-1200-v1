// physics.js — positions, gravity, stage bounds, fighter pushback.
// Fixed 1/60s steps. Fighters can never pass through each other or leave
// the night-market lane; knockback decays back to a standstill.

import { GRAVITY, GROUND_Y, STAGE_LEFT, STAGE_RIGHT } from './config.js';

// Advance one fighter's position for a tick: velocity, gravity, floor.
export function stepPhysics(f) {
  if (!f.onGround) {
    f.vy += GRAVITY;
    f.y += f.vy;
    if (f.y >= 0) {
      f.y = 0;
      f.vy = 0;
      f.onGround = true;
      f.airHits = 0;
    }
  }
  // Knockback / walk velocity decays toward zero on the ground.
  if (f.onGround) {
    f.x += f.vx;
    f.vx *= 0.82;
    if (Math.abs(f.vx) < 0.15) f.vx = 0;
  } else {
    f.x += f.vx;
  }
  clampToStage(f);
}

// Keep a fighter inside the market lane.
export function clampToStage(f) {
  const half = f.def.width / 2;
  if (f.x < STAGE_LEFT + half) f.x = STAGE_LEFT + half;
  if (f.x > STAGE_RIGHT - half) f.x = STAGE_RIGHT - half;
}

// Fighters are solid: push them apart when their bodies overlap so they
// never stand inside each other. Returns the separation applied.
export function applyPushback(a, b) {
  const overlap = (a.def.width + b.def.width) / 2 - Math.abs(a.x - b.x);
  if (overlap <= 0 || !a.onGround || !b.onGround) return 0;
  const push = overlap / 2;
  const dir = a.x < b.x ? -1 : 1;
  a.x += dir * push;
  b.x -= dir * push;
  clampToStage(a);
  clampToStage(b);
  return overlap;
}

// Face each other: a fighter's facing follows the opponent's side.
export function faceOpponent(f, opp) {
  if (f.state === 'attack' || f.state === 'hitstun' || f.state === 'blockstun') return;
  f.facing = opp.x > f.x ? 1 : -1;
}

// Body hurtbox in world coordinates (feet at f.y above ground).
export function hurtbox(f) {
  const h = f.crouching ? f.def.crouchHeight : f.def.height;
  return {
    x: f.x - f.def.width / 2,
    y: GROUND_Y - h - f.y,
    w: f.def.width,
    h,
  };
}

// Axis-aligned box overlap test.
export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Distance between the two fighters' centres, in pixels.
export function distanceBetween(a, b) {
  return Math.abs(a.x - b.x);
}
