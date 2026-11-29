// rng.js — seeded random (mulberry32). Every random choice in the game
// goes through one of these, so a staged screenshot renders byte-identical
// on every load. Never use Math.random() in the render path.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededRandom(seed) {
  return mulberry32(seed);
}

// Pick one element of an array with a seeded random function.
export function pickRandom(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// A small range helper: random float in [min, max).
export function rangeRandom(rng, min, max) {
  return min + rng() * (max - min);
}
