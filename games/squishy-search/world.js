// The 3D house! Its rooms come from the Squishy Christmas Tower floors.
//
// Map (looking from above, north is up):
//
//              [ Star Bedroom ][ Guess Room ]
//   [ Kitchen ][ Living Room ][ Toy Workshop ]
//              [ Snowy Backyard ]
//
// Units are meters. y is up. Things you can bump into are "colliders":
// boxes with x0..x1, y0..y1, z0..z1.

import * as THREE from 'three';

const WALL_H = 3.2;
const T = 0.15; // wall thickness (each side)

const matCache = new Map();
export function mat(color, opts) {
  const key = color + JSON.stringify(opts || {});
  if (!matCache.has(key)) {
    matCache.set(key, opts?.standard
      ? new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.6, metalness: opts.metalness ?? 0, emissive: opts.emissive || '#000', emissiveIntensity: opts.emissiveIntensity ?? 1 })
      : opts?.basic ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshLambertMaterial({ color, emissive: opts?.emissive || '#000' }));
  }
  return matCache.get(key);
}

function tex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const woodFloor = (color, rx, rz) => new THREE.MeshLambertMaterial({ map: tex(128, 128, (g) => {
  g.fillStyle = color; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 2;
  for (let y = 0; y < 128; y += 21) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
  for (let r = 0; r < 7; r++) { const x = (r * 47) % 128; g.beginPath(); g.moveTo(x, r * 21); g.lineTo(x, r * 21 + 21); g.stroke(); }
}, [rx, rz]) });
const tileFloor = (a, b, rx, rz) => new THREE.MeshLambertMaterial({ map: tex(64, 64, (g) => {
  g.fillStyle = a; g.fillRect(0, 0, 64, 64);
  g.fillStyle = b; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32);
}, [rx, rz]) });

export function buildWorld(scene) {
  const W = {
    colliders: [], blockers: [], containers: [], rareSpots: [], outfitSpots: {}, rooms: [],
    animated: [], // functions(t, dt) called every frame
  };

  const camWallMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

  // ---------- helpers ----------
  function B(x0, x1, y0, y1, z0, z1, color, o = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), color instanceof THREE.Material ? color : mat(color, o.m));
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    (o.parent || scene).add(m);
    if (o.solid !== false) W.colliders.push({ x0, x1, y0, y1, z0, z1 });
    if (o.blocker) { // an invisible, extra-tall copy that keeps the camera from going over walls
      const cm = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 12, z1 - z0), camWallMat);
      cm.position.set((x0 + x1) / 2, 6, (z0 + z1) / 2);
      scene.add(cm);
      W.blockers.push(cm);
    }
    return m;
  }
  const solid = (x0, x1, y0, y1, z0, z1) => W.colliders.push({ x0, x1, y0, y1, z0, z1 });
  function cyl(x, y, z, rTop, rBot, h, color, seg = 12, o = {}) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), color instanceof THREE.Material ? color : mat(color, o.m));
    m.position.set(x, y + h / 2, z);
    scene.add(m);
    return m;
  }
  function ball(x, y, z, r, color, o = {}) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), color instanceof THREE.Material ? color : mat(color, o.m));
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  }
  function container(id, name, x, y, z) { W.containers.push({ id, name, x, y, z }); }
  function present(x, z, s, color, ribbon, h = s * 0.8) {
    B(x - s / 2, x + s / 2, 0, h, z - s / 2, z + s / 2, color);
    B(x - 0.06, x + 0.06, 0, h + 0.01, z - s / 2 - 0.01, z + s / 2 + 0.01, ribbon, { solid: false });
    B(x - s / 2 - 0.01, x + s / 2 + 0.01, 0, h + 0.01, z - 0.06, z + 0.06, ribbon, { solid: false });
    ball(x - 0.08, h + 0.06, z, 0.08, ribbon); ball(x + 0.08, h + 0.06, z, 0.08, ribbon);
  }
  function pine(x, z, h, o = {}) {
    cyl(x, 0, z, 0.15, 0.2, h * 0.25, '#5c3b1e');
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(h * (0.36 - k * 0.08), h * 0.42, 9), mat(o.color || '#2b8a3e'));
      c.position.set(x, h * (0.38 + k * 0.2), z);
      scene.add(c);
      if (o.snow) { const s = new THREE.Mesh(new THREE.ConeGeometry(h * (0.2 - k * 0.04), h * 0.16, 9), mat('#f8f9fa')); s.position.set(x, h * (0.5 + k * 0.2), z); scene.add(s); }
    }
    if (o.solid !== false) solid(x - 0.5, x + 0.5, 0, h, z - 0.5, z + 0.5);
  }
  const lightColors = ['#ff6b6b', '#51cf66', '#fcc419', '#4dabf7', '#f783ac'];
  const garland = []; // positions of little Christmas lights
  function lightsAlong(x0, z0, x1, z1, y = WALL_H - 0.25) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.floor(len / 0.7));
    for (let k = 0; k <= n; k++) garland.push([x0 + (x1 - x0) * k / n, y - Math.sin((k / n) * Math.PI * 6) ** 2 * 0.15, z0 + (z1 - z0) * k / n]);
  }

  // ---------- Rooms with walls ----------
  // Each room builds its own walls just inside its edges, so the two sides
  // of a shared wall can be different colors.
  function room(r) {
    W.rooms.push({ name: r.name, x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(r.x1 - r.x0, 0.1, r.z1 - r.z0), r.floorMat);
    floor.position.set((r.x0 + r.x1) / 2, -0.05, (r.z0 + r.z1) / 2);
    scene.add(floor);
    const wm = mat(r.wall);
    const trim = mat('#f1e3c6');
    const DOOR = 2.4, DOOR_H = 2.5;
    const sides = {
      N: { a: r.x0, b: r.x1, line: r.z0, alongX: true, inward: 1 },
      S: { a: r.x0, b: r.x1, line: r.z1, alongX: true, inward: -1 },
      W: { a: r.z0, b: r.z1, line: r.x0, alongX: false, inward: 1 },
      E: { a: r.z0, b: r.z1, line: r.x1, alongX: false, inward: -1 },
    };
    for (const [key, s] of Object.entries(sides)) {
      if (r.open?.includes(key)) continue;
      const doors = (r.doors || []).filter(d => d.side === key).map(d => d.at);
      // split the wall into pieces around doors
      const cuts = [s.a];
      for (const at of doors.sort((p, q) => p - q)) cuts.push(at - DOOR / 2, at + DOOR / 2);
      cuts.push(s.b);
      const t0 = s.inward > 0 ? s.line : s.line - T, t1 = s.inward > 0 ? s.line + T : s.line;
      for (let k = 0; k < cuts.length; k += 2) {
        const a = cuts[k], b = cuts[k + 1];
        if (b - a < 0.01) continue;
        if (s.alongX) { B(a, b, 0, WALL_H, t0, t1, wm, { blocker: true }); B(a, b, 0, 0.18, t0 - s.inward * 0.03, t1 + s.inward * 0.03, trim, { solid: false }); }
        else { B(t0, t1, 0, WALL_H, a, b, wm, { blocker: true }); B(t0 - s.inward * 0.03, t1 + s.inward * 0.03, 0, 0.18, a, b, trim, { solid: false }); }
        const inner = s.line + s.inward * (T + 0.05);
        if (s.alongX) lightsAlong(a, inner, b, inner); else lightsAlong(inner, a, inner, b);
      }
      for (const at of doors) { // the bit above the door
        if (s.alongX) B(at - DOOR / 2, at + DOOR / 2, DOOR_H, WALL_H, t0, t1, wm, { blocker: true });
        else B(t0, t1, DOOR_H, WALL_H, at - DOOR / 2, at + DOOR / 2, wm, { blocker: true });
      }
    }
    // warm room light
    const light = new THREE.PointLight('#ffe8c2', 18, 16, 1.3);
    light.position.set((r.x0 + r.x1) / 2, WALL_H - 0.4, (r.z0 + r.z1) / 2);
    scene.add(light);
  }

  room({ name: 'Cozy Living Room', x0: -6, x1: 6, z0: -5, z1: 5, wall: '#a33a47', floorMat: woodFloor('#8a5a34', 6, 5),
    doors: [{ side: 'N', at: 0 }, { side: 'S', at: 0 }, { side: 'W', at: 0 }, { side: 'E', at: 0 }] });
  room({ name: 'Gingerbread Kitchen', x0: -16, x1: -6, z0: -5, z1: 5, wall: '#2f8a6d', floorMat: tileFloor('#f1e3c6', '#c9a27a', 5, 5),
    doors: [{ side: 'E', at: 0 }] });
  room({ name: "Santa's Toy Workshop", x0: 6, x1: 16, z0: -5, z1: 5, wall: '#4659a8', floorMat: woodFloor('#a8743f', 5, 5),
    doors: [{ side: 'W', at: 0 }] });
  room({ name: 'Star Bedroom', x0: -6, x1: 6, z0: -15, z1: -5, wall: '#6f35a0', floorMat: woodFloor('#c9a25a', 6, 5),
    doors: [{ side: 'S', at: 0 }, { side: 'E', at: -9 }] });
  room({ name: 'Guess the Squishy Room', x0: 6, x1: 16, z0: -15, z1: -5, wall: '#d6336c', floorMat: tileFloor('#ffe066', '#ffd8a8', 5, 5),
    doors: [{ side: 'W', at: -9 }] });
  W.guessRoom = { x0: 6, x1: 16, z0: -15, z1: -5 };
  W.rooms.push({ name: 'Snowy Backyard', x0: -12, x1: 12, z0: 5, z1: 17 });

  // ---------- Outside: snow, sky, fence ----------
  const snowMat = mat('#eef5ff');
  const ground = new THREE.Mesh(new THREE.BoxGeometry(120, 0.1, 120), snowMat);
  ground.position.set(0, -0.06, 0);
  scene.add(ground);
  // the outside of the house (so it doesn't look hollow from the yard)
  for (const [x0, x1] of [[-16, -1.2], [1.2, 16]]) B(x0, x1, 0, WALL_H, 5, 5.02, '#c4a484', { solid: false });
  // fence (looks low, but you can't jump out)
  for (let x = -12; x <= 12; x += 0.6) B(x - 0.06, x + 0.06, 0, 1.3, 16.94, 17.06, '#f8f9fa', { solid: false });
  for (let z = 5; z <= 17; z += 0.6) for (const x of [-12, 12]) B(x - 0.06, x + 0.06, 0, 1.3, z - 0.06, z + 0.06, '#f8f9fa', { solid: false });
  B(-12, 12, 0.9, 1.0, 16.95, 17.05, '#f8f9fa', { solid: false });
  B(-12.05, -11.95, 0.9, 1.0, 5, 17, '#f8f9fa', { solid: false }); B(11.95, 12.05, 0.9, 1.0, 5, 17, '#f8f9fa', { solid: false });
  solid(-12.3, 12.3, 0, 30, 16.9, 17.3); solid(-12.3, -11.9, 0, 30, 5, 17.3); solid(11.9, 12.3, 0, 30, 5, 17.3);
  // big trees outside the fence
  for (const [x, z, h] of [[-16, 10, 7], [-15, 18, 8], [-6, 21, 7], [3, 22, 9], [12, 21, 7], [17, 12, 8], [18, 3, 6], [-19, 2, 7], [0, -19, 8], [-10, -18, 7], [11, -17, 8]])
    pine(x, z, h, { snow: true, solid: false });

  // ================= COZY LIVING ROOM =================
  // Big rug
  B(-2.5, 2.5, 0, 0.02, -1.8, 1.8, '#2b8a3e', { solid: false });
  B(-2.3, 2.3, 0, 0.025, -1.6, 1.6, '#c92a2a', { solid: false });
  // Christmas tree in the corner
  {
    const x = -4.4, z = -3.4;
    cyl(x, 0, z, 0.15, 0.18, 0.5, '#5c3b1e');
    for (const [r, y, h] of [[1.05, 0.35, 1.3], [0.82, 1.15, 1.1], [0.55, 1.85, 0.95]]) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), mat('#2b8a3e'));
      c.position.set(x, y + h / 2, z); scene.add(c);
    }
    for (let k = 0; k < 22; k++) {
      const y = 0.55 + (k / 22) * 2.0, a = k * 2.4, r = 0.95 * (1 - (y - 0.4) / 2.6) + 0.06;
      ball(x + Math.sin(a) * r, y, z + Math.cos(a) * r, 0.07, lightColors[k % 5], { m: { emissive: lightColors[k % 5] } });
    }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), mat('#ffd43b', { emissive: '#e8a400' }));
    star.position.set(x, 2.95, z); scene.add(star);
    W.animated.push(t => { star.rotation.y = t * 1.5; });
    solid(-5.2, -3.6, 0, 3, -4.2, -2.6);
    present(-3.2, -2.1, 0.55, '#e03131', '#fcc419');
    present(-4.6, -1.9, 0.65, '#1c7ed6', '#ffffff');
    present(-2.6, -3.0, 0.4, '#ae3ec9', '#51cf66');
    container('lr-present1', 'red present', -3.2, 0.5, -2.1);
    container('lr-present2', 'big blue present', -4.6, 0.6, -1.9);
    W.rareSpots.push({ id: 'behind-tree', x: -5.5, y: 0.45, z: -4.5 });
  }
  // Fireplace with stockings
  {
    const cx = 3.6, zb = -4.85;
    B(cx - 1.3, cx - 0.8, 0, 2.0, zb, zb + 0.8, '#b5651d');
    B(cx + 0.8, cx + 1.3, 0, 2.0, zb, zb + 0.8, '#b5651d');
    B(cx - 1.3, cx + 1.3, 1.2, 2.0, zb, zb + 0.8, '#b5651d');
    B(cx - 1.5, cx + 1.5, 2.0, 2.15, zb, zb + 1.0, '#6b3e1f');           // mantle
    B(cx - 0.8, cx + 0.8, 0, 1.2, zb, zb + 0.2, '#212529', { solid: false }); // dark back
    B(cx - 1.4, cx + 1.4, 0, 0.08, zb + 0.8, zb + 1.3, '#868e96', { solid: false }); // hearth
    solid(cx - 0.8, cx + 0.8, 0, 0.05, zb, zb + 0.8);
    cyl(cx - 0.2, 0.05, zb + 0.4, 0.07, 0.07, 0.6, '#5c3b1e').rotation.z = Math.PI / 2;
    const flames = [];
    for (const [dx, h, c] of [[-0.2, 0.55, '#ff922b'], [0.15, 0.7, '#fd7e14'], [0, 0.45, '#ffd43b']]) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, h, 8), mat(c, { basic: true }));
      f.position.set(cx + dx, 0.15 + h / 2, zb + 0.45); scene.add(f); flames.push(f);
    }
    const fire = new THREE.PointLight('#ff8c3a', 8, 7, 1.5);
    fire.position.set(cx, 0.7, zb + 1.1); scene.add(fire);
    W.animated.push(t => {
      flames.forEach((f, k) => { f.scale.y = 0.85 + Math.sin(t * 9 + k * 2) * 0.15; });
      fire.intensity = 7 + Math.sin(t * 13) * 1.2 + Math.sin(t * 7) * 0.8;
    });
    for (const [dx, color] of [[-0.6, '#e03131'], [0.6, '#2f9e44']]) {
      B(cx + dx - 0.15, cx + dx + 0.15, 1.35, 1.95, zb + 1.0, zb + 1.12, color, { solid: false });
      B(cx + dx - 0.15, cx + dx + 0.12, 1.35, 1.5, zb + 1.0, zb + 1.12, color, { solid: false }).position.x += 0.12;
      B(cx + dx - 0.17, cx + dx + 0.17, 1.85, 1.98, zb + 0.98, zb + 1.14, '#ffffff', { solid: false });
    }
    container('lr-stocking1', 'red stocking', cx - 0.6, 1.6, zb + 1.1);
    container('lr-stocking2', 'green stocking', cx + 0.6, 1.6, zb + 1.1);
    W.rareSpots.push({ id: 'fireplace', x: cx + 0.45, y: 0.35, z: zb + 0.45 });
  }
  // Couch with a teddy bear
  {
    const x0 = -4.8, x1 = -1.8, z0 = 3.4, z1 = 4.85;
    B(x0, x1, 0, 0.5, z0, z1, '#1971c2');
    B(x0, x1, 0.5, 1.2, z1 - 0.4, z1, '#1864ab');
    B(x0, x0 + 0.35, 0.5, 0.8, z0, z1, '#1864ab');
    B(x1 - 0.35, x1, 0.5, 0.8, z0, z1, '#1864ab');
    for (const cx of [-4.0, -2.6]) B(cx - 0.6, cx + 0.6, 0.5, 0.62, z0 + 0.05, z1 - 0.45, '#339af0', { solid: false });
    // teddy
    const tx = -2.5, tz = 4.1;
    ball(tx, 0.85, tz, 0.22, '#a0612b'); ball(tx, 1.18, tz, 0.16, '#a0612b');
    ball(tx - 0.12, 1.3, tz, 0.06, '#a0612b'); ball(tx + 0.12, 1.3, tz, 0.06, '#a0612b');
    ball(tx, 1.15, tz - 0.14, 0.06, '#e8c39e');
    container('lr-teddy', 'teddy bear', tx, 1.0, tz);
  }
  // Coffee table
  B(-4.2, -2.4, 0.38, 0.45, 1.9, 2.7, '#6b3e1f');
  for (const [x, z] of [[-4.1, 2.0], [-2.5, 2.0], [-4.1, 2.6], [-2.5, 2.6]]) B(x - 0.04, x + 0.04, 0, 0.38, z - 0.04, z + 0.04, '#6b3e1f', { solid: false });
  solid(-4.2, -2.4, 0, 0.45, 1.9, 2.7);
  // Bookshelf (climb from the couch!)
  {
    B(-5.85, -5.15, 0, 2.6, 1.8, 3.6, '#6b3e1f');
    const bookColors = ['#e03131', '#1c7ed6', '#fcc419', '#2f9e44', '#ae3ec9', '#f76707'];
    for (const y of [0.3, 0.95, 1.6, 2.2]) for (let k = 0; k < 7; k++) {
      const z = 1.95 + k * 0.22;
      B(-5.17, -5.1, y, y + 0.35 + (k % 3) * 0.06, z, z + 0.16, bookColors[(k + y * 3 | 0) % 6], { solid: false });
    }
    W.rareSpots.push({ id: 'bookshelf', x: -5.5, y: 2.8, z: 3.3 });
  }
  // Armchair and lamp
  B(4.6, 5.6, 0, 0.5, 2.3, 3.5, '#e8590c'); B(5.3, 5.6, 0.5, 1.15, 2.3, 3.5, '#d9480f');
  B(4.6, 5.3, 0.5, 0.75, 2.3, 2.55, '#d9480f'); B(4.6, 5.3, 0.5, 0.75, 3.25, 3.5, '#d9480f');
  cyl(5.4, 0, 4.4, 0.04, 0.04, 1.6, '#495057');
  const shade = cyl(5.4, 1.55, 4.4, 0.18, 0.3, 0.35, '#fff3bf', 12, { m: { emissive: '#ffe066' } });
  solid(5.3, 5.5, 0, 1.9, 4.3, 4.5);

  // ================= GINGERBREAD KITCHEN =================
  {
    // Fridge
    B(-15.85, -14.75, 0, 2.4, -4.85, -3.85, '#e7f5ff');
    B(-14.78, -14.74, 1.3, 2.3, -4.0, -3.9, '#adb5bd', { solid: false });
    B(-14.78, -14.74, 0.2, 1.2, -4.0, -3.9, '#adb5bd', { solid: false });
    B(-15.8, -14.8, 1.25, 1.28, -3.86, -3.84, '#ced4da', { solid: false });
    W.rareSpots.push({ id: 'fridge', x: -15.3, y: 2.6, z: -4.35 });
    // Counter along the north wall, with the oven
    B(-14.75, -8.5, 0, 0.92, -4.85, -3.95, '#fff9db');
    B(-14.8, -8.45, 0.92, 1.0, -4.85, -3.9, '#868e96');
    B(-11.6, -10.4, 0.1, 0.85, -3.96, -3.92, '#212529', { solid: false });
    B(-11.4, -10.6, 0.3, 0.7, -3.93, -3.9, '#ff922b', { solid: false, m: { emissive: '#c2410c' } });
    container('k-oven', 'oven', -11, 0.6, -3.9);
    // Cupcake stand
    cyl(-9.2, 1.0, -4.4, 0.3, 0.3, 0.04, '#f8f9fa'); cyl(-9.2, 1.0, -4.4, 0.04, 0.04, 0.3, '#f8f9fa');
    for (let k = 0; k < 5; k++) { const a = k * 1.25; ball(-9.2 + Math.sin(a) * 0.18, 1.12, -4.4 + Math.cos(a) * 0.18, 0.08, ['#f783ac', '#fff', '#b197fc', '#ffd43b', '#8ce99a'][k]); }
    container('k-cupcakes', 'cupcake stand', -9.2, 1.2, -4.4);
    // West counter with sink and mixing bowl
    B(-15.85, -14.95, 0, 0.92, -2.5, 3.5, '#fff9db');
    B(-15.9, -14.9, 0.92, 1.0, -2.5, 3.5, '#868e96');
    B(-15.6, -15.15, 0.96, 1.01, -1.6, -0.6, '#adb5bd', { solid: false });
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#4dabf7'));
    bowl.position.set(-15.4, 1.3, 1.0); scene.add(bowl);
    container('k-bowl', 'mixing bowl', -15.4, 1.2, 1.0);
    // Pantry
    B(-15.85, -14.85, 0, 2.1, 3.6, 4.85, '#c08552');
    B(-14.87, -14.84, 0.2, 1.9, 4.2, 4.24, '#5c3b1e', { solid: false });
    container('k-pantry', 'pantry cupboard', -15.0, 1.0, 4.2);
    // Table, chairs and cookie jar
    B(-12.2, -9.8, 0.78, 0.85, 0.1, 1.5, '#a0612b');
    for (const [x, z] of [[-12.1, 0.2], [-9.9, 0.2], [-12.1, 1.4], [-9.9, 1.4]]) B(x - 0.05, x + 0.05, 0, 0.78, z - 0.05, z + 0.05, '#6b3e1f', { solid: false });
    solid(-12.2, -9.8, 0, 0.85, 0.1, 1.5);
    for (const [x, z] of [[-12.8, 0.8], [-9.2, 0.8], [-11, -0.5], [-11, 2.1]]) B(x - 0.25, x + 0.25, 0, 0.48, z - 0.25, z + 0.25, '#c92a2a');
    cyl(-11, 0.85, 0.8, 0.2, 0.2, 0.36, '#e7f5ff'); cyl(-11, 1.21, 0.8, 0.12, 0.22, 0.08, '#e03131');
    ball(-11, 1.33, 0.8, 0.06, '#e03131');
    container('k-cookiejar', 'cookie jar', -11, 1.1, 0.8);
    // Gingerbread house on the counter
    B(-13.6, -12.8, 1.0, 1.4, -4.6, -4.1, '#c0773a', { solid: false });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.4, 4), mat('#f8f9fa'));
    roof.position.set(-13.2, 1.6, -4.35); roof.rotation.y = Math.PI / 4; scene.add(roof);
  }

  // ================= SANTA'S TOY WORKSHOP =================
  {
    // Workbench
    B(9, 13, 0.92, 1.0, -4.85, -3.7, '#a0612b');
    B(9.1, 12.9, 0, 0.92, -4.75, -4.6, '#6b3e1f', { solid: false });
    for (const x of [9.1, 12.9]) B(x - 0.06, x + 0.06, 0, 0.92, -3.85, -3.75, '#6b3e1f', { solid: false });
    solid(9, 13, 0, 1.0, -4.85, -3.7);
    B(11.5, 12.1, 1.0, 1.3, -4.5, -4.0, '#e03131'); // toolbox
    B(11.55, 12.05, 1.3, 1.36, -4.3, -4.2, '#212529', { solid: false });
    container('w-toolbox', 'toolbox', 11.8, 1.3, -4.2);
    // Toy shelf (there's a sneaky gap behind it!)
    B(14.6, 15.2, 0, 2.2, -4.0, -1.0, '#c08552');
    const toyColors = ['#e03131', '#fcc419', '#4dabf7', '#51cf66', '#e64980'];
    for (const y of [0.6, 1.3, 1.95]) for (let k = 0; k < 5; k++) B(14.45, 14.6, y, y + 0.25, -3.8 + k * 0.55, -3.5 + k * 0.55, toyColors[(k + y * 2 | 0) % 5], { solid: false });
    W.rareSpots.push({ id: 'toy-shelf', x: 15.55, y: 0.45, z: -2.5 });
    // Block stairs
    for (const [x, h, c] of [[13.5, 0.6, '#e03131'], [14.4, 1.2, '#fcc419'], [15.3, 1.8, '#4dabf7']]) B(x - 0.45, x + 0.45, 0, h, 3.35, 4.25, c);
    // Toy chest
    B(7.3, 8.7, 0, 0.7, 3.6, 4.4, '#b5651d'); B(7.25, 8.75, 0.62, 0.78, 3.55, 4.45, '#8b4513');
    container('w-chest', 'toy chest', 8.0, 0.8, 4.0);
    // Drum
    cyl(11, 0, 3.8, 0.45, 0.45, 0.6, '#e03131'); cyl(11, 0.6, 3.8, 0.46, 0.46, 0.04, '#f8f9fa');
    solid(10.55, 11.45, 0, 0.64, 3.35, 4.25);
    container('w-drum', 'drum', 11, 0.7, 3.8);
    // Gift bag table
    B(6.8, 8.0, 0.75, 0.82, -4.4, -3.4, '#ffd8a8'); solid(6.8, 8.0, 0, 0.82, -4.4, -3.4);
    cyl(7.4, 0.82, -3.9, 0.22, 0.3, 0.5, '#ae3ec9');
    container('w-giftbag', 'gift bag', 7.4, 1.1, -3.9);
    // Rocking horse
    B(7.6, 8.4, 0.5, 0.9, -1.6, -1.3, '#f8f9fa'); B(8.3, 8.6, 0.8, 1.3, -1.6, -1.3, '#f8f9fa');
    B(7.4, 8.6, 0.05, 0.15, -1.7, -1.2, '#e03131', { solid: false });
    solid(7.4, 8.6, 0, 1.0, -1.7, -1.2);
    container('w-horse', 'rocking horse', 8.0, 0.9, -1.45);
    // Toy train going round and round
    const track = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.05, 6, 40), mat('#495057'));
    track.rotation.x = Math.PI / 2; track.position.set(11.5, 0.03, 0); scene.add(track);
    const cars = [];
    for (let k = 0; k < 3; k++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.6), mat(['#e03131', '#1c7ed6', '#2f9e44'][k]));
      body.position.y = 0.22; car.add(body);
      if (k === 0) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2), mat('#212529')); ch.position.set(0, 0.45, 0.15); car.add(ch); }
      scene.add(car); cars.push(car);
    }
    W.animated.push(t => cars.forEach((c, k) => {
      const a = t * 0.8 - k * 0.42;
      c.position.set(11.5 + Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7);
      c.rotation.y = -a;
    }));
    // Balloons
    for (const [x, z, c] of [[14.8, 1.5, '#e03131'], [15.2, 1.9, '#fcc419'], [14.6, 2.2, '#4dabf7']]) {
      const b = ball(x, 2.4, z, 0.25, c); b.scale.y = 1.2;
      B(x - 0.005, x + 0.005, 0.5, 2.1, z - 0.005, z + 0.005, '#ced4da', { solid: false });
      W.animated.push(t => { b.position.y = 2.4 + Math.sin(t * 1.5 + x) * 0.06; });
    }
  }

  // ================= STAR BEDROOM =================
  {
    // Star rug
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.02, 5), mat('#fcc419'));
    rug.position.set(0, 0.01, -10); scene.add(rug);
    // Bunk bed + block stairs to the top bunk
    B(3.4, 5.85, 0, 0.55, -14.85, -13.55, '#e64980');
    B(3.4, 5.85, 0.55, 0.65, -14.85, -13.55, '#fff0f6', { solid: false });
    B(3.4, 5.85, 2.2, 2.4, -14.85, -13.55, '#c2255c');
    B(3.4, 5.85, 2.4, 2.5, -14.85, -13.55, '#fff0f6', { solid: false });
    for (const [x, z] of [[3.45, -13.6], [5.8, -13.6], [3.45, -14.8], [5.8, -14.8]]) B(x - 0.05, x + 0.05, 0, 2.9, z - 0.05, z + 0.05, '#862e9c', { solid: false });
    B(3.4, 3.5, 2.5, 2.9, -14.85, -13.55, '#862e9c', { solid: false });
    B(1.4 - 0.4, 1.4 + 0.4, 0, 0.6, -14.6, -13.8, '#74c0fc');
    B(2.2 - 0.4, 2.2 + 0.4, 0, 1.2, -14.6, -13.8, '#b197fc');
    B(3.0 - 0.4, 3.0 + 0.4, 0, 1.8, -14.6, -13.8, '#ffa8a8');
    ball(4.6, 0.75, -14.4, 0.25, '#ffffff').scale.set(1.4, 0.6, 1);
    container('b-pillow', 'pillow on the bottom bunk', 4.6, 0.8, -14.2);
    W.rareSpots.push({ id: 'top-bunk', x: 5.1, y: 2.75, z: -14.2 });
    // Desk with lamp
    B(-5.85, -4.85, 0.75, 0.82, -14.6, -12.6, '#f8f9fa'); solid(-5.85, -4.85, 0, 0.82, -14.6, -12.6);
    B(-5.8, -4.9, 0, 0.75, -14.55, -14.45, '#dee2e6', { solid: false }); B(-5.8, -4.9, 0, 0.75, -12.75, -12.65, '#dee2e6', { solid: false });
    cyl(-5.5, 0.82, -14.2, 0.03, 0.03, 0.4, '#495057'); cyl(-5.5, 1.2, -14.2, 0.12, 0.2, 0.2, '#ffd43b', 12, { m: { emissive: '#fab005' } });
    container('b-desk', 'desk', -5.35, 0.9, -13.6);
    // Closet and dresser (climb the dresser to reach the closet top)
    B(-5.85, -4.85, 0, 2.4, -11.4, -9.8, '#9775fa');
    B(-4.87, -4.84, 0.2, 2.2, -10.62, -10.58, '#5f3dc4', { solid: false });
    container('b-closet', 'closet', -5.0, 1.2, -10.6);
    B(-5.85, -5.05, 0, 1.2, -9.6, -8.2, '#e599f7');
    for (const y of [0.3, 0.7, 1.0]) B(-5.07, -5.04, y, y + 0.03, -9.0, -8.8, '#862e9c', { solid: false });
    container('b-dresser', 'dresser', -5.3, 1.0, -8.9);
    // Nightstand
    B(5.05, 5.85, 0, 0.6, -13.3, -12.5, '#f8f9fa');
    ball(5.45, 0.75, -12.9, 0.12, '#fff3bf', { m: { emissive: '#ffd43b' } });
    container('b-nightstand', 'nightstand', 5.45, 0.7, -12.9);
    // Bean bag
    ball(2.0, 0.3, -8.0, 0.55, '#20c997').scale.set(1, 0.6, 1); solid(1.5, 2.5, 0, 0.45, -8.5, -7.5);
    // Telescope
    cyl(-3, 0, -14.3, 0.03, 0.03, 1.1, '#495057');
    const scope = cyl(-3, 1.1, -14.3, 0.08, 0.1, 0.8, '#1c7ed6'); scope.rotation.x = -0.9;
    // Glowing stars on the walls
    for (let k = 0; k < 14; k++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), mat('#fff3bf', { emissive: '#ffd43b' }));
      s.position.set(-5 + (k * 0.77) % 10, 2.0 + (k % 3) * 0.35, -14.82); scene.add(s);
    }
  }

  // ================= SNOWY BACKYARD =================
  {
    // Snowman
    ball(-6.5, 0.65, 9.5, 0.7, '#f8f9fa'); ball(-6.5, 1.6, 9.5, 0.5, '#f8f9fa'); ball(-6.5, 2.3, 9.5, 0.34, '#f8f9fa');
    ball(-6.62, 2.38, 9.8, 0.05, '#212529'); ball(-6.38, 2.38, 9.8, 0.05, '#212529');
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 8), mat('#fd7e14'));
    nose.rotation.x = Math.PI / 2; nose.position.set(-6.5, 2.3, 9.95); scene.add(nose);
    cyl(-6.5, 2.55, 9.5, 0.25, 0.25, 0.05, '#212529'); cyl(-6.5, 2.6, 9.5, 0.18, 0.18, 0.35, '#212529');
    B(-6.9, -6.1, 1.9, 2.0, 9.2, 9.8, '#e03131', { solid: false });
    solid(-7.2, -5.8, 0, 2.8, 8.8, 10.2);
    container('y-snowman', "snowman's hat", -6.5, 2.4, 9.9);
    // Snow fort (the opening faces the fence)
    B(4.5, 5.0, 0, 1.3, 11, 14, '#e7f5ff'); B(7.0, 7.5, 0, 1.3, 11, 14, '#e7f5ff'); B(4.5, 7.5, 0, 1.3, 11, 11.5, '#e7f5ff');
    for (let k = 0; k < 6; k++) ball(4.75 + (k % 2) * 2.5, 1.35, 11.5 + (k >> 1) * 1.1, 0.12, '#ffffff');
    W.rareSpots.push({ id: 'snow-fort', x: 6.0, y: 0.45, z: 12.8 });
    for (const [x, z] of [[5.6, 9.9], [6.0, 10.1], [6.4, 9.9], [6.0, 9.7]]) ball(x, 0.15, z, 0.18, '#ffffff');
    ball(6.0, 0.4, 9.9, 0.18, '#ffffff');
    container('y-snowballs', 'snowball pile', 6.0, 0.5, 9.9);
    // Treehouse with crate stairs
    B(-10.4, -8.0, 2.6, 2.8, 13.4, 15.8, '#a0612b');
    for (const [x, z] of [[-10.3, 13.5], [-8.1, 13.5], [-10.3, 15.7], [-8.1, 15.7]]) B(x - 0.08, x + 0.08, 0, 2.6, z - 0.08, z + 0.08, '#6b3e1f');
    B(-10.4, -10.3, 2.8, 3.4, 13.4, 15.8, '#8b5a2b', { solid: false }); B(-10.4, -8.0, 2.8, 3.4, 15.7, 15.8, '#8b5a2b', { solid: false });
    const roofT = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.2, 4), mat('#c92a2a'));
    roofT.position.set(-9.2, 5.5, 14.6); roofT.rotation.y = Math.PI / 4; scene.add(roofT);
    for (const [x, z] of [[-10.3, 13.5], [-8.1, 13.5], [-10.3, 15.7], [-8.1, 15.7]]) B(x - 0.05, x + 0.05, 2.8, 5.0, z - 0.05, z + 0.05, '#6b3e1f', { solid: false });
    B(-6.1, -5.3, 0, 0.8, 14.8, 15.6, '#c08552'); B(-7.0, -6.2, 0, 1.6, 14.8, 15.6, '#a0612b');
    W.rareSpots.push({ id: 'treehouse', x: -9.6, y: 3.05, z: 14.2 });
    // Sled, presents, mailbox, birdhouse
    B(2.0, 3.0, 0.15, 0.25, 8.0, 9.4, '#e03131'); B(1.95, 2.05, 0, 0.18, 8.0, 9.4, '#adb5bd', { solid: false }); B(2.95, 3.05, 0, 0.18, 8.0, 9.4, '#adb5bd', { solid: false });
    B(2.0, 3.0, 0.25, 0.55, 9.3, 9.4, '#c92a2a'); solid(2.0, 3.0, 0, 0.3, 8.0, 9.4);
    container('y-sled', 'sled', 2.5, 0.4, 8.7);
    present(-2.5, 11, 0.7, '#2f9e44', '#e03131'); present(-1.8, 11.4, 0.5, '#fcc419', '#1c7ed6'); present(-2.3, 10.4, 0.45, '#e64980', '#ffffff');
    container('y-presents', 'pile of presents', -2.3, 0.6, 11);
    cyl(10.5, 0, 6.5, 0.05, 0.05, 1.0, '#495057'); B(10.3, 10.7, 1.0, 1.3, 6.3, 6.9, '#1c7ed6'); solid(10.3, 10.7, 0, 1.3, 6.3, 6.9);
    B(10.66, 10.7, 1.1, 1.35, 6.5, 6.55, '#e03131', { solid: false });
    container('y-mailbox', 'mailbox', 10.5, 1.2, 6.6);
    cyl(9.5, 0, 15.5, 0.05, 0.05, 1.4, '#6b3e1f'); B(9.25, 9.75, 1.4, 1.85, 15.3, 15.7, '#fab005'); solid(9.25, 9.75, 0, 1.85, 15.3, 15.7);
    const bhRoof = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.3, 4), mat('#c92a2a')); bhRoof.position.set(9.5, 2.0, 15.5); bhRoof.rotation.y = Math.PI / 4; scene.add(bhRoof);
    ball(9.5, 1.65, 15.71, 0.07, '#212529');
    container('y-birdhouse', 'birdhouse', 9.5, 1.6, 15.5);
    // Blocky reindeer
    B(-4.0, -3.0, 0.8, 1.3, 14.3, 14.7, '#a0612b');
    for (const [x, z] of [[-3.9, 14.35], [-3.1, 14.35], [-3.9, 14.65], [-3.1, 14.65]]) B(x - 0.05, x + 0.05, 0, 0.8, z - 0.05, z + 0.05, '#6b3e1f', { solid: false });
    B(-3.05, -2.7, 1.2, 1.7, 14.3, 14.7, '#a0612b', { solid: false });
    ball(-2.66, 1.5, 14.5, 0.06, '#e03131', { m: { emissive: '#ff0000' } });
    for (const z of [14.35, 14.65]) B(-2.95, -2.9, 1.7, 2.0, z - 0.02, z + 0.02, '#6b3e1f', { solid: false });
    solid(-4.0, -2.7, 0, 1.7, 14.3, 14.7);
    // Yard trees and lamp posts
    pine(10.5, 11, 3.2, { snow: true }); pine(-10.8, 8, 3.5, { snow: true }); pine(-10.2, 11, 2.6, { snow: true });
    for (const [x, z] of [[-3, 7], [3.5, 14]]) {
      cyl(x, 0, z, 0.06, 0.08, 2.6, '#343a40');
      ball(x, 2.7, z, 0.18, '#fff3bf', { m: { emissive: '#ffd43b' } });
      const l = new THREE.PointLight('#ffd8a8', 10, 12, 1.5); l.position.set(x, 2.6, z); scene.add(l);
    }
  }

  // ================= GUESS THE SQUISHY ROOM (Gracie's idea!) =================
  {
    const cx = 11, cz = -10;
    // a big round rug where everyone sits to play
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.03, 40), mat('#7048e8'));
    rug.position.set(cx, 0.015, cz); scene.add(rug);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.07, 6, 48), mat('#fff3bf', { emissive: '#ffd43b' }));
    ring.rotation.x = Math.PI / 2; ring.position.set(cx, 0.05, cz); scene.add(ring);
    // a giant mystery squishy floating in the middle
    const q = new THREE.Group();
    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.6, 20, 14), mat('#cc5de8', { emissive: '#5f3dc4' }));
    q.add(blob);
    const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(128, 128, g => {
      g.font = 'bold 110px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 10; g.strokeStyle = '#5f3dc4'; g.strokeText('?', 64, 70); g.fillStyle = '#fff'; g.fillText('?', 64, 70);
    }), depthTest: false }));
    mark.scale.set(0.9, 0.9, 1); q.add(mark);
    q.position.set(cx, 2.1, cz); scene.add(q);
    W.guessBlob = blob;
    W.animated.push(t => {
      q.position.y = 2.1 + Math.sin(t * 2) * 0.12;
      blob.scale.y += (1 - blob.scale.y) * 0.15; blob.scale.x = blob.scale.z = 1 + (1 - blob.scale.y) * 0.6;
    });
    // sign on the north wall
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.1), new THREE.MeshBasicMaterial({ map: tex(512, 112, (g, w, h) => {
      g.fillStyle = '#fff0f6'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d6336c'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
      g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#862e9c';
      g.fillText('❓ Guess the Squishy! ❓', w / 2, h / 2 + 3);
    }) }));
    sign.position.set(cx, 2.4, -14.82); scene.add(sign);
    // beanbags around the rug
    const bagColors = ['#ff6b6b', '#4dabf7', '#51cf66', '#ffd43b', '#f783ac', '#9775fa'];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.5, x = cx + Math.cos(a) * 4, z = cz + Math.sin(a) * 3.6;
      const bag = ball(x, 0.3, z, 0.55, bagColors[k]); bag.scale.set(1, 0.6, 1);
      solid(x - 0.4, x + 0.4, 0, 0.45, z - 0.4, z + 0.4);
    }
    container('g-beanbag', 'squishy beanbag', cx + Math.cos(0.5) * 4, 0.6, cz + Math.sin(0.5) * 3.6);
    // a shelf of prizes
    B(14.9, 15.85, 0, 1.6, -7.5, -6.0, '#f8f9fa');
    for (const [y, c] of [[1.6, '#ffd43b'], [0.9, '#ff8787']]) B(14.95, 15.8, y - 0.05, y, -7.45, -6.05, c, { solid: false });
    container('g-prizes', 'prize shelf', 15.2, 1.7, -6.75);
    lightsAlong(6.3, -14.7, 15.7, -14.7, 3.0);
  }

  // ---------- Where the hidden outfits are ----------
  W.outfitSpots = {
    'hat:santa_hat': { x: -3.3, y: 0.7, z: 2.3 },       // on the coffee table
    'hat:headphones': { x: 2.0, y: 0.75, z: -8.0 },     // on the bean bag
    'hat:elf_hat': { x: 15.3, y: 2.0, z: 3.8 },         // top of the block stairs
    'hat:antlers': { x: -2.2, y: 0.5, z: 15.6 },        // next to the reindeer
    'hat:crown': { x: -5.35, y: 2.6, z: -10.6 },        // on top of the closet
    'top:sweater': { x: -15.35, y: 2.3, z: 4.2 },       // on top of the pantry
    'top:elf': { x: 9.8, y: 1.15, z: -4.2 },            // on the workbench
    'top:santa': { x: -5.5, y: 2.8, z: 2.2 },           // on top of the bookshelf
    'top:reindeer': { x: 11.2, y: 0.5, z: 16.2 },       // back corner of the yard
    'top:sparkly': { x: -5.45, y: 1.4, z: -8.9 },       // on the dresser
    'top:princess': { x: -5.35, y: 1.0, z: -13.0 },     // on the desk
    'back:cape': { x: -8.6, y: 3.05, z: 15.3 },         // in the treehouse
  };

  // ---------- All the little Christmas lights (one mesh, fast) ----------
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial(), garland.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  garland.forEach(([x, y, z], k) => {
    m4.makeTranslation(x, y, z); bulbs.setMatrixAt(k, m4);
    bulbs.setColorAt(k, col.set(lightColors[k % 5]));
  });
  scene.add(bulbs);
  W.animated.push(t => {
    const on = Math.floor(t * 2) % 2;
    garland.forEach((_, k) => bulbs.setColorAt(k, col.set(lightColors[k % 5]).multiplyScalar((k + on) % 2 ? 1 : 0.45)));
    bulbs.instanceColor.needsUpdate = true;
  });

  // ---------- Night sky with stars and falling snow ----------
  const starPos = [];
  for (let k = 0; k < 400; k++) {
    const a = Math.random() * Math.PI * 2, e = 0.1 + Math.random() * 1.2, r = 90;
    starPos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
  }
  const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.5, fog: false })));
  const flakes = 500, snowPos = new Float32Array(flakes * 3);
  for (let k = 0; k < flakes; k++) { snowPos[k * 3] = -14 + Math.random() * 28; snowPos[k * 3 + 1] = Math.random() * 10; snowPos[k * 3 + 2] = 5 + Math.random() * 14; }
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  scene.add(new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.08 })));
  W.animated.push((t, dt) => {
    for (let k = 0; k < flakes; k++) {
      snowPos[k * 3 + 1] -= dt * (0.6 + (k % 5) * 0.12);
      snowPos[k * 3] += Math.sin(t + k) * dt * 0.2;
      if (snowPos[k * 3 + 1] < 0) snowPos[k * 3 + 1] = 10;
    }
    snowGeo.attributes.position.needsUpdate = true;
  });

  return W;
}

// Which room is this spot in?
export function roomAt(W, x, z) {
  return W.rooms.find(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)?.name || 'Snowy Backyard';
}
