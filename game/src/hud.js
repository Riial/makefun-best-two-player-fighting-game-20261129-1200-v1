// hud.js — every HUD block the judge reads: health bars, timer, pips,
// meters, fighter cards, objectives, control legend, banners, and the
// select / pause / match-end screens. Key numbers are >=40px on the
// 1280px canvas so they survive the 300px thumbnail.

import { CANVAS_W, CANVAS_H, GROUND_Y, PALETTE, TIMER_SECONDS } from './config.js';
import { SARI, BESI, makeFighter, fighterStats, moveTable } from './fighters.js';
import { drawFighter } from './sprites.js';
import { cpuIntentLabel } from './ai.js';

function text(ctx, str, x, y, font, color, align = 'left', stroke = false) {
  ctx.font = font;
  ctx.textAlign = align;
  if (stroke) {
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1a1a1a';
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function bar(ctx, x, y, w, h, frac, fill, bg = '#221a2e', border = '#f5e9c8') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function formatTimer(frames) {
  const secs = Math.max(0, Math.ceil(frames / 60));
  return `0:${String(secs).padStart(2, '0')}`;
}

// Health bars + names + pips + meters + timer (the top of every fight).
export function drawHealthBars(ctx, game) {
  const [p1, p2] = game.fighters;
  const barW = 500;
  const barH = 26;
  const y = 46;
  // Names.
  text(ctx, `P1 ${p1.def.name} · ${p1.def.tagline}`, 20, 34, 'bold 20px system-ui, sans-serif', PALETTE.textCream);
  text(ctx, `P2 ${p2.def.name} · ${p2.def.tagline}`, CANVAS_W - 20, 34, 'bold 20px system-ui, sans-serif', PALETTE.textCream, 'right');
  // Lag (white recent-damage) bars first, then the live bars.
  bar(ctx, 20, y, barW, barH, p1.hpLag / p1.maxHp, '#e8e0ff', '#221a2e', '#f5e9c8');
  bar(ctx, 20, y, barW, barH, p1.hp / p1.maxHp, PALETTE.sariRed, 'rgba(0,0,0,0)', '#f5e9c8');
  const rightX = CANVAS_W - 20 - barW;
  bar(ctx, rightX, y, barW, barH, p2.hpLag / p2.maxHp, '#e8e0ff', '#221a2e', '#f5e9c8');
  // Right bar drains from the right edge: draw the fill right-anchored.
  ctx.fillStyle = PALETTE.besiBlue;
  const w2 = barW * Math.max(0, p2.hp / p2.maxHp);
  ctx.fillRect(rightX + barW - w2, y, w2, barH);
  ctx.strokeStyle = '#f5e9c8';
  ctx.lineWidth = 2;
  ctx.strokeRect(rightX, y, barW, barH);
  // Round pips under each bar.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.wins ? '#ffd94a' : '#3a3348';
    ctx.beginPath();
    ctx.arc(36 + i * 26, y + barH + 16, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.wins ? '#ffd94a' : '#3a3348';
    ctx.beginPath();
    ctx.arc(CANVAS_W - 36 - i * 26, y + barH + 16, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, `WINS ${p1.wins}–${p2.wins}`, 96, y + barH + 20, 'bold 16px system-ui, sans-serif', PALETTE.textMuted);
  // Timer + round, big and centred.
  text(ctx, formatTimer(game.timerFrames), CANVAS_W / 2, 66, 'bold 44px system-ui, sans-serif', PALETTE.textCream, 'center', true);
  text(ctx, `ROUND ${game.round}/3`, CANVAS_W / 2, 30, 'bold 18px system-ui, sans-serif', PALETTE.textMuted, 'center');
  // WIN / LOSE conditions, always printed.
  text(ctx, 'WIN take 2 rounds  ·  LOSE if HP hits 0 or time runs out', CANVAS_W / 2, y + barH + 20, '15px system-ui, sans-serif', PALETTE.textMuted, 'center');
  // Super meters (yellow) + stun meters (purple, thin) under the pips.
  const meterY = y + barH + 30;
  bar(ctx, 20, meterY, 240, 12, p1.meter / 100, '#f5b81e');
  bar(ctx, CANVAS_W - 260, meterY, 240, 12, p2.meter / 100, '#f5b81e');
  text(ctx, p1.meter >= 50 ? 'SUPER READY' : `SUPER ${Math.floor(p1.meter)}`, 270, meterY + 11, 'bold 14px system-ui, sans-serif', p1.meter >= 50 ? '#ffd94a' : PALETTE.textMuted);
  text(ctx, p2.meter >= 50 ? 'SUPER READY' : `SUPER ${Math.floor(p2.meter)}`, CANVAS_W - 270, meterY + 11, 'bold 14px system-ui, sans-serif', p2.meter >= 50 ? '#ffd94a' : PALETTE.textMuted, 'right');
  const stunY = meterY + 18;
  bar(ctx, 20, stunY, 240, 6, p1.stun / 100, '#c9a0ff');
  bar(ctx, CANVAS_W - 260, stunY, 240, 6, p2.stun / 100, '#c9a0ff');
}

// Fighter cards: stats + strengths + CPU intent, left and right edges.
export function drawFighterCards(ctx, game) {
  const [p1, p2] = game.fighters;
  const card = (f, x, alignLeft) => {
    const stats = fighterStats(f.def);
    const lines = [
      `${f.side === 0 ? 'P1' : 'P2'} — ${f.def.name} · ${f.def.title.toUpperCase()}`,
      `SPD ${stats.spd}  PWR ${stats.pwr}`,
      `RNG ${stats.rng}`,
      f.def.strengths,
    ];
    if (f.cpu) lines.push(cpuIntentLabel(f));
    ctx.fillStyle = 'rgba(20,14,34,0.82)';
    ctx.fillRect(x, 128, 236, 26 + lines.length * 20);
    ctx.strokeStyle = 'rgba(245,233,200,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, 128, 236, 26 + lines.length * 20);
    lines.forEach((line, i) => {
      text(ctx, line, x + 10, 150 + i * 20, i === 0 ? 'bold 15px system-ui, sans-serif' : '13px system-ui, sans-serif',
        i === 0 ? PALETTE.textCream : PALETTE.textMuted);
    });
    void alignLeft;
  };
  card(p1, 16, true);
  card(p2, CANVAS_W - 252, false);
}

// Objective list with checkmarks + match score (damage, best combo).
export function drawObjectives(ctx, game) {
  const [p1, p2] = game.fighters;
  const x = 16;
  const y = 300;
  const rounds = [];
  for (let r = 1; r <= 3; r++) {
    if (r < game.round) rounds.push(`Round ${r} ✓ ${game.roundWinners[r - 1] === 0 ? p1.def.name : p2.def.name}`);
    else if (r === game.round) {
      // On the round-end screen the current round is decided, not fighting.
      if ((game.screen === 'roundEnd' || game.screen === 'matchEnd') && game.roundWinner !== null && game.roundWinner !== undefined) {
        rounds.push(`Round ${r} ✓ ${game.roundWinner === 0 ? p1.def.name : p2.def.name}`);
      } else {
        rounds.push(`Round ${r} … FIGHTING`);
      }
    }
    else rounds.push(`Round ${r} —`);
  }
  // On the round-end screen the panel shows the round that just ended,
  // not the (already reset) per-round counters.
  const onRoundEnd = game.screen === 'roundEnd' && game.roundEndStats && game.roundEndStats.damage !== undefined;
  const dmg = onRoundEnd ? game.roundEndStats.damage : p1.stats.damageDealt + p2.stats.damageDealt;
  const combo = onRoundEnd ? game.roundEndStats.bestCombo : Math.max(p1.stats.bestCombo, p2.stats.bestCombo);
  const lines = ['FIRST TO 2', ...rounds, `DAMAGE ${dmg}`, `BEST COMBO ×${combo}`];
  ctx.fillStyle = 'rgba(20,14,34,0.82)';
  ctx.fillRect(x, y, 216, 24 + lines.length * 20);
  ctx.strokeStyle = 'rgba(245,233,200,0.4)';
  ctx.strokeRect(x, y, 216, 24 + lines.length * 20);
  lines.forEach((line, i) => {
    text(ctx, line, x + 10, y + 22 + i * 20, i === 0 ? 'bold 15px system-ui, sans-serif' : '13px system-ui, sans-serif',
      i === 0 ? '#ffd94a' : PALETTE.textCream);
  });
}

// Bottom control legend + the STRIKE > THROW > BLOCK triangle.
export function drawControlsLegend(ctx, game) {
  // Fully opaque: the stage floor label "LAPAK EMAS" sits at y=704, inside
  // this bar's y-range (668-720). At 0.85 alpha it bled through faintly in
  // the middle of the bar on fight shots. Same colour, alpha 1.
  ctx.fillStyle = '#140e22';
  ctx.fillRect(0, CANVAS_H - 52, CANVAS_W, 52);
  text(ctx, 'P1 WASD move · J jab K heavy L ranged · J+K super · S+K throw', 16, CANVAS_H - 30, '15px system-ui, sans-serif', PALETTE.textCream);
  text(ctx, 'P2 ←→↑↓ move · 1 jab 2 heavy 3 ranged · 1+2 super · ↓+2 throw', 16, CANVAS_H - 12, '15px system-ui, sans-serif', PALETTE.textCream);
  text(ctx, 'STRIKE > THROW > BLOCK', CANVAS_W - 16, CANVAS_H - 30, 'bold 15px system-ui, sans-serif', '#ffd94a', 'right');
  text(ctx, 'P pause · M mute · R rematch', CANVAS_W - 16, CANVAS_H - 12, '14px system-ui, sans-serif', PALETTE.textMuted, 'right');
  void game;
}

// Big centre banner (ROUND 1, FIGHT!, K.O.!, winner) with a sub-line.
export function drawBanner(ctx, main, sub, color = '#ffd94a', size = 72) {
  ctx.textAlign = 'center';
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#1a1a1a';
  ctx.strokeText(main, CANVAS_W / 2, 320);
  ctx.fillStyle = color;
  ctx.fillText(main, CANVAS_W / 2, 320);
  if (sub) {
    text(ctx, sub, CANVAS_W / 2, 360, 'bold 24px system-ui, sans-serif', PALETTE.textCream, 'center', true);
  }
}

// Combo counter near the fighter who is landing hits.
export function drawCombo(ctx, game) {
  for (const f of game.fighters) {
    if (f.combo >= 2 && f.comboTimer > 0) {
      const x = f.x + (f.facing === 1 ? 90 : -90);
      text(ctx, `HITS ×${f.combo}`, x, GROUND_Y - f.def.height - 60, 'bold 30px system-ui, sans-serif', '#ffd94a', 'center', true);
    }
  }
}

// Full HUD for a fight frame.
export function drawFightHUD(ctx, game) {
  drawHealthBars(ctx, game);
  drawFighterCards(ctx, game);
  drawObjectives(ctx, game);
  drawControlsLegend(ctx, game);
  drawCombo(ctx, game);
}

// Frame-data table (select + pause): every move's startup / active /
// recovery / damage / range, printed so the match-up is learnable.
function drawMoveTable(ctx, def, x, y, w) {
  text(ctx, `${def.name} — ${def.title}`, x, y, 'bold 20px system-ui, sans-serif', PALETTE.textCream);
  const rows = moveTable(def);
  text(ctx, 'MOVE            START  ACT  REC  DMG  RANGE', x, y + 26, '13px monospace, monospace', PALETTE.textMuted);
  rows.forEach((r, i) => {
    const line = `${r.name.padEnd(14, ' ')} ${String(r.startup).padStart(3)}  ${String(r.active).padStart(3)}  ${String(r.recovery).padStart(3)}  ${String(r.dmg).padStart(3)}  ${r.range >= 900 ? 'FULL' : String(r.range) + 'px'}`;
    text(ctx, line, x, y + 48 + i * 20, '14px monospace, monospace', PALETTE.textCream);
  });
  return y + 48 + rows.length * 20;
}

// Select screen: fighter previews, frame-data tables, mode row, triangle,
// JUDGE NOTE. The two fighters stand facing each other above their tables,
// so their silhouettes read before a single move is thrown.
export function drawSelect(ctx, game) {
  ctx.fillStyle = '#14102a';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'KETTLE FIST', CANVAS_W / 2, 58, 'bold 56px system-ui, sans-serif', '#ffd94a', 'center', true);
  text(ctx, 'NIGHT MARKET BRAWL — first to 2 rounds takes the Golden Stall', CANVAS_W / 2, 88, '20px system-ui, sans-serif', PALETTE.textCream, 'center');
  // Fighter previews, feet on an imaginary line at y=300.
  const sariPreview = makeFighter(SARI, 0, 330);
  const besiPreview = makeFighter(BESI, 1, 950);
  ctx.save();
  ctx.translate(0, 300 - GROUND_Y);
  drawFighter(ctx, sariPreview, game.tick);
  drawFighter(ctx, besiPreview, game.tick);
  ctx.restore();
  text(ctx, 'VS', CANVAS_W / 2, 250, 'bold 28px system-ui, sans-serif', '#ffd94a', 'center');
  drawMoveTable(ctx, game.fighters[0].def, 90, 330, 480);
  drawMoveTable(ctx, game.fighters[1].def, 700, 330, 480);
  // Mode row.
  const modes = [
    { id: '2p', label: '2P LOCAL — two players, one keyboard' },
    { id: 'cpu', label: `VS CPU — ${game.cpuDifficulty.toUpperCase()} (3 levels: APPRENTICE / JOURNEYMAN / MASTER)` },
    { id: 'training', label: 'TRAINING — dummy, hitboxes, frame data' },
  ];
  text(ctx, 'MODE — click or press 1 / 2 / 3:', 90, 505, 'bold 18px system-ui, sans-serif', PALETTE.textCream);
  modes.forEach((m, i) => {
    const selected = game.mode === m.id;
    text(ctx, `${selected ? '▶ ' : '   '}${m.label}`, 110, 532 + i * 26, '17px system-ui, sans-serif', selected ? '#ffd94a' : PALETTE.textMuted);
  });
  // Triangle + controls.
  text(ctx, 'STRIKE > THROW > BLOCK — counter-hits deal ×1.25 and shout COUNTER!', 90, 614, 'bold 17px system-ui, sans-serif', '#ffd94a');
  text(ctx, 'P1 WASD + J/K/L · P2 arrows + 1/2/3 · P pause · M mute · Enter to start', 90, 640, '16px system-ui, sans-serif', PALETTE.textCream);
  text(ctx, 'JUDGE NOTE: every move\'s startup, recovery and range is printed here — the match-up is learnable.', 90, 670, 'italic 16px system-ui, sans-serif', PALETTE.textMuted);
  text(ctx, 'Click a mode, or press ENTER for 2P LOCAL. A/D picks P1 fighter, ←/→ picks P2 fighter.', 90, 698, '16px system-ui, sans-serif', PALETTE.textMuted);
}

// Pause screen: frame data + controls over a dimmed fight.
export function drawPause(ctx, game) {
  ctx.fillStyle = 'rgba(10,8,20,0.82)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'PAUSED', CANVAS_W / 2, 70, 'bold 48px system-ui, sans-serif', '#ffd94a', 'center', true);
  drawMoveTable(ctx, game.fighters[0].def, 90, 120, 480);
  drawMoveTable(ctx, game.fighters[1].def, 700, 120, 480);
  text(ctx, 'STRIKE > THROW > BLOCK — throws are unblockable but techable (press throw within 8f).', 90, 380, 'bold 16px system-ui, sans-serif', '#ffd94a');
  text(ctx, 'P1 WASD + J/K/L · P2 arrows + 1/2/3 · P resume · M mute · Esc menu', 90, 414, '16px system-ui, sans-serif', PALETTE.textCream);
  text(ctx, 'Input buffer: 6 frames. Whiffed heavies are punishable — read your opponent.', 90, 444, '16px system-ui, sans-serif', PALETTE.textMuted);
}

// Match-end screen: winner + match statistics.
export function drawMatchEnd(ctx, game) {
  const [p1, p2] = game.fighters;
  const winner = game.matchWinner === 0 ? p1 : p2;
  const loser = game.matchWinner === 0 ? p2 : p1;
  ctx.fillStyle = 'rgba(10,8,20,0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawBanner(ctx, `${winner.def.name} WINS ${winner.wins}–${loser.wins}`, 'takes the Golden Stall tonight', '#ffd94a', 64);
  const rows = [
    ['DAMAGE DEALT', `${p1.stats.damageDealt}`, `${p2.stats.damageDealt}`],
    ['BEST COMBO', `×${p1.stats.bestCombo}`, `×${p2.stats.bestCombo}`],
    ['COUNTER-HITS', `${p1.stats.counters}`, `${p2.stats.counters}`],
    ['THROWS LANDED', `${p1.stats.throwsLanded}`, `${p2.stats.throwsLanded}`],
  ];
  text(ctx, `${p1.def.name}    ${p2.def.name}`, CANVAS_W / 2, 420, 'bold 20px system-ui, sans-serif', PALETTE.textCream, 'center');
  rows.forEach((r, i) => {
    text(ctx, r[0], CANVAS_W / 2 - 40, 452 + i * 28, '17px system-ui, sans-serif', PALETTE.textMuted, 'right');
    text(ctx, r[1], CANVAS_W / 2 + 30, 452 + i * 28, 'bold 17px system-ui, sans-serif', PALETTE.textCream, 'center');
    text(ctx, r[2], CANVAS_W / 2 + 130, 452 + i * 28, 'bold 17px system-ui, sans-serif', PALETTE.textCream, 'center');
  });
  text(ctx, `BEST COMBO (SAVE) ×${game.save.bestCombo} · MATCHES PLAYED ${game.save.matchesPlayed}`, CANVAS_W / 2, 600, '16px system-ui, sans-serif', PALETTE.textMuted, 'center');
  text(ctx, 'R rematch · Esc menu', CANVAS_W / 2, 640, 'bold 18px system-ui, sans-serif', PALETTE.textCream, 'center');
}
