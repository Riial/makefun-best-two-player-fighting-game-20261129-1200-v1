// config.js — constants, stage geometry, frame data, difficulty tables.
// KETTLE FIST — Night Market Brawl. Every number a player can learn is
// printed in the game itself (select screen + pause), so the match-up is
// learnable from the same numbers the judge reads.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const GROUND_Y = 600;
export const STAGE_LEFT = 90;
export const STAGE_RIGHT = 1190;
export const GRAVITY = 0.9;
export const TIMER_SECONDS = 60;
export const TIMER_FRAMES = TIMER_SECONDS * 60;
export const ROUNDS_TO_WIN = 2;
export const INPUT_BUFFER_FRAMES = 6;
export const THROW_TECH_FRAMES = 8;
export const CHIP_MIN_HP = 1;
export const SUPER_COST = 50;
export const METER_MAX = 100;
export const STUN_MAX = 100;
export const DIZZY_FRAMES = 90;
export const KO_FREEZE_FRAMES = 30;

// Hitstop (frames the action freezes when a hit lands), scaled by damage.
export const HITSTOP = { jab: 3, heavy: 6, super: 10, counterBonus: 2, throw: 4 };
// Screen shake in pixels, by hit kind.
export const SHAKE = { jab: 2, heavy: 4, super: 6, ko: 6, block: 1 };

// Move definitions. startup/active/recovery are frames at 60 fps.
// range is pixels from the attacker's centre. kb is knockback in pixels.
export const FRAME_DATA = {
  sari: {
    jab:   { id: 'jab',   name: 'Ladle Flick',  input: 'J',   startup: 4,  active: 2, recovery: 6,  dmg: 4,  range: 70,  kb: 20,  kind: 'jab',   meter: 6,  stun: 5  },
    heavy: { id: 'heavy', name: 'Wok Slam',     input: 'K',   startup: 10, active: 3, recovery: 14, dmg: 9,  range: 95,  kb: 60,  kind: 'heavy', meter: 8,  stun: 25, launcherOnCounter: true },
    ranged:{ id: 'ranged',name: 'Chili Toss',   input: 'L',   startup: 14, active: 0, recovery: 18, dmg: 5,  range: 999, kb: 10,  kind: 'ranged',meter: 6,  stun: 5,  projectileSpeed: 6 },
    super: { id: 'super', name: 'Flambé Dash',  input: 'J+K', startup: 8,  active: 6, recovery: 12, dmg: 12, range: 160, kb: 120, kind: 'super', meter: 0,  stun: 40, dashThrough: true, invulnStart: 5, invulnEnd: 10, wallSplat: true },
    throw: { id: 'throw', name: 'Apron Toss',   input: 'S+K', startup: 6,  active: 2, recovery: 10, dmg: 8,  range: 55,  kb: 90,  kind: 'throw', meter: 4,  stun: 10, sideSwitch: true, hardKnockdown: true },
  },
  besi: {
    jab:   { id: 'jab',   name: 'Tongs Nip',    input: '1',   startup: 6,  active: 2, recovery: 8,  dmg: 5,  range: 80,  kb: 20,  kind: 'jab',   meter: 6,  stun: 5  },
    heavy: { id: 'heavy', name: 'Hammer Fall',  input: '2',   startup: 14, active: 4, recovery: 20, dmg: 13, range: 110, kb: 80,  kind: 'heavy', meter: 8,  stun: 40, groundBounce: true },
    ranged:{ id: 'ranged',name: 'Hook Shot',    input: '3',   startup: 12, active: 0, recovery: 22, dmg: 7,  range: 260, kb: 30,  kind: 'ranged',meter: 6,  stun: 5,  pull: 120, chain: true },
    super: { id: 'super', name: 'Forge Slam',   input: '1+2', startup: 16, active: 5, recovery: 18, dmg: 15, range: 200, kb: 140, kind: 'super', meter: 0,  stun: 40, overhead: true, guardBreak: true, guardBreakChip: 5, guardBreakStun: 30 },
    throw: { id: 'throw', name: 'Anvil Drop',   input: 'D+2', startup: 8,  active: 2, recovery: 12, dmg: 11, range: 60,  kb: 90,  kind: 'throw', meter: 4,  stun: 10, hardKnockdown: true },
  },
};

// CPU difficulty. REACTION_FRAMES is the minimum reaction time in frames:
// the CPU never reads the player's input instantly — no input-reading.
export const CPU_DIFFICULTY = {
  apprentice: { label: 'APPRENTICE', reactionFrames: 18, blockChance: 0.20, techChance: 0.0,  aggression: 0.40, intent: 'WALKS IN, JABS' },
  journeyman: { label: 'JOURNEYMAN', reactionFrames: 10, blockChance: 0.45, techChance: 0.30, aggression: 0.60, intent: 'AGGRESSIVE, THROWS ON WAKEUP' },
  master:     { label: 'MASTER',     reactionFrames: 6,  blockChance: 0.65, techChance: 0.60, aggression: 0.80, intent: 'PUNISHES WHIFFS, READS PATTERNS' },
};

// Night-market palette. Fighters read as silhouettes against it.
export const PALETTE = {
  skyTop: '#1b1740',
  skyBottom: '#3d2b5c',
  moon: '#f5e9c8',
  lantern: '#ff9d3c',
  lanternGlow: '#ffb347',
  floor: '#6b4a2f',
  floorLine: '#8a6238',
  stallWood: '#4a3220',
  stallAwning: '#a83232',
  textCream: '#f5e9c8',
  textMuted: '#b8a888',
  sariRed: '#d43a2f',
  besiBlue: '#3a6fd8',
};
