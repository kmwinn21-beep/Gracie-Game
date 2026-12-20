// Little sounds made by the computer (no sound files needed).
let ctx = null;
let on = localStorage.getItem('tower-sound') !== 'off';

export const soundOn = () => on;
export function setSound(v) { on = v; localStorage.setItem('tower-sound', v ? 'on' : 'off'); }

function audio() {
  if (!on) return null;
  ctx ||= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, length, { type = 'sine', endFreq = freq, volume = 0.25 } = {}) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + start;
  const osc = a.createOscillator(), gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(endFreq, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(a.destination);
  osc.start(t); osc.stop(t + length);
}

// A soft "squish!"
export function squishSound() {
  const f = 260 + Math.random() * 80;
  tone(f, 0, 0.18, { endFreq: f * 0.45, volume: 0.3 });
}
// Happy "you found one!" notes.
export function foundSound() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.25, { type: 'triangle', volume: 0.2 }));
}
// Jingle bells-ish for clearing a floor.
export function clearedSound() {
  [659, 659, 659, 0, 659, 659, 659, 0, 659, 784, 523, 587, 659].forEach((f, i) => f && tone(f, i * 0.13, 0.2, { type: 'triangle', volume: 0.18 }));
}
// Big finish!
export function winSound() {
  [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.14, 0.35, { type: 'triangle', volume: 0.2 }));
}
// Magical twinkly sound for the golden squishy!
export function goldenSound() {
  [1047, 1319, 1568, 2093, 1568, 2093, 2637].forEach((f, i) => tone(f, i * 0.07, 0.4, { type: 'sine', volume: 0.18 }));
  [523, 784, 1047].forEach((f, i) => tone(f, 0.5 + i * 0.12, 0.6, { type: 'triangle', volume: 0.15 }));
}
