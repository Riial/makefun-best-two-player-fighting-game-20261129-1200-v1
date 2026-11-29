// ai.js — CPU opponent, three difficulties. The CPU decides through the
// same intent object a human player produces, with a minimum reaction time
// (REACTION_FRAMES) — it never reads the player's input instantly. Its
// intent is telegraphed in the HUD panel, so the match-up stays readable.

import { CPU_DIFFICULTY } from './config.js';
import { distanceBetween } from './physics.js';

export function makeCpu(difficultyKey, rng) {
  const diff = CPU_DIFFICULTY[difficultyKey];
  return {
    difficulty: difficultyKey,
    reactionTimer: diff.reactionFrames,
    intent: { left: false, right: false, down: false, up: false, jab: false, heavy: false, ranged: false, super: false, throw: false, dash: 0 },
    jabSpam: 0,
    jabSpamWindow: 0,
    rng,
  };
}

// Decide this tick's intent. Called once per tick for a CPU-driven fighter.
export function cpuDecide(f, opp, game) {
  const cpu = f.cpu;
  const diff = CPU_DIFFICULTY[cpu.difficulty];
  const intent = cpu.intent;
  // Clear edge-triggered actions; held directions persist until re-decided.
  intent.jab = false;
  intent.heavy = false;
  intent.ranged = false;
  intent.super = false;
  intent.throw = false;
  intent.dash = 0;

  // Track the opponent's jab spam (MASTER reads the pattern).
  if (opp.move && opp.move.id === 'jab' && opp.moveFrame === 1) {
    cpu.jabSpam += 1;
    cpu.jabSpamWindow = 120;
  }
  if (cpu.jabSpamWindow > 0) cpu.jabSpamWindow -= 1;
  else cpu.jabSpam = 0;

  // Not our turn to decide yet: keep holding the current direction.
  if (cpu.reactionTimer > 0) {
    cpu.reactionTimer -= 1;
    return intent;
  }
  cpu.reactionTimer = diff.reactionFrames + Math.floor(cpu.rng() * 4);

  const dist = distanceBetween(f, opp);
  const oppAttacking = opp.state === 'attack' && opp.move && opp.moveFrame <= opp.move.startup + opp.move.active;
  const oppWhiffedHeavy = opp.state === 'attack' && opp.move && opp.move.id === 'heavy'
    && opp.moveFrame > opp.move.startup + opp.move.active;
  const toward = opp.x > f.x ? 1 : -1;
  const away = -toward;

  // Defend first: block when the opponent is mid-attack in range.
  if (oppAttacking && dist < 200 && cpu.rng() < diff.blockChance) {
    if (away === 1) { intent.right = true; intent.left = false; }
    else { intent.left = true; intent.right = false; }
    f.blocking = true;
    return intent;
  }
  f.blocking = false;

  // MASTER whiff-punish: a whiffed heavy is a free punish.
  if (cpu.difficulty === 'master' && oppWhiffedHeavy && dist < 140) {
    intent.heavy = true;
    return intent;
  }
  // MASTER pattern read: three jabs in a row → jump over and come down heavy.
  if (cpu.difficulty === 'master' && cpu.jabSpam >= 3 && dist < 160) {
    intent.up = true;
    intent.heavy = true;
    cpu.jabSpam = 0;
    return intent;
  }

  // Throw on wakeup when close.
  if (dist < 70 && opp.state === 'down' && opp.stateFrame > 40 && cpu.rng() < diff.aggression) {
    intent.throw = true;
    return intent;
  }

  // Super when the meter is full and the opponent is in range.
  if (f.meter >= 50 && dist < 180 && cpu.rng() < diff.aggression) {
    intent.super = true;
    return intent;
  }

  // Zoning: at long range, throw the ranged move.
  if (dist > 240 && cpu.rng() < diff.aggression * 0.8) {
    intent.ranged = true;
    return intent;
  }

  // Approach: walk toward the opponent, sometimes dashing.
  if (dist > 110) {
    if (toward === 1) { intent.right = true; intent.left = false; }
    else { intent.left = true; intent.right = false; }
    if (cpu.rng() < 0.15) intent.dash = toward;
    return intent;
  }

  // In range: mix jab and heavy, weighted by aggression.
  const roll = cpu.rng();
  if (roll < diff.aggression * 0.55) intent.jab = true;
  else if (roll < diff.aggression * 0.85) intent.heavy = true;
  else if (roll < 0.9) intent.down = true; // crouch, bait
  else intent.ranged = true;
  return intent;
}

// One-line telegraphed intent for the HUD panel.
export function cpuIntentLabel(f) {
  const diff = CPU_DIFFICULTY[f.cpu.difficulty];
  return `CPU: ${diff.label} — ${diff.intent}`;
}
