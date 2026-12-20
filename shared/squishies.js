// All the squishies that can hide in the tower, and how to draw them.
//
// To add a new kind: add an entry to SQUISHIES below.
//   name:    shown in the Squishy Guide
//   a:       used in "Gracie found a ___!"
//   chance:  how often it hides (bigger = more often; 0 = never by chance)
//   points:  how many points it's worth (1 if not given)
//   note:    extra words for the Squishy Guide
//   colors:  pairs of [light, dark] colors it can come in
//   draw:    makes the picture (a 100 x 100 drawing)

let uid = 0;

const face = (y, gap = 12) => `
  <circle cx="${50 - gap}" cy="${y}" r="4.5" fill="#2b2b2b"/><circle cx="${50 + gap}" cy="${y}" r="4.5" fill="#2b2b2b"/>
  <circle cx="${51 - gap}" cy="${y - 1.5}" r="1.4" fill="#fff"/><circle cx="${51 + gap}" cy="${y - 1.5}" r="1.4" fill="#fff"/>
  <path d="M45 ${y + 9} Q50 ${y + 15} 55 ${y + 9}" stroke="#2b2b2b" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="${50 - gap - 10}" cy="${y + 9}" rx="6" ry="3.5" fill="#ff8fab" opacity="0.7"/>
  <ellipse cx="${50 + gap + 10}" cy="${y + 9}" rx="6" ry="3.5" fill="#ff8fab" opacity="0.7"/>`;

const shiny = ([light, dark]) => {
  const id = 'g' + uid++;
  return [id, `<defs><radialGradient id="${id}" cx="35%" cy="30%" r="80%">
    <stop offset="0" stop-color="#fff"/><stop offset="0.3" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
  </radialGradient></defs>`];
};

const svg = inner => `<svg viewBox="0 0 100 100" aria-hidden="true">${inner}</svg>`;

// A round, squishy Needoh with a shiny spot and a happy face.
export function needohSVG(color) {
  const [id, defs] = shiny(color);
  return svg(`${defs}<ellipse cx="50" cy="58" rx="45" ry="39" fill="url(#${id})"/>${face(56)}`);
}

export const SQUISHIES = {
  needoh: {
    name: 'Needoh', a: 'a Needoh', chance: 3,
    colors: [['#ffc9de', '#e64980'], ['#a5d8ff', '#1c7ed6'], ['#b2f2bb', '#2f9e44'],
             ['#d0bfff', '#7048e8'], ['#ffec99', '#f59f00'], ['#ffd8a8', '#e8590c']],
    draw: needohSVG,
  },

  dumpling: {
    name: 'Dumpling', a: 'a dumpling', chance: 3,
    colors: [['#fff8ec', '#e0cba4']],
    draw: ([light, dark]) => svg(`
      <path d="M6 72 Q6 30 50 24 Q94 30 94 72 Q50 86 6 72Z" fill="${light}" stroke="${dark}" stroke-width="3"/>
      <path d="M28 36 Q33 44 31 52 M40 29 Q43 39 42 48 M60 29 Q57 39 58 48 M72 36 Q67 44 69 52"
        stroke="${dark}" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${face(61, 10)}`),
  },

  kitty: {
    name: 'Squishy Kitty', a: 'a squishy kitty', chance: 1,
    colors: [['#ffd8a8', '#f08c00'], ['#e9ecef', '#868e96'], ['#ffffff', '#ced4da']],
    draw: color => {
      const [id, defs] = shiny(color);
      return svg(`${defs}
        <polygon points="14,44 22,10 44,32" fill="${color[1]}"/><polygon points="86,44 78,10 56,32" fill="${color[1]}"/>
        <polygon points="21,36 25,20 35,31" fill="#ffc9de"/><polygon points="79,36 75,20 65,31" fill="#ffc9de"/>
        <ellipse cx="50" cy="60" rx="42" ry="34" fill="url(#${id})"/>
        ${face(56)}
        <path d="M12 60 L28 62 M12 70 L28 67 M88 60 L72 62 M88 70 L72 67" stroke="#495057" stroke-width="2" stroke-linecap="round"/>`);
    },
  },

  penguin: {
    name: 'Penguin', a: 'a penguin', chance: 1,
    colors: [['#495057', '#212529']],
    draw: color => {
      const [id, defs] = shiny(color);
      return svg(`${defs}
        <ellipse cx="30" cy="92" rx="10" ry="5" fill="#fd7e14"/><ellipse cx="70" cy="92" rx="10" ry="5" fill="#fd7e14"/>
        <ellipse cx="50" cy="54" rx="38" ry="40" fill="url(#${id})"/>
        <ellipse cx="50" cy="60" rx="27" ry="30" fill="#f8f9fa"/>
        ${face(48, 11)}
        <polygon points="44,56 56,56 50,64" fill="#fd7e14"/>
        <path d="M18 72 Q50 84 82 72 L80 80 Q50 92 20 80Z" fill="#e03131"/>
        <rect x="62" y="78" width="9" height="16" rx="3" fill="#e03131"/>`);
    },
  },

  strawberry: {
    name: 'Strawberry', a: 'a strawberry', chance: 1,
    colors: [['#ff8787', '#e03131']],
    draw: color => {
      const [id, defs] = shiny(color);
      const seeds = [[28, 44], [72, 44], [36, 76], [64, 76], [50, 84], [22, 58], [78, 58]]
        .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="3" fill="#ffe066"/>`).join('');
      return svg(`${defs}
        <path d="M50 94 Q10 72 10 46 Q10 22 34 24 Q44 25 50 30 Q56 25 66 24 Q90 22 90 46 Q90 72 50 94Z" fill="url(#${id})"/>
        <path d="M50 32 L34 16 L46 22 L50 8 L54 22 L66 16 Z" fill="#40c057"/>
        ${seeds}${face(52)}`);
    },
  },

  gingerbread: {
    name: 'Gingerbread Buddy', a: 'a gingerbread buddy', chance: 1,
    colors: [['#e8a462', '#a0612b']],
    draw: color => {
      const [id, defs] = shiny(color);
      return svg(`${defs}<g fill="url(#${id})">
        <ellipse cx="18" cy="56" rx="14" ry="9" transform="rotate(-20 18 56)"/>
        <ellipse cx="82" cy="56" rx="14" ry="9" transform="rotate(20 82 56)"/>
        <ellipse cx="36" cy="88" rx="11" ry="10"/><ellipse cx="64" cy="88" rx="11" ry="10"/>
        <ellipse cx="50" cy="66" rx="26" ry="24"/>
        <circle cx="50" cy="32" r="24"/></g>
        ${face(30, 9)}
        <path d="M8 56 l4 -4 l4 4 l4 -4 M80 52 l4 4 l4 -4 l4 4" stroke="#fff" stroke-width="2" fill="none"/>
        <circle cx="50" cy="60" r="4" fill="#e03131"/><circle cx="50" cy="73" r="4" fill="#2f9e44"/>`);
    },
  },

  bunny: {
    name: 'Bunny Mochi', a: 'a bunny mochi', chance: 1,
    colors: [['#fff0f6', '#faa2c1'], ['#f3f0ff', '#b197fc'], ['#e6fcf5', '#63e6be']],
    draw: color => {
      const [id, defs] = shiny(color);
      return svg(`${defs}
        <ellipse cx="36" cy="26" rx="9" ry="24" fill="${color[0]}" stroke="${color[1]}" stroke-width="2"/>
        <ellipse cx="64" cy="26" rx="9" ry="24" fill="${color[0]}" stroke="${color[1]}" stroke-width="2"/>
        <ellipse cx="36" cy="28" rx="4" ry="15" fill="#ffc9de"/><ellipse cx="64" cy="28" rx="4" ry="15" fill="#ffc9de"/>
        <ellipse cx="50" cy="66" rx="44" ry="30" fill="url(#${id})"/>
        ${face(64)}`);
    },
  },
};

// ---------- The GLITTERY NEEDOH (rare, sparkly and crunchy!) ----------
// Tiny repeatable random numbers, so the glitter always looks the same.
const seeded = s => () => (s = (s * 9301 + 49297) % 233280) / 233280;

export function glitterSVG([light, dark]) {
  const rnd = seeded(light.charCodeAt(1) * 7 + 3);
  let dots = '';
  for (let k = 0; k < 60; k++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 40;
    dots += `<circle cx="${(50 + Math.cos(a) * r).toFixed(1)}" cy="${(58 + Math.sin(a) * r * 0.85).toFixed(1)}" r="${(0.8 + rnd() * 1.6).toFixed(1)}" fill="${['#ffffff', '#fff3bf', dark, '#e599f7'][k % 4]}" opacity="0.9"/>`;
  }
  const star = (x, y, r) => `<path d="M${x} ${y - r} L${x + r * 0.25} ${y - r * 0.25} L${x + r} ${y} L${x + r * 0.25} ${y + r * 0.25} L${x} ${y + r} L${x - r * 0.25} ${y + r * 0.25} L${x - r} ${y} L${x - r * 0.25} ${y - r * 0.25}Z" fill="#fff"/>`;
  const id = 'gl' + light.slice(1);
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs><radialGradient id="${id}" cx="35%" cy="30%" r="80%">
      <stop offset="0" stop-color="#fff"/><stop offset="0.3" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
    </radialGradient></defs>
    <ellipse cx="50" cy="58" rx="45" ry="39" fill="url(#${id})"/>${dots}
    <circle cx="38" cy="56" r="4.5" fill="#2b2b2b"/><circle cx="62" cy="56" r="4.5" fill="#2b2b2b"/>
    <path d="M43 67 Q50 74 57 67" stroke="#2b2b2b" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${star(14, 22, 8)}${star(86, 30, 6)}${star(88, 88, 5)}${star(10, 84, 4)}
  </svg>`;
}

SQUISHIES.glitter = {
  name: 'Glittery Needoh', a: 'a GLITTERY NEEDOH', chance: 0.6, points: 6, note: 'rare and CRUNCHY! worth 6',
  colors: [['#ffc9de', '#e64980'], ['#d0bfff', '#7048e8'], ['#a5d8ff', '#1c7ed6'], ['#ffec99', '#f59f00'], ['#b2f2bb', '#2f9e44']],
  draw: glitterSVG,
};

// One golden squishy hides somewhere in the whole tower each game.
SQUISHIES.golden = {
  name: 'Golden Squishy', a: 'the GOLDEN squishy', chance: 0, points: 5, note: 'super rare! worth 5',
  colors: [['#fff3bf', '#f08c00']],
  draw: color => {
    const [id, defs] = shiny(color);
    const sparkle = (x, y, r) => `<path d="M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3}Z" fill="#fff9db"/>`;
    return svg(`${defs}
      <ellipse cx="50" cy="60" rx="44" ry="37" fill="url(#${id})" stroke="#e67700" stroke-width="2"/>
      <path d="M30 26 L34 8 L42 18 L50 4 L58 18 L66 8 L70 26 Z" fill="#fcc419" stroke="#e67700" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="50" cy="16" r="3" fill="#e03131"/><circle cx="38" cy="20" r="2.4" fill="#1c7ed6"/><circle cx="62" cy="20" r="2.4" fill="#2f9e44"/>
      ${face(58)}
      ${sparkle(12, 30, 7)}${sparkle(90, 40, 6)}${sparkle(86, 90, 5)}`);
  },
};

// How many points a kind is worth.
export const pointsFor = kind => SQUISHIES[kind]?.points || 1;

// Picks a squishy kind, using each kind's "chance". Kinds in skip never come up.
export function randomKind(skip = []) {
  const kinds = Object.keys(SQUISHIES).filter(k => !skip.includes(k));
  let roll = Math.random() * kinds.reduce((n, k) => n + SQUISHIES[k].chance, 0);
  for (const k of kinds) if ((roll -= SQUISHIES[k].chance) < 0) return k;
  return kinds[0];
}

// Draw a squishy of this kind (color is a number; it wraps around the kind's colors).
export function drawSquishy(kind, color = 0) {
  const k = SQUISHIES[kind] || SQUISHIES.needoh;
  return k.draw(k.colors[color % k.colors.length]);
}
