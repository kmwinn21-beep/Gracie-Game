// Squishies in 3D: pop-out squishies, rare squishies, outfit presents,
// the jack-in-the-box, and other little effects.

import * as THREE from 'three';
import { SQUISHIES, drawSquishy } from '../../shared/squishies.js';

// ---------- Rare squishies (Gracie's picks!) ----------
export const RARES = {
  glitter: {
    name: 'Glittery Needoh', a: 'a GLITTERY NEEDOH',
    colors: [['#ffc9de', '#e64980'], ['#d0bfff', '#7048e8'], ['#a5d8ff', '#1c7ed6'], ['#ffec99', '#f59f00'], ['#b2f2bb', '#2f9e44']],
  },
  butter: {
    name: 'Squishy Butter Stick', a: 'a SQUISHY BUTTER STICK',
    colors: [['#fff3bf', '#fcc419']],
  },
};
export const isRare = kind => Boolean(RARES[kind]);
export const kindName = kind => RARES[kind]?.name || SQUISHIES[kind]?.name || 'Squishy';
export const kindA = kind => RARES[kind]?.a || SQUISHIES[kind]?.a || 'a squishy';

// Tiny repeatable random numbers, so the glitter always looks the same.
const seeded = s => () => (s = (s * 9301 + 49297) % 233280) / 233280;

function glitterSVG([light, dark]) {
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

function butterSVG() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M14 40 L24 30 L94 30 L84 40 Z" fill="#fff3bf" stroke="#e8b923" stroke-width="2"/>
    <path d="M84 40 L94 30 L94 62 L84 72 Z" fill="#f2c94c" stroke="#e8b923" stroke-width="2"/>
    <rect x="8" y="40" width="76" height="32" rx="6" fill="#ffe066" stroke="#e8b923" stroke-width="2"/>
    <rect x="52" y="39" width="33" height="34" fill="#ffffff" stroke="#ced4da" stroke-width="1.5"/>
    <rect x="52" y="49" width="33" height="10" fill="#4dabf7"/>
    <text x="68.5" y="57" font-size="7" font-family="sans-serif" font-weight="bold" fill="#fff" text-anchor="middle">BUTTER</text>
    <circle cx="22" cy="54" r="3.5" fill="#2b2b2b"/><circle cx="38" cy="54" r="3.5" fill="#2b2b2b"/>
    <path d="M26 61 Q30 65 34 61" stroke="#2b2b2b" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <ellipse cx="15" cy="61" rx="4" ry="2.5" fill="#ff8fab" opacity="0.7"/><ellipse cx="45" cy="61" rx="4" ry="2.5" fill="#ff8fab" opacity="0.7"/>
  </svg>`;
}

// The picture of any squishy, for the collection screen.
export function drawItem(kind, color = 0) {
  if (kind === 'glitter') return glitterSVG(RARES.glitter.colors[color % RARES.glitter.colors.length]);
  if (kind === 'butter') return butterSVG();
  return drawSquishy(kind, color);
}

// ---------- Turning pictures into 3D sprites ----------
const texCache = new Map();
export function svgTexture(svg) {
  if (texCache.has(svg)) return texCache.get(svg);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const img = new Image();
  img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, 256, 256); tex.needsUpdate = true; };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" '));
  texCache.set(svg, tex);
  return tex;
}

export function textSprite(text, { size = 0.5, color = '#fff', stroke = '#c92a2a', font = 'bold 72px sans-serif' } = {}) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 12; g.strokeStyle = stroke; g.strokeText(text, 256, 64);
  g.fillStyle = color; g.fillText(text, 256, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(size * 4, size, 1);
  s.renderOrder = 20;
  return s;
}

// ---------- Effects (things that animate for a little while) ----------
const effects = [];
export function updateEffects(dt) {
  for (let k = effects.length - 1; k >= 0; k--) if (!effects[k](dt)) effects.splice(k, 1);
}

// A squishy pops out of something, then flies to whoever found it.
export function popSquishy(scene, kind, color, from, getTarget) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: svgTexture(drawItem(kind, color)), depthTest: false }));
  s.renderOrder = 15;
  s.position.set(from.x, from.y, from.z);
  scene.add(s);
  let t = 0;
  effects.push(dt => {
    t += dt;
    if (t < 0.9) { // pop up and wobble
      const k = Math.min(1, t / 0.35);
      const squish = 1 + Math.sin(t * 20) * 0.12 * (1 - t);
      s.scale.set(0.8 * k * squish, 0.8 * k / squish, 1);
      s.position.y = from.y + 0.9 * Math.sin(Math.min(1, t / 0.5) * Math.PI / 2);
    } else { // fly to the finder
      const to = getTarget();
      const k = Math.min(1, (t - 0.9) / 0.45);
      s.position.lerp(new THREE.Vector3(to.x, to.y, to.z), k);
      s.scale.setScalar(0.8 * (1 - k * 0.8));
      if (k >= 1) { scene.remove(s); return false; }
    }
    return true;
  });
}

export function floatText(scene, text, pos, opts) {
  const s = textSprite(text, opts);
  s.position.set(pos.x, pos.y, pos.z);
  scene.add(s);
  let t = 0;
  effects.push(dt => {
    t += dt;
    s.position.y += dt * 0.6;
    s.material.opacity = Math.min(1, 3 - t * 1.5);
    if (t > 2) { scene.remove(s); return false; }
    return true;
  });
}

export function puff(scene, pos, color = '#ffffff') {
  const balls = [];
  for (let k = 0; k < 8; k++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), new THREE.MeshBasicMaterial({ color, transparent: true }));
    b.position.set(pos.x, pos.y, pos.z);
    const a = (k / 8) * Math.PI * 2;
    b.userData.v = new THREE.Vector3(Math.cos(a) * 1.2, 0.8 + Math.random(), Math.sin(a) * 1.2);
    scene.add(b); balls.push(b);
  }
  let t = 0;
  effects.push(dt => {
    t += dt;
    for (const b of balls) { b.position.addScaledVector(b.userData.v, dt); b.scale.setScalar(1 + t * 3); b.material.opacity = 1 - t / 0.8; }
    if (t > 0.8) { balls.forEach(b => scene.remove(b)); return false; }
    return true;
  });
}

export function sparkleBurst(scene, pos, colors = ['#fff3bf', '#ffd43b', '#ffffff', '#e599f7']) {
  const n = 30, arr = new Float32Array(n * 3), vel = [];
  for (let k = 0; k < n; k++) {
    arr.set([pos.x, pos.y, pos.z], k * 3);
    vel.push(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.2, Math.random() - 0.5).multiplyScalar(5));
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: colors[Math.floor(Math.random() * colors.length)], size: 0.12, transparent: true }));
  scene.add(pts);
  let t = 0;
  effects.push(dt => {
    t += dt;
    for (let k = 0; k < n; k++) { vel[k].y -= 6 * dt; arr[k * 3] += vel[k].x * dt; arr[k * 3 + 1] += vel[k].y * dt; arr[k * 3 + 2] += vel[k].z * dt; }
    geo.attributes.position.needsUpdate = true;
    pts.material.opacity = 1 - t / 1.2;
    if (t > 1.2) { scene.remove(pts); return false; }
    return true;
  });
}

// Gracie's jack-in-the-box, in 3D!
export function jackInTheBox(scene, pos) {
  const g = new THREE.Group();
  g.position.set(pos.x, Math.max(0, pos.y - 0.3), pos.z);
  const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshLambertMaterial({ color: '#e03131' }));
  boxMesh.position.y = 0.3; g.add(boxMesh);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.62), new THREE.MeshLambertMaterial({ color: '#fcc419' }));
  lid.position.set(0, 0.62, -0.32); lid.rotation.x = -1.2; g.add(lid);
  const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 8), new THREE.MeshLambertMaterial({ color: '#adb5bd' }));
  g.add(spring);
  const head = new THREE.Group(); g.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), new THREE.MeshStandardMaterial({ color: '#b197fc', roughness: 0.4 }));
  head.add(face);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff' }));
    eye.position.set(side * 0.13, 0.06, 0.32); head.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#222' }));
    pupil.position.set(side * 0.13, 0.06, 0.39); head.add(pupil);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 8), new THREE.MeshLambertMaterial({ color: side < 0 ? '#40c057' : '#fa5252' }));
    hat.position.set(side * 0.22, 0.42, 0); hat.rotation.z = -side * 0.8; head.add(hat);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshLambertMaterial({ color: '#ffd43b' }));
    bell.position.set(side * 0.42, 0.6, 0); head.add(bell);
  }
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: '#5c1a1a' }));
  mouth.position.set(0, -0.14, 0.33); mouth.scale.y = 1.3; head.add(mouth);
  scene.add(g);
  const boo = textSprite('BOO!', { size: 0.7 });
  scene.add(boo);
  let t = 0;
  effects.push(dt => {
    t += dt;
    // shoot up fast, wobble, then sink back in
    let h;
    if (t < 0.15) h = (t / 0.15) * 1.6;
    else if (t < 1.6) h = 1.2 + Math.sin((t - 0.15) * 14) * 0.25 * Math.exp(-(t - 0.15) * 2.5);
    else h = Math.max(0, 1.2 * (1 - (t - 1.6) / 0.4));
    head.position.y = 0.6 + h;
    head.rotation.z = Math.sin(t * 10) * 0.2 * Math.exp(-t);
    head.scale.setScalar(t < 0.15 ? 1.6 : 1);
    spring.position.y = 0.6 + h / 2; spring.scale.y = Math.max(0.01, h);
    boo.position.set(pos.x, g.position.y + 2.6, pos.z);
    boo.material.opacity = t < 1.4 ? 1 : 1 - (t - 1.4) * 3;
    if (t > 2.0) { scene.remove(g); scene.remove(boo); return false; }
    return true;
  });
}

// ---------- Things waiting in the world ----------

// A rare squishy sitting in its hiding spot, sparkling.
export function rareMesh(kind, color) {
  const g = new THREE.Group();
  const [light, dark] = RARES[kind].colors[color % RARES[kind].colors.length];
  if (kind === 'glitter') {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14),
      new THREE.MeshStandardMaterial({ color: light, roughness: 0.2, metalness: 0.5, emissive: dark, emissiveIntensity: 0.35 }));
    ball.scale.y = 0.85; g.add(ball);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), new THREE.MeshBasicMaterial({ color: '#222' }));
      eye.position.set(side * 0.07, 0.02, 0.19); g.add(eye);
    }
  } else {
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.18), new THREE.MeshStandardMaterial({ color: '#ffe066', roughness: 0.5, emissive: '#c99a00', emissiveIntensity: 0.25 }));
    g.add(stick);
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.17, 0.19), new THREE.MeshLambertMaterial({ color: '#ffffff' }));
    wrap.position.x = 0.15; g.add(wrap);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.221, 0.06, 0.191), new THREE.MeshLambertMaterial({ color: '#4dabf7' }));
    band.position.x = 0.15; g.add(band);
    for (const dx of [-0.17, -0.08]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshBasicMaterial({ color: '#222' }));
      eye.position.set(dx, 0.02, 0.095); g.add(eye);
    }
  }
  // twinkly sparkles around it
  const n = 24, arr = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2, r = 0.32 + Math.random() * 0.15;
    arr.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], k * 3);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const sparkles = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#fff9db', size: 0.05, transparent: true }));
  g.add(sparkles);
  g.userData.animate = (t) => {
    g.rotation.y = t * 1.2;
    g.children[0].position.y = Math.sin(t * 2.5) * 0.05;
    sparkles.material.opacity = 0.5 + Math.sin(t * 8) * 0.5;
    sparkles.rotation.y = -t * 2;
  };
  return g;
}

// A rainbow present with a picture of the outfit floating above it.
export function outfitMesh(emoji) {
  const g = new THREE.Group();
  const boxMat = new THREE.MeshLambertMaterial({ color: '#ff6b6b' });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.42), boxMat);
  box.position.y = 0.18; g.add(box);
  const rib = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.37, 0.08), rib); r1.position.y = 0.18; g.add(r1);
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.37, 0.44), rib); r2.position.y = 0.18; g.add(r2);
  const icon = textSprite(emoji, { size: 0.45, stroke: 'rgba(0,0,0,0)', font: '100px sans-serif' });
  icon.scale.set(0.45 * 4, 0.45, 1);
  icon.position.y = 0.75; g.add(icon);
  g.userData.animate = (t) => {
    boxMat.color.setHSL((t * 0.15) % 1, 0.75, 0.6);
    box.rotation.y = r1.rotation.y = r2.rotation.y = t;
    icon.position.y = 0.75 + Math.sin(t * 3) * 0.06;
  };
  return g;
}
