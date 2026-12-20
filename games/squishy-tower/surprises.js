// Silly surprises! Some empty spots hide one of these instead of a squishy.
// Everyone in the room sees it happen.
//
// To add a new surprise: add an entry below.
//   word:    the big silly word that pops up
//   message: what the message at the bottom says (label = the thing that was tapped)
//   sound:   which silly sound to play (see sounds.js)
//   play:    what happens on the screen

import { sneezeSound, tootSound, boingSound, splatSound, danceSound, whoaSound, jackSound } from '../../shared/sounds.js';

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

// Gracie's idea: a jack-in-the-box squishy that pops out HUGE!
function jackSVG() {
  return `<svg viewBox="0 0 200 260" aria-hidden="true">
    <defs><radialGradient id="jackface" cx="35%" cy="30%" r="80%">
      <stop offset="0" stop-color="#fff"/><stop offset="0.3" stop-color="#d0bfff"/><stop offset="1" stop-color="#7048e8"/>
    </radialGradient></defs>
    <!-- the spring -->
    <path class="spring" d="M100 200 L70 188 L130 176 L70 164 L130 152 L70 140 L130 128 L100 118"
      stroke="#adb5bd" stroke-width="7" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    <!-- the box, with its lid flipped open -->
    <rect x="40" y="196" width="120" height="60" rx="8" fill="#e03131" stroke="#a61e1e" stroke-width="4"/>
    <text x="100" y="238" text-anchor="middle" font-size="28">⭐</text>
    <rect x="20" y="186" width="56" height="14" rx="4" fill="#ffd43b" stroke="#e67700" stroke-width="3" transform="rotate(-35 40 196)"/>
    <!-- jester hat with jingle bells -->
    <path d="M58 52 Q40 10 12 22 Q40 34 70 66 Z" fill="#40c057" stroke="#2b8a3e" stroke-width="3"/>
    <path d="M142 52 Q160 10 188 22 Q160 34 130 66 Z" fill="#fa5252" stroke="#c92a2a" stroke-width="3"/>
    <circle cx="12" cy="22" r="9" fill="#ffd43b" stroke="#e67700" stroke-width="2"/>
    <circle cx="188" cy="22" r="9" fill="#ffd43b" stroke="#e67700" stroke-width="2"/>
    <!-- the squishy head -->
    <ellipse cx="100" cy="88" rx="62" ry="50" fill="url(#jackface)"/>
    <path d="M44 62 Q100 34 156 62 L150 72 Q100 48 50 72 Z" fill="#ffd43b" stroke="#e67700" stroke-width="2"/>
    <!-- surprised face -->
    <circle cx="78" cy="84" r="11" fill="#fff"/><circle cx="122" cy="84" r="11" fill="#fff"/>
    <circle cx="80" cy="86" r="6" fill="#2b2b2b"/><circle cx="120" cy="86" r="6" fill="#2b2b2b"/>
    <ellipse cx="100" cy="112" rx="12" ry="14" fill="#5c1a1a"/><ellipse cx="100" cy="118" rx="7" ry="5" fill="#ff8fab"/>
    <ellipse cx="60" cy="104" rx="9" ry="5" fill="#ff8fab" opacity="0.8"/>
    <ellipse cx="140" cy="104" rx="9" ry="5" fill="#ff8fab" opacity="0.8"/>
  </svg>`;
}

export const SURPRISES = {
  jack: {
    word: 'BOO!', sound: jackSound,
    message: label => `BOO! A jack-in-the-box squishy popped out of the ${label}! 😱`,
    play(floor) {
      classFor(floor, 'shake', 700);
      add(floor, 'flash', '', 500);
      add(floor, 'jack', '', 2400).innerHTML = jackSVG();
    },
  },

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
