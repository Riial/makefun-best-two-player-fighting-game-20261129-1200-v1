// combat.js — hit resolution: damage, chip, stun, meter, counter-hit,
// juggle scaling, throws, projectiles, dizzy, K.O. Every number here is
// the same data the select screen prints, so the match-up stays honest.

import { CHIP_MIN_HP, HITSTOP, SHAKE, STUN_MAX, SUPER_COST, DIZZY_FRAMES } from './config.js';
import { boxesOverlap, hurtbox, distanceBetween } from './physics.js';
import { moveHitbox } from './moves.js';

// Is the defender holding away from the attacker (blocking)? Block only
// works on the ground, facing the attacker, outside hitstun/dizzy/down.
// An overhead move (Forge Slam) beats a crouching block: the defender
// must block standing.
export function isBlocking(def, att, move) {
  if (!def.onGround) return false;
  if (def.state === 'hitstun' || def.state === 'blockstun' || def.state === 'dizzy'
    || def.state === 'down' || def.state === 'ko' || def.state === 'attack') return false;
  if (!def.blocking) return false;
  if (move && move.overhead && def.crouching) return false;
  // def.blocking is set by input.js only while the player holds the
  // direction away from the attacker, so it already encodes "hold back".
  return true;
}

// Resolve one strike landing on the defender. Returns a report the
// renderer and HUD use for sparks, floaters and hitstop.
export function resolveHit(att, def, move, game) {
  const report = { kind: move.kind, damage: 0, blocked: false, counter: false, ko: false, dizzy: false };
  // Counter-hit: the defender was still in startup when the blow landed.
  const counter = def.state === 'attack' && def.move && def.moveFrame <= def.move.startup;
  const airborne = !def.onGround;
  let dmg = move.dmg;
  if (counter) dmg = Math.round(dmg * 1.25);
  if (airborne) dmg = Math.round(dmg * 0.8 * Math.pow(0.9, def.airHits));

  if (isBlocking(def, att, move) && move.kind !== 'throw') {
    // Blocked: chip damage, blockstun, pushback, blue spark. Chip never kills.
    const chip = move.kind === 'super' ? 4 : 1;
    const guardBreak = move.guardBreak === true;
    const finalChip = guardBreak ? move.guardBreakChip : chip;
    def.hp = Math.max(CHIP_MIN_HP, def.hp - finalChip);
    def.state = 'blockstun';
    def.stateFrame = 0;
    def.blockstunFrames = move.kind === 'heavy' ? 12 : 8;
    def.vx = (att.x < def.x ? 1 : -1) * (move.kind === 'heavy' ? 5 : 3);
    report.blocked = true;
    report.damage = finalChip;
    buildMeter(att, move.meter + 2);
    buildMeter(def, 3);
    if (guardBreak) {
      def.stun += move.guardBreakStun;
      report.guardBreak = true;
    }
    game.shake = Math.max(game.shake, SHAKE.block);
    return report;
  }

  // Clean hit.
  def.hp = Math.max(0, def.hp - dmg);
  def.state = 'hitstun';
  def.stateFrame = 0;
  def.hitstunFrames = move.kind === 'jab' ? 10 : move.kind === 'heavy' ? 16 : move.kind === 'super' ? 22 : 12;
  def.vx = (att.x < def.x ? 1 : -1) * move.kb * 0.12;
  def.vy = move.launcherOnCounter && counter ? -11 : 0;
  if (def.vy !== 0) def.onGround = false;
  if (move.groundBounce && def.onGround) def.vy = -7;
  def.squash = 0.94;
  def.flash = 4;
  report.damage = dmg;
  report.counter = counter;
  if (counter) {
    att.stats.counters += 1;
    game.floaters.push({ x: def.x, y: 260, text: 'COUNTER!', color: '#ffd94a', frames: 40 });
  }
  // Combo counting: hits within 45 frames of each other chain.
  att.combo = att.comboTimer > 0 ? att.combo + 1 : 1;
  att.comboTimer = 45;
  att.stats.bestCombo = Math.max(att.stats.bestCombo, att.combo);
  att.stats.damageDealt += dmg;
  att.stats.hitsLanded += 1;
  if (airborne) def.airHits += 1;
  buildMeter(att, move.meter);
  buildMeter(def, 2);
  def.stun += move.stun;
  if (def.stun >= STUN_MAX) {
    def.stun = 0;
    def.state = 'dizzy';
    def.stateFrame = 0;
    report.dizzy = true;
    game.floaters.push({ x: def.x, y: 240, text: 'DIZZY!', color: '#c9a0ff', frames: 50 });
  }
  // Hitstop scales with the blow; counter-hits freeze two frames longer.
  const base = HITSTOP[move.kind] ?? 4;
  game.hitstop = Math.max(game.hitstop, base + (counter ? HITSTOP.counterBonus : 0));
  game.shake = Math.max(game.shake, SHAKE[move.kind] ?? 3);
  if (def.hp <= 0) {
    report.ko = true;
    checkKO(def, game);
  }
  return report;
}

// Build super meter, capped at 100.
export function buildMeter(f, amount) {
  f.meter = Math.min(100, f.meter + amount);
}

// Stun decays 1 point per second while the fighter is not being hit.
export function decayStun(f) {
  if (f.state !== 'hitstun' && f.state !== 'dizzy' && f.stun > 0 && f.stateFrame % 60 === 0) {
    f.stun = Math.max(0, f.stun - 1);
  }
}

// Throw resolution: unblockable, but techable inside the tech window.
export function resolveThrow(att, def, move, game) {
  const report = { kind: 'throw', damage: 0, teched: false, ko: false };
  if (def.throwTechWindow > 0) {
    // Tech: both fighters step back, no damage.
    report.teched = true;
    att.vx = (att.x < def.x ? -1 : 1) * 4;
    def.vx = (att.x < def.x ? 1 : -1) * 4;
    att.state = 'idle';
    att.stateFrame = 0;
    att.move = null;
    game.floaters.push({ x: (att.x + def.x) / 2, y: 300, text: 'THROW TECH!', color: '#7ec8ff', frames: 36 });
    return report;
  }
  def.hp = Math.max(0, def.hp - move.dmg);
  def.state = 'down';
  def.stateFrame = 0;
  def.downFrames = 50;
  if (move.sideSwitch) {
    // Swap sides across the midpoint: the thrower steps through.
    const mid = (att.x + def.x) / 2;
    const attWasLeft = att.x < def.x;
    att.x = mid + (attWasLeft ? 55 : -55);
    def.x = mid + (attWasLeft ? -55 : 55);
  }
  att.stats.throwsLanded += 1;
  att.stats.damageDealt += move.dmg;
  buildMeter(att, move.meter);
  game.hitstop = Math.max(game.hitstop, HITSTOP.throw);
  game.shake = Math.max(game.shake, SHAKE.heavy);
  if (def.hp <= 0) {
    report.ko = true;
    checkKO(def, game);
  }
  report.damage = move.dmg;
  return report;
}

// A projectile hitting a fighter. Projectiles are blocked like strikes
// and do not launch; the hook chain pulls instead of knocking back.
export function resolveProjectileHit(proj, def, game) {
  const move = proj.move;
  const att = proj.owner;
  if (proj.kind === 'hook') {
    // Hook Shot: on hit, drag the defender 120px toward Besi.
    const dir = att.x < def.x ? -1 : 1;
    def.x += dir * move.pull;
    def.vx = dir * 6;
    def.hp = Math.max(0, def.hp - move.dmg);
    def.state = 'hitstun';
    def.stateFrame = 0;
    def.hitstunFrames = 14;
    buildMeter(att, move.meter);
    game.floaters.push({ x: def.x, y: 300, text: 'PULLED IN!', color: '#ff9d3c', frames: 36 });
    if (def.hp <= 0) checkKO(def, game);
    return { kind: 'hook', damage: move.dmg, ko: def.hp <= 0 };
  }
  return resolveHit(att, def, move, game);
}

// K.O.: the loser goes down, the round freezes for the slow-mo beat.
// roundWinner is the winner's SIDE index (0/1), matching the timeout path.
export function checkKO(def, game) {
  def.hp = 0;
  def.state = 'ko';
  def.stateFrame = 0;
  def.koFrames = 30;
  game.koFreeze = 30;
  game.shake = Math.max(game.shake, SHAKE.ko);
  game.roundWinner = def.side === 0 ? 1 : 0;
}

// Test the live strike hitbox against the defender's hurtbox this tick.
export function testStrike(att, def, game) {
  if (!att.move || att.moveHasHit) return null;
  if (att.move.kind === 'ranged' || att.move.kind === 'throw') return null;
  const phase = att.moveFrame > att.move.startup
    && att.moveFrame <= att.move.startup + att.move.active;
  if (!phase) return null;
  const hb = moveHitbox(att, att.move);
  if (!hb) return null;
  if (!boxesOverlap(hb, hurtbox(def))) return null;
  // The defender may be invulnerable (super dash-through frames).
  if (def.invulnFrames > 0) return null;
  att.moveHasHit = true;
  return resolveHit(att, def, att.move, game);
}

// Super meter is spent at startMove; this helper only checks readiness.
export function superReady(f) {
  return f.meter >= SUPER_COST;
}

export function distanceOk(a, b, range) {
  return distanceBetween(a, b) <= range;
}
