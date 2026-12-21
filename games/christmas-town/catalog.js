// Everything you can put in your Christmas town, and how to draw it in 3D.
//
// Each item has:
//   name, emoji, cat (which tab it's in)
//   kind:  'object' (houses, trees, animals...), 'ground' (paint roads, lakes...),
//          'block' (build-your-own pieces that stack up)
//   w, d:  how many squares wide and deep it is (facing the front)
//   paint: true = drag to put down lots in a row (fences, lights, roads)
//   build(color): makes the 3D model, centered, sitting on y = 0, front facing +z
//
// To add something new, add an entry to ITEMS below.

import * as THREE from 'three';

export const BLOCK_H = 0.8;    // how tall one build-your-own block is
export const MAX_STACK = 10;   // how high you can stack blocks

// ---------- Colors you can pick for build-your-own blocks ----------
export const COLORS = ['#e03131', '#f783ac', '#fcc419', '#51cf66', '#2b8a3e', '#4dabf7', '#1c3d8c', '#9775fa',
  '#f8f9fa', '#a0612b', '#5c3b1e', '#495057'];

// ---------- Materials (shared, so lots of things stay fast) ----------
const mats = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({ color, emissive: o.emissive || '#000', emissiveIntensity: o.ei ?? 1, transparent: Boolean(o.opacity), opacity: o.opacity ?? 1 }));
  return mats.get(key);
}
// Things that glow more at night: windows, Christmas bulbs, lamps.
const glowMats = [];
function glowMat(color, day = 0.25, night = 1.3) {
  const m = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: day });
  m.userData = { day, night };
  glowMats.push(m);
  return m;
}
const WINDOW = glowMat('#ffe8a3', 0.15, 1.1);
const BULBS = ['#ff4d4d', '#51cf66', '#ffd43b', '#4dabf7', '#f783ac'].map(c => glowMat(c, 0.35, 1.6));
const LAMP = glowMat('#fff3bf', 0.3, 1.6);

// A soft glowing circle that only shows at night.
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,240,200,0.9)'); grd.addColorStop(0.4, 'rgba(255,220,150,0.35)'); grd.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const glowSpriteMats = new Map();
const glows = new Set();
function glow(parent, x, y, z, size = 1.4, color = '#fff3bf') {
  if (!glowSpriteMats.has(color)) glowSpriteMats.set(color, new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  const s = new THREE.Sprite(glowSpriteMats.get(color));
  s.position.set(x, y, z); s.scale.set(size, size, 1);
  s.visible = night; s.userData.glow = true;
  parent.add(s);
  return s;
}
let night = false;
export function setNight(on, scene) {
  night = on;
  for (const m of glowMats) m.emissiveIntensity = on ? m.userData.night : m.userData.day;
  scene.traverse(o => { if (o.userData.glow) o.visible = on; });
}

// ---------- Little shape helpers ----------
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function box(parent, w, h, d, material, x = 0, y = 0, z = 0) { // y = bottom
  const m = new THREE.Mesh(boxGeo, typeof material === 'string' ? mat(material) : material);
  m.scale.set(w, h, d); m.position.set(x, y + h / 2, z);
  parent.add(m); return m;
}
const prismGeo = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 3); g.rotateX(-Math.PI / 2); g.translate(0, 0.5, 0); return g; })();
// A pointy roof: w wide (x), h tall, l long (z). Snow on top.
function roof(parent, w, h, l, color, x = 0, y = 0, z = 0, snow = true) {
  const r = new THREE.Mesh(prismGeo, mat(color));
  r.scale.set(w / 1.732, h / 1.5, l); r.position.set(x, y, z); parent.add(r);
  if (snow) {
    const s = new THREE.Mesh(prismGeo, mat('#ffffff'));
    s.scale.set(w * 0.5 / 1.732 * 1.06, h * 0.5 / 1.5 * 1.06, l * 1.03); s.position.set(x, y + h * 0.5 + 0.01, z); parent.add(s);
  }
  return r;
}
const sphereGeo = new THREE.SphereGeometry(1, 12, 8);
function ball(parent, r, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(sphereGeo, typeof material === 'string' ? mat(material) : material);
  m.scale.setScalar(r); m.position.set(x, y, z); parent.add(m); return m;
}
function cone(parent, r, h, color, x = 0, y = 0, z = 0, seg = 8) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(color));
  m.position.set(x, y + h / 2, z); parent.add(m); return m;
}
function cyl(parent, r, h, color, x = 0, y = 0, z = 0, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), typeof color === 'string' ? mat(color) : color);
  m.position.set(x, y + h / 2, z); parent.add(m); return m;
}
// A row of Christmas bulbs from (x0,z0) to (x1,z1) at height y.
function bulbs(parent, x0, z0, x1, z1, y, n, sag = 0) {
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    ball(parent, 0.05, BULBS[k % BULBS.length], x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI) * sag, z0 + (z1 - z0) * t);
  }
}
// A sign with words on it.
const signCache = new Map();
function sign(parent, text, bg, fg, w, h, x, y, z) {
  const key = text + bg + fg;
  if (!signCache.has(key)) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 256, 64);
    g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(3, 3, 250, 58);
    g.fillStyle = fg; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 35);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    signCache.set(key, new THREE.MeshBasicMaterial({ map: t }));
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), signCache.get(key));
  m.position.set(x, y, z); parent.add(m); return m;
}
function windowAt(parent, x, y, z, w = 0.34, h = 0.36) { box(parent, w + 0.08, h + 0.08, 0.04, '#ffffff', x, y - 0.04, z); box(parent, w, h, 0.06, WINDOW, x, y, z); }
function door(parent, x, z, color = '#8b4513', h = 0.75) { box(parent, 0.42, h, 0.06, color, x, 0, z); ball(parent, 0.03, '#fcc419', x + 0.13, h * 0.5, z + 0.04); }
function wreath(parent, x, y, z) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.045, 6, 12), mat('#2b8a3e'));
  m.position.set(x, y, z); parent.add(m); ball(parent, 0.035, '#e03131', x, y - 0.12, z + 0.02);
}

// ---------- Houses ----------
function house({ w = 2.4, d = 2.2, h = 1.5, wall, roofColor, doorColor, floors = 1, chimney = true }) {
  const g = new THREE.Group();
  const H = h * floors;
  box(g, w, H, d, wall);
  roof(g, w + 0.3, 1.1, d + 0.3, roofColor, 0, H);
  if (chimney) { box(g, 0.3, 0.9, 0.3, '#8f3b2b', w * 0.25, H + 0.2, -d * 0.15); box(g, 0.36, 0.1, 0.36, '#ffffff', w * 0.25, H + 1.1, -d * 0.15); }
  const fz = d / 2 + 0.02;
  door(g, 0, fz, doorColor); wreath(g, 0, 0.92, fz + 0.04);
  for (let f = 0; f < floors; f++) for (const x of [-w * 0.3, w * 0.3]) windowAt(g, x, f * h + (f ? 0.5 : 0.45), fz);
  if (floors > 1) windowAt(g, 0, h + 0.5, fz);
  bulbs(g, -w / 2 - 0.15, fz + 0.15, w / 2 + 0.15, fz + 0.15, H - 0.02, 12, 0.08);
  glow(g, 0, H - 0.1, fz + 0.3, 1.6, '#ffd8a8');
  return g;
}
function cabin() {
  const g = new THREE.Group();
  box(g, 2.3, 1.44, 1.9, '#7a4a22');
  for (let k = 0; k < 6; k++) for (const z of [-0.95, 0.95]) { // logs
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.5, 8), mat('#8b5a2b'));
    log.rotation.z = Math.PI / 2; log.position.set(0, k * 0.24 + 0.12, z); g.add(log);
  }
  roof(g, 2.8, 1.0, 2.3, '#5c3b1e', 0, 1.44);
  box(g, 0.35, 1.0, 0.35, '#868e96', 0.6, 1.5, -0.3);
  door(g, -0.4, 0.97, '#5c3b1e'); windowAt(g, 0.55, 0.5, 0.97);
  bulbs(g, -1.3, 1.12, 1.3, 1.12, 1.42, 10, 0.06);
  box(g, 0.5, 0.12, 0.5, '#5c3b1e', -0.9, 0, 1.15); // firewood
  glow(g, 0, 1.3, 1.3, 1.4, '#ffd8a8');
  return g;
}
function gingerbreadHouse() {
  const g = new THREE.Group();
  box(g, 2.2, 1.3, 2.0, '#c07a3c');
  roof(g, 2.6, 1.1, 2.4, '#f8f9fa', 0, 1.3, 0, false);
  const fz = 1.02;
  for (let k = 0; k < 7; k++) ball(g, 0.08, BULBS[k % 5], -1.1 + k * 0.37, 1.3, fz + 0.1);
  for (const x of [-0.75, 0.75]) { box(g, 0.1, 1.1, 0.08, '#ffffff', x, 0.1, fz); }
  door(g, 0, fz, '#e03131', 0.7); windowAt(g, -0.45, 0.5, fz); windowAt(g, 0.45, 0.5, fz);
  for (const x of [-0.9, 0.9]) { cyl(g, 0.05, 0.7, '#ffffff', x, 0, fz + 0.35); box(g, 0.05, 0.4, 0.05, '#e03131', x, 0.15, fz + 0.36); }
  ball(g, 0.15, '#ff8787', 0, 2.3, 0); // gumdrop on top
  glow(g, 0, 1.0, 1.3, 1.4, '#ffc9c9');
  return g;
}
function igloo() {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#e7f5ff'));
  g.add(dome);
  const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 12, 1, false, 0, Math.PI), mat('#d0ebff'));
  tunnel.rotation.x = Math.PI / 2; tunnel.rotation.y = Math.PI / 2; tunnel.position.set(0, 0, 0.8); g.add(tunnel);
  box(g, 0.32, 0.3, 0.05, '#1c3d8c', 0, 0, 1.05);
  glow(g, 0, 0.3, 1.0, 1.1, '#a5d8ff');
  return g;
}
function santaHouse() {
  const g = house({ w: 2.6, d: 2.3, h: 1.4, floors: 2, wall: '#c92a2a', roofColor: '#2b8a3e', doorColor: '#2b8a3e' });
  sign(g, "🎅 SANTA'S", '#fff9db', '#c92a2a', 1.0, 0.25, 0, 2.62, 1.17);
  return g;
}

// ---------- Shops ----------
function shop({ w = 2.6, d = 2.2, h = 1.7, wall, awning, label, signBg = '#fff9db', signFg = '#5c3b1e', roofColor = '#495057', flat = false }) {
  const g = new THREE.Group();
  box(g, w, h, d, wall);
  if (flat) { box(g, w + 0.2, 0.15, d + 0.2, roofColor, 0, h); box(g, w + 0.1, 0.12, d + 0.1, '#ffffff', 0, h + 0.15); }
  else roof(g, w + 0.25, 0.9, d + 0.25, roofColor, 0, h);
  const fz = d / 2 + 0.02;
  box(g, w * 0.7, 0.75, 0.06, WINDOW, -0.2, 0.25, fz); // shop window
  door(g, w * 0.36, fz, '#5c3b1e');
  // striped awning
  for (let k = 0; k < 8; k++) {
    const stripe = box(g, w / 8, 0.05, 0.55, k % 2 ? '#ffffff' : awning, -w / 2 + w / 16 + k * w / 8, 1.15, fz + 0.25);
    stripe.rotation.x = 0.35;
  }
  sign(g, label, signBg, signFg, w * 0.85, 0.32, 0, 1.45, fz + 0.02);
  bulbs(g, -w / 2, fz + 0.1, w / 2, fz + 0.1, h - 0.05, 12, 0.07);
  glow(g, 0, 0.7, fz + 0.4, 1.8, '#ffe8a3');
  return g;
}
function townHall() {
  const g = new THREE.Group();
  box(g, 3.2, 1.8, 2.4, '#e9ecef');
  for (const x of [-1.1, -0.4, 0.4, 1.1]) cyl(g, 0.1, 1.6, '#ffffff', x, 0, 1.35);
  box(g, 3.4, 0.2, 2.9, '#ced4da', 0, 1.6, 0.2);
  roof(g, 3.4, 0.7, 2.6, '#1c3d8c', 0, 1.8);
  box(g, 0.9, 1.3, 0.9, '#e9ecef', 0, 2.2, 0);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), mat('#fff9db', { emissive: '#fff3bf', ei: 0.3 }));
  clock.position.set(0, 2.9, 0.46); g.add(clock);
  box(g, 0.03, 0.22, 0.02, '#212529', 0, 2.9, 0.47); box(g, 0.16, 0.03, 0.02, '#212529', 0.08, 2.9, 0.47);
  cone(g, 0.7, 0.9, '#1c3d8c', 0, 3.5, 0, 4).rotation.y = Math.PI / 4;
  door(g, 0, 1.21, '#5c3b1e', 0.9); windowAt(g, -1.0, 0.6, 1.21); windowAt(g, 1.0, 0.6, 1.21);
  sign(g, 'TOWN HALL', '#1c3d8c', '#ffffff', 1.6, 0.3, 0, 1.35, 1.22);
  glow(g, 0, 1.0, 1.6, 2.0, '#fff3bf');
  return g;
}
function market() {
  const g = new THREE.Group();
  box(g, 1.6, 0.7, 0.7, '#a0612b');
  for (const x of [-0.75, 0.75]) for (const z of [-0.3, 0.3]) box(g, 0.08, 1.5, 0.08, '#5c3b1e', x, 0, z);
  for (let k = 0; k < 6; k++) { const s = box(g, 1.8 / 6, 0.05, 1.0, k % 2 ? '#ffffff' : '#e03131', -0.75 + k * 0.3, 1.5, 0); s.rotation.x = -0.15; }
  for (let k = 0; k < 6; k++) ball(g, 0.1, ['#e03131', '#ffd43b', '#51cf66'][k % 3], -0.6 + k * 0.24, 0.8, 0.1);
  bulbs(g, -0.8, 0.55, 0.8, 0.55, 1.45, 8, 0.05);
  return g;
}

// ---------- Nature ----------
function pine(snowy = true, h = 1.9) {
  const g = new THREE.Group();
  cyl(g, 0.1, 0.4, '#5c3b1e');
  for (const [r, y, hh] of [[0.65, 0.3, 0.8], [0.5, 0.75, 0.7], [0.32, 1.15, 0.6]]) {
    cone(g, r * h / 1.9, hh * h / 1.9, '#2b8a3e', 0, y * h / 1.9);
    if (snowy) cone(g, r * 0.55 * h / 1.9, hh * 0.45 * h / 1.9, '#ffffff', 0, (y + hh * 0.55) * h / 1.9);
  }
  return g;
}
function bigTree() {
  const g = new THREE.Group();
  cyl(g, 0.15, 0.5, '#5c3b1e');
  for (const [r, y, h] of [[1.2, 0.4, 1.4], [0.95, 1.3, 1.2], [0.65, 2.1, 1.0]]) cone(g, r, h, '#2b8a3e', 0, y, 0, 10);
  for (let k = 0; k < 26; k++) {
    const y = 0.6 + (k / 26) * 2.3, a = k * 2.4, r = 1.1 * (1 - (y - 0.4) / 2.8) + 0.05;
    ball(g, 0.08, BULBS[k % 5], Math.sin(a) * r, y, Math.cos(a) * r);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.25), glowMat('#ffd43b', 0.6, 1.8));
  star.position.y = 3.2; g.add(star);
  glow(g, 0, 3.2, 0, 1.6, '#ffe066');
  glow(g, 0, 1.4, 0, 3.2, '#ffd8a8');
  for (const [x, z, c] of [[0.6, 0.7, '#e03131'], [-0.7, 0.5, '#1c7ed6'], [0.1, 0.95, '#ae3ec9']]) { box(g, 0.32, 0.3, 0.32, c, x, 0, z); box(g, 0.34, 0.05, 0.08, '#fcc419', x, 0.28, z); }
  g.userData.animate = t => { star.rotation.y = t * 1.5; };
  return g;
}
function snowman() {
  const g = new THREE.Group();
  ball(g, 0.38, '#ffffff', 0, 0.36, 0); ball(g, 0.28, '#ffffff', 0, 0.9, 0); ball(g, 0.2, '#ffffff', 0, 1.3, 0);
  cone(g, 0.04, 0.2, '#ff922b', 0, 1.3, 0.28).rotation.x = Math.PI / 2;
  for (const x of [-0.07, 0.07]) ball(g, 0.025, '#212529', x, 1.37, 0.17);
  cyl(g, 0.16, 0.22, '#212529', 0, 1.46, 0); cyl(g, 0.24, 0.03, '#212529', 0, 1.45, 0);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 14), mat('#e03131')); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.12; g.add(scarf);
  for (const s of [-1, 1]) { const arm = box(g, 0.5, 0.04, 0.04, '#5c3b1e', s * 0.4, 0.95, 0); arm.rotation.z = s * 0.4; }
  return g;
}
function rock() {
  const g = new THREE.Group();
  const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35), mat('#868e96')); r.position.y = 0.2; r.scale.set(1.2, 0.8, 1); g.add(r);
  const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3), mat('#ffffff')); s.position.y = 0.33; s.scale.set(1.1, 0.4, 0.9); g.add(s);
  return g;
}
function bush() {
  const g = new THREE.Group();
  for (const [x, z, r] of [[-0.15, 0, 0.3], [0.18, 0.05, 0.28], [0, -0.12, 0.32]]) { ball(g, r, '#2f9e44', x, r * 0.8, z); ball(g, r * 0.7, '#ffffff', x, r * 1.25, z); }
  bulbs(g, -0.4, 0.3, 0.4, 0.3, 0.45, 6, -0.1);
  return g;
}

// ---------- Decorations ----------
function streetLight() {
  const g = new THREE.Group();
  cyl(g, 0.05, 1.9, '#343a40', 0, 0, 0, 8);
  box(g, 0.5, 0.05, 0.05, '#343a40', 0.2, 1.85, 0);
  cyl(g, 0.12, 0.25, LAMP, 0.42, 1.62, 0);
  cone(g, 0.16, 0.15, '#343a40', 0.42, 1.87, 0, 8);
  const ribbon = box(g, 0.08, 0.5, 0.06, '#e03131', 0, 1.1, 0.05); ribbon.rotation.z = 0.5;
  glow(g, 0.42, 1.65, 0, 2.2, '#fff3bf');
  return g;
}
function lightString() {
  const g = new THREE.Group();
  for (const x of [-0.5, 0.5]) cyl(g, 0.03, 1.2, '#5c3b1e', x, 0, 0, 6);
  bulbs(g, -0.5, 0, 0.5, 0, 1.15, 8, 0.18);
  glow(g, 0, 1.0, 0, 1.2, '#ffe066');
  return g;
}
function lightArch() {
  const g = new THREE.Group();
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.04, 6, 24, Math.PI), mat('#adb5bd')); arch.position.y = 0.1; g.add(arch);
  for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI; ball(g, 0.06, BULBS[k % 5], Math.cos(a) * 0.9, 0.1 + Math.sin(a) * 0.9, 0); }
  glow(g, 0, 0.9, 0, 2.2, '#ffe066');
  return g;
}
function fence() {
  const g = new THREE.Group();
  for (const x of [-0.4, 0, 0.4]) box(g, 0.08, 0.55, 0.08, '#ffffff', x, 0, 0);
  for (const y of [0.18, 0.4]) box(g, 1.0, 0.07, 0.05, '#ffffff', 0, y, 0);
  return g;
}
function bench() {
  const g = new THREE.Group();
  box(g, 0.9, 0.06, 0.32, '#a0612b', 0, 0.3, 0); box(g, 0.9, 0.25, 0.05, '#a0612b', 0, 0.38, -0.15);
  for (const x of [-0.38, 0.38]) box(g, 0.05, 0.3, 0.3, '#343a40', x, 0, 0);
  box(g, 0.85, 0.04, 0.3, '#ffffff', 0, 0.36, 0);
  return g;
}
function mailbox() {
  const g = new THREE.Group();
  cyl(g, 0.04, 0.7, '#5c3b1e'); box(g, 0.25, 0.22, 0.4, '#e03131', 0, 0.7, 0);
  box(g, 0.03, 0.18, 0.06, '#fcc419', 0.14, 0.82, -0.05);
  return g;
}
function presents() {
  const g = new THREE.Group();
  for (const [x, z, s, c, r] of [[-0.18, 0.1, 0.35, '#e03131', '#fcc419'], [0.2, -0.05, 0.42, '#1c7ed6', '#ffffff'], [0.02, 0.25, 0.25, '#ae3ec9', '#51cf66']]) {
    box(g, s, s * 0.85, s, c, x, 0, z); box(g, s + 0.02, s * 0.87, 0.06, r, x, 0, z); box(g, 0.06, s * 0.87, s + 0.02, r, x, 0, z);
  }
  return g;
}
function candyCane() {
  const g = new THREE.Group();
  for (let k = 0; k < 8; k++) box(g, 0.1, 0.15, 0.1, k % 2 ? '#ffffff' : '#e03131', 0, k * 0.15, 0);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 6, 10, Math.PI), mat('#e03131')); hook.position.set(0.15, 1.2, 0); g.add(hook);
  return g;
}
function sled() {
  const g = new THREE.Group();
  box(g, 0.45, 0.08, 0.9, '#e03131', 0, 0.12, 0);
  for (const x of [-0.18, 0.18]) { box(g, 0.04, 0.04, 1.0, '#adb5bd', x, 0, 0.02); box(g, 0.04, 0.12, 0.04, '#adb5bd', x, 0.02, 0.3); box(g, 0.04, 0.12, 0.04, '#adb5bd', x, 0.02, -0.3); }
  return g;
}
function fountain() { // a frozen fountain
  const g = new THREE.Group();
  cyl(g, 0.8, 0.3, '#adb5bd', 0, 0, 0, 16); cyl(g, 0.68, 0.05, '#d0ebff', 0, 0.28, 0, 16);
  cyl(g, 0.12, 0.8, '#adb5bd', 0, 0.3, 0); cyl(g, 0.35, 0.08, '#adb5bd', 0, 1.0, 0, 12);
  for (let k = 0; k < 6; k++) { const ic = cone(g, 0.04, 0.25, '#e7f5ff', Math.cos(k) * 0.3, 0.75, Math.sin(k) * 0.3, 5); ic.rotation.x = Math.PI; }
  return g;
}

// ---------- Animals (they wander around a little) ----------
function wander(g, speed = 0.5, hop = 0.05, range = 0.8) {
  const st = { x: 0, z: 0, tx: 0, tz: 0, wait: Math.random() * 3 };
  const inner = g.userData.inner;
  g.userData.animate = (t, dt) => {
    st.wait -= dt;
    const dx = st.tx - st.x, dz = st.tz - st.z, dist = Math.hypot(dx, dz);
    if (dist > 0.02) {
      const step = Math.min(dist, speed * dt);
      st.x += dx / dist * step; st.z += dz / dist * step;
      inner.rotation.y = Math.atan2(dx, dz);
      inner.position.set(st.x, Math.abs(Math.sin(t * 10)) * hop, st.z);
    } else if (st.wait <= 0) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * range;
      st.tx = Math.cos(a) * r; st.tz = Math.sin(a) * r; st.wait = 1 + Math.random() * 3;
    } else inner.position.y = 0;
  };
  return g;
}
function animal(make, speed, hop) {
  const g = new THREE.Group(), inner = new THREE.Group();
  make(inner); g.add(inner); g.userData.inner = inner;
  return wander(g, speed, hop);
}
const legs = (p, color, w, d, h, t = 0.07) => { for (const x of [-w, w]) for (const z of [-d, d]) box(p, t, h, t, color, x, 0, z); };
const eyes = (p, y, z, gap, r = 0.025) => { for (const x of [-gap, gap]) ball(p, r, '#212529', x, y, z); };
const reindeer = () => animal(p => {
  legs(p, '#5c3b1e', 0.12, 0.22, 0.4); box(p, 0.35, 0.3, 0.65, '#8b5a2b', 0, 0.38, 0);
  box(p, 0.22, 0.25, 0.25, '#8b5a2b', 0, 0.68, 0.33); eyes(p, 0.83, 0.46, 0.06);
  ball(p, 0.05, glowMat('#ff4d4d', 0.5, 1.6), 0, 0.75, 0.47);
  for (const s of [-1, 1]) { const a = box(p, 0.04, 0.3, 0.04, '#f1e3c6', s * 0.08, 0.92, 0.3); a.rotation.z = s * 0.4; const b = box(p, 0.15, 0.04, 0.04, '#f1e3c6', s * 0.15, 1.12, 0.3); b.rotation.z = s * 0.3; }
}, 0.45, 0.04);
const penguin = () => animal(p => {
  ball(p, 0.22, '#212529', 0, 0.28, 0).scale.set(0.22, 0.3, 0.2); ball(p, 0.17, '#ffffff', 0, 0.26, 0.06).scale.set(0.17, 0.24, 0.16);
  ball(p, 0.13, '#212529', 0, 0.6, 0); eyes(p, 0.63, 0.11, 0.05, 0.02);
  cone(p, 0.03, 0.08, '#ff922b', 0, 0.58, 0.14).rotation.x = Math.PI / 2;
  for (const x of [-0.07, 0.07]) box(p, 0.08, 0.03, 0.1, '#ff922b', x, 0, 0.04);
}, 0.3, 0.06);
const dog = () => animal(p => {
  legs(p, '#c08552', 0.1, 0.15, 0.22); box(p, 0.26, 0.2, 0.45, '#c08552', 0, 0.2, 0);
  box(p, 0.2, 0.2, 0.2, '#c08552', 0, 0.35, 0.28); eyes(p, 0.48, 0.38, 0.05, 0.02); ball(p, 0.03, '#212529', 0, 0.42, 0.39);
  for (const s of [-1, 1]) box(p, 0.05, 0.12, 0.08, '#8b5a2b', s * 0.11, 0.42, 0.26);
  box(p, 0.04, 0.04, 0.2, '#c08552', 0, 0.35, -0.3).rotation.x = -0.6;
  box(p, 0.22, 0.04, 0.05, '#e03131', 0, 0.3, 0.2);
}, 0.8, 0.05);
const cat = () => animal(p => {
  legs(p, '#868e96', 0.08, 0.13, 0.18, 0.05); box(p, 0.2, 0.16, 0.38, '#868e96', 0, 0.16, 0);
  box(p, 0.18, 0.16, 0.16, '#868e96', 0, 0.28, 0.22); eyes(p, 0.38, 0.31, 0.04, 0.018);
  for (const s of [-1, 1]) cone(p, 0.04, 0.08, '#868e96', s * 0.06, 0.44, 0.22, 4);
  box(p, 0.04, 0.3, 0.04, '#868e96', 0, 0.25, -0.2).rotation.x = -0.4;
}, 0.6, 0.03);
const bunny = () => animal(p => {
  ball(p, 0.17, '#f8f9fa', 0, 0.17, 0).scale.set(0.17, 0.15, 0.2); ball(p, 0.11, '#f8f9fa', 0, 0.33, 0.12);
  eyes(p, 0.36, 0.22, 0.04, 0.018);
  for (const s of [-1, 1]) box(p, 0.04, 0.22, 0.05, '#f8f9fa', s * 0.04, 0.42, 0.1).rotation.z = s * 0.2;
  ball(p, 0.04, '#ffffff', 0, 0.2, -0.2);
}, 0.6, 0.14);
const polarBear = () => animal(p => {
  legs(p, '#f1f3f5', 0.16, 0.25, 0.3, 0.12); box(p, 0.45, 0.4, 0.75, '#f1f3f5', 0, 0.28, 0);
  box(p, 0.3, 0.28, 0.3, '#f1f3f5', 0, 0.45, 0.48); eyes(p, 0.62, 0.63, 0.07); ball(p, 0.04, '#212529', 0, 0.52, 0.64);
  for (const s of [-1, 1]) ball(p, 0.05, '#f1f3f5', s * 0.12, 0.74, 0.45);
}, 0.3, 0.03);
const owl = () => animal(p => {
  ball(p, 0.18, '#f1f3f5', 0, 0.25, 0).scale.set(0.18, 0.22, 0.17);
  for (const x of [-0.06, 0.06]) { ball(p, 0.045, '#ffd43b', x, 0.33, 0.14); ball(p, 0.02, '#212529', x, 0.33, 0.18); }
  cone(p, 0.02, 0.05, '#ff922b', 0, 0.27, 0.17).rotation.x = Math.PI / 2;
  for (let k = 0; k < 4; k++) ball(p, 0.015, '#495057', -0.06 + k * 0.04, 0.18, 0.15);
}, 0.2, 0.1);

// ---------- Build-your-own blocks ----------
function wallBlock(color) { const g = new THREE.Group(); box(g, 1, BLOCK_H, 1, color); return g; }
function windowBlock(color) {
  const g = new THREE.Group(); box(g, 1, BLOCK_H, 1, color);
  for (const s of [-1, 1]) { box(g, 0.45, 0.4, 0.04, '#ffffff', 0, 0.18, s * 0.51); box(g, 0.38, 0.33, 0.05, WINDOW, 0, 0.215, s * 0.515); }
  return g;
}
function doorBlock(color) {
  const g = new THREE.Group(); box(g, 1, BLOCK_H, 1, color);
  box(g, 0.42, 0.68, 0.05, '#5c3b1e', 0, 0, 0.51); ball(g, 0.03, '#fcc419', 0.13, 0.34, 0.54);
  wreath(g, 0, 0.5, 0.55);
  return g;
}
function roofBlock(color) { // a sloped roof piece, the slope goes down toward the front
  const g = new THREE.Group();
  const shape = new THREE.Shape(); shape.moveTo(-0.5, 0); shape.lineTo(0.5, 0); shape.lineTo(-0.5, BLOCK_H); shape.lineTo(-0.5, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }); geo.translate(0, 0, -0.5); geo.rotateY(-Math.PI / 2);
  g.add(new THREE.Mesh(geo, mat(color)));
  const snow = new THREE.Mesh(geo, mat('#ffffff')); snow.scale.set(1.02, 0.25, 0.4); snow.position.set(0, BLOCK_H * 0.75, -0.3); g.add(snow);
  return g;
}
function snowTop() { const g = new THREE.Group(); box(g, 1.04, 0.18, 1.04, '#ffffff'); return g; }
function chimneyBlock() { const g = new THREE.Group(); box(g, 0.4, BLOCK_H, 0.4, '#8f3b2b'); box(g, 0.48, 0.1, 0.48, '#ffffff', 0, BLOCK_H - 0.1, 0); return g; }
function glassBlock(color) { const g = new THREE.Group(); box(g, 1, BLOCK_H, 1, mat(color, { opacity: 0.45 })); return g; }
function lightsBlock(color) { // a block wrapped in Christmas lights
  const g = new THREE.Group(); box(g, 1, BLOCK_H, 1, color);
  for (const s of [-1, 1]) { bulbs(g, -0.5, s * 0.52, 0.5, s * 0.52, BLOCK_H - 0.05, 6, 0.06); bulbs(g, s * 0.52, -0.5, s * 0.52, 0.5, BLOCK_H - 0.05, 6, 0.06); }
  glow(g, 0, BLOCK_H, 0, 1.4, '#ffe066');
  return g;
}

// ---------- The catalog ----------
export const CATEGORIES = [
  { id: 'houses', name: 'Houses', emoji: '🏠' },
  { id: 'shops', name: 'Shops', emoji: '🏪' },
  { id: 'paths', name: 'Roads & Lakes', emoji: '🛣️' },
  { id: 'nature', name: 'Nature', emoji: '🌲' },
  { id: 'decor', name: 'Lights & Decor', emoji: '💡' },
  { id: 'animals', name: 'Animals', emoji: '🦌' },
  { id: 'build', name: 'Build Your Own', emoji: '🧱' },
];

// Ground you can paint (the number is what gets saved).
export const GROUNDS = {
  0: { name: 'Snow', color: '#f1f6ff' },
  1: { name: 'Road', color: '#4a4f57' },
  2: { name: 'Dirt road', color: '#8b5a2b' },
  3: { name: 'Stone path', color: '#adb5bd' },
  4: { name: 'Lake', color: '#4dabf7' },
  5: { name: 'Ice rink', color: '#d0ebff' },
  6: { name: 'Grass', color: '#69db7c' },
};

export const ITEMS = {
  // houses
  cottage: { name: 'Cozy Cottage', emoji: '🏡', cat: 'houses', kind: 'object', w: 3, d: 3, build: () => house({ wall: '#f8f0e3', roofColor: '#c92a2a', doorColor: '#2b8a3e' }) },
  bighouse: { name: 'Big House', emoji: '🏠', cat: 'houses', kind: 'object', w: 3, d: 3, build: () => house({ w: 2.6, d: 2.3, h: 1.3, floors: 2, wall: '#a5d8ff', roofColor: '#1c3d8c', doorColor: '#e03131' }) },
  pinkhouse: { name: 'Pink House', emoji: '🩷', cat: 'houses', kind: 'object', w: 3, d: 3, build: () => house({ wall: '#fcc2d7', roofColor: '#9775fa', doorColor: '#ffffff' }) },
  cabin: { name: 'Log Cabin', emoji: '🪵', cat: 'houses', kind: 'object', w: 3, d: 3, build: cabin },
  gingerbread: { name: 'Gingerbread House', emoji: '🍪', cat: 'houses', kind: 'object', w: 3, d: 3, build: gingerbreadHouse },
  igloo: { name: 'Igloo', emoji: '🧊', cat: 'houses', kind: 'object', w: 2, d: 3, build: igloo },
  santa: { name: "Santa's House", emoji: '🎅', cat: 'houses', kind: 'object', w: 3, d: 3, build: santaHouse },
  // shops
  bakery: { name: 'Bakery', emoji: '🥐', cat: 'shops', kind: 'object', w: 3, d: 3, build: () => shop({ wall: '#ffd8a8', awning: '#e8590c', label: '🥐 BAKERY', roofColor: '#a0612b' }) },
  toyshop: { name: 'Toy Shop', emoji: '🧸', cat: 'shops', kind: 'object', w: 3, d: 3, build: () => shop({ wall: '#b2f2bb', awning: '#e03131', label: '🧸 TOYS', roofColor: '#c92a2a' }) },
  cafe: { name: 'Hot Cocoa Café', emoji: '☕', cat: 'shops', kind: 'object', w: 3, d: 3, build: () => shop({ wall: '#d0bfff', awning: '#5f3dc4', label: '☕ COCOA', flat: true }) },
  candy: { name: 'Candy Shop', emoji: '🍭', cat: 'shops', kind: 'object', w: 3, d: 3, build: () => shop({ wall: '#ffc9de', awning: '#f06595', label: '🍭 CANDY', roofColor: '#f8f9fa' }) },
  postoffice: { name: 'Post Office', emoji: '📮', cat: 'shops', kind: 'object', w: 3, d: 3, build: () => shop({ wall: '#dee2e6', awning: '#1c7ed6', label: '📮 POST', signBg: '#1c7ed6', signFg: '#ffffff', flat: true, roofColor: '#495057' }) },
  squishyshop: { name: 'Squishy Shop', emoji: '🫧', cat: 'shops', kind: 'object', w: 3, d: 3, build: () => shop({ wall: '#fff3bf', awning: '#ae3ec9', label: '🫧 SQUISHIES', roofColor: '#ae3ec9' }) },
  townhall: { name: 'Town Hall', emoji: '🏛️', cat: 'shops', kind: 'object', w: 4, d: 3, build: townHall },
  market: { name: 'Market Stall', emoji: '🍎', cat: 'shops', kind: 'object', w: 2, d: 1, build: market },
  // ground
  road: { name: 'Road', emoji: '🛣️', cat: 'paths', kind: 'ground', ground: 1, paint: true },
  dirt: { name: 'Dirt Road', emoji: '🟫', cat: 'paths', kind: 'ground', ground: 2, paint: true },
  stone: { name: 'Stone Path', emoji: '🪨', cat: 'paths', kind: 'ground', ground: 3, paint: true },
  lake: { name: 'Lake', emoji: '🌊', cat: 'paths', kind: 'ground', ground: 4, paint: true },
  ice: { name: 'Ice Rink', emoji: '⛸️', cat: 'paths', kind: 'ground', ground: 5, paint: true },
  grass: { name: 'Grass', emoji: '🟩', cat: 'paths', kind: 'ground', ground: 6, paint: true },
  snow: { name: 'Snow', emoji: '⬜', cat: 'paths', kind: 'ground', ground: 0, paint: true },
  // nature
  pine: { name: 'Snowy Pine', emoji: '🌲', cat: 'nature', kind: 'object', w: 1, d: 1, paint: true, build: () => pine(true) },
  tallpine: { name: 'Tall Pine', emoji: '🌳', cat: 'nature', kind: 'object', w: 1, d: 1, paint: true, build: () => pine(true, 2.8) },
  bigtree: { name: 'Big Christmas Tree', emoji: '🎄', cat: 'nature', kind: 'object', w: 3, d: 3, build: bigTree },
  snowman: { name: 'Snowman', emoji: '⛄', cat: 'nature', kind: 'object', w: 1, d: 1, build: snowman },
  bush: { name: 'Bush with Lights', emoji: '🌿', cat: 'nature', kind: 'object', w: 1, d: 1, paint: true, build: bush },
  rock: { name: 'Snowy Rock', emoji: '🪨', cat: 'nature', kind: 'object', w: 1, d: 1, build: rock },
  // decor
  streetlight: { name: 'Street Light', emoji: '🏮', cat: 'decor', kind: 'object', w: 1, d: 1, build: streetLight },
  lights: { name: 'Christmas Lights', emoji: '✨', cat: 'decor', kind: 'object', w: 1, d: 1, paint: true, line: true, build: lightString },
  arch: { name: 'Light Arch', emoji: '🌈', cat: 'decor', kind: 'object', w: 2, d: 1, build: lightArch },
  fence: { name: 'Fence', emoji: '🚧', cat: 'decor', kind: 'object', w: 1, d: 1, paint: true, line: true, build: fence },
  bench: { name: 'Bench', emoji: '🪑', cat: 'decor', kind: 'object', w: 1, d: 1, build: bench },
  mailbox: { name: 'Mailbox', emoji: '📫', cat: 'decor', kind: 'object', w: 1, d: 1, build: mailbox },
  presents: { name: 'Presents', emoji: '🎁', cat: 'decor', kind: 'object', w: 1, d: 1, build: presents },
  candycane: { name: 'Candy Cane', emoji: '🍬', cat: 'decor', kind: 'object', w: 1, d: 1, paint: true, build: candyCane },
  sled: { name: 'Sled', emoji: '🛷', cat: 'decor', kind: 'object', w: 1, d: 1, build: sled },
  fountain: { name: 'Frozen Fountain', emoji: '⛲', cat: 'decor', kind: 'object', w: 2, d: 2, build: fountain },
  // animals
  reindeer: { name: 'Reindeer', emoji: '🦌', cat: 'animals', kind: 'object', w: 1, d: 1, build: reindeer },
  penguin: { name: 'Penguin', emoji: '🐧', cat: 'animals', kind: 'object', w: 1, d: 1, build: penguin },
  dog: { name: 'Puppy', emoji: '🐶', cat: 'animals', kind: 'object', w: 1, d: 1, build: dog },
  cat: { name: 'Kitty', emoji: '🐱', cat: 'animals', kind: 'object', w: 1, d: 1, build: cat },
  bunny: { name: 'Bunny', emoji: '🐰', cat: 'animals', kind: 'object', w: 1, d: 1, build: bunny },
  polarbear: { name: 'Polar Bear', emoji: '🐻‍❄️', cat: 'animals', kind: 'object', w: 1, d: 1, build: polarBear },
  owl: { name: 'Snowy Owl', emoji: '🦉', cat: 'animals', kind: 'object', w: 1, d: 1, build: owl },
  // build your own
  wall: { name: 'Wall', emoji: '🧱', cat: 'build', kind: 'block', colored: true, build: wallBlock },
  window: { name: 'Window', emoji: '🪟', cat: 'build', kind: 'block', colored: true, build: windowBlock },
  door: { name: 'Door', emoji: '🚪', cat: 'build', kind: 'block', colored: true, build: doorBlock },
  roof: { name: 'Roof Slope', emoji: '🔺', cat: 'build', kind: 'block', colored: true, build: roofBlock },
  lightsblock: { name: 'Light-up Block', emoji: '🎆', cat: 'build', kind: 'block', colored: true, build: lightsBlock },
  glass: { name: 'Glass', emoji: '💎', cat: 'build', kind: 'block', colored: true, build: glassBlock },
  chimney: { name: 'Chimney', emoji: '🏭', cat: 'build', kind: 'block', build: chimneyBlock },
  snowtop: { name: 'Snow Top', emoji: '❄️', cat: 'build', kind: 'block', build: snowTop },
};
for (const it of Object.values(ITEMS)) if (it.kind === 'block') { it.w = 1; it.d = 1; it.paint = true; }

// Make the 3D model for a placed item.
export function buildItem(item) {
  const def = ITEMS[item.t];
  const g = def.build(COLORS[item.c ?? 0]);
  return g;
}

// Shapes the insides of buildings use too.
export { box, ball, cone, cyl, glow, glowMat, sign, bulbs, wreath, presents, bigTree, WINDOW, BULBS };
