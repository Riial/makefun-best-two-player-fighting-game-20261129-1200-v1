// audio.js — WebAudio synth sounds, no audio files. The context is
// created only after the first user gesture (click or key), so autoplay
// policy never silences the game. M toggles mute.

let ctx = null;
let muted = false;

export function unlockAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    } catch (e) {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setMuted(m) {
  muted = m;
}

export function isMuted() {
  return muted;
}

function tone(freqStart, freqEnd, duration, type, gainValue) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + duration);
  gain.gain.setValueAtTime(gainValue, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

function noiseBurst(duration, gainValue, filterFreq) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

// A light jab: short thock.
export function playHit(kind) {
  if (kind === 'heavy') {
    tone(120, 50, 0.16, 'sine', 0.5);
    noiseBurst(0.1, 0.35, 900);
  } else if (kind === 'super') {
    tone(220, 40, 0.3, 'sawtooth', 0.45);
    noiseBurst(0.2, 0.4, 1400);
  } else {
    tone(180, 120, 0.08, 'sine', 0.35);
    noiseBurst(0.06, 0.25, 1800);
  }
}

// A blocked hit: bright metallic ting.
export function playBlock() {
  tone(900, 700, 0.05, 'square', 0.16);
  tone(1350, 1100, 0.04, 'square', 0.08);
}

// K.O.: three-note jingle, low to high.
export function playKO() {
  tone(220, 220, 0.12, 'triangle', 0.4);
  setTimeout(() => tone(330, 330, 0.12, 'triangle', 0.4), 110);
  setTimeout(() => tone(440, 660, 0.22, 'triangle', 0.45), 220);
}

// Super activation: rising sweep.
export function playSuper() {
  tone(140, 880, 0.28, 'sawtooth', 0.3);
}

// Menu blip.
export function playSelect() {
  tone(600, 900, 0.06, 'sine', 0.25);
}
