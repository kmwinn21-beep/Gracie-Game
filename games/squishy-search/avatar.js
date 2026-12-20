// Builds a blocky 3D character from a "look" (see outfits.js).
// The character's feet are at y = 0 and it faces +Z.

import * as THREE from 'three';

const mats = new Map();
function mat(color, extra) {
  const key = color + (extra ? JSON.stringify(extra) : '');
  if (!mats.has(key)) {
    mats.set(key, extra
      ? new THREE.MeshStandardMaterial({ color, ...extra })
      : new THREE.MeshLambertMaterial({ color }));
  }
  return mats.get(key);
}

function box(parent, w, h, d, color, x = 0, y = 0, z = 0, extra) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), color instanceof THREE.Material ? color : mat(color, extra));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function sphere(parent, r, color, x, y, z, extra) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat(color, extra));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function cone(parent, r, h, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), mat(color));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function faceTexture(skin, girl) {
  return canvasTexture(128, 128, (g) => {
    g.fillStyle = skin; g.fillRect(0, 0, 128, 128);
    // eyes
    for (const x of [42, 86]) {
      g.fillStyle = '#2b2b2b'; g.beginPath(); g.ellipse(x, 62, 9, 12, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 3, 57, 3.5, 0, Math.PI * 2); g.fill();
      if (girl) { // eyelashes
        g.strokeStyle = '#2b2b2b'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x - 9, 52); g.lineTo(x - 14, 46); g.moveTo(x + 9, 52); g.lineTo(x + 14, 46); g.stroke();
      }
    }
    // blush
    g.fillStyle = 'rgba(255, 120, 150, 0.45)';
    g.beginPath(); g.ellipse(26, 82, 10, 6, 0, 0, Math.PI * 2); g.ellipse(102, 82, 10, 6, 0, 0, Math.PI * 2); g.fill();
    // smile
    g.strokeStyle = '#2b2b2b'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.arc(64, 78, 14, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  });
}

const sweaterTex = () => canvasTexture(128, 128, (g) => {
  g.fillStyle = '#c92a2a'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fff';
  for (let x = 0; x < 128; x += 16) { // zigzag stripes
    g.beginPath(); g.moveTo(x, 20); g.lineTo(x + 8, 10); g.lineTo(x + 16, 20); g.lineTo(x + 16, 26); g.lineTo(x + 8, 16); g.lineTo(x, 26); g.fill();
    g.beginPath(); g.moveTo(x, 110); g.lineTo(x + 8, 100); g.lineTo(x + 16, 110); g.lineTo(x + 16, 116); g.lineTo(x + 8, 106); g.lineTo(x, 116); g.fill();
  }
  g.fillStyle = '#2f9e44'; // little tree
  g.beginPath(); g.moveTo(64, 34); g.lineTo(90, 88); g.lineTo(38, 88); g.fill();
  g.fillStyle = '#ffd43b'; g.beginPath(); g.arc(64, 34, 6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; for (const [x, y] of [[56, 70], [72, 62], [66, 80], [52, 84], [78, 82]]) { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); }
});

const SPARKLE = { roughness: 0.25, metalness: 0.5, emissive: '#5f1a7a', emissiveIntensity: 0.4 };

export function buildAvatar(look) {
  const root = new THREE.Group();
  const girl = look.body === 'girl';
  const skin = look.skin;

  // What colors each body part gets, depending on the outfit.
  const top = look.top;
  const full = ['elf', 'santa', 'reindeer', 'sparkly', 'princess'].includes(top);
  const OUTFIT = {
    tshirt: { torso: look.topColor, sleeve: look.topColor, longSleeves: false },
    hoodie: { torso: look.topColor, sleeve: look.topColor, longSleeves: true },
    sweater: { torso: null, sleeve: '#c92a2a', longSleeves: true },
    elf: { torso: '#2f9e44', sleeve: '#2f9e44', longSleeves: true, legs: '#e03131', shoes: '#2f9e44' },
    santa: { torso: '#d6336c', sleeve: '#e03131', longSleeves: true, legs: '#e03131', shoes: '#212529' },
    reindeer: { torso: '#8d5524', sleeve: '#8d5524', longSleeves: true, legs: '#8d5524', shoes: '#5c3a21' },
    sparkly: { torso: '#ae3ec9', sleeve: '#ae3ec9', longSleeves: false, legs: null, shoes: '#ced4da' },
    princess: { torso: '#a5d8ff', sleeve: '#d0ebff', longSleeves: true, legs: null, shoes: '#e7f5ff' },
  }[top];
  if (top === 'santa') OUTFIT.torso = '#e03131';

  // ---- Legs (they swing from the hip) ----
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.15, 0.8, 0);
    let legColor = look.bottomColor;
    if (full) legColor = OUTFIT.legs || skin;
    else if (look.bottom === 'skirt') legColor = skin;
    if (!full && look.bottom === 'shorts') {
      box(leg, 0.27, 0.36, 0.31, look.bottomColor, 0, -0.18, 0);
      box(leg, 0.25, 0.44, 0.29, skin, 0, -0.58, 0);
    } else {
      box(leg, 0.26, 0.8, 0.3, legColor, 0, -0.4, 0);
    }
    box(leg, 0.29, 0.17, 0.38, full ? OUTFIT.shoes : look.shoeColor, 0, -0.72, 0.04);
    root.add(leg);
    legs.push(leg);
  }

  // ---- Body ----
  const torsoMat = top === 'sweater'
    ? new THREE.MeshLambertMaterial({ map: sweaterTex() })
    : top === 'sparkly' ? mat(OUTFIT.torso, SPARKLE) : mat(OUTFIT.torso);
  box(root, 0.62, 0.68, 0.34, torsoMat, 0, 1.14, 0);

  if (top === 'hoodie') {
    box(root, 0.5, 0.26, 0.14, look.topColor, 0, 1.42, -0.22);
    box(root, 0.36, 0.16, 0.04, new THREE.Color(look.topColor).multiplyScalar(0.8).getStyle(), 0, 0.96, 0.18);
  }
  if (top === 'santa' || top === 'elf') {
    box(root, 0.64, 0.1, 0.36, '#212529', 0, 0.94, 0);          // belt
    box(root, 0.14, 0.12, 0.04, '#fcc419', 0, 0.94, 0.19);      // buckle
  }
  if (top === 'santa') {
    box(root, 0.66, 0.08, 0.38, '#ffffff', 0, 0.82, 0);         // fluffy trim
    box(root, 0.1, 0.6, 0.04, '#ffffff', 0, 1.16, 0.175);
  }
  if (top === 'reindeer') {
    box(root, 0.36, 0.42, 0.04, '#d2a679', 0, 1.1, 0.175);      // belly patch
    sphere(root, 0.08, '#f8f9fa', 0, 0.92, -0.2);               // fluffy tail
  }
  if (top === 'sparkly' || (!full && look.bottom === 'skirt')) {
    const color = top === 'sparkly' ? '#ae3ec9' : look.bottomColor;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 0.42, 10),
      top === 'sparkly' ? mat(color, SPARKLE) : mat(color));
    skirt.position.y = 0.66;
    root.add(skirt);
  }
  if (top === 'princess') {
    const gown = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.62, 0.8, 12), mat('#a5d8ff', { roughness: 0.4, metalness: 0.1 }));
    gown.position.y = 0.4;
    root.add(gown);
    for (let k = 0; k < 6; k++) { // snowflake trim
      const a = (k / 6) * Math.PI * 2;
      sphere(root, 0.05, '#ffffff', Math.sin(a) * 0.6, 0.06, Math.cos(a) * 0.6);
    }
  }

  // ---- Arms (they swing from the shoulder) ----
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.42, 1.44, 0);
    if (OUTFIT.longSleeves) {
      box(arm, 0.2, 0.6, 0.24, OUTFIT.sleeve, 0, -0.3, 0);
      box(arm, 0.18, 0.12, 0.22, skin, 0, -0.66, 0);
      if (top === 'santa') box(arm, 0.22, 0.07, 0.26, '#ffffff', 0, -0.58, 0);
    } else {
      box(arm, 0.21, 0.3, 0.25, OUTFIT.sleeve, 0, -0.15, 0, top === 'sparkly' ? SPARKLE : undefined);
      box(arm, 0.18, 0.42, 0.22, skin, 0, -0.5, 0);
    }
    root.add(arm);
    arms.push(arm);
  }

  // ---- Head ----
  const hc = 1.74; // middle of the head
  const head = new THREE.Group();
  root.add(head);
  const skinMat = mat(skin);
  const faceMat = new THREE.MeshLambertMaterial({ map: faceTexture(skin, girl) });
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat]);
  headMesh.position.y = hc;
  head.add(headMesh);

  // ---- Hair ----
  const hair = look.hairColor;
  const cap = () => {
    box(head, 0.56, 0.12, 0.56, hair, 0, hc + 0.27, 0);
    box(head, 0.56, 0.34, 0.1, hair, 0, hc + 0.08, -0.25);
    box(head, 0.56, 0.08, 0.08, hair, 0, hc + 0.21, 0.26);
    box(head, 0.06, 0.26, 0.4, hair, -0.28, hc + 0.12, -0.04);
    box(head, 0.06, 0.26, 0.4, hair, 0.28, hc + 0.12, -0.04);
  };
  if (look.hat === 'none' || look.hat === 'headphones' || look.hat === 'antlers' || look.hat === 'crown') cap();
  else box(head, 0.56, 0.3, 0.1, hair, 0, hc + 0.05, -0.25);
  switch (look.hairStyle) {
    case 'spiky':
      if (look.hat === 'none') for (const [x, z] of [[-0.16, 0.1], [0, 0.12], [0.16, 0.1], [-0.1, -0.12], [0.1, -0.12]]) {
        const c = cone(head, 0.09, 0.24, hair, x, hc + 0.42, z);
        c.rotation.z = -x * 1.5;
      }
      break;
    case 'curly':
      for (const [x, y, z] of [[-0.24, 0.24, 0.1], [0.24, 0.24, 0.1], [0, 0.32, 0], [-0.2, 0.3, -0.18], [0.2, 0.3, -0.18], [-0.28, 0.05, -0.2], [0.28, 0.05, -0.2], [0, 0.1, -0.3]])
        sphere(head, 0.13, hair, x, hc + y, z);
      break;
    case 'ponytail': {
      const tail = box(head, 0.17, 0.5, 0.17, hair, 0, hc - 0.05, -0.36);
      tail.rotation.x = 0.35;
      box(head, 0.2, 0.07, 0.2, '#e64980', 0, hc + 0.18, -0.32);
      break;
    }
    case 'long':
      box(head, 0.58, 0.8, 0.12, hair, 0, hc - 0.18, -0.26);
      box(head, 0.08, 0.6, 0.32, hair, -0.3, hc - 0.1, -0.08);
      box(head, 0.08, 0.6, 0.32, hair, 0.3, hc - 0.1, -0.08);
      break;
    case 'buns':
      sphere(head, 0.15, hair, -0.22, hc + 0.3, -0.06);
      sphere(head, 0.15, hair, 0.22, hc + 0.3, -0.06);
      break;
  }

  // ---- Hats ----
  const topY = hc + 0.27;
  switch (look.hat) {
    case 'beanie': {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(look.topColor === '#ffffff' ? '#e03131' : look.topColor));
      b.position.y = hc + 0.06; b.scale.y = 0.9; head.add(b);
      box(head, 0.6, 0.1, 0.6, '#ffffff', 0, hc + 0.08, 0);
      sphere(head, 0.08, '#ffffff', 0, hc + 0.36, 0);
      break;
    }
    case 'santa_hat': {
      box(head, 0.6, 0.12, 0.6, '#ffffff', 0, topY - 0.06, 0);
      const c = cone(head, 0.28, 0.5, '#e03131', 0.05, topY + 0.24, -0.03);
      c.rotation.z = -0.35;
      sphere(head, 0.08, '#ffffff', 0.2, topY + 0.46, -0.03);
      break;
    }
    case 'elf_hat': {
      box(head, 0.58, 0.1, 0.58, '#e03131', 0, topY - 0.06, 0);
      const c = cone(head, 0.28, 0.65, '#2f9e44', 0, topY + 0.3, 0);
      c.rotation.x = -0.3;
      sphere(head, 0.06, '#fcc419', 0, topY + 0.55, -0.2);
      break;
    }
    case 'antlers':
      for (const side of [-1, 1]) {
        const a = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.4, 6), mat('#8d5524'));
        a.position.set(side * 0.18, topY + 0.18, 0); a.rotation.z = -side * 0.4; head.add(a);
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.2, 6), mat('#8d5524'));
        b.position.set(side * 0.3, topY + 0.32, 0); b.rotation.z = -side * 1.1; head.add(b);
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.18, 6), mat('#8d5524'));
        c.position.set(side * 0.22, topY + 0.42, 0); c.rotation.z = side * 0.3; head.add(c);
      }
      sphere(head, 0.06, '#e03131', 0, hc - 0.03, 0.28, { emissive: '#ff0000', emissiveIntensity: 0.6 }); // red nose!
      break;
    case 'crown': {
      const gold = { color: '#fcc419', metalness: 0.8, roughness: 0.3 };
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 10, 1, true), new THREE.MeshStandardMaterial({ ...gold, side: THREE.DoubleSide }));
      ring.position.y = topY + 0.08; head.add(ring);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 6), new THREE.MeshStandardMaterial(gold));
        p.position.set(Math.sin(a) * 0.22, topY + 0.22, Math.cos(a) * 0.22); head.add(p);
      }
      sphere(head, 0.045, '#e64980', 0, topY + 0.08, 0.25, { emissive: '#e64980', emissiveIntensity: 0.4 });
      break;
    }
    case 'headphones': {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, 6, 16, Math.PI), mat('#212529'));
      band.position.y = hc + 0.02; head.add(band);
      for (const side of [-1, 1]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), mat('#e64980'));
        cup.rotation.z = Math.PI / 2; cup.position.set(side * 0.31, hc, 0); head.add(cup);
      }
      break;
    }
  }

  // ---- Cape ----
  let cape = null;
  if (look.back === 'cape') {
    cape = new THREE.Group();
    cape.position.set(0, 1.46, -0.19);
    box(cape, 0.66, 1.1, 0.04, '#e03131', 0, -0.55, 0);
    box(cape, 0.3, 0.3, 0.05, '#fcc419', 0, -0.4, -0.01);
    root.add(cape);
  }

  // ---- Walking animation ----
  let t = 0;
  function update(dt, speed01, airborne) {
    t += dt * (4 + speed01 * 6);
    const swing = Math.sin(t * 1.6) * 0.8 * speed01;
    if (airborne) {
      arms[0].rotation.x = arms[1].rotation.x = -2.6;
      legs[0].rotation.x = -0.5; legs[1].rotation.x = 0.3;
    } else {
      legs[0].rotation.x = swing; legs[1].rotation.x = -swing;
      arms[0].rotation.x = -swing; arms[1].rotation.x = swing;
    }
    head.position.y = speed01 > 0.1 && !airborne ? Math.abs(Math.sin(t * 1.6)) * 0.04 : Math.sin(t * 0.5) * 0.01;
    if (cape) cape.rotation.x = 0.1 + speed01 * 0.7 + Math.sin(t * 2) * 0.06 + (airborne ? 0.5 : 0);
  }

  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { root, update };
}

// A floating name above someone's head.
export function nameTag(name, color) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px sans-serif';
  const w = Math.min(250, g.measureText(name).width + 36);
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.beginPath(); g.roundRect((256 - w) / 2, 6, w, 52, 26); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc((256 - w) / 2 + 20, 32, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name, 128 + 8, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  s.scale.set(1.6, 0.4, 1);
  s.position.y = 2.55;
  s.renderOrder = 10;
  return s;
}
