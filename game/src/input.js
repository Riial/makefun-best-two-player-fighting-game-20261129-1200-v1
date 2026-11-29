// input.js — one keyboard, two players. P1: WASD + JKL. P2: arrows + 123.
// Input buffer (6 frames) + double-tap dash + mouse for menus. The same
// intent object drives human players and the CPU, so the AI plays by the
// same rules and never reads inputs instantly.

import { INPUT_BUFFER_FRAMES } from './config.js';

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', down: 'KeyS', up: 'KeyW',
  jab: 'KeyJ', heavy: 'KeyK', ranged: 'KeyL',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown', up: 'ArrowUp',
  jab: 'Digit1', heavy: 'Digit2', ranged: 'Digit3',
};

export function createInput() {
  return {
    held: new Set(),
    pressed: [], // codes pressed since the last tick (edge-triggered)
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };
}

export function attachInput(input, canvas) {
  const down = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.push(e.code);
    input.held.add(e.code);
  };
  const up = (e) => input.held.delete(e.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  const move = (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  };
  const click = (e) => {
    move(e);
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
  };
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mousedown', click);
  input._detach = () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    canvas.removeEventListener('mousemove', move);
    canvas.removeEventListener('mousedown', click);
  };
}

// Read the held/pressed keys into a per-fighter intent for this tick.
// `keys` is P1_KEYS or P2_KEYS; `opp` is the opponent (blocking = holding
// the direction away from them).
export function readIntent(input, keys, fighter, opp) {
  const held = (code) => input.held.has(code);
  const intent = {
    left: held(keys.left), right: held(keys.right),
    down: held(keys.down), up: held(keys.up),
    jab: input.pressed.includes(keys.jab),
    heavy: input.pressed.includes(keys.heavy),
    ranged: input.pressed.includes(keys.ranged),
    super: held(keys.jab) && held(keys.heavy),
    throw: held(keys.down) && input.pressed.includes(keys.heavy),
    dash: 0,
  };
  // Double-tap dash: same direction tapped twice within 12 frames.
  // fighter._tick is set by the main loop every tick.
  for (const [code, dir] of [[keys.left, -1], [keys.right, 1]]) {
    if (input.pressed.includes(code)) {
      if (fighter.lastTap.dir === dir && fighter._tick - fighter.lastTap.frame <= 12) {
        intent.dash = dir;
        fighter.lastTap = { dir: 0, frame: -999 };
      } else {
        fighter.lastTap = { dir, frame: fighter._tick };
      }
    }
  }
  // Blocking = holding away from the opponent: if the opponent is on
  // your left, away is right (and vice versa).
  fighter.blocking = opp.x < fighter.x ? intent.right : intent.left;
  return intent;
}

// Push an attack action into the fighter's 6-frame input buffer.
export function bufferInput(f, action, tick) {
  f.buffer.push({ action, frame: tick });
  while (f.buffer.length && tick - f.buffer[0].frame > INPUT_BUFFER_FRAMES) f.buffer.shift();
}

// Take the oldest buffered action that is still fresh, if any.
export function readBuffered(f, tick) {
  while (f.buffer.length && tick - f.buffer[0].frame > INPUT_BUFFER_FRAMES) f.buffer.shift();
  return f.buffer.length ? f.buffer.shift() : null;
}

// Clear per-tick edge state after the tick is consumed.
export function endTick(input) {
  input.pressed.length = 0;
  input.mouse.clicked = false;
}
