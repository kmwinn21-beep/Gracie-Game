// Silly surprises! Some empty spots hide one of these instead of a squishy.
// Everyone in the room sees it happen.
//
// To add a new surprise: add an entry below.
//   word:    the big silly word that pops up
//   message: what the message at the bottom says (label = the thing that was tapped)
//   sound:   which silly sound to play (see sounds.js)
//   play:    what happens on the screen

import { sneezeSound, tootSound, boingSound, splatSound, danceSound, whoaSound } from './sounds.js';

// Adds a short-lived element, then removes it.
function add(parent, className, text, ms, style = {}) {
  const el = document.createElement('div');
  el.className = className;
  el.textContent = text;
  for (const [k, v] of Object.entries(style)) {
    if (k.startsWith('--')) el.style.setProperty(k, v); else el.style[k] = v;
  }
  parent.appendChild(el);
  setTimeout(() => el.remove(), ms);
  return el;
}

// Adds a class for a while (for shaking, flipping, dancing...).
function classFor(el, cls, ms) {
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

const where = btn => ({ left: btn.style.left, top: btn.style.top });

export const SURPRISES = {
  sneeze: {
    word: 'ACHOO!', sound: sneezeSound,
    message: label => `ACHOO! The ${label} sneezed! 🤧`,
    play(floor, btn) {
      classFor(floor, 'shake', 700);
      for (let k = 0; k < 14; k++) {
        add(floor, 'blow', '❄️', 1400, {
          ...where(btn), animationDelay: k * 0.03 + 's',
          '--dy': (Math.random() * 30 - 15) + 'cqw',
        });
      }
    },
  },

  toot: {
    word: 'PFFFT!', sound: tootSound,
    message: label => `PFFFT! There was a whoopee cushion in the ${label}! 💨`,
    play(floor, btn) {
      classFor(btn.querySelector('.deco'), 'wobble', 1200);
      for (let k = 0; k < 3; k++) add(floor, 'cloud', '💨', 1800, { ...where(btn), animationDelay: k * 0.2 + 's' });
    },
  },

  frog: {
    word: 'RIBBIT!', sound: boingSound,
    message: label => `RIBBIT! A frog jumped out of the ${label}! 🐸`,
    play(floor, btn) {
      const goRight = parseFloat(btn.style.left) < 50;
      add(floor, 'frog ' + (goRight ? 'right' : 'left'), '🐸', 2600, where(btn));
    },
  },

  snowball: {
    word: 'SPLAT!', sound: splatSound,
    message: () => 'SPLAT! Snowball fight! ⚪',
    play() {
      for (let k = 0; k < 6; k++) {
        add(document.body, 'splat', '', 3200, {
          left: 5 + Math.random() * 80 + 'vw', top: 10 + Math.random() * 70 + 'vh',
          animationDelay: k * 0.15 + 's',
        });
      }
    },
  },

  dance: {
    word: '🎶 DANCE PARTY! 🎶', sound: danceSound,
    message: () => 'Dance party! Everything is dancing! 🎶',
    play(floor) {
      classFor(floor, 'dance', 3600);
      for (let k = 0; k < 8; k++) {
        add(floor, 'note', k % 2 ? '🎵' : '🎶', 3000, { left: 8 + k * 12 + '%', top: '70%', animationDelay: k * 0.25 + 's' });
      }
    },
  },

  flip: {
    word: 'WHOA!', sound: whoaSound,
    message: () => 'WHOA! The whole floor flipped upside down! 🙃',
    play(floor) { classFor(floor, 'flip', 2600); },
  },
};

export function randomSurprise() {
  const kinds = Object.keys(SURPRISES);
  return kinds[Math.floor(Math.random() * kinds.length)];
}

export function playSurprise(type, floor, btn) {
  const s = SURPRISES[type];
  if (!s) return;
  s.sound();
  add(floor, 'silly-word', s.word, 1600, where(btn));
  s.play(floor, btn);
}
