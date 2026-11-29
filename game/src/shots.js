// shots.js — staged screenshot scenes for ?shot=<name>&seed=7.
// Every shot is a real render of the game's own code, frozen on one exact
// frame with a fixed seed. Numbers are consistent across shots: HP, pips,
// meter, timer and damage never contradict each other. Particles are
// cleared and the RNG re-seeded before staging, so three renders of the
// same shot hash identically (the SKYHAUL lesson).

import { mulberry32 } from './rng.js';
import { SARI, BESI, makeFighter } from './fighters.js';
import { spawnHitSpark, spawnKOBurst } from './particles.js';
import { GROUND_Y } from './config.js';

// Shared staging setup: fresh seeded RNG, empty particles/floaters.
function resetStage(game, seed) {
  game.rng = mulberry32(seed);
  game.particles = [];
  game.floaters = [];
  game.projectiles = [];
  game.hitstop = 0;
  game.shake = 0;
  game.flashFrames = 0;
  game.koFreeze = 0;
  game.shotOverlay = null;
}

function setHp(f, pct) {
  f.hp = Math.round((f.maxHp * pct) / 100);
  f.hpLag = f.hp;
}

// Shot 1 — COVER: mid-fight peak, ROUND 2/3, timer 0:41. Sari's Flambé
// Dash is landing on Besi: gold counter spark, COUNTER! + HITS ×3.
function stageFightShot(game, seed) {
  resetStage(game, seed);
  game.screen = 'fight';
  game.mode = '2p';
  game.round = 2;
  game.roundWinners = [0];
  game.timerFrames = 41 * 60;
  const [sari, besi] = game.fighters;
  sari.x = 560; sari.y = 0;
  besi.x = 760; besi.y = 0;
  sari.wins = 1; besi.wins = 0;
  setHp(sari, 78);
  setHp(besi, 34);
  sari.meter = 85; besi.meter = 50;
  sari.stun = 20; besi.stun = 45;
  sari.stats.damageDealt = 132; besi.stats.damageDealt = 68;
  sari.stats.bestCombo = 3; besi.stats.bestCombo = 2;
  sari.stats.counters = 1;
  // Sari mid-super: active frames, invulnerable, dashing through.
  sari.state = 'attack';
  sari.move = sari.def.moves.super;
  sari.moveFrame = sari.move.startup + 2;
  sari.moveHasHit = true;
  sari.invulnFrames = 2;
  sari.vx = 6;
  // Besi in hitstun from the counter-hit, flashing.
  besi.state = 'hitstun';
  besi.stateFrame = 2;
  besi.hitstunFrames = 22;
  besi.flash = 4;
  besi.squash = 0.94;
  besi.combo = 0;
  sari.combo = 3;
  sari.comboTimer = 40;
  spawnHitSpark(game, 700, GROUND_Y - 110, 'counter');
  game.floaters.push({ x: 700, y: 260, text: 'COUNTER!', color: '#ffd94a', frames: 40, maxFrames: 40, size: 30 });
  // No HITS ×3 floater: the HUD combo counter already prints it, and a
  // second copy would stack on top of it.
}

// Shot 2 — RANGE: moves with visible reach. Besi's Hook Shot chain is
// stretched the full 260px toward Sari; Sari's chili flies mid-screen.
// ROUND 1/3, timer 0:55, both fighters near full health: zoning, not brawl.
function stageRangeShot(game, seed) {
  resetStage(game, seed);
  game.screen = 'fight';
  game.mode = '2p';
  game.round = 1;
  game.roundWinners = [];
  game.timerFrames = 55 * 60;
  const [sari, besi] = game.fighters;
  sari.x = 420; sari.y = 0;
  besi.x = 660; besi.y = 0;
  setHp(sari, 92);
  setHp(besi, 88);
  sari.meter = 18; besi.meter = 24;
  sari.state = 'attack';
  sari.move = sari.def.moves.ranged;
  sari.moveFrame = sari.move.startup + sari.move.recovery;
  sari.moveHasHit = false;
  besi.state = 'attack';
  besi.move = besi.def.moves.ranged;
  besi.moveFrame = besi.move.startup + 6;
  // Hook chain fully extended: 260px from Besi's hand toward Sari.
  game.projectiles.push({
    kind: 'hook', owner: besi, move: besi.def.moves.ranged,
    x: besi.x - 260, y: GROUND_Y - 100,
    fromX: besi.x - 30, fromY: GROUND_Y - 100,
    vx: -14, state: 'extend', maxRange: 260, hitDone: false,
  });
  // Sari's chili, mid-flight, high enough to clear the DIST ruler label.
  game.projectiles.push({
    kind: 'chili', owner: sari, move: sari.def.moves.ranged,
    x: 500, y: GROUND_Y - 180, vx: 6, spin: 1.2, hitDone: false,
  });
  game.shotOverlay = { type: 'range', dist: 240 };
  game.floaters.push({ x: 500, y: 385, text: 'CHILI 5 DMG', color: '#ff5a3c', frames: 40, maxFrames: 40, size: 20 });
  // Frame-data line below the ruler, clear of the RANGE label.
  game.floaters.push({ x: 640, y: 560, text: 'HOOK SHOT 12/–/22 · 7 DMG · PULL 120px', color: '#f5e9c8', frames: 40, maxFrames: 40, size: 18 });
}

// Shot 3 — K.O.: the round ends with a winner. Besi is down, Sari poses
// with her wok raised, K.O. banner + match score. Numbers match shot 1's
// story: this is round 2, Sari already won round 1.
function stageKOShot(game, seed) {
  resetStage(game, seed);
  game.screen = 'roundEnd';
  game.mode = '2p';
  game.round = 2;
  game.roundWinners = [0];
  game.timerFrames = 0;
  const [sari, besi] = game.fighters;
  // Fighters staged to the sides so the centred stats panel never covers
  // either of them.
  sari.x = 300; sari.y = 0;
  besi.x = 980; besi.y = 0;
  sari.wins = 2; besi.wins = 0;
  setHp(sari, 61);
  setHp(besi, 0);
  sari.meter = 42; besi.meter = 50;
  sari.state = 'win';
  sari.stateFrame = 20;
  besi.state = 'ko';
  besi.stateFrame = 20;
  game.roundWinner = 0;
  game.roundEndTimer = 150;
  game.roundEndStats = { reason: 'K.O.!', damage: 214, bestCombo: 7, counters: 2 };
  spawnKOBurst(game, besi.x, GROUND_Y - 60);
  // The K.O. flash is a 4-frame beat in live play; a frozen shot must not
  // keep it at full strength or the whole frame washes out.
  game.flashFrames = 0;
}

// Shot 4 — SELECT: the complete game on one screen. Two fighter cards
// with full frame data, mode row, triangle, JUDGE NOTE.
function stageSelectShot(game, seed) {
  resetStage(game, seed);
  game.screen = 'select';
  game.mode = '2p';
  game.cpuDifficulty = 'journeyman';
  game.fighters = [makeFighter(SARI, 0, 420), makeFighter(BESI, 1, 860)];
}

// Dispatch by shot name from the URL (?shot=fight|range|ko|select).
export function stageShot(game, name, seed) {
  if (name === 'fight') stageFightShot(game, seed);
  else if (name === 'range') stageRangeShot(game, seed);
  else if (name === 'ko') stageKOShot(game, seed);
  else if (name === 'select') stageSelectShot(game, seed);
  else stageFightShot(game, seed);
  game.frozen = true;
}
