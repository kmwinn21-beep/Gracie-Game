// Insides of buildings! Walk through a door and you're in a room.
// Houses and shops come with themed furniture; buildings you make from blocks
// (with a Door block) start empty so you can decorate them. You can add furniture
// to any room with the Decorate button.
//
// A room is a grid of ROOM.w x ROOM.d squares. Square (0,0) is the back-left corner;
// the door is in the middle of the front wall (the z = ROOM.d side).
// Every room is built far away from the town (see roomOrigin), so it never bumps into it.

import * as THREE from 'three';
import { mat, box, ball, cone, cyl, glow, glowMat, sign, bulbs, wreath, presents, bigTree, BULBS } from './catalog.js';

export const ROOM = { w: 8, d: 6, h: 1.9 };
export const MAX_FURNITURE = 40;
// squares kept empty so you can always walk in and out
const DOORWAY = new Set(['3,5', '4,5', '3,4', '4,4']);

// ---------- Which buildings have insides ----------
// door: where the door is on the front of the model (sideways from the middle)
const BUILDINGS = {
  cottage: { door: 0, theme: 'cottage' }, bighouse: { door: 0, theme: 'bighouse' }, pinkhouse: { door: 0, theme: 'pinkhouse' },
  cabin: { door: -0.4, theme: 'cabin' }, gingerbread: { door: 0, theme: 'gingerbread' }, igloo: { door: 0, theme: 'igloo' },
  santa: { door: 0, theme: 'santa' }, bakery: { door: 0.94, theme: 'bakery' }, toyshop: { door: 0.94, theme: 'toyshop' },
  cafe: { door: 0.94, theme: 'cafe' }, candy: { door: 0.94, theme: 'candy' }, postoffice: { door: 0.94, theme: 'postoffice' },
  squishyshop: { door: 0.94, theme: 'squishyshop' }, townhall: { door: 0, theme: 'townhall' },
  door: { door: 0, theme: 'custom' }, // a Door block in something you built
};
export const hasInside = item => Boolean(item && BUILDINGS[item.t] && (item.t !== 'door' || !item.y));

// Where a room is built: far from town, one spot per square of the map.
export const roomOrigin = item => ({ x: 400 + item.x * 12, z: 400 + item.z * 12 });

// Which way is "front" for a thing turned r times (r = 0..3).
export const frontDir = r => [[0, 1], [-1, 0], [0, -1], [1, 0]][((r % 4) + 4) % 4];
const sideDir = r => [[1, 0], [0, 1], [-1, 0], [0, -1]][((r % 4) + 4) % 4];

// The spot just outside a building's door (box = the building's bumping box in the world).
export function doorSpot(item, box) {
  const [nx, nz] = frontDir(item.r), [sx, sz] = sideDir(item.r);
  const cx = (box.x0 + box.x1) / 2, cz = (box.z0 + box.z1) / 2;
  const half = nx ? (box.x1 - box.x0) / 2 : (box.z1 - box.z0) / 2;
  const off = BUILDINGS[item.t]?.door || 0;
  return { x: cx + nx * half + sx * off, z: cz + nz * half + sz * off, nx, nz };
}

// ---------- Furniture ----------
// w, d: squares it takes up. flat: you can walk over it (rugs).
const F = (name, emoji, cat, w, d, build, more = {}) => ({ name, emoji, cat, w, d, build, ...more });
const WOOD = '#a0612b', DARK = '#5c3b1e';
const lamp = glowMat('#fff3bf', 0.4, 1.6), fire = glowMat('#ff922b', 0.8, 1.8), screen = glowMat('#74c0fc', 0.6, 1.4);
const sky = glowMat('#a5d8ff', 0.5, 0.15), sparkle = glowMat('#e599f7', 0.5, 1.4);

function legs(g, w, d, h, color = DARK, t = 0.05) {
  for (const x of [-w / 2 + t, w / 2 - t]) for (const z of [-d / 2 + t, d / 2 - t]) box(g, t, h, t, color, x, 0, z);
}
function shelfUnit(g, w, h, d, color, rows, fill) {
  box(g, w, h, 0.05, color, 0, 0, -d / 2 + 0.025);
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) box(g, 0.05, h, d, color, x, 0, 0);
  for (let k = 0; k <= rows; k++) {
    const y = k * (h - 0.05) / rows;
    box(g, w, 0.04, d, color, 0, y, 0);
    if (k < rows && fill) fill(y + 0.04, k);
  }
}
const pick = (arr, k) => arr[k % arr.length];
const TOYS = ['#e03131', '#1c7ed6', '#fcc419', '#51cf66', '#ae3ec9', '#ff922b', '#f783ac'];

export const FURNITURE = {
  // home
  sofa: F('Sofa', '🛋️', 'home', 2, 1, c => {
    const g = new THREE.Group(); c = c || '#e64980';
    box(g, 1.7, 0.22, 0.65, c, 0, 0.05, 0.02); box(g, 1.7, 0.5, 0.16, c, 0, 0.05, -0.27);
    for (const x of [-0.82, 0.82]) box(g, 0.14, 0.36, 0.65, c, x, 0.05, 0.02);
    for (const x of [-0.4, 0.4]) box(g, 0.72, 0.08, 0.5, '#ffffff', x, 0.27, 0.06).material = mat('#fff0f6');
    box(g, 1.6, 0.05, 0.6, DARK, 0, 0, 0.02); return g;
  }),
  armchair: F('Comfy Chair', '💺', 'home', 1, 1, c => {
    const g = new THREE.Group(); c = c || '#1c7ed6';
    box(g, 0.7, 0.22, 0.62, c, 0, 0.05, 0.03); box(g, 0.7, 0.55, 0.15, c, 0, 0.05, -0.26);
    for (const x of [-0.31, 0.31]) box(g, 0.1, 0.36, 0.62, c, x, 0.05, 0.03);
    box(g, 0.5, 0.07, 0.45, '#fff9db', 0, 0.27, 0.06); return g;
  }),
  bed: F('Bed', '🛏️', 'home', 1, 2, c => {
    const g = new THREE.Group(); c = c || '#9775fa';
    box(g, 0.85, 0.2, 1.75, WOOD, 0, 0.06, 0); legs(g, 0.85, 1.75, 0.06);
    box(g, 0.8, 0.1, 1.7, '#ffffff', 0, 0.26, 0); box(g, 0.82, 0.05, 1.15, c, 0, 0.34, 0.27);
    box(g, 0.55, 0.1, 0.25, '#fff9db', 0, 0.36, -0.65);
    box(g, 0.9, 0.6, 0.08, WOOD, 0, 0, -0.86); return g;
  }),
  table: F('Table', '🍽️', 'home', 2, 1, () => {
    const g = new THREE.Group();
    box(g, 1.5, 0.06, 0.75, WOOD, 0, 0.4, 0); legs(g, 1.4, 0.65, 0.4);
    box(g, 1.3, 0.01, 0.25, '#e03131', 0, 0.46, 0);
    for (const x of [-0.45, 0, 0.45]) { cyl(g, 0.09, 0.02, '#ffffff', x, 0.46, 0.18); cyl(g, 0.09, 0.02, '#ffffff', x, 0.46, -0.18); }
    cyl(g, 0.03, 0.15, '#fff3bf', 0, 0.47, 0); ball(g, 0.03, lamp, 0, 0.65, 0); return g;
  }),
  chair: F('Chair', '🪑', 'home', 1, 1, c => {
    const g = new THREE.Group(); c = c || WOOD;
    box(g, 0.42, 0.05, 0.42, c, 0, 0.25, 0); legs(g, 0.42, 0.42, 0.25);
    box(g, 0.42, 0.4, 0.05, c, 0, 0.25, -0.19); return g;
  }),
  lamp: F('Lamp', '💡', 'home', 1, 1, () => {
    const g = new THREE.Group();
    cyl(g, 0.14, 0.03, DARK, 0, 0, 0); cyl(g, 0.025, 0.95, DARK, 0, 0, 0);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.25, 12), lamp); shade.position.set(0, 1.0, 0); g.add(shade);
    glow(g, 0, 0.95, 0, 1.1, '#ffe8a3'); return g;
  }),
  rug: F('Rug', '🟥', 'home', 2, 2, c => {
    const g = new THREE.Group(); c = c || '#c92a2a';
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), mat(c)); m.rotation.x = -Math.PI / 2; m.position.y = 0.012; g.add(m);
    const m2 = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.65, 24), mat('#fff9db')); m2.rotation.x = -Math.PI / 2; m2.position.y = 0.016; g.add(m2);
    return g;
  }, { flat: true }),
  bookshelf: F('Bookshelf', '📚', 'home', 1, 1, () => {
    const g = new THREE.Group();
    shelfUnit(g, 0.85, 1.4, 0.35, DARK, 4, (y, k) => { for (let n = 0; n < 6; n++) box(g, 0.09, 0.22 + (n % 3) * 0.03, 0.25, pick(TOYS, n + k * 2), -0.3 + n * 0.12, y, 0.02); });
    return g;
  }),
  tv: F('TV', '📺', 'home', 2, 1, () => {
    const g = new THREE.Group();
    box(g, 1.4, 0.35, 0.45, DARK, 0, 0, -0.1); box(g, 1.1, 0.62, 0.06, '#212529', 0, 0.42, -0.15);
    box(g, 1.0, 0.54, 0.02, screen, 0, 0.46, -0.11); return g;
  }),
  plant: F('Plant', '🪴', 'home', 1, 1, () => {
    const g = new THREE.Group();
    cyl(g, 0.17, 0.3, '#e8590c', 0, 0, 0);
    for (let k = 0; k < 7; k++) { const a = k * 0.9; ball(g, 0.16, '#2b8a3e', Math.cos(a) * 0.12, 0.45 + (k % 3) * 0.12, Math.sin(a) * 0.12); }
    return g;
  }),
  piano: F('Piano', '🎹', 'home', 2, 1, () => {
    const g = new THREE.Group();
    box(g, 1.4, 0.9, 0.4, '#212529', 0, 0, -0.2); box(g, 1.4, 0.06, 0.3, '#212529', 0, 0.45, 0.12);
    box(g, 1.3, 0.04, 0.22, '#ffffff', 0, 0.51, 0.12);
    for (let k = 0; k < 9; k++) box(g, 0.05, 0.03, 0.12, '#000000', -0.56 + k * 0.14, 0.55, 0.08);
    box(g, 0.7, 0.05, 0.3, '#212529', 0, 0.26, 0.5); legs(g, 0.7, 0.3, 0.26, '#212529'); return g;
  }),
  toybox: F('Toy Box', '🧸', 'home', 1, 1, c => {
    const g = new THREE.Group(); c = c || '#fcc419';
    box(g, 0.7, 0.42, 0.5, c, 0, 0, 0); box(g, 0.72, 0.05, 0.52, '#e03131', 0, 0.42, 0);
    ball(g, 0.1, '#1c7ed6', -0.15, 0.55, 0); box(g, 0.14, 0.14, 0.14, '#51cf66', 0.15, 0.47, 0.05); return g;
  }),
  teddy: F('Teddy Bear', '🧸', 'home', 1, 1, () => {
    const g = new THREE.Group(), b = '#b07a4a';
    ball(g, 0.2, b, 0, 0.2, 0); ball(g, 0.14, b, 0, 0.5, 0.02);
    for (const x of [-0.1, 0.1]) ball(g, 0.055, b, x, 0.63, 0);
    for (const x of [-0.18, 0.18]) ball(g, 0.07, b, x, 0.25, 0.08);
    ball(g, 0.05, '#f8f0e3', 0, 0.47, 0.14); ball(g, 0.02, '#000', 0, 0.49, 0.18);
    box(g, 0.22, 0.05, 0.05, '#e03131', 0, 0.36, 0.1); return g;
  }),
  beanbag: F('Beanbag', '🫘', 'home', 1, 1, c => {
    const g = new THREE.Group(); const m = ball(g, 0.36, c || '#f783ac', 0, 0.2, 0); m.scale.set(0.36, 0.24, 0.36); return g;
  }),
  fridge: F('Fridge', '🧊', 'home', 1, 1, () => {
    const g = new THREE.Group();
    box(g, 0.7, 1.45, 0.6, '#f1f3f5', 0, 0, -0.1); box(g, 0.7, 0.02, 0.02, '#adb5bd', 0, 0.95, 0.21);
    box(g, 0.04, 0.3, 0.04, '#868e96', 0.25, 1.05, 0.22); box(g, 0.04, 0.3, 0.04, '#868e96', 0.25, 0.55, 0.22); return g;
  }),
  kitchen: F('Kitchen Counter', '🍳', 'home', 2, 1, () => {
    const g = new THREE.Group();
    box(g, 1.8, 0.55, 0.55, '#ffffff', 0, 0, -0.15); box(g, 1.85, 0.06, 0.6, '#868e96', 0, 0.55, -0.15);
    for (const x of [-0.6, 0, 0.6]) box(g, 0.5, 0.4, 0.02, '#dee2e6', x, 0.08, 0.13);
    cyl(g, 0.12, 0.12, '#343a40', -0.5, 0.61, -0.15); cyl(g, 0.1, 0.05, '#c92a2a', 0.4, 0.61, -0.1); return g;
  }),
  // Christmas
  tree: F('Christmas Tree', '🎄', 'xmas', 1, 1, () => {
    const g = bigTree(); g.scale.setScalar(0.34); return g;
  }),
  fireplace: F('Fireplace', '🔥', 'xmas', 2, 1, () => {
    const g = new THREE.Group();
    box(g, 1.6, 1.0, 0.45, '#a9463c', 0, 0, -0.2); box(g, 1.8, 0.1, 0.55, '#f1f3f5', 0, 1.0, -0.18);
    box(g, 0.8, 0.55, 0.1, '#212529', 0, 0, 0.0); box(g, 0.6, 0.25, 0.08, fire, 0, 0.05, 0.03);
    glow(g, 0, 0.3, 0.2, 1.2, '#ffa94d');
    for (const [x, c] of [[-0.55, '#e03131'], [0, '#2b8a3e'], [0.55, '#e03131']]) { box(g, 0.16, 0.28, 0.06, c, x, 0.68, 0.1); box(g, 0.18, 0.07, 0.07, '#ffffff', x, 0.9, 0.1); }
    bulbs(g, -0.85, 0.08, 0.85, 0.08, 1.08, 10, 0.05); return g;
  }),
  presents: F('Presents', '🎁', 'xmas', 1, 1, () => { const g = presents(); g.scale.setScalar(0.8); return g; }),
  stocking: F('Stockings', '🧦', 'xmas', 1, 1, () => {
    const g = new THREE.Group();
    box(g, 0.9, 0.05, 0.1, WOOD, 0, 0.95, -0.4);
    for (const [x, c] of [[-0.25, '#e03131'], [0.05, '#2b8a3e'], [0.3, '#1c7ed6']]) { box(g, 0.14, 0.3, 0.05, c, x, 0.62, -0.37); box(g, 0.16, 0.07, 0.06, '#fff', x, 0.88, -0.37); }
    return g;
  }, { flat: true }),
  snowglobe: F('Snow Globe', '🔮', 'xmas', 1, 1, () => {
    const g = new THREE.Group();
    cyl(g, 0.2, 0.35, WOOD, 0, 0, 0); cyl(g, 0.25, 0.12, '#c92a2a', 0, 0.35, 0);
    ball(g, 0.25, mat('#d0ebff', { opacity: 0.45 }), 0, 0.68, 0);
    cone(g, 0.08, 0.22, '#2b8a3e', 0, 0.48, 0); return g;
  }),
  // shops
  counter: F('Shop Counter', '🛎️', 'shop', 2, 1, c => {
    const g = new THREE.Group(); c = c || '#e9ecef';
    box(g, 1.8, 0.55, 0.5, c, 0, 0, 0); box(g, 1.9, 0.06, 0.58, WOOD, 0, 0.55, 0);
    box(g, 0.3, 0.2, 0.25, '#495057', 0.5, 0.61, 0); box(g, 0.24, 0.1, 0.02, screen, 0.5, 0.7, 0.13);
    ball(g, 0.06, '#fcc419', -0.5, 0.64, 0); return g;
  }),
  breadcase: F('Bread Case', '🥐', 'shop', 2, 1, () => {
    const g = new THREE.Group();
    box(g, 1.8, 0.5, 0.55, '#ffd8a8', 0, 0, 0); box(g, 1.8, 0.35, 0.55, mat('#e7f5ff', { opacity: 0.4 }), 0, 0.5, 0);
    for (let k = 0; k < 6; k++) { const m = ball(g, 0.1, pick(['#d9a066', '#c07a3c', '#ffe066'], k), -0.7 + k * 0.28, 0.6, 0); m.scale.set(0.14, 0.07, 0.09); }
    box(g, 1.8, 0.04, 0.55, WOOD, 0, 0.85, 0); return g;
  }),
  cake: F('Cake Stand', '🎂', 'shop', 1, 1, () => {
    const g = new THREE.Group();
    cyl(g, 0.25, 0.02, '#ffffff', 0, 0.55, 0); cyl(g, 0.04, 0.55, '#ffffff', 0, 0, 0);
    cyl(g, 0.2, 0.15, '#fff0f6', 0, 0.57, 0); cyl(g, 0.14, 0.12, '#f783ac', 0, 0.72, 0); ball(g, 0.04, '#e03131', 0, 0.88, 0); return g;
  }),
  oven: F('Oven', '♨️', 'shop', 1, 1, () => {
    const g = new THREE.Group();
    box(g, 0.8, 0.85, 0.6, '#ced4da', 0, 0, -0.1); box(g, 0.6, 0.4, 0.03, '#212529', 0, 0.2, 0.21);
    box(g, 0.5, 0.3, 0.02, fire, 0, 0.25, 0.22); for (const x of [-0.25, 0, 0.25]) ball(g, 0.04, '#212529', x, 0.75, 0.21); return g;
  }),
  cafetable: F('Café Table', '☕', 'shop', 1, 1, () => {
    const g = new THREE.Group();
    cyl(g, 0.3, 0.04, '#f8f9fa', 0, 0.4, 0, 16); cyl(g, 0.04, 0.4, '#495057', 0, 0, 0); cyl(g, 0.15, 0.03, '#495057', 0, 0, 0);
    cyl(g, 0.06, 0.08, '#e03131', -0.1, 0.44, 0.05); cyl(g, 0.06, 0.08, '#1c7ed6', 0.12, 0.44, -0.06);
    ball(g, 0.04, '#ffffff', -0.1, 0.53, 0.05); return g;
  }),
  cocoa: F('Cocoa Bar', '☕', 'shop', 2, 1, () => {
    const g = new THREE.Group();
    box(g, 1.8, 0.55, 0.5, '#6d4c2b', 0, 0, 0); box(g, 1.9, 0.06, 0.58, '#ffffff', 0, 0.55, 0);
    box(g, 0.45, 0.5, 0.35, '#868e96', -0.5, 0.61, -0.05); box(g, 0.3, 0.12, 0.05, screen, -0.5, 0.85, 0.13);
    for (let k = 0; k < 4; k++) cyl(g, 0.06, 0.1, pick(['#e03131', '#2b8a3e', '#fcc419', '#1c7ed6'], k), 0.15 + k * 0.18, 0.61, 0.05);
    return g;
  }),
  candyjars: F('Candy Jars', '🍬', 'shop', 2, 1, () => {
    const g = new THREE.Group();
    shelfUnit(g, 1.8, 1.3, 0.4, '#f8f9fa', 3, (y, k) => {
      for (let n = 0; n < 5; n++) {
        cyl(g, 0.12, 0.25, mat('#e7f5ff', { opacity: 0.5 }), -0.7 + n * 0.35, y, 0.02);
        for (let b = 0; b < 3; b++) ball(g, 0.05, pick(TOYS, n + b + k), -0.73 + n * 0.35 + b * 0.03, y + 0.06 + b * 0.05, 0.02);
      }
    });
    return g;
  }),
  lollipop: F('Giant Lollipop', '🍭', 'shop', 1, 1, c => {
    const g = new THREE.Group(); c = c || '#f06595';
    cyl(g, 0.03, 1.0, '#ffffff', 0, 0, 0);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 20), mat(c)); top.rotation.x = Math.PI / 2; top.position.set(0, 1.2, 0); g.add(top);
    const sw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 6, 20), mat('#ffffff')); sw.position.set(0, 1.2, 0.05); g.add(sw);
    return g;
  }),
  toyshelf: F('Toy Shelf', '🪀', 'shop', 2, 1, () => {
    const g = new THREE.Group();
    shelfUnit(g, 1.8, 1.4, 0.4, '#f8f9fa', 3, (y, k) => {
      for (let n = 0; n < 5; n++) {
        const x = -0.7 + n * 0.35, c = pick(TOYS, n + k * 2);
        if ((n + k) % 3 === 0) ball(g, 0.11, c, x, y + 0.11, 0);
        else if ((n + k) % 3 === 1) box(g, 0.2, 0.22, 0.2, c, x, y, 0);
        else { cyl(g, 0.08, 0.2, c, x, y, 0); ball(g, 0.07, '#ffe066', x, y + 0.25, 0); }
      }
    });
    return g;
  }),
  train: F('Toy Train', '🚂', 'shop', 2, 1, () => {
    const g = new THREE.Group();
    box(g, 1.8, 0.02, 0.18, '#868e96', 0, 0, 0);
    box(g, 0.4, 0.25, 0.22, '#e03131', -0.6, 0.06, 0); cyl(g, 0.06, 0.15, '#212529', -0.72, 0.31, 0); box(g, 0.18, 0.15, 0.22, '#1c7ed6', -0.45, 0.31, 0);
    for (const [x, c] of [[-0.1, '#fcc419'], [0.4, '#51cf66']]) box(g, 0.38, 0.2, 0.22, c, x, 0.06, 0);
    for (const x of [-0.7, -0.5, -0.2, 0, 0.3, 0.5]) for (const z of [-0.12, 0.12]) { const w = cyl(g, 0.06, 0.03, '#212529', x, 0.02, z); w.rotation.x = Math.PI / 2; }
    return g;
  }, { flat: true }),
  mailshelf: F('Mail Cubbies', '📬', 'shop', 2, 1, () => {
    const g = new THREE.Group();
    shelfUnit(g, 1.8, 1.4, 0.35, WOOD, 4, (y, k) => { for (let n = 0; n < 6; n++) if ((n + k) % 2) box(g, 0.2, 0.14, 0.2, (n + k) % 3 ? '#fff9db' : '#ffc9c9', -0.75 + n * 0.3, y, 0.02); });
    return g;
  }),
  mailbags: F('Mail Bags', '💌', 'shop', 1, 1, () => {
    const g = new THREE.Group();
    for (const [x, z, s] of [[-0.15, 0, 0.25], [0.18, 0.05, 0.22], [0, -0.2, 0.2]]) { const m = ball(g, s, '#c4a484', x, s * 0.8, z); m.scale.set(s, s * 1.2, s); ball(g, 0.04, '#e03131', x, s * 1.9, z); }
    return g;
  }),
  squishyshelf: F('Squishy Shelf', '🫧', 'shop', 2, 1, () => {
    const g = new THREE.Group();
    shelfUnit(g, 1.8, 1.4, 0.4, '#fff3bf', 3, (y, k) => {
      for (let n = 0; n < 6; n++) { const m = ball(g, 0.12, pick(['#f783ac', '#74c0fc', '#b2f2bb', '#ffe066', '#d0bfff', '#ffc078'], n + k), -0.72 + n * 0.29, y + 0.1, 0); m.scale.set(0.12, 0.1, 0.12); }
    });
    return g;
  }),
  needoh: F('Glitter Needoh', '✨', 'shop', 1, 1, () => {
    const g = new THREE.Group();
    cyl(g, 0.22, 0.5, '#ae3ec9', 0, 0, 0); cyl(g, 0.26, 0.05, '#fcc419', 0, 0.5, 0);
    ball(g, 0.22, sparkle, 0, 0.77, 0);
    for (let k = 0; k < 8; k++) ball(g, 0.025, '#fff9db', Math.cos(k) * 0.2, 0.7 + (k % 3) * 0.07, Math.sin(k) * 0.2);
    glow(g, 0, 0.8, 0, 0.9, '#e599f7'); return g;
  }),
  podium: F('Podium', '🎤', 'shop', 1, 1, () => {
    const g = new THREE.Group();
    box(g, 0.6, 0.75, 0.45, WOOD, 0, 0, 0); box(g, 0.66, 0.06, 0.5, DARK, 0, 0.75, 0);
    cyl(g, 0.015, 0.2, '#212529', 0, 0.81, 0.1); ball(g, 0.04, '#212529', 0, 1.02, 0.1);
    sign(g, '⭐', '#1c3d8c', '#ffd43b', 0.3, 0.3, 0, 0.42, 0.23); return g;
  }),
  benches: F('Seats', '💺', 'shop', 2, 1, c => {
    const g = new THREE.Group(); c = c || '#c92a2a';
    for (const x of [-0.6, 0, 0.6]) { box(g, 0.5, 0.06, 0.45, c, x, 0.25, 0.02); box(g, 0.5, 0.4, 0.06, c, x, 0.25, -0.2); legs(g, 0.45, 0.4, 0.25, '#495057', 0.04); }
    return g;
  }),
  flag: F('Flag', '🚩', 'shop', 1, 1, c => {
    const g = new THREE.Group();
    cyl(g, 0.12, 0.05, '#fcc419', 0, 0, 0); cyl(g, 0.025, 1.5, '#fcc419', 0, 0, 0);
    box(g, 0.5, 0.32, 0.02, c || '#1c7ed6', 0.26, 1.1, 0); ball(g, 0.05, '#fcc419', 0, 1.53, 0); return g;
  }),
  workbench: F("Santa's Workbench", '🔨', 'shop', 2, 1, () => {
    const g = new THREE.Group();
    box(g, 1.7, 0.08, 0.7, WOOD, 0, 0.45, 0); legs(g, 1.6, 0.6, 0.45);
    box(g, 0.25, 0.25, 0.25, '#e03131', -0.5, 0.53, 0); ball(g, 0.12, '#1c7ed6', 0.1, 0.65, 0.05);
    box(g, 0.05, 0.05, 0.3, '#868e96', 0.5, 0.53, 0); box(g, 0.1, 0.08, 0.06, '#495057', 0.5, 0.58, 0.15); return g;
  }),
  toypile: F('Toy Pile', '🎁', 'shop', 1, 1, () => {
    const g = new THREE.Group();
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4, r = 0.2 + (k % 3) * 0.06, y = (k / 9) * 0.35;
      if (k % 2) box(g, 0.2, 0.2, 0.2, pick(TOYS, k), Math.cos(a) * r * (1 - k / 12), y, Math.sin(a) * r * (1 - k / 12));
      else ball(g, 0.11, pick(TOYS, k + 3), Math.cos(a) * r * 0.7, y + 0.11, Math.sin(a) * r * 0.7);
    }
    return g;
  }),
  bigchair: F("Santa's Chair", '👑', 'shop', 1, 1, () => {
    const g = new THREE.Group();
    box(g, 0.8, 0.3, 0.7, '#c92a2a', 0, 0.05, 0.03); box(g, 0.8, 1.15, 0.18, '#c92a2a', 0, 0.05, -0.3);
    for (const x of [-0.36, 0.36]) box(g, 0.1, 0.5, 0.7, '#fcc419', x, 0.05, 0.03);
    box(g, 0.8, 0.08, 0.2, '#fcc419', 0, 1.2, -0.3); return g;
  }),
  furrug: F('Fur Rug', '🐻‍❄️', 'home', 2, 2, () => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.85, 10), mat('#f8f9fa')); m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.scale.set(1, 0.75, 1); g.add(m);
    ball(g, 0.14, '#f8f9fa', 0, 0.05, -0.62).scale.set(0.16, 0.08, 0.14); return g;
  }, { flat: true }),
  fishrack: F('Fish Rack', '🐟', 'shop', 1, 1, () => {
    const g = new THREE.Group();
    for (const x of [-0.35, 0.35]) cyl(g, 0.03, 0.9, '#868e96', x, 0, 0);
    cyl(g, 0.02, 0.8, '#868e96', 0, 0.85, 0).rotation.z = Math.PI / 2;
    for (const x of [-0.2, 0, 0.2]) { const f = ball(g, 0.1, '#74c0fc', x, 0.68, 0); f.scale.set(0.05, 0.14, 0.06); }
    return g;
  }),
};
export const FURN_CATS = [{ id: 'home', name: 'Home', emoji: '🏠' }, { id: 'xmas', name: 'Christmas', emoji: '🎄' }, { id: 'shop', name: 'Shop Stuff', emoji: '🛍️' }];
export const furnFootprint = f => { const d = FURNITURE[f.t]; return f.r % 2 ? [d.d, d.w] : [d.w, d.d]; };

// ---------- What each kind of room looks like ----------
// items: [type, x, z, r] (x, z = the back-left square it covers)
export const THEMES = {
  cottage: { name: 'Cozy Cottage', wall: '#f3d9b1', floor: '#b07a4a', items: [['fireplace', 3, 0, 0], ['tree', 0, 0, 0], ['presents', 1, 0, 0], ['bookshelf', 7, 0, 0], ['rug', 3, 1, 0], ['sofa', 3, 3, 2], ['armchair', 1, 2, 3], ['lamp', 0, 3, 0], ['plant', 7, 4, 0]] },
  bighouse: { name: 'Big House', wall: '#d0ebff', floor: '#8d6e63', items: [['tv', 3, 0, 0], ['sofa', 3, 2, 2], ['rug', 3, 1, 0], ['table', 0, 3, 3], ['chair', 1, 3, 3], ['chair', 1, 4, 3], ['tree', 7, 0, 0], ['presents', 6, 0, 0], ['piano', 6, 3, 1], ['plant', 0, 0, 0], ['kitchen', 0, 1, 3], ['fridge', 0, 5, 3]] },
  pinkhouse: { name: 'Pink House', wall: '#ffdeeb', floor: '#e7c6a5', items: [['bed', 0, 0, 0], ['teddy', 1, 0, 0], ['toybox', 2, 0, 0], ['rug', 3, 1, 0], ['beanbag', 5, 1, 0], ['tree', 7, 0, 0], ['lamp', 7, 2, 0], ['bookshelf', 6, 0, 0], ['snowglobe', 0, 3, 0], ['piano', 6, 4, 1]] },
  cabin: { name: 'Log Cabin', wall: '#8b5a2b', floor: '#6d4c2b', items: [['fireplace', 3, 0, 0], ['furrug', 3, 1, 0], ['armchair', 2, 2, 0], ['armchair', 5, 2, 0], ['bed', 0, 0, 0], ['bed', 7, 0, 0], ['lamp', 1, 0, 0], ['table', 0, 3, 3], ['chair', 1, 3, 3], ['tree', 7, 3, 0], ['stocking', 6, 0, 0]] },
  gingerbread: { name: 'Gingerbread House', wall: '#e8a465', floor: '#fff0f6', items: [['oven', 0, 0, 0], ['kitchen', 1, 0, 0], ['candyjars', 5, 0, 0], ['lollipop', 3, 0, 0], ['lollipop', 7, 3, 0], ['lollipop', 0, 3, 0], ['table', 3, 2, 0], ['tree', 7, 0, 0], ['presents', 6, 2, 0], ['cake', 0, 1, 0]] },
  igloo: { name: 'Igloo', wall: '#e7f5ff', floor: '#d0ebff', items: [['furrug', 3, 1, 0], ['bed', 0, 0, 0], ['fishrack', 7, 0, 0], ['lamp', 6, 0, 0], ['snowglobe', 3, 0, 0], ['beanbag', 6, 3, 0], ['presents', 1, 3, 0]] },
  santa: { name: "Santa's House", wall: '#ffe3e3', floor: '#7c4a2b', items: [['workbench', 0, 0, 0], ['toypile', 2, 0, 0], ['fireplace', 3, 0, 0], ['stocking', 5, 0, 0], ['tree', 7, 0, 0], ['presents', 6, 0, 0], ['bigchair', 4, 2, 2], ['rug', 3, 1, 0], ['mailbags', 0, 3, 0], ['mailbags', 7, 3, 0], ['toyshelf', 0, 1, 3]] },
  bakery: { name: 'Bakery', wall: '#fff4e6', floor: '#f1f3f5', sign: '🥐 BAKERY', items: [['oven', 0, 0, 0], ['oven', 1, 0, 0], ['kitchen', 2, 0, 0], ['breadcase', 2, 2, 0], ['counter', 5, 2, 0], ['cake', 4, 2, 0], ['cafetable', 1, 4, 0], ['cafetable', 6, 4, 0], ['chair', 0, 4, 3], ['chair', 7, 4, 1], ['tree', 7, 0, 0], ['plant', 6, 0, 0]] },
  toyshop: { name: 'Toy Shop', wall: '#ebfbee', floor: '#ffe8cc', sign: '🧸 TOYS', items: [['toyshelf', 0, 0, 0], ['toyshelf', 2, 0, 0], ['toyshelf', 5, 0, 0], ['train', 3, 2, 0], ['teddy', 7, 0, 0], ['toybox', 0, 3, 0], ['counter', 6, 3, 1], ['tree', 0, 5, 0], ['toypile', 1, 2, 0]] },
  cafe: { name: 'Hot Cocoa Café', wall: '#e5dbff', floor: '#6d4c2b', sign: '☕ COCOA', items: [['cocoa', 3, 0, 0], ['oven', 5, 0, 0], ['fireplace', 0, 0, 0], ['cafetable', 1, 2, 0], ['cafetable', 6, 2, 0], ['cafetable', 1, 4, 0], ['cafetable', 6, 4, 0], ['chair', 0, 2, 3], ['chair', 7, 2, 1], ['plant', 7, 0, 0], ['lamp', 2, 0, 0], ['tree', 7, 4, 0]] },
  candy: { name: 'Candy Shop', wall: '#ffdeeb', floor: '#ffffff', sign: '🍭 CANDY', items: [['candyjars', 0, 0, 0], ['candyjars', 5, 0, 0], ['lollipop', 2, 0, 0], ['lollipop', 3, 0, 0], ['lollipop', 4, 0, 0], ['counter', 3, 2, 0], ['lollipop', 0, 3, 0], ['lollipop', 7, 3, 0], ['presents', 7, 0, 0]] },
  postoffice: { name: 'Post Office', wall: '#e9ecef', floor: '#ced4da', sign: '📮 POST', items: [['mailshelf', 0, 0, 0], ['mailshelf', 2, 0, 0], ['mailshelf', 5, 0, 0], ['counter', 2, 2, 0], ['counter', 4, 2, 0], ['mailbags', 0, 3, 0], ['mailbags', 7, 3, 0], ['mailbags', 7, 0, 0], ['plant', 0, 5, 0], ['tree', 7, 5, 0]] },
  squishyshop: { name: 'Squishy Shop', wall: '#fff9db', floor: '#e5dbff', sign: '🫧 SQUISHIES', items: [['squishyshelf', 0, 0, 0], ['squishyshelf', 2, 0, 0], ['squishyshelf', 5, 0, 0], ['needoh', 4, 0, 0], ['needoh', 7, 0, 0], ['counter', 3, 2, 0], ['beanbag', 0, 3, 0], ['beanbag', 7, 3, 0], ['squishyshelf', 0, 1, 3], ['tree', 7, 1, 0]] },
  townhall: { name: 'Town Hall', wall: '#f8f9fa', floor: '#a61e4d', sign: 'TOWN HALL', items: [['podium', 3, 0, 0], ['flag', 2, 0, 0], ['flag', 5, 0, 0], ['tree', 0, 0, 0], ['tree', 7, 0, 0], ['benches', 1, 2, 2], ['benches', 5, 2, 2], ['benches', 1, 3, 2], ['benches', 5, 3, 2]] },
  custom: { name: 'Your Building', wall: '#f8f0e3', floor: '#b07a4a', items: [] },
};
export const themeOf = item => THEMES[BUILDINGS[item.t]?.theme] || null;

// ---------- Which squares are taken ----------
function tilesOf(f) {
  const [fw, fd] = furnFootprint(f), out = [];
  for (let i = f.x; i < f.x + fw; i++) for (let j = f.z; j < f.z + fd; j++) out.push(i + ',' + j);
  return out;
}
const presetList = theme => theme.items.map(([t, x, z, r], k) => ({ id: 'p' + k, t, x, z, r, preset: true }));
export function roomFurniture(item, added = []) { const th = themeOf(item); return th ? [...presetList(th), ...added] : added; }
export function canPutFurniture(item, added, f, ignoreId = null) {
  const def = FURNITURE[f.t];
  if (!def) return false;
  const [fw, fd] = furnFootprint(f);
  if (f.x < 0 || f.z < 0 || f.x + fw > ROOM.w || f.z + fd > ROOM.d) return false;
  // rugs (flat things) can go under furniture, but not on other rugs
  const flat = Boolean(def.flat), taken = new Set();
  for (const o of roomFurniture(item, added)) if (o.id !== ignoreId && Boolean(FURNITURE[o.t]?.flat) === flat) for (const k of tilesOf(o)) taken.add(k);
  return tilesOf(f).every(k => !taken.has(k) && !DOORWAY.has(k));
}
export function cleanFurniture(f) {
  if (!f || typeof f !== 'object' || !FURNITURE[f.t]) return null;
  const id = String(f.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 12);
  if (!id) return null;
  return { id, t: f.t, x: f.x | 0, z: f.z | 0, r: ((f.r | 0) % 4 + 4) % 4, c: Math.abs(f.c | 0) % 12 };
}

// ---------- Build the 3D room ----------
const FURN_COLORS = ['#e64980', '#1c7ed6', '#2b8a3e', '#fcc419', '#9775fa', '#e8590c', '#c92a2a', '#15aabf', '#f783ac', '#868e96', '#5c3b1e', '#ffffff'];
export function buildFurniture(f) {
  const def = FURNITURE[f.t];
  const g = def.build(f.c ? FURN_COLORS[f.c] : null);
  const wrap = new THREE.Group(); wrap.add(g);
  g.rotation.y = -f.r * Math.PI / 2;
  return wrap;
}
// Center of a piece of furniture, in room space (0,0 = middle of the room).
export function furnCenter(f) {
  const [fw, fd] = furnFootprint(f);
  return { x: f.x + fw / 2 - ROOM.w / 2, z: f.z + fd / 2 - ROOM.d / 2 };
}

export function buildRoom(item, added) {
  const theme = themeOf(item);
  const group = new THREE.Group();
  const { w, d, h } = ROOM, t = 0.15;
  const wallColor = item.t === 'door' ? (BLOCK_WALLS[item.c] || theme.wall) : theme.wall;
  // floor with boards
  box(group, w, 0.02, d, theme.floor, 0, -0.02, 0);
  for (let k = 1; k < d * 2; k++) box(group, w, 0.005, 0.012, mat(shade(theme.floor, -0.12)), 0, 0, -d / 2 + k * 0.5);
  // walls + ceiling
  const walls = [[w + t * 2, h, t, 0, -d / 2 - t / 2], [w + t * 2, h, t, 0, d / 2 + t / 2], [t, h, d, -w / 2 - t / 2, 0], [t, h, d, w / 2 + t / 2, 0]];
  for (const [bw, bh, bd, x, z] of walls) box(group, bw, bh, bd, wallColor, x, 0, z);
  box(group, w + t * 2, 0.1, d + t * 2, '#ffffff', 0, h, 0);
  // baseboards and a stripe of Christmas lights near the ceiling
  for (const [bw, bd, x, z] of [[w, 0.03, 0, -d / 2 + 0.015], [0.03, d, -w / 2 + 0.015, 0], [0.03, d, w / 2 - 0.015, 0], [w, 0.03, 0, d / 2 - 0.015]]) box(group, bw, 0.12, bd, '#ffffff', x, 0, z);
  bulbs(group, -w / 2 + 0.1, -d / 2 + 0.06, w / 2 - 0.1, -d / 2 + 0.06, h - 0.12, 24, 0.06);
  bulbs(group, -w / 2 + 0.06, -d / 2 + 0.1, -w / 2 + 0.06, d / 2 - 0.1, h - 0.12, 18, 0.06);
  bulbs(group, w / 2 - 0.06, -d / 2 + 0.1, w / 2 - 0.06, d / 2 - 0.1, h - 0.12, 18, 0.06);
  // windows on the side walls, with snowy blue sky
  for (const s of [-1, 1]) for (const z of [-1.2, 1.2]) {
    box(group, 0.04, 0.6, 0.75, '#ffffff', s * (w / 2 - 0.02), 0.65, z);
    box(group, 0.05, 0.5, 0.65, sky, s * (w / 2 - 0.03), 0.7, z);
    box(group, 0.06, 0.04, 0.65, '#ffffff', s * (w / 2 - 0.035), 0.93, z);
  }
  // the door you came in through, with a wreath
  const fz = d / 2 - 0.02;
  box(group, 0.6, 1.05, 0.05, '#5c3b1e', 0, 0, fz); ball(group, 0.04, '#fcc419', -0.2, 0.52, fz - 0.04);
  const wr = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.05, 6, 12), mat('#2b8a3e')); wr.position.set(0, 0.8, fz - 0.05); group.add(wr);
  const mat2 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), mat('#c92a2a')); mat2.rotation.x = -Math.PI / 2; mat2.position.set(0, 0.006, d / 2 - 0.35); group.add(mat2);
  sign(group, '🚪 Way out', '#fff9db', '#5c3b1e', 0.7, 0.18, 0, 1.25, fz - 0.03).rotation.y = Math.PI;
  if (theme.sign) sign(group, theme.sign, '#fff9db', '#5c3b1e', 1.8, 0.45, 0, 1.3, -d / 2 + 0.01);
  // a ceiling light
  cyl(group, 0.25, 0.06, lamp, 0, h - 0.06, 0, 16);
  glow(group, 0, h - 0.2, 0, 1.6, '#fff3bf');
  const light = new THREE.PointLight('#fff1d6', 1.2, 0, 0); light.position.set(0, h - 0.3, 0); group.add(light);
  // furniture
  const furn = new THREE.Group(); group.add(furn);
  const pieces = new Map();
  for (const f of roomFurniture(item, added)) {
    const m = buildFurniture(f);
    const c = furnCenter(f);
    m.position.set(c.x, 0, c.z);
    m.userData.furn = f;
    furn.add(m); pieces.set(f.id, m);
  }
  return { group, pieces, theme };
}

// Bumping boxes for a room (walls + furniture), in world space.
export function roomColliders(room, origin) {
  const out = [], { w, d } = ROOM, b = new THREE.Box3();
  const wall = (x0, x1, z0, z1) => out.push({ x0: origin.x + x0, x1: origin.x + x1, y0: 0, y1: 6, z0: origin.z + z0, z1: origin.z + z1 });
  wall(-w / 2 - 1, w / 2 + 1, -d / 2 - 1, -d / 2); wall(-w / 2 - 1, w / 2 + 1, d / 2, d / 2 + 1);
  wall(-w / 2 - 1, -w / 2, -d / 2, d / 2); wall(w / 2, w / 2 + 1, -d / 2, d / 2);
  out.push({ x0: origin.x - w / 2, x1: origin.x + w / 2, y0: ROOM.h, y1: ROOM.h + 0.2, z0: origin.z - d / 2, z1: origin.z + d / 2 }); // ceiling (keeps the camera in)
  room.group.updateMatrixWorld(true);
  for (const m of room.pieces.values()) {
    const def = FURNITURE[m.userData.furn.t];
    if (def.flat) continue;
    b.setFromObject(m, true);
    if (b.isEmpty()) continue;
    out.push({ x0: b.min.x, x1: b.max.x, y0: 0, y1: Math.max(0.3, b.max.y), z0: b.min.z, z1: b.max.z });
  }
  return out;
}

// Rooms behind a Door block use the block's color for the walls (made lighter).
const BLOCK_WALLS = ['#ffc9c9', '#ffd8a8', '#fff3bf', '#d3f9d8', '#c5f6fa', '#d0ebff', '#e5dbff', '#fcc2d7', '#f8f0e3', '#e9ecef', '#d9b99b', '#ffe8cc'];
function shade(hex, amt) { const c = new THREE.Color(hex); c.offsetHSL(0, 0, amt); return '#' + c.getHexString(); }
