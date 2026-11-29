// particles.js — hit sparks, dust, dizzy stars, K.O. bursts.
// Sparks land exactly at the hitbox contact point, never in the middle
// of the screen; their shape and colour name the kind of hit.

export function spawnHitSpark(game, x, y, kind) {
  const colors = {
    jab: '#ffd94a', heavy: '#ff9d3c', super: '#ff5a3c',
    block: '#7ec8ff', counter: '#ffd94a', throw: '#c9a0ff', hook: '#ff9d3c',
  };
  const color = colors[kind] || '#ffd94a';
  const count = kind === 'super' ? 14 : kind === 'heavy' ? 10 : 7;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + game.rng() * 0.6;
    const sp = 2 + game.rng() * (kind === 'super' ? 6 : 4);
    game.particles.push({
      type: 'spark', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 10 + Math.floor(game.rng() * 4), maxLife: 14,
      color, size: kind === 'super' ? 5 : 3.5,
    });
  }
  // Expanding ring at the contact point.
  game.particles.push({
    type: 'ring', x, y, vx: 0, vy: 0,
    life: 12, maxLife: 12, color, size: 6,
  });
}

export function spawnDust(game, x, y, count = 4) {
  for (let i = 0; i < count; i++) {
    game.particles.push({
      type: 'dust', x: x + (game.rng() - 0.5) * 30, y: y - game.rng() * 6,
      vx: (game.rng() - 0.5) * 1.6, vy: -0.4 - game.rng() * 0.8,
      life: 16 + Math.floor(game.rng() * 8), maxLife: 24,
      color: '#9a8a7a', size: 3 + game.rng() * 2,
    });
  }
}

export function spawnKOBurst(game, x, y) {
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const sp = 3 + game.rng() * 6;
    game.particles.push({
      type: 'spark', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2,
      life: 18 + Math.floor(game.rng() * 10), maxLife: 28,
      color: i % 3 === 0 ? '#ffd94a' : i % 3 === 1 ? '#ff9d3c' : '#ffffff',
      size: 4 + game.rng() * 2,
    });
  }
  game.particles.push({ type: 'ring', x, y, vx: 0, vy: 0, life: 20, maxLife: 20, color: '#ffffff', size: 10 });
  game.flashFrames = 4;
}

export function updateParticles(game) {
  for (const p of game.particles) {
    p.x += p.vx;
    p.y += p.vy;
    if (p.type === 'spark') p.vy += 0.12;
    if (p.type === 'dust') p.vy -= 0.02;
    if (p.type === 'ring') p.size += 3.2;
    p.life -= 1;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

export function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    if (p.type === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.type === 'spark') {
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 0.4);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
