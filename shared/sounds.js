// Little sounds made by the computer (no sound files needed).
let ctx = null;
let on = localStorage.getItem('arcade-sound') !== 'off';

export const soundOn = () => on;
export function setSound(v) { on = v; localStorage.setItem('arcade-sound', v ? 'on' : 'off'); }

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

// ---- Silly surprise sounds ----

// A puff of "shhh" noise (for sneezes and splats).
function noise(start, length, { volume = 0.3, freq = 1200 } = {}) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + start;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * length), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(), filter = a.createBiquadFilter(), gain = a.createGain();
  src.buffer = buf;
  filter.type = 'bandpass'; filter.frequency.value = freq;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t);
}

export function sneezeSound() {
  tone(400, 0, 0.35, { endFreq: 900, volume: 0.12 });      // "ahh..."
  noise(0.4, 0.35, { volume: 0.6, freq: 2500 });             // "CHOO!"
}
export function tootSound() {
  [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3].forEach((t, i) =>
    tone(110 + (i % 2) * 25, t, 0.09, { type: 'sawtooth', endFreq: 80, volume: 0.15 }));
}
export function boingSound() {
  tone(150, 0, 0.35, { endFreq: 600, volume: 0.25 });
  tone(600, 0.35, 0.3, { endFreq: 200, volume: 0.2 });
}
export function splatSound() {
  [0, 0.15, 0.3, 0.45].forEach(t => noise(t, 0.15, { volume: 0.5, freq: 600 }));
}
export function danceSound() {
  [523, 659, 784, 659, 523, 659, 784, 1047, 784, 659, 784, 523].forEach((f, i) =>
    tone(f, i * 0.15, 0.14, { type: 'square', volume: 0.08 }));
}
export function whoaSound() {
  tone(300, 0, 0.6, { endFreq: 900, volume: 0.15 });
  tone(900, 0.6, 0.6, { endFreq: 300, volume: 0.15 });
}
// Jack-in-the-box: a sudden POP, a "BOO!" and a wobbly spring.
export function jackSound() {
  noise(0, 0.12, { volume: 0.7, freq: 900 });                              // POP!
  [196, 247, 294].forEach(f => tone(f, 0.02, 0.45, { type: 'sawtooth', volume: 0.12 })); // BOO chord
  [0.45, 0.6, 0.75, 0.9].forEach((t, i) => tone(500 - i * 60, t, 0.14, { endFreq: 250 - i * 30, volume: 0.15 })); // boing-oing-oing
}

// ---- Squishy Search sounds ----

// Crunchy glitter Needoh: lots of tiny crackles.
export function crunchSound() {
  for (let k = 0; k < 14; k++) noise(k * 0.018 + Math.random() * 0.01, 0.03, { volume: 0.35, freq: 3000 + Math.random() * 3000 });
  tone(220, 0, 0.2, { endFreq: 120, volume: 0.15 });
}
// Soft, slow squish for the butter stick.
export function butterSound() {
  tone(180, 0, 0.35, { endFreq: 90, volume: 0.3 });
  noise(0.05, 0.25, { volume: 0.12, freq: 400 });
}
// "Ta-da!" for finding a new outfit.
export function outfitSound() {
  [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.1, 0.3, { type: 'triangle', volume: 0.18 }));
}
// A little "hop" for jumping.
export function jumpSound() {
  tone(300, 0, 0.15, { endFreq: 600, volume: 0.12 });
}
// "Nothing here" puff.
export function emptySound() {
  noise(0, 0.25, { volume: 0.15, freq: 700 });
}
// Trade complete!
export function tradeSound() {
  [523, 784, 659, 1047].forEach((f, i) => tone(f, i * 0.09, 0.25, { type: 'triangle', volume: 0.18 }));
}
// A BIG crunchy squish for Guess the Squishy (Gracie's idea!).
export function bigCrunchSound() {
  for (let k = 0; k < 26; k++) noise(k * 0.016 + Math.random() * 0.012, 0.035, { volume: 0.45, freq: 2000 + Math.random() * 5000 });
  tone(160, 0, 0.3, { endFreq: 70, volume: 0.25 });
}
// Right / wrong guess sounds.
export function rightSound() { [659, 880, 1319].forEach((f, i) => tone(f, i * 0.09, 0.25, { type: 'triangle', volume: 0.2 })); }
export function wrongSound() { tone(300, 0, 0.18, { type: 'square', endFreq: 200, volume: 0.08 }); tone(200, 0.18, 0.25, { type: 'square', endFreq: 140, volume: 0.08 }); }
// Christmas Town Builder: "plonk!" when you put something down, "poof" when you erase it.
export function placeSound() { tone(520, 0, 0.12, { type: 'triangle', endFreq: 300, volume: 0.18 }); tone(880, 0.05, 0.08, { type: 'sine', volume: 0.08 }); }
export function eraseSound() { noise(0, 0.18, { volume: 0.18, freq: 900 }); tone(400, 0, 0.15, { endFreq: 180, volume: 0.08 }); }
