// moves.js — the move state machine: startup / active / recovery.
// A move is data (see config.js FRAME_DATA); this file turns it into
// timing, hitboxes and cancels. One hit per move per target.

import { GROUND_Y } from './config.js';

// Start a move. Returns false when the fighter cannot act right now.
export function startMove(f, moveId) {
  if (f.state === 'attack' || f.state === 'hitstun' || f.state === 'blockstun'
    || f.state === 'dizzy' || f.state === 'down' || f.state === 'ko') return false;
  const move = f.def.moves[moveId];
  if (!move) return false;
  if (moveId === 'super' && f.meter < 50) return false;
  if (moveId === 'super') f.meter -= 50;
  f.move = move;
  f.moveFrame = 0;
  f.moveHasHit = false;
  f.state = 'attack';
  f.stateFrame = 0;
  f.crouching = false;
  return true;
}

// Advance the active move one tick. Returns an object describing the phase:
// { phase: 'startup'|'active'|'recovery'|'done', hitbox: rect|null }.
export function advanceMove(f) {
  const move = f.move;
  if (!move) return { phase: 'done', hitbox: null };
  f.moveFrame += 1;
  const total = move.startup + move.active + move.recovery;
  if (f.moveFrame <= move.startup) {
    return { phase: 'startup', hitbox: null };
  }
  if (f.moveFrame <= move.startup + move.active) {
    return { phase: 'active', hitbox: moveHitbox(f, move) };
  }
  if (f.moveFrame >= total) {
    const done = move;
    f.move = null;
    f.moveFrame = 0;
    f.state = 'idle';
    f.stateFrame = 0;
    return { phase: 'done', hitbox: null, finished: done };
  }
  return { phase: 'recovery', hitbox: null };
}

// The attack hitbox while the move is active: a rect reaching `range`
// pixels from the attacker's centre, at torso height. Attack boxes are
// deliberately conservative — visual reach + 4px only, never a gift.
export function moveHitbox(f, move) {
  if (move.kind === 'ranged' || move.kind === 'throw') return null;
  const reach = move.range;
  const h = f.crouching ? f.def.crouchHeight : f.def.height;
  const top = GROUND_Y - h * 0.72 - f.y;
  const boxH = Math.max(34, h * 0.34);
  const x = f.facing === 1 ? f.x : f.x - reach;
  return { x, y: top, w: reach, h: boxH };
}

// Is the fighter in a state where a buffered input may cancel into a move?
export function canCancel(f) {
  if (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch') return true;
  // Late recovery can be cancelled into the next move (tight links).
  if (f.state === 'attack' && f.move) {
    const total = f.move.startup + f.move.active + f.move.recovery;
    return f.moveFrame >= total - 3;
  }
  return false;
}

// Cancel the current move into another one (used for buffered links).
export function cancelInto(f, moveId) {
  if (!canCancel(f)) return false;
  return startMove(f, moveId);
}

// Throw attempt: needs a close, grounded, throwable defender.
export function throwHitbox(f, move) {
  const reach = move.range;
  const x = f.facing === 1 ? f.x : f.x - reach;
  return { x, y: GROUND_Y - 90 - f.y, w: reach, h: 90 };
}
