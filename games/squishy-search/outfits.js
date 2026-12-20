// Everything a character can wear. Gracie can add more!
//
// Pieces marked hidden: true start locked. They're hidden around the house
// (see OUTFIT_SPOTS in world.js) and unlock when you find them.

export const SKIN_TONES = ['#ffe0bd', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21'];

export const HAIR_COLORS = ['#2b1d0e', '#5a3825', '#a0522d', '#e8c27a', '#f5e050', '#c1440e', '#ff8fab', '#845ef7', '#4dabf7'];

export const CLOTH_COLORS = ['#e03131', '#f76707', '#fcc419', '#40c057', '#228be6', '#7048e8', '#e64980', '#ffffff', '#495057', '#212529'];

export const HAIR_STYLES = {
  short: { name: 'Short' },
  spiky: { name: 'Spiky' },
  curly: { name: 'Curly' },
  ponytail: { name: 'Ponytail' },
  long: { name: 'Long' },
  buns: { name: 'Space buns' },
};

// Tops: "colorable" ones use the shirt color you pick.
// "full: true" outfits cover the whole body (they replace the pants too).
export const TOPS = {
  tshirt: { name: 'T-shirt', colorable: true },
  hoodie: { name: 'Hoodie', colorable: true },
  sweater: { name: 'Christmas Sweater', hidden: true, emoji: '🧶' },
  elf: { name: 'Elf Outfit', hidden: true, emoji: '🧝', full: true },
  santa: { name: 'Santa Suit', hidden: true, emoji: '🎅', full: true },
  reindeer: { name: 'Reindeer Onesie', hidden: true, emoji: '🦌', full: true },
  sparkly: { name: 'Sparkly Dress', hidden: true, emoji: '✨', full: true },
  princess: { name: 'Snow Princess Gown', hidden: true, emoji: '❄️', full: true },
};

export const BOTTOMS = {
  pants: { name: 'Pants' },
  shorts: { name: 'Shorts' },
  skirt: { name: 'Skirt' },
};

export const HATS = {
  none: { name: 'No hat' },
  beanie: { name: 'Beanie' },
  santa_hat: { name: 'Santa Hat', hidden: true, emoji: '🎅' },
  elf_hat: { name: 'Elf Hat', hidden: true, emoji: '🧝' },
  antlers: { name: 'Reindeer Antlers', hidden: true, emoji: '🦌' },
  crown: { name: 'Crown', hidden: true, emoji: '👑' },
  headphones: { name: 'Headphones', hidden: true, emoji: '🎧' },
};

export const BACKS = {
  none: { name: 'Nothing' },
  cape: { name: 'Super Cape', hidden: true, emoji: '🦸' },
};

// Every hidden piece has an id like "top:santa" or "hat:crown".
export const HIDDEN_PIECES = [
  ...Object.entries(TOPS).filter(([, v]) => v.hidden).map(([k, v]) => ({ id: 'top:' + k, ...v })),
  ...Object.entries(HATS).filter(([, v]) => v.hidden).map(([k, v]) => ({ id: 'hat:' + k, ...v })),
  ...Object.entries(BACKS).filter(([, v]) => v.hidden).map(([k, v]) => ({ id: 'back:' + k, ...v })),
];
export const pieceById = id => HIDDEN_PIECES.find(p => p.id === id);

export function defaultLook(body = 'girl') {
  return {
    body,
    skin: SKIN_TONES[1],
    hairStyle: body === 'girl' ? 'ponytail' : 'short',
    hairColor: HAIR_COLORS[1],
    top: 'tshirt',
    topColor: body === 'girl' ? '#e64980' : '#228be6',
    bottom: body === 'girl' ? 'skirt' : 'pants',
    bottomColor: body === 'girl' ? '#7048e8' : '#495057',
    shoeColor: '#ffffff',
    hat: 'none',
    back: 'none',
  };
}

// Make sure a look (maybe from another player) only uses real options.
export function cleanLook(look) {
  const d = defaultLook(look?.body === 'boy' ? 'boy' : 'girl');
  if (!look || typeof look !== 'object') return d;
  const color = (v, fallback) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
  return {
    body: d.body,
    skin: color(look.skin, d.skin),
    hairStyle: HAIR_STYLES[look.hairStyle] ? look.hairStyle : d.hairStyle,
    hairColor: color(look.hairColor, d.hairColor),
    top: TOPS[look.top] ? look.top : d.top,
    topColor: color(look.topColor, d.topColor),
    bottom: BOTTOMS[look.bottom] ? look.bottom : d.bottom,
    bottomColor: color(look.bottomColor, d.bottomColor),
    shoeColor: color(look.shoeColor, d.shoeColor),
    hat: HATS[look.hat] ? look.hat : 'none',
    back: BACKS[look.back] ? look.back : 'none',
  };
}
