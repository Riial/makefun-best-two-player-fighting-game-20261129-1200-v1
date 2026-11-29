// main.js — boot, fixed-timestep loop, screen state machine, round flow.
// Screens: select → intro → fight → roundEnd → matchEnd (+ pause overlay).
// The loop runs at a fixed 1/60s so a fight plays the same on every machine
// and a staged screenshot freezes on an exact frame.

import { CANVAS_W, CANVAS_H, GROUND_Y, TIMER_FRAMES, ROUNDS_TO_WIN, SUPER_COST, INPUT_BUFFER_FRAMES } from './config.js';
import { SARI, BESI, makeFighter } from './fighters.js';
import { mulberry32 } from './rng.js';
import { stepPhysics, applyPushback, faceOpponent, hurtbox, boxesOverlap, distanceBetween } from './physics.js';
import { startMove, advanceMove, canCancel, throwHitbox, moveHitbox } from './moves.js';
import { resolveHit, resolveThrow, resolveProjectileHit, buildMeter, decayStun, checkKO, superReady, testStrike } from './combat.js';
import { createInput, attachInput, readIntent, bufferInput, readBuffered, endTick, P1_KEYS, P2_KEYS } from './input.js';
import { makeCpu, cpuDecide } from './ai.js';
import { spawnHitSpark, spawnDust, spawnKOBurst, updateParticles } from './particles.js';
import { unlockAudio, playHit, playBlock, playKO, playSuper, playSelect, setMuted, isMuted } from './audio.js';
import { loadSave, recordMatch } from './save.js';
import { drawFightFrame } from './render.js';
import { drawFightHUD, drawBanner, drawSelect, drawPause, drawMatchEnd } from './hud.js';
import { stageShot } from './shots.js';

export function createGame(opts = {}) {
  const seed = opts.seed ?? 7;
  const game = {
    screen: 'select',
    mode: opts.mode ?? '2p',
    cpuDifficulty: opts.cpuDifficulty ?? 'journeyman',
    fighters: [makeFighter(SARI, 0, 420), makeFighter(BESI, 1, 860)],
    round: 1,
    roundWinners: [],
    timerFrames: TIMER_FRAMES,
    hitstop: 0,
    shake: 0,
    koFreeze: 0,
    flashFrames: 0,
    projectiles: [],
    particles: [],
    floaters: [],
    rng: mulberry32(seed),
    seed,
    tick: 0,
    t: 0,
    input: createInput(),
    save: loadSave(),
    frozen: false,
    shotOverlay: null,
    roundWinner: null,
    matchWinner: null,
    introTimer: 0,
    roundEndTimer: 0,
    roundEndStats: null,
    paused: false,
    training: { dummy: 'stand', showHitboxes: true, lastMove: null, lastInputs: [] },
    frame: 0,
    framesRendered: 0,
  };
  return game;
}

// Start a fresh match with the currently selected fighters and mode.
export function startMatch(game) {
  const [d1, d2] = [game.fighters[0].def, game.fighters[1].def];
  game.fighters = [makeFighter(d1, 0, 420), makeFighter(d2, 1, 860)];
  // Mirror match: the second Sari gets the blue palette.
  if (d1.id === 'sari' && d2.id === 'sari') {
    game.fighters[1].palette = { ...d1.colors, coat: '#3a6fd8', bandana: '#f5e9c8', accent: '#7ec8ff' };
  }
  if (game.mode === 'cpu') {
    game.fighters[1].cpu = makeCpu(game.cpuDifficulty, game.rng);
  }
  game.round = 1;
  game.roundWinners = [];
  game.matchWinner = null;
  startRound(game);
}

export function startRound(game) {
  for (const f of game.fighters) {
    f.hp = f.maxHp;
    f.hpLag = f.maxHp;
    f.meter = 0;
    f.stun = 0;
    f.combo = 0;
    f.comboTimer = 0;
    f.state = 'idle';
    f.stateFrame = 0;
    f.move = null;
    f.buffer = [];
  }
  game.fighters[0].x = 420;
  game.fighters[1].x = 860;
  game.fighters[0].y = 0;
  game.fighters[1].y = 0;
  game.timerFrames = TIMER_FRAMES;
  game.projectiles = [];
  game.particles = [];
  game.floaters = [];
  game.hitstop = 0;
  game.shake = 0;
  game.koFreeze = 0;
  game.screen = 'intro';
  game.introTimer = 90;
}

// Finish a round: record the winner, then the next round or the match end.
export function endRound(game) {
  const winnerSide = game.roundWinner;
  if (winnerSide === null || winnerSide === undefined) {
    // Draw: replay the same round, no pip changes.
    game.screen = 'intro';
    game.introTimer = 60;
    startRoundKeepWins(game);
    return;
  }
  game.roundWinners.push(winnerSide);
  game.fighters[winnerSide].wins += 1;
  if (game.fighters[winnerSide].wins >= ROUNDS_TO_WIN) {
    game.matchWinner = winnerSide;
    game.screen = 'matchEnd';
    game.save = recordMatch(game.save, winnerSide, [game.fighters[0].stats, game.fighters[1].stats]);
    playKO();
    return;
  }
  game.round += 1;
  game.screen = 'intro';
  game.introTimer = 60;
  startRoundKeepWins(game);
}

function startRoundKeepWins(game) {
  const wins = [game.fighters[0].wins, game.fighters[1].wins];
  startRound(game);
  game.fighters[0].wins = wins[0];
  game.fighters[1].wins = wins[1];
}

// Spawn a projectile when a ranged move reaches its release frame.
function spawnProjectile(game, f, move) {
  const y = GROUND_Y - 110 - f.y;
  if (move.chain) {
    game.projectiles.push({
      kind: 'hook', owner: f, move,
      x: f.x + f.facing * 30, y: y + 10,
      fromX: f.x + f.facing * 30, fromY: y + 10,
      vx: f.facing * 14, state: 'extend', maxRange: move.range, hitDone: false,
    });
  } else {
    game.projectiles.push({
      kind: 'chili', owner: f, move,
      x: f.x + f.facing * 44, y,
      vx: f.facing * move.projectileSpeed, spin: 0, hitDone: false,
    });
  }
}

function updateProjectiles(game) {
  const [f1, f2] = game.fighters;
  for (const p of game.projectiles) {
    if (p.kind === 'chili') {
      p.x += p.vx;
      p.spin += 0.3;
      const target = p.owner === f1 ? f2 : f1;
      const box = { x: p.x - 10, y: p.y - 10, w: 20, h: 20 };
      if (boxesOverlap(box, hurtbox(target)) && !p.hitDone) {
        p.hitDone = true;
        const report = resolveProjectileHit(p, target, game);
        spawnHitSpark(game, p.x, p.y, report.blocked ? 'block' : 'jab');
        if (report.blocked) playBlock(); else playHit('jab');
        if (report.ko) { game.koFreeze = 30; }
      }
      if (p.x < 40 || p.x > CANVAS_W - 40) p.dead = true;
    } else if (p.kind === 'hook') {
      if (p.state === 'extend') {
        p.x += p.vx;
        if (Math.abs(p.x - p.fromX) >= p.maxRange) p.state = 'retract';
        const target = p.owner === f1 ? f2 : f1;
        const box = { x: p.x - 10, y: p.y - 10, w: 20, h: 20 };
        if (!p.hitDone && boxesOverlap(box, hurtbox(target))) {
          p.hitDone = true;
          const report = resolveProjectileHit(p, target, game);
          spawnHitSpark(game, p.x, p.y, 'hook');
          playHit('heavy');
          if (report.ko) game.koFreeze = 30;
          p.state = 'retract';
        }
      } else {
        p.x -= p.vx;
        if (Math.abs(p.x - p.fromX) < 34) p.dead = true;
      }
    }
  }
  game.projectiles = game.projectiles.filter((p) => !p.dead);
}

// Apply one fighter's intent for this tick (human or CPU).
function applyIntent(game, f, opp, intent) {
  if (f.state === 'hitstun' || f.state === 'blockstun' || f.state === 'dizzy'
    || f.state === 'down' || f.state === 'ko' || f.state === 'win') return;
  // Attacks buffer even during a move; they execute when it ends.
  if (intent.jab) bufferInput(f, 'jab', game.tick);
  if (intent.heavy) bufferInput(f, 'heavy', game.tick);
  if (intent.ranged) bufferInput(f, 'ranged', game.tick);
  if (intent.super) bufferInput(f, 'super', game.tick);
  if (intent.throw) {
    f.lastThrowPress = game.tick;
    bufferInput(f, 'throw', game.tick);
  }
  if (f.state === 'attack') return;
  // Movement.
  f.crouching = !!intent.down && f.onGround;
  if (intent.dash !== 0 && f.onGround) {
    f.dashTimer = 12;
    f.dashDir = intent.dash;
  }
  if (f.dashTimer > 0) {
    f.dashTimer -= 1;
    f.vx = f.dashDir * (f.def.id === 'sari' ? 9 : 7);
    f.state = 'walk';
    if (f.dashTimer === 0) spawnDust(game, f.x, GROUND_Y, 3);
  } else if (intent.left && !intent.right) {
    f.vx = -f.def.walkSpeed;
    f.state = f.crouching ? 'crouch' : 'walk';
  } else if (intent.right && !intent.left) {
    f.vx = f.def.walkSpeed;
    f.state = f.crouching ? 'crouch' : 'walk';
  } else {
    f.vx = 0;
    f.state = f.crouching ? 'crouch' : 'idle';
  }
  // Jump.
  if (intent.up && f.onGround && !f.crouching) {
    f.vy = f.def.jumpVelocity;
    f.onGround = false;
    f.state = 'jump';
    spawnDust(game, f.x, GROUND_Y, 3);
  }
  // Execute the oldest buffered action if the fighter can act.
  const buffered = readBuffered(f, game.tick);
  if (buffered) {
    if (buffered.action === 'throw') {
      const move = f.def.moves.throw;
      const dist = distanceBetween(f, opp);
      if (dist <= move.range + 10 && opp.onGround
        && opp.state !== 'hitstun' && opp.state !== 'dizzy' && opp.state !== 'down') {
        // Tech: the defender pressed throw within the last 8 frames.
        if (game.tick - (opp.lastThrowPress ?? -999) <= 8) {
          opp.throwTechWindow = 1;
        }
        if (startMove(f, 'throw')) {
          const report = resolveThrow(f, opp, move, game);
          if (report.teched) playBlock();
          else { playHit('heavy'); spawnHitSpark(game, opp.x, GROUND_Y - 90, 'throw'); }
        }
      }
    } else if (buffered.action === 'super') {
      if (superReady(f) && startMove(f, 'super')) {
        playSuper();
        game.floaters.push({ x: f.x, y: 300, text: 'SUPER!', color: '#ff5a3c', frames: 40, maxFrames: 40, size: 30 });
      }
    } else {
      startMove(f, buffered.action);
    }
  }
}

// Advance one fighter's move and test its strike.
function advanceFighterMove(game, f, opp) {
  if (f.state !== 'attack' || !f.move) return;
  const move = f.move;
  const before = f.moveFrame;
  const result = advanceMove(f);
  // Ranged release: spawn the projectile as the startup ends.
  if (move.kind === 'ranged' && before === move.startup && result.phase !== 'done') {
    spawnProjectile(game, f, move);
  }
  // Sari's super dashes through the opponent with invulnerability.
  if (move.id === 'super' && f.def.id === 'sari' && result.phase === 'active') {
    f.vx = 12 * f.facing;
    if (f.moveFrame >= move.invulnStart && f.moveFrame <= move.invulnEnd) f.invulnFrames = 2;
  }
  if (result.phase === 'active' && !f.moveHasHit) {
    const report = testStrike(f, opp, game);
    if (report) {
      const contactX = opp.x - (opp.x > f.x ? opp.def.width / 2 : -opp.def.width / 2);
      spawnHitSpark(game, contactX, GROUND_Y - 110 - opp.y, report.blocked ? 'block' : move.kind);
      if (report.blocked) playBlock();
      else playHit(move.kind);
      if (report.ko) game.koFreeze = 30;
      if (report.counter) game.shake = Math.max(game.shake, 5);
    }
  }
  void result;
}

function stepFighterState(game, f) {
  f.stateFrame += 1;
  if (f.state === 'hitstun' && f.stateFrame >= (f.hitstunFrames ?? 10)) {
    f.state = 'idle'; f.stateFrame = 0;
  } else if (f.state === 'blockstun' && f.stateFrame >= (f.blockstunFrames ?? 8)) {
    f.state = 'idle'; f.stateFrame = 0;
  } else if (f.state === 'dizzy' && f.stateFrame >= 90) {
    f.state = 'idle'; f.stateFrame = 0;
  } else if (f.state === 'down' && f.stateFrame >= (f.downFrames ?? 50)) {
    f.state = 'idle'; f.stateFrame = 0;
  }
  if (f.invulnFrames > 0) f.invulnFrames -= 1;
  if (f.comboTimer > 0) {
    f.comboTimer -= 1;
    if (f.comboTimer === 0) f.combo = 0;
  }
  if (f.hpLag > f.hp) f.hpLag = Math.max(f.hp, f.hpLag - 0.6);
  if (f.squash < 1) f.squash = Math.min(1, f.squash + 0.04);
  if (f.flash > 0) f.flash -= 1;
  decayStun(f);
}

// One fixed-timestep tick.
export function tick(game) {
  game.tick += 1;
  game.t += 1;
  for (const f of game.fighters) f._tick = game.tick;
  if (game.frozen) return;
  // Global keys.
  if (game.input.pressed.includes('KeyP') && game.screen === 'fight') game.paused = !game.paused;
  if (game.input.pressed.includes('KeyM')) setMuted(!isMuted());
  if (game.input.pressed.includes('Escape')) {
    if (game.screen === 'matchEnd' || game.paused) { game.screen = 'select'; game.paused = false; }
    else if (game.screen === 'fight') game.paused = true;
  }
  if (game.paused) { endTick(game.input); return; }

  switch (game.screen) {
    case 'select': tickSelect(game); break;
    case 'intro': {
      game.introTimer -= 1;
      if (game.introTimer <= 0) game.screen = 'fight';
      break;
    }
    case 'fight': tickFight(game); break;
    case 'roundEnd': {
      game.roundEndTimer -= 1;
      if (game.roundEndTimer <= 0) endRound(game);
      break;
    }
    case 'matchEnd': {
      if (game.input.pressed.includes('KeyR')) startMatch(game);
      break;
    }
    default: break;
  }
  if (game.shake > 0) game.shake = Math.max(0, game.shake - 0.5);
  if (game.flashFrames > 0) game.flashFrames -= 1;
  endTick(game.input);
}

function tickSelect(game) {
  const input = game.input;
  const [f1, f2] = game.fighters;
  // Fighter picks: A/D cycles P1, arrows cycle P2 (two fighters, so it swaps).
  if (input.pressed.includes('KeyA') || input.pressed.includes('KeyD')) {
    f1.def = f1.def.id === 'sari' ? BESI : SARI;
    f1.maxHp = f1.def.hp; f1.hp = f1.maxHp; f1.hpLag = f1.maxHp;
    playSelect();
  }
  if (input.pressed.includes('ArrowLeft') || input.pressed.includes('ArrowRight')) {
    f2.def = f2.def.id === 'sari' ? BESI : SARI;
    f2.maxHp = f2.def.hp; f2.hp = f2.maxHp; f2.hpLag = f2.maxHp;
    playSelect();
  }
  if (input.pressed.includes('Digit1')) { game.mode = '2p'; playSelect(); }
  if (input.pressed.includes('Digit2')) {
    if (game.mode === 'cpu') {
      game.cpuDifficulty = game.cpuDifficulty === 'apprentice' ? 'journeyman' : game.cpuDifficulty === 'journeyman' ? 'master' : 'apprentice';
    } else game.mode = 'cpu';
    playSelect();
  }
  if (input.pressed.includes('Digit3')) { game.mode = 'training'; playSelect(); }
  // Clicks: the mode rows (y 400–500) pick a mode; anywhere else starts.
  if (input.mouse.clicked) {
    const cy = input.mouse.clickY;
    if (cy >= 400 && cy < 430) { game.mode = '2p'; playSelect(); }
    else if (cy >= 430 && cy < 456) { game.mode = 'cpu'; playSelect(); }
    else if (cy >= 456 && cy < 482) { game.mode = 'training'; playSelect(); }
    else {
      unlockAudio();
      playSelect();
      startMatch(game);
    }
    return;
  }
  if (input.pressed.includes('Enter')) {
    unlockAudio();
    playSelect();
    startMatch(game);
  }
}

function tickFight(game) {
  const [f1, f2] = game.fighters;
  // Timer.
  game.timerFrames -= 1;
  if (game.timerFrames <= 0) {
    game.timerFrames = 0;
    const w = f1.hp === f2.hp ? null : f1.hp > f2.hp ? 0 : 1;
    game.roundWinner = w;
    game.screen = 'roundEnd';
    game.roundEndTimer = 120;
    game.roundEndStats = { reason: w === null ? 'DRAW — TIME' : 'TIME UP' };
    return;
  }
  // Hitstop freezes the fighters; particles still shimmer.
  if (game.hitstop > 0) {
    game.hitstop -= 1;
    updateParticles(game);
    return;
  }
  // K.O. freeze: the slow-mo beat before the round-end screen.
  if (game.koFreeze > 0) {
    game.koFreeze -= 1;
    updateParticles(game);
    if (game.koFreeze === 0) {
      game.screen = 'roundEnd';
      game.roundEndTimer = 150;
      game.roundEndStats = {
        reason: 'K.O.!',
        damage: f1.stats.damageDealt + f2.stats.damageDealt,
        bestCombo: Math.max(f1.stats.bestCombo, f2.stats.bestCombo),
        counters: f1.stats.counters + f2.stats.counters,
      };
      const winner = game.fighters[game.roundWinner];
      if (winner) { winner.state = 'win'; winner.stateFrame = 0; }
    }
    return;
  }
  // Intents: human keys, CPU brain, or training dummy.
  let intent1;
  let intent2;
  if (game.mode === 'training') {
    intent1 = readIntent(game.input, P1_KEYS, f1, f2);
    intent2 = trainingDummyIntent(game, f2, f1);
  } else if (game.mode === 'cpu') {
    intent1 = readIntent(game.input, P1_KEYS, f1, f2);
    intent2 = f2.cpu ? cpuDecide(f2, f1, game) : readIntent(game.input, P2_KEYS, f2, f1);
  } else {
    intent1 = readIntent(game.input, P1_KEYS, f1, f2);
    intent2 = readIntent(game.input, P2_KEYS, f2, f1);
  }
  applyIntent(game, f1, f2, intent1);
  applyIntent(game, f2, f1, intent2);
  advanceFighterMove(game, f1, f2);
  advanceFighterMove(game, f2, f1);
  stepFighterState(game, f1);
  stepFighterState(game, f2);
  stepPhysics(f1);
  stepPhysics(f2);
  applyPushback(f1, f2);
  faceOpponent(f1, f2);
  faceOpponent(f2, f1);
  updateProjectiles(game);
  updateParticles(game);
  for (const fl of game.floaters) fl.frames -= 1;
  game.floaters = game.floaters.filter((fl) => fl.frames > 0);
  // A fighter who fell to 0 outside resolveHit (chip can never do this,
  // but the timeout path and throws share the guard).
  for (const f of game.fighters) {
    if (f.hp <= 0 && f.state !== 'ko' && game.koFreeze === 0 && game.screen === 'fight') {
      checkKO(f, game);
      game.koFreeze = 30;
    }
  }
}

// Training dummy: stand, block, or hop in place. Set with T (cycles).
function trainingDummyIntent(game, dummy, opp) {
  const mode = game.training.dummy;
  const intent = { left: false, right: false, down: false, up: false, jab: false, heavy: false, ranged: false, super: false, throw: false, dash: 0 };
  if (game.input.pressed.includes('KeyT')) {
    game.training.dummy = mode === 'stand' ? 'block' : mode === 'block' ? 'jump' : 'stand';
  }
  if (mode === 'block') {
    dummy.blocking = true;
    // Hold away from the opponent (opp left -> hold right, opp right -> hold left).
    if (opp.x < dummy.x) intent.right = true; else intent.left = true;
  } else if (mode === 'jump') {
    if (dummy.onGround && game.tick % 90 === 0) intent.up = true;
  }
  dummy.blocking = mode === 'block';
  return intent;
}

// Render the current screen.
export function render(game, ctx) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  game.framesRendered += 1;
  if (game.screen === 'select') {
    drawFightFrame(ctx, game, game.t);
    drawSelect(ctx, game);
    return;
  }
  drawFightFrame(ctx, game, game.t);
  if (game.screen === 'intro') {
    drawFightHUD(ctx, game);
    if (game.introTimer > 45) drawBanner(ctx, `ROUND ${game.round}`, 'first to 2 rounds', '#f5e9c8', 64);
    else drawBanner(ctx, 'FIGHT!', '', '#ffd94a', 88);
    return;
  }
  if (game.screen === 'roundEnd') {
    drawFightHUD(ctx, game);
    const winner = game.roundWinner !== null && game.roundWinner !== undefined
      ? game.fighters[game.roundWinner] : null;
    if (winner) {
      drawBanner(ctx, 'K.O.!', `${winner.def.name} WINS ROUND ${game.round}`, '#ffd94a', 88);
      const st = game.roundEndStats;
      if (st && st.damage !== undefined) {
        // Stats on a dark backing panel so they read over the fighters.
        const lines = [
          `DAMAGE ${st.damage} · BEST COMBO ×${st.bestCombo} · COUNTERS ${st.counters}`,
          `MATCH: ${game.fighters[0].def.name} ${game.fighters[0].wins} — ${game.fighters[1].wins} ${game.fighters[1].def.name}`,
          'REMATCH? R / MENU Esc',
        ];
        ctx.font = 'bold 20px system-ui, sans-serif';
        const panelW = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 48;
        ctx.fillStyle = 'rgba(20,16,42,0.78)';
        ctx.fillRect((CANVAS_W - panelW) / 2, 394, panelW, 106);
        text(ctx, lines[0], CANVAS_W / 2, 420, 'bold 20px system-ui, sans-serif', '#f5e9c8', 'center');
        text(ctx, lines[1], CANVAS_W / 2, 452, 'bold 20px system-ui, sans-serif', '#f5e9c8', 'center');
        text(ctx, lines[2], CANVAS_W / 2, 484, '17px system-ui, sans-serif', '#b8a888', 'center');
      }
    } else {
      drawBanner(ctx, 'DRAW', 'round replayed — no pip changes', '#f5e9c8', 72);
    }
    return;
  }
  if (game.screen === 'matchEnd') {
    drawMatchEnd(ctx, game);
    return;
  }
  // Fight.
  drawFightHUD(ctx, game);
  if (game.koFreeze > 0) drawBanner(ctx, 'K.O.!', '', '#ffd94a', 96);
  if (game.mode === 'training') drawTrainingOverlay(ctx, game);
  if (game.paused) drawPause(ctx, game);
}

function text(ctx, str, x, y, font, color, align = 'center') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawTrainingOverlay(ctx, game) {
  const [f1] = game.fighters;
  const t = game.training;
  text(ctx, `TRAINING — DUMMY: ${t.dummy.toUpperCase()} (T cycles) · hitboxes ON`, CANVAS_W / 2, 150, 'bold 18px system-ui, sans-serif', '#7ec8ff');
  if (t.lastMove) {
    text(ctx, `${t.lastMove.name}: ${t.lastMove.startup}/${t.lastMove.active}/${t.lastMove.recovery} · ${t.lastMove.dmg} DMG · ${t.lastMove.range >= 900 ? 'FULL' : t.lastMove.range + 'px'}`, CANVAS_W / 2, 176, '16px system-ui, sans-serif', '#f5e9c8');
  }
  // Hitbox overlay: red attack boxes, green hurtboxes, blue block.
  ctx.save();
  for (const f of game.fighters) {
    const hb = hurtbox(f);
    ctx.strokeStyle = f.blocking ? '#7ec8ff' : '#3fbf5a';
    ctx.lineWidth = 2;
    ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
    if (f.move && f.moveFrame > f.move.startup && f.moveFrame <= f.move.startup + f.move.active) {
      const atk = moveHitbox(f, f.move);
      if (atk) {
        ctx.strokeStyle = '#ff3b30';
        ctx.lineWidth = 2;
        ctx.strokeRect(atk.x, atk.y, atk.w, atk.h);
      }
    }
  }
  ctx.restore();
}

// Boot: create the game, wire input, run the fixed-timestep loop.
export function boot(canvas) {
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const game = createGame({ seed: Number(params.get('seed') || 7) });
  attachInput(game.input, canvas);
  const shot = params.get('shot');
  if (shot) {
    stageShot(game, shot, game.seed);
    game.frozen = true;
  }
  window.__game = game;
  let last = performance.now();
  let acc = 0;
  const STEP = 1000 / 60;
  let shotPaints = 0;
  function frame(now) {
    const dt = Math.min(100, now - last);
    last = now;
    if (game.frozen) {
      render(game, ctx);
      shotPaints += 1;
      if (shotPaints >= 2) window.__shotReady = true;
      else requestAnimationFrame(frame);
      return; // staged shot: render twice, never advance
    }
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      tick(game);
      acc -= STEP;
      steps += 1;
    }
    render(game, ctx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return game;
}

// Auto-boot when loaded as the page's module script.
if (typeof window !== 'undefined' && document.getElementById('game')) {
  boot(document.getElementById('game'));
}
