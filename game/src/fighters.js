// fighters.js — the two fighters: stats, silhouettes, palettes, move sets.
// Sari is a tall thin rushdown chef; Besi is a short wide grappler smith.
// Their toolkits are genuinely different, not reskins: speed vs range,
// projectile vs pull, dash-through super vs overhead guard-break super.

import { FRAME_DATA } from './config.js';

export const SARI = {
  id: 'sari',
  name: 'SARI',
  title: 'The Wok Chef',
  tagline: 'WOK CHEF',
  hp: 100,
  walkSpeed: 4.2,
  jumpVelocity: -15.5,
  width: 56,
  height: 150,
  hatHeight: 30,
  crouchHeight: 104,
  // Silhouette: tall + thin, vertical lines (chef hat, ladle).
  colors: { coat: '#f2ead8', bandana: '#d43a2f', accent: '#f5b81e', skin: '#e8b98a', pants: '#3a3a4a', wok: '#5a5a6a', ladle: '#c8b060' },
  stars: { spd: 5, pwr: 2, rng: 2 },
  strengths: 'FAST · WHIFF-PUNISH · PRESSURE',
  moves: FRAME_DATA.sari,
};

export const BESI = {
  id: 'besi',
  name: 'BESI',
  title: 'The Scrap Smith',
  tagline: 'SCRAP SMITH',
  hp: 120,
  walkSpeed: 3.0,
  jumpVelocity: -13.5,
  width: 90,
  height: 120,
  hatHeight: 0,
  crouchHeight: 88,
  // Silhouette: short + wide, horizontal lines (broad shoulders, hammer).
  colors: { coat: '#2e4a6b', apron: '#6b4a2f', accent: '#ff7a1e', skin: '#c98f5f', pants: '#2a2a33', hammer: '#8a8a9a', tongs: '#b0b0c0' },
  stars: { spd: 2, pwr: 5, rng: 4 },
  strengths: 'LONG RANGE · ONE BIG HIT',
  moves: FRAME_DATA.besi,
};

export const FIGHTER_DEFS = { sari: SARI, besi: BESI };

// Mirror-match palette for the second Sari: blue coat so P1 and P2 never
// blur together. Health bars stay red (left side) / blue (right side).
export const MIRROR_COLORS = {
  coat: '#3a6fd8',
  bandana: '#f5e9c8',
  accent: '#7ec8ff',
  skin: '#e8b98a',
  pants: '#2a2a4a',
  wok: '#5a5a6a',
  ladle: '#c8b060',
};

// Create a live fighter instance from a definition.
export function makeFighter(def, side, x) {
  const f = {
    def,
    side, // 0 = left (P1), 1 = right (P2)
    x,
    y: 0, // feet offset above ground; 0 = standing on the floor
    vx: 0,
    vy: 0,
    facing: side === 0 ? 1 : -1,
    hp: def.hp,
    maxHp: def.hp,
    hpLag: def.hp, // white "recent damage" bar trails the red bar
    meter: 0,
    stun: 0,
    wins: 0,
    state: 'idle',
    stateFrame: 0,
    move: null,
    moveFrame: 0,
    moveHasHit: false,
    onGround: true,
    crouching: false,
    blocking: false,
    invulnFrames: 0,
    combo: 0,
    comboTimer: 0,
    airHits: 0,
    throwTechWindow: 0,
    buffer: [], // { action, frame } — input buffer, 6 frames
    dashTimer: 0,
    dashDir: 0,
    lastTap: { dir: 0, frame: -999 },
    cpu: null, // { difficulty, reactionTimer, intent, plan } when CPU-driven
    stats: { damageDealt: 0, bestCombo: 0, counters: 0, hitsLanded: 0, throwsLanded: 0 },
    // Visuals: squash & stretch, wind-up pose, dizzy stars.
    squash: 1,
    flash: 0,
    palette: def.colors,
  };
  return f;
}

// One-line stat summary for the select screen + HUD fighter cards.
export function fighterStats(def) {
  const star = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  return {
    spd: star(def.stars.spd),
    pwr: star(def.stars.pwr),
    rng: star(def.stars.rng),
  };
}

// Human-readable move list for the frame-data table (select + pause).
export function moveTable(def) {
  return Object.values(def.moves).map((m) => ({
    name: m.name,
    input: m.input,
    startup: m.startup,
    active: m.active,
    recovery: m.recovery,
    dmg: m.dmg,
    range: m.range,
  }));
}
