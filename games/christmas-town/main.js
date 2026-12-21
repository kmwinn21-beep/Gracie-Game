// Christmas Town Builder: a game idea by Isabel!
// Build a snowy Christmas town: drag houses and shops onto the snow, paint roads
// and lakes, add lights and animals, or build your own houses block by block.
// Friends in the same room build the same town together.
//
// How playing together works: the host has the town. Everyone sends changes ("ops")
// to the host, the host checks them and sends them to everyone, in order.

import * as THREE from 'three';
import { showLobby } from '../../shared/lobby.js';
import { onSave, setLeaveNote } from '../../shared/arcade.js';
import { placeSound, eraseSound, setSound, soundOn } from '../../shared/sounds.js';
import { ITEMS, CATEGORIES, GROUNDS, COLORS, BLOCK_H, MAX_STACK, buildItem, setNight } from './catalog.js';
import { Town, N, footprint, newId, emptyTown, starterTown, cleanName } from './town.js';
import { createWalker } from './walk.js';
import { FURNITURE, FURN_CATS, canPutFurniture } from './interior.js';

const $ = id => document.getElementById(id);

// ---------- Saving (on this device) ----------
// ?profile=name keeps a separate save (handy for testing two towns on one computer).
const profile = (new URLSearchParams(location.search).get('profile') || '').replace(/[^a-z0-9]/gi, '').slice(0, 20);
const SAVE_KEY = 'christmas-town-v1' + (profile ? '-' + profile : '');
const DEVICE_KEY = 'christmas-town-device' + (profile ? '-' + profile : '');
const device = localStorage.getItem(DEVICE_KEY) || newId() + newId();
localStorage.setItem(DEVICE_KEY, device);
function loadSaved() {
  try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d?.v === 1) return d; } catch { /* no save yet */ }
  return starterTown(device);
}

// ---------- Make or join a room ----------
const room = await showLobby({ game: 'christmas-town', title: '🎄 Christmas Town Builder' });
document.body.classList.add('playing');

// ---------- 3D setup ----------
const isTouch = matchMedia('(pointer: coarse)').matches;
let night = false; // night mode: all the lights glow
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: !isTouch });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight('#ffffff', '#8aa1c1', 1.6);
const sun = new THREE.DirectionalLight('#fff4e0', 1.4);
sun.position.set(15, 30, 10);
scene.add(hemi, sun);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// Snowy land all around the town
const outside = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshLambertMaterial({ color: '#e3edf7' }));
outside.rotation.x = -Math.PI / 2; outside.position.y = -0.03; scene.add(outside);
for (let k = 0; k < 60; k++) { // forest around the edge
  const a = Math.random() * Math.PI * 2, r = N * 0.75 + Math.random() * 25;
  const t = ITEMS.pine.build(); t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); t.scale.setScalar(1 + Math.random()); scene.add(t);
}

// The town's ground is one big picture we paint on.
const PX = 16;
const groundCanvas = document.createElement('canvas');
groundCanvas.width = groundCanvas.height = N * PX;
const gctx = groundCanvas.getContext('2d');
const groundTex = new THREE.CanvasTexture(groundCanvas);
groundTex.colorSpace = THREE.SRGBColorSpace;
groundTex.anisotropy = 4;
const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(N, N), new THREE.MeshLambertMaterial({ map: groundTex }));
groundMesh.rotation.x = -Math.PI / 2;
scene.add(groundMesh);
let showGrid = true;

// ---------- The town ----------
const town = new Town();
const meshes = new Map(); // item id -> 3D model
const itemsGroup = new THREE.Group(); scene.add(itemsGroup);
const animated = new Set();

const tileCenter = (x, z) => [x - N / 2 + 0.5, z - N / 2 + 0.5];
function placeMesh(m, item) {
  const [fw, fd] = footprint(item);
  m.position.set(item.x - N / 2 + fw / 2, (item.y || 0) * BLOCK_H, item.z - N / 2 + fd / 2);
  m.rotation.y = -item.r * Math.PI / 2;
}
town.on('add', item => {
  const m = buildItem(item);
  m.userData.itemId = item.id;
  placeMesh(m, item);
  m.traverse(o => { if (o.userData.glow) o.visible = night; });
  itemsGroup.add(m);
  meshes.set(item.id, m);
  if (m.userData.animate) animated.add(m);
});
town.on('remove', item => { const m = meshes.get(item.id); if (m) { itemsGroup.remove(m); animated.delete(m); meshes.delete(item.id); } });
town.on('update', item => { const m = meshes.get(item.id); if (m) placeMesh(m, item); });
town.on('reset', () => { for (const m of meshes.values()) itemsGroup.remove(m); meshes.clear(); animated.clear(); drawAllGround(); });
town.on('ground', ks => { for (const k of ks) { drawTile(k); for (const n of neighbors(k)) drawTile(n); } groundTex.needsUpdate = true; });
town.on('name', () => { $('town-name').textContent = town.name; });
town.on('change', () => scheduleSave());

// ---------- Painting the ground picture ----------
const neighbors = k => { const x = k % N, z = (k / N) | 0, out = []; if (x > 0) out.push(k - 1); if (x < N - 1) out.push(k + 1); if (z > 0) out.push(k - N); if (z < N - 1) out.push(k + N); return out; };
const rand = (k, n) => { const s = Math.sin(k * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); };
function drawTile(k) {
  const code = town.ground[k], x = (k % N) * PX, z = ((k / N) | 0) * PX;
  gctx.fillStyle = GROUNDS[code].color; gctx.fillRect(x, z, PX, PX);
  const dots = (color, count, size) => { gctx.fillStyle = color; for (let n = 0; n < count; n++) gctx.fillRect(x + rand(k, n) * (PX - size), z + rand(k, n + 50) * (PX - size), size, size); };
  if (code === 0) dots('#dfe9f7', 3, 2);
  if (code === 1) { // road: yellow lines that join up with the roads next door
    dots('#5c636e', 4, 2);
    gctx.fillStyle = '#ffd43b';
    const same = d => town.ground[k + d] === 1;
    const cx = x + PX / 2 - 1, cz = z + PX / 2 - 1;
    if (k % N > 0 && same(-1)) gctx.fillRect(x, cz, PX / 2, 2);
    if (k % N < N - 1 && same(1)) gctx.fillRect(cx, cz, PX / 2 + 1, 2);
    if (k >= N && same(-N)) gctx.fillRect(cx, z, 2, PX / 2);
    if (k < N * (N - 1) && same(N)) gctx.fillRect(cx, cz, 2, PX / 2 + 1);
  }
  if (code === 2) dots('#6b4423', 6, 2);
  if (code === 3) { gctx.strokeStyle = '#868e96'; gctx.lineWidth = 1; gctx.strokeRect(x + 1, z + 1, PX / 2 - 1, PX / 2 - 1); gctx.strokeRect(x + PX / 2, z + PX / 2, PX / 2 - 1, PX / 2 - 1); gctx.strokeRect(x + PX / 2, z + 1, PX / 2 - 1, PX / 2 - 1); gctx.strokeRect(x + 1, z + PX / 2, PX / 2 - 1, PX / 2 - 1); }
  if (code === 4) { gctx.fillStyle = '#74c0fc'; gctx.fillRect(x + rand(k, 1) * 8, z + 4, 6, 1); gctx.fillRect(x + rand(k, 2) * 8, z + 11, 6, 1); }
  if (code === 5) { gctx.fillStyle = '#ffffff'; gctx.fillRect(x + 2, z + rand(k, 3) * 12, 9, 1); }
  if (code === 6) dots('#ffffff', 3, 2);
  if (showGrid) { gctx.strokeStyle = 'rgba(80,110,160,0.18)'; gctx.lineWidth = 1; gctx.strokeRect(x + 0.5, z + 0.5, PX, PX); }
}
function drawAllGround() { for (let k = 0; k < N * N; k++) drawTile(k); groundTex.needsUpdate = true; }

// ---------- Saving ----------
let saveTimer = null;
function scheduleSave() {
  if (town.owner !== device) return; // only the town's owner saves it
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveTownNow, 800);
}
function saveTownNow() {
  clearTimeout(saveTimer);
  if (town.owner === device) localStorage.setItem(SAVE_KEY, JSON.stringify(town.toJSON()));
}
onSave(saveTownNow); // leaving the game (or closing it) saves right away
setLeaveNote(() => town.owner === device ? '' : 'This town belongs to the friend who made the room, so it stays saved on their device.');

// ---------- Playing together ----------
let seq = 0;              // how many ops have happened (so we notice if we missed one)
let haveTown = false;
function hostDo(op) {
  if (!town.apply(op)) return false;
  seq++;
  room.send('op', { seq, op });
  return true;
}
function sendTown() { room.send('town', { seq, town: town.toJSON() }); }
// Do a change: the host does it right away, everyone else asks the host.
function doOp(op) {
  if (room.isHost()) return hostDo(op);
  room.send('req', op);
  return true;
}
room.on('req', op => { if (room.isHost()) hostDo(op); });
room.on('op', d => {
  if (room.isHost() || !haveTown) return;
  if (d.seq !== seq + 1) { room.send('sync?', {}); return; } // missed something: get the whole town
  seq = d.seq;
  town.apply(d.op);
});
room.on('town', d => {
  if (room.isHost() || !d?.town) return;
  seq = d.seq | 0;
  town.reset(d.town);
  haveTown = true;
  $('waiting').hidden = true;
  $('town-name').textContent = town.name;
});
room.on('sync?', () => { if (room.isHost()) sendTown(); });
room.on('seq', d => { if (!room.isHost() && haveTown && d.seq !== seq) room.send('sync?', {}); });
setInterval(() => { if (room.isHost()) room.send('seq', { seq }); }, 4000);

if (room.isHost()) {
  town.reset(loadSaved());
  if (!town.owner) town.owner = device;
  haveTown = true;
} else {
  $('waiting').hidden = false;
  const ask = setInterval(() => { if (haveTown || room.isHost()) { clearInterval(ask); if (!haveTown) { town.reset(loadSaved()); haveTown = true; $('waiting').hidden = true; } } else room.send('sync?', {}); }, 1500);
  room.send('sync?', {});
}
$('town-name').textContent = town.name;
$('room-code').textContent = room.code;

// ---------- Camera ----------
const cam = { x: 0, z: 0, yaw: Math.PI / 4, yawTarget: Math.PI / 4, pitch: 0.95, dist: 30 };
function updateCamera(dt) {
  cam.yaw += (cam.yawTarget - cam.yaw) * Math.min(1, dt * 8);
  const lim = N / 2 + 4;
  cam.x = Math.max(-lim, Math.min(lim, cam.x)); cam.z = Math.max(-lim, Math.min(lim, cam.z));
  const c = Math.cos(cam.pitch) * cam.dist;
  camera.position.set(cam.x + Math.sin(cam.yaw) * c, Math.sin(cam.pitch) * cam.dist, cam.z + Math.cos(cam.yaw) * c);
  camera.lookAt(cam.x, 0, cam.z);
}
const zoom = f => { cam.dist = Math.max(6, Math.min(60, cam.dist * f)); };
const turn = s => { cam.yawTarget += s * Math.PI / 2; };

// ---------- Finding what's under your finger ----------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function rayFrom(cx, cy) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.ray;
}
function groundAt(cx, cy) {
  const p = new THREE.Vector3();
  return rayFrom(cx, cy).intersectPlane(groundPlane, p) ? p : null;
}
const tileOf = p => p && { x: Math.floor(p.x + N / 2), z: Math.floor(p.z + N / 2) };
const onMap = t => t && t.x >= 0 && t.z >= 0 && t.x < N && t.z < N;
// The placed thing you're pointing at (and which side of it).
function itemAt(cx, cy) {
  rayFrom(cx, cy);
  for (const hit of raycaster.intersectObject(itemsGroup, true)) {
    if (hit.object.isSprite || !hit.object.visible) continue;
    let o = hit.object;
    while (o && !o.userData.itemId) o = o.parent;
    if (o && meshes.has(o.userData.itemId) && o.visible) return { item: town.items.get(o.userData.itemId), hit };
  }
  // Missed? Use whatever is on the square under your finger (easier for thin things like fences).
  const t = tileOf(groundAt(cx, cy));
  const item = onMap(t) && town.topAt(t.z * N + t.x);
  return item && meshes.get(item.id)?.visible ? { item, hit: null } : null;
}

// ---------- Ghost: a see-through preview of what you're about to place ----------
let ghost = null, ghostKey = '';
const marker = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#51cf66', transparent: true, opacity: 0.45, depthWrite: false }));
marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);
function setGhost(t, color) {
  const key = t ? t + ':' + color : '';
  if (key === ghostKey) return;
  ghostKey = key;
  if (ghost) scene.remove(ghost);
  ghost = null;
  if (!t || ITEMS[t].kind === 'ground') return;
  ghost = buildItem({ t, c: color });
  ghost.traverse(o => {
    if (o.isSprite) o.visible = false;
    else if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.6; o.material.depthWrite = false; }
  });
  ghost.visible = false;
  scene.add(ghost);
}
function showGhost(item, ok) {
  const [fw, fd] = footprint(item);
  marker.visible = true;
  marker.scale.set(fw, fd, 1);
  marker.position.set(item.x - N / 2 + fw / 2, (item.y || 0) * BLOCK_H + 0.03, item.z - N / 2 + fd / 2);
  marker.material.color.set(ok ? '#51cf66' : '#ff6b6b');
  if (ghost) { ghost.visible = true; placeMesh(ghost, item); }
}
function hideGhost() { marker.visible = false; if (ghost) ghost.visible = false; }

// ---------- Tools ----------
// tool: 'hand' (look around, tap things), 'erase', or an item type from the catalog.
let tool = 'hand', rotation = 0, color = 0, category = 'houses';
const undoStack = [];
function remember(op) { undoStack.push(op); if (undoStack.length > 200) undoStack.shift(); }

function selectTool(t) {
  if (t !== 'select') deselect();
  tool = t;
  document.querySelectorAll('.item-card, .tool').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  const def = ITEMS[t];
  setGhost(def ? t : null, color);
  hint(t === 'select' ? selectHint() : t === 'hand' ? (isTouch ? 'Drag to look around. Two fingers to zoom. Tap a thing to pick it, or hold it to move it.' : 'Drag to look around. Drag a thing to move it. Click it to turn, move or delete it.')
    : t === 'erase' ? 'Tap or drag over things to erase them. 🧽'
    : def.kind === 'ground' ? `Drag to paint ${def.name.toLowerCase()}! ${isTouch ? 'Use two fingers to look around.' : ''}`
    : def.kind === 'block' ? 'Tap to stack blocks! Tap the side of a block to build next to it. 🧱'
    : def.paint ? `Drag to put down lots of ${def.name.toLowerCase()}s in a row!`
    : isTouch ? `👆 Tap the snow to put the ${def.name.toLowerCase()} there! Press 🔄 to turn it.`
    : `Click the snow (or drag the card) to put the ${def.name.toLowerCase()} there! Press R to turn it.`);
}

// Where would this tool's item go, for the square under the pointer?
function planAt(cx, cy) {
  const def = ITEMS[tool];
  if (!def) return null;
  if (def.kind === 'block') {
    const hit = itemAt(cx, cy);
    if (hit?.hit && ITEMS[hit.item.t].kind === 'block') {
      const n = hit.hit.face.normal.clone().transformDirection(hit.hit.object.matrixWorld);
      let { x, z } = hit.item;
      if (Math.abs(n.y) < 0.5) { if (Math.abs(n.x) > Math.abs(n.z)) x += Math.sign(n.x); else z += Math.sign(n.z); }
      return withStack({ t: tool, x, z, r: rotation, c: color });
    }
  }
  const t = tileOf(groundAt(cx, cy));
  if (!onMap(t)) return null;
  if (def.kind === 'ground') return { ground: def.ground, x: t.x, z: t.z };
  const [fw, fd] = rotation % 2 ? [def.d, def.w] : [def.w, def.d];
  return withStack({ t: tool, x: t.x - Math.floor((fw - 1) / 2), z: t.z - Math.floor((fd - 1) / 2), r: rotation, c: color });
}
function withStack(item) {
  if (ITEMS[item.t].kind === 'block' && item.x >= 0 && item.z >= 0 && item.x < N && item.z < N) item.y = (town.stacks.get(item.z * N + item.x) || []).length;
  return item;
}

function place(plan) {
  if (!plan) return false;
  if ('ground' in plan) {
    const k = plan.z * N + plan.x;
    if (town.ground[k] === plan.ground) return false;
    remember({ type: 'ground', cells: [[k, town.ground[k]]] });
    doOp({ type: 'ground', cells: [[k, plan.ground]] });
    return true;
  }
  if (!town.canPlace(plan)) return false;
  const item = { ...plan, id: newId() };
  delete item.y;
  remember({ type: 'remove', id: item.id });
  doOp({ type: 'place', item });
  placeSound();
  return true;
}
function erase(item) {
  remember({ type: 'place', item: { ...item } });
  doOp({ type: 'remove', id: item.id });
  eraseSound();
}
function undo() {
  const op = undoStack.pop();
  if (!op) return toast('Nothing to undo!');
  if (op.type === 'place') { op.item = { ...op.item }; delete op.item.y; }
  doOp(op);
  eraseSound();
}

// ---------- Pointer: mouse and fingers ----------
const canvas = renderer.domElement;
const pointers = new Map(); // id -> { x, y }
let drag = null;            // what the current drag is doing
let pinch = null;

function startPan(e) { drag = { mode: 'pan', grab: groundAt(e.clientX, e.clientY) }; }
function panTo(cx, cy, grab) {
  const now = groundAt(cx, cy);
  if (grab && now) { cam.x += grab.x - now.x; cam.z += grab.z - now.z; updateCamera(0); }
}

canvas.addEventListener('pointerdown', e => {
  if (walker.active) return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) { // two fingers: zoom and move around
    const [a, b] = [...pointers.values()];
    cancelDrag();
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), grab: groundAt((a.x + b.x) / 2, (a.y + b.y) / 2) };
    return;
  }
  if (pointers.size > 2) return;
  const sx = e.clientX, sy = e.clientY;
  if (e.button === 2 || e.button === 1) return startPan(e);
  if (tool === 'hand' || tool === 'select') {
    const hit = moveMode ? null : itemAt(sx, sy);
    // the picked thing can be dragged right away (no need to hold)
    drag = hit ? { mode: 'maybe-move', item: hit.item, sx, sy, grabTile: tileOf(groundAt(sx, sy)), touch: e.pointerType === 'touch', now: hit.item.id === selId } : { mode: 'pan', grab: groundAt(sx, sy), sx, sy, tap: true };
    // On a phone, hold your finger on something to pick it up (a quick drag just looks around).
    if (drag.touch) {
      const d = drag;
      setTimeout(() => { if (drag === d && d.mode === 'maybe-move') { pickUp(d.item, d.grabTile); moveGhost(d.sx, d.sy); navigator.vibrate?.(30); } }, 400);
    }
    return;
  }
  if (tool === 'erase') { drag = { mode: 'erase', done: new Set() }; eraseAt(sx, sy); return; }
  const def = ITEMS[tool];
  if (def.paint) { drag = { mode: 'paint', done: new Set(), last: null }; paintAt(sx, sy); }
  else { drag = { mode: 'place' }; const plan = planAt(sx, sy); if (plan) showGhost(plan, town.canPlace(plan)); }
});

canvas.addEventListener('pointermove', e => {
  if (walker.active) return;
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    zoom(pinch.d / d); pinch.d = d;
    panTo((a.x + b.x) / 2, (a.y + b.y) / 2, pinch.grab);
    return;
  }
  const cx = e.clientX, cy = e.clientY;
  if (!drag) { hover(cx, cy); return; }
  if (drag.mode === 'pan') { if (drag.tap && Math.hypot(cx - drag.sx, cy - drag.sy) > 8) drag.tap = false; return panTo(cx, cy, drag.grab); }
  if (drag.mode === 'maybe-move' && Math.hypot(cx - drag.sx, cy - drag.sy) > 8) {
    if (drag.touch && !drag.now) { drag = { mode: 'pan', grab: groundAt(drag.sx, drag.sy) }; return panTo(cx, cy, drag.grab); }
    pickUp(drag.item, drag.grabTile);
  }
  if (drag.mode === 'move') return moveGhost(cx, cy);
  if (drag.mode === 'erase') return eraseAt(cx, cy);
  if (drag.mode === 'paint') return paintAt(cx, cy);
  if (drag.mode === 'place') { const plan = planAt(cx, cy); if (plan) showGhost(plan, town.canPlace(plan)); else hideGhost(); }
});

function endPointer(e) {
  if (walker.active) { pointers.delete(e.pointerId); return; }
  pointers.delete(e.pointerId);
  if (pinch) { if (pointers.size < 2) pinch = null; drag = null; return; }
  if (!drag) return;
  const cx = e.clientX, cy = e.clientY;
  if (e.type === 'pointerup') {
    if (drag.mode === 'place') place(planAt(cx, cy));
    if (drag.mode === 'paint' && drag.first && !drag.started) place({ t: tool, x: drag.first.x, z: drag.first.z, r: rotation, c: color });
    if (drag.mode === 'maybe-move') selectItem(drag.item);
    if (drag.mode === 'pan' && drag.tap && (tool === 'select' || tool === 'hand')) { if (moveMode) moveSelectedTo(cx, cy); else if (selId) deselect(); }
    if (drag.mode === 'move') { const id = drag.item.id; dropMoved(cx, cy); if (tool === 'select' && town.items.has(id)) { selId = id; setTimeout(renderSelbar, 0); } }
  } else cancelDrag();
  if (drag?.mode === 'move') cancelDrag();
  drag = null;
  if (!isTouch) hover(cx, cy); else hideGhost();
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); if (!walker.active) zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
canvas.addEventListener('pointerleave', () => { if (!drag) hideGhost(); });

function hover(cx, cy) {
  if (moveMode && selected()) {
    const it = selected(), t = tileOf(groundAt(cx, cy));
    if (!onMap(t)) return hideGhost();
    const [fw, fd] = footprint(it);
    setGhost(it.t, it.c);
    const plan = withStack({ t: it.t, c: it.c, r: it.r, x: t.x - Math.floor((fw - 1) / 2), z: t.z - Math.floor((fd - 1) / 2) });
    return showGhost(plan, town.canPlace(plan, it.id));
  }
  const plan = ITEMS[tool] ? planAt(cx, cy) : null;
  if (!plan) return hideGhost();
  if ('ground' in plan) { marker.visible = true; marker.scale.set(1, 1, 1); const [x, z] = tileCenter(plan.x, plan.z); marker.position.set(x, 0.03, z); marker.material.color.set(GROUNDS[plan.ground].color); return; }
  showGhost(plan, town.canPlace(plan));
}

// Painting lots in a row (roads, fences, blocks...): fill in every square between moves.
function paintAt(cx, cy) {
  const def = ITEMS[tool];
  if (def.kind === 'block') { // blocks: one per square per drag, so they don't pile up by accident
    const plan = planAt(cx, cy);
    if (!plan) return;
    const k = plan.z * N + plan.x;
    if (drag.done.has(k)) return;
    drag.done.add(k);
    if (place(plan)) return;
    if (plan.y >= MAX_STACK) toast(`That's as tall as it goes! (${MAX_STACK} blocks)`);
    return;
  }
  const t = tileOf(groundAt(cx, cy));
  if (!onMap(t)) return;
  // Fences and lights: wait to see which way you drag before putting the first one down.
  if (def.line && !drag.started) {
    if (!drag.first) { drag.first = t; drag.last = t; return; }
    if (t.x === drag.first.x && t.z === drag.first.z) return;
    drag.started = true;
  }
  const from = drag.last || t;
  const steps = Math.max(Math.abs(t.x - from.x), Math.abs(t.z - from.z));
  const cells = [];
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(from.x + (t.x - from.x) * (steps ? s / steps : 0)), z = Math.round(from.z + (t.z - from.z) * (steps ? s / steps : 0));
    const k = z * N + x;
    if (drag.done.has(k)) continue;
    drag.done.add(k);
    if (def.kind === 'ground') { if (town.ground[k] !== def.ground) cells.push([k, town.ground[k]]); continue; }
    // fences and lights turn to follow the way you drag
    const r = def.line && drag.last ? (Math.abs(t.x - from.x) >= Math.abs(t.z - from.z) ? 0 : 1) : rotation;
    place({ t: tool, x, z, r, c: color });
  }
  if (cells.length) {
    remember({ type: 'ground', cells });
    doOp({ type: 'ground', cells: cells.map(([k]) => [k, def.ground]) });
    if (Math.random() < 0.5) placeSound();
  }
  drag.last = t;
}

function eraseAt(cx, cy) {
  const hit = itemAt(cx, cy);
  if (hit) {
    if (drag.done.has(hit.item.id)) return;
    drag.done.add(hit.item.id);
    const top = ITEMS[hit.item.t].kind === 'block' ? town.topAt(hit.item.z * N + hit.item.x) : hit.item;
    erase(top || hit.item);
    return;
  }
  const t = tileOf(groundAt(cx, cy));
  if (!onMap(t)) return;
  const k = t.z * N + t.x;
  if (drag.done.has(k) || town.ground[k] === 0) return;
  drag.done.add(k);
  remember({ type: 'ground', cells: [[k, town.ground[k]]] });
  doOp({ type: 'ground', cells: [[k, 0]] });
  eraseSound();
}

// Picking something up and moving it somewhere else.
function pickUp(item, grabTile) {

  drag = { mode: 'move', item, grab: grabTile ? { dx: grabTile.x - item.x, dz: grabTile.z - item.z } : { dx: 0, dz: 0 } };
  meshes.get(item.id).visible = false;
  setGhost(item.t, item.c);
}
function movePlan(cx, cy) {
  const t = tileOf(groundAt(cx, cy));
  if (!onMap(t)) return null;
  const it = drag.item;
  return withStack({ t: it.t, c: it.c, r: it.r, x: t.x - drag.grab.dx, z: t.z - drag.grab.dz });
}
function moveGhost(cx, cy) {
  const plan = movePlan(cx, cy);
  if (plan) showGhost(plan, town.canPlace(plan, drag.item.id)); else hideGhost();
}
function dropMoved(cx, cy) {
  const plan = movePlan(cx, cy), it = drag.item;
  if (plan && (plan.x !== it.x || plan.z !== it.z) && town.canPlace(plan, it.id)) {
    remember({ type: 'move', id: it.id, x: it.x, z: it.z, r: it.r });
    doOp({ type: 'move', id: it.id, x: plan.x, z: plan.z, r: it.r });
    placeSound();
  } else if (plan && (plan.x !== it.x || plan.z !== it.z)) toast("It doesn't fit there!");
}
function cancelDrag() {
  if (drag?.mode === 'move') { const m = meshes.get(drag.item.id); if (m) m.visible = true; setGhost(ITEMS[tool] ? tool : null, color); }
  hideGhost();
}

// ---------- Dragging from the bottom bar straight onto the town ----------
function cardDrag(e, t) {
  const sx = e.clientX, sy = e.clientY;
  let moved = false;
  const overMap = ev => document.elementFromPoint(ev.clientX, ev.clientY) === canvas;
  const move = ev => {
    if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 10) return;
    moved = true;
    if (overMap(ev)) { const plan = planAt(ev.clientX, ev.clientY); if (plan && !('ground' in plan)) showGhost(plan, town.canPlace(plan)); else hideGhost(); }
    else hideGhost();
  };
  const up = ev => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel);
    if (moved && overMap(ev)) { if (!place(planAt(ev.clientX, ev.clientY))) toast("It doesn't fit there!"); hideGhost(); }
  };
  const cancel = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); hideGhost(); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel);
  selectTool(t);
}

// ---------- Select: tap a thing to turn it, move it, recolor it or delete it ----------
let selId = null, moveMode = false;
const selBox = new THREE.Box3();
const selHelper = new THREE.Box3Helper(selBox, '#ffd43b');
selHelper.visible = false; scene.add(selHelper);
const selRing = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffd43b', transparent: true, opacity: 0.5, depthWrite: false }));
selRing.rotation.x = -Math.PI / 2; selRing.visible = false; scene.add(selRing);
const selected = () => selId && town.items.get(selId);

function selectItem(item) {
  if (tool !== 'select') selectTool('select');
  selId = item.id; moveMode = false;
  renderSelbar();
  placeSound();
}
function deselect() {
  selId = null; moveMode = false;
  $('selbar').hidden = true; selHelper.visible = false; selRing.visible = false;
  document.body.classList.remove('selecting');
  if (tool === 'select') hint(selectHint());
}
const selectHint = () => isTouch ? '👆 Tap a thing to pick it. Then turn it, move it or delete it!' : '👆 Click a thing to pick it. Then turn it, move it or delete it!';
function renderSelbar() {
  const it = selected();
  if (!it) return deselect();
  const def = ITEMS[it.t];
  const bar = $('selbar');
  const tip = moveMode ? `✋ ${isTouch ? 'Tap' : 'Click'} the spot where it should go!`
    : `Drag it to move it, or use the buttons below.`;
  bar.innerHTML = `
    <div class="sel-title">${def.emoji} ${def.name}</div>
    <div class="sel-hint">${tip}</div>
    <div class="sel-row">
      <button id="s-left" title="Turn left">↺<span>Turn</span></button>
      <button id="s-right" title="Turn right (R)">↻<span>Turn</span></button>
      <button id="s-move" class="${moveMode ? 'on' : ''}" title="Move (M)">✋<span>Move</span></button>
      <button id="s-copy" title="Make more like this">📋<span>Copy</span></button>
      <button id="s-del" class="danger" title="Delete (Delete key)">🗑️<span>Delete</span></button>
      <button id="s-done" class="done" title="Done (Esc)">✓<span>Done</span></button>
    </div>
    ${def.colored ? `<div class="sel-colors">${COLORS.map((c, i) => `<button class="sw ${i === it.c ? 'on' : ''}" data-i="${i}" style="background:${c}" aria-label="Color ${i + 1}"></button>`).join('')}</div>` : ''}`;
  bar.hidden = false;
  document.body.classList.add('selecting');
  $('s-left').onclick = () => turnSelected(-1);
  $('s-right').onclick = () => turnSelected(1);
  $('s-move').onclick = () => { moveMode = !moveMode; renderSelbar(); };
  $('s-copy').onclick = () => { const it = selected(); if (!it) return; rotation = it.r; color = it.c; category = def.cat; deselect(); renderTabs(); renderCards(); renderColors(); selectTool(it.t); };
  $('s-del').onclick = deleteSelected;
  $('s-done').onclick = deselect;
  bar.querySelectorAll('.sw').forEach(b => b.onclick = () => recolorSelected(+b.dataset.i));
}
function changeSelected(fields, failMsg) {
  const it = selected(); if (!it) return false;
  const next = { x: it.x, z: it.z, r: it.r, c: it.c, ...fields };
  if (!town.canPlace({ ...it, ...next }, it.id)) { toast(failMsg); return false; }
  remember({ type: 'move', id: it.id, x: it.x, z: it.z, r: it.r, c: it.c });
  doOp({ type: 'move', id: it.id, ...next });
  placeSound();
  return true;
}
function turnSelected(dir) { const it = selected(); if (it) changeSelected({ r: (it.r + dir + 4) % 4 }, 'No room to turn it there!'); }
function recolorSelected(c) { if (changeSelected({ c }, '')) setTimeout(renderSelbar, 0); }
function deleteSelected() { const it = selected(); if (it) erase(it); deselect(); }
// Move the picked thing so it sits on the tapped square.
function moveSelectedTo(cx, cy) {
  const it = selected(), t = tileOf(groundAt(cx, cy));
  if (!it || !onMap(t)) return;
  const [fw, fd] = footprint(it);
  const x = t.x - Math.floor((fw - 1) / 2), z = t.z - Math.floor((fd - 1) / 2);
  if (x === it.x && z === it.z) { moveMode = false; return renderSelbar(); }
  if (changeSelected({ x, z }, "It doesn't fit there!")) { moveMode = false; setTimeout(renderSelbar, 0); }
}
function updateSelection() {
  const it = selected(), m = it && meshes.get(it.id);
  if (!it) { if (selId) deselect(); return; }
  if (!m) return;
  selBox.setFromObject(m); selBox.expandByScalar(0.06);
  selHelper.visible = m.visible;
  const [fw, fd] = footprint(it);
  selRing.visible = m.visible;
  selRing.scale.set(fw + 0.2, fd + 0.2, 1);
  selRing.position.set(it.x - N / 2 + fw / 2, (it.y || 0) * BLOCK_H + 0.04, it.z - N / 2 + fd / 2);
  selRing.material.opacity = 0.35 + Math.sin(performance.now() / 200) * 0.15;
}

// ---------- Bottom bar ----------
function renderTabs() {
  $('tabs').innerHTML = `
    <button class="tool" data-t="hand" title="Look around (Esc)">🖐️<span>Look</span></button>
    <button class="tool" data-t="select" title="Select a thing to turn, move or delete it (V)">👆<span>Select</span></button>
    <button class="tool" data-t="erase" title="Eraser (X)">🧽<span>Erase</span></button>
    <span class="sep"></span>
    ${CATEGORIES.map(c => `<button class="tab ${c.id === category ? 'on' : ''}" data-cat="${c.id}">${c.emoji}<span>${c.name}</span></button>`).join('')}`;
  $('tabs').querySelectorAll('.tool').forEach(b => b.onclick = () => selectTool(b.dataset.t));
  $('tabs').querySelectorAll('.tab').forEach(b => b.onclick = () => { category = b.dataset.cat; renderTabs(); renderCards(); renderColors(); });
  document.querySelectorAll('.tool').forEach(b => b.classList.toggle('on', b.dataset.t === tool));
}
function renderCards() {
  $('cards').innerHTML = Object.entries(ITEMS).filter(([, d]) => d.cat === category).map(([t, d]) =>
    `<button class="item-card ${t === tool ? 'on' : ''}" data-t="${t}" title="${d.name}"><span class="em">${d.emoji}</span><span>${d.name}</span></button>`).join('');
  $('cards').querySelectorAll('.item-card').forEach(b => b.addEventListener('pointerdown', e => cardDrag(e, b.dataset.t)));
  $('cards').scrollLeft = 0;
}
function renderColors() {
  const show = category === 'build';
  $('colors').hidden = !show;
  if (!show) return;
  $('colors').innerHTML = COLORS.map((c, i) => `<button class="sw ${i === color ? 'on' : ''}" data-i="${i}" style="background:${c}" aria-label="Color ${i + 1}"></button>`).join('');
  $('colors').querySelectorAll('.sw').forEach(b => b.onclick = () => { color = +b.dataset.i; renderColors(); setGhost(ITEMS[tool] ? tool : null, color); });
}
renderTabs(); renderCards(); renderColors();

// ---------- Walk mode: explore your town at street level ----------
const walker = createWalker({
  scene, camera, canvas, town, meshes, room,
  onInside: item => {
    document.body.classList.toggle('inside', Boolean(item));
    closeDecor();
    if (item) {
      const th = walker.inside()?.theme;
      toast(`${ITEMS[item.t].emoji} Welcome to the ${th?.name || ITEMS[item.t].name}! ${item.t === 'door' ? 'Press 🛋️ Decorate to fill it up!' : ''}`);
      placeSound();
    } else toast('❄️ Back outside!');
  },
  onChange: on => {
    deselect(); hideGhost(); keysDown.clear(); pointers.clear(); drag = null; pinch = null;
    if (on) toast(isTouch ? '🚶 Left thumb walks, right thumb looks!' : '🚶 WASD or arrows to walk, Space to jump, drag to look. Esc to build again.');
    else { const m = walker.me(); if (m) { cam.x = m.x; cam.z = m.z; } selectTool('hand'); }
  },
});
$('b-walk').onclick = () => walker.start(cam.x, cam.z, cam.yaw);
$('b-build').onclick = () => walker.stop();

// ---------- Decorating inside buildings ----------
let decorCat = 'home', decorOpen = false, nearF = null, nearKey = '';
function openDecor() {
  decorOpen = true; nearKey = '';
  document.body.classList.add('decorating');
  $('decor').hidden = false;
  $('b-decorate').textContent = '✓ Done';
  renderDecor();
}
function closeDecor() {
  decorOpen = false; nearF = null; nearKey = '';
  document.body.classList.remove('decorating');
  $('decor').hidden = true;
  $('b-decorate').textContent = '🛋️ Decorate';
  walker.markFurniture(null);
}
function renderDecor() {
  $('decor-tabs').innerHTML = FURN_CATS.map(c => `<button class="tab ${c.id === decorCat ? 'on' : ''}" data-cat="${c.id}">${c.emoji}<span>${c.name}</span></button>`).join('')
;
  $('decor-cards').innerHTML = Object.entries(FURNITURE).filter(([, f]) => f.cat === decorCat)
    .map(([t, f]) => `<button class="item-card" data-t="${t}"><span class="em">${f.emoji}</span><span>${f.name}</span></button>`).join('');
  $('decor-tabs').querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { decorCat = b.dataset.cat; renderDecor(); });
  $('decor-cards').querySelectorAll('.item-card').forEach(b => b.onclick = () => addFurniture(b.dataset.t));
}
function addFurniture(t) {
  const where = walker.inside(), spot = walker.spotInFront(t);
  if (!where) return;
  if (!spot) return toast("No room right there! Walk somewhere with more space. 🚶");
  doOp({ type: 'furn', b: where.id, add: { id: newId(), ...spot, c: 0 } });
  placeSound();
}
function updateNear() {
  if (!decorOpen) return;
  const f = walker.nearFurniture();
  walker.markFurniture(f);
  const key = f ? f.id + ':' + f.r : '';
  if (key === nearKey) return;
  nearKey = key; nearF = f;
  $('decor-near').innerHTML = f
    ? `<b>${FURNITURE[f.t].emoji} ${FURNITURE[f.t].name}</b> <button id="f-turn">↻ Turn</button> <button id="f-del" class="danger">🗑️ Remove</button>`
    : `<span class="tip">Tap something below to put it in front of you. Walk up to things you added to turn or remove them.</span>`;
  if (!f) return;
  $('f-turn').onclick = () => {
    const b = walker.inside()?.id;
    for (const dr of [1, 2, 3]) {
      const r = (nearF.r + dr) % 4;
      if (b && tryTurn(b, nearF, r)) return placeSound();
    }
    toast('No room to turn it!');
  };
  $('f-del').onclick = () => { const b = walker.inside()?.id; if (b && nearF) { doOp({ type: 'furn', b, remove: nearF.id }); eraseSound(); } };
}
function tryTurn(b, f, r) {
  const where = walker.inside();
  const list = town.interiors.get(b) || [];
  if (!canPutFurniture(where.item, list, { ...f, r }, f.id)) return false;
  doOp({ type: 'furn', b, turn: f.id, r });
  return true;
}
$('b-decorate').onclick = () => decorOpen ? closeDecor() : openDecor();

// ---------- Buttons at the top and side ----------
function setNightMode(on) {
  night = on;
  setNight(on, scene);
  scene.background = new THREE.Color(on ? '#0b1a3a' : '#bfe3ff');
  scene.fog = new THREE.Fog(on ? '#0b1a3a' : '#bfe3ff', 60, 160);
  hemi.intensity = on ? 0.75 : 1.6; sun.intensity = on ? 0.2 : 1.4;
  hemi.color.set(on ? '#9fb4ff' : '#ffffff');
  $('b-night').textContent = on ? '☀️' : '🌙';
}
setNightMode(false);
$('b-night').onclick = () => setNightMode(!night);
$('b-undo').onclick = undo;
$('b-grid').onclick = () => { showGrid = !showGrid; drawAllGround(); };
$('b-rot-l').onclick = () => turn(-1);
$('b-rot-r').onclick = () => turn(1);
$('b-zoom-in').onclick = () => zoom(0.8);
$('b-zoom-out').onclick = () => zoom(1.25);
$('b-turn').onclick = () => turnTool();
$('b-help').onclick = openHelp;
$('b-sound').textContent = soundOn() ? '🔊' : '🔇';
$('b-sound').onclick = () => { setSound(!soundOn()); $('b-sound').textContent = soundOn() ? '🔊' : '🔇'; };
$('town-btn').onclick = openTownMenu;
function turnTool() { rotation = (rotation + 1) % 4; toast('🔄 Turned!'); }

addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || !$('panel').hidden) { if (e.key === 'Escape') closePanel(); return; }
  if (walker.active) { if (e.key === 'Escape' || e.key.toLowerCase() === 'b') walker.stop(); return; }
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); return undo(); }
  if (selId) {
    if (k === 'r') return e.preventDefault(), turnSelected(1);
    if (k === 'delete' || k === 'backspace') return e.preventDefault(), deleteSelected();
    if (k === 'escape') return deselect();
    if (k === 'm') { moveMode = !moveMode; return renderSelbar(); }
  }
  if (k === 'r') turnTool();
  else if (k === 'v') selectTool('select');
  else if (k === 'q') turn(-1);
  else if (k === 'e') turn(1);
  else if (k === 'escape') selectTool('hand');
  else if (k === 'x' || k === 'delete') selectTool('erase');
  else if (k === '=' || k === '+') zoom(0.85);
  else if (k === '-') zoom(1.18);
  else if (k === 'n') setNightMode(!night);
  else return;
  e.preventDefault();
});
const keysDown = new Set();
addEventListener('keydown', e => { if (e.target.tagName !== 'INPUT' && !walker.active) keysDown.add(e.key.toLowerCase()); });
addEventListener('keyup', e => keysDown.delete(e.key.toLowerCase()));
addEventListener('blur', () => keysDown.clear());

// ---------- Panels: help and the town menu ----------
function openPanel(html) { $('panel').innerHTML = `<div class="panel-card">${html}<button class="close" aria-label="Close">✕</button></div>`; $('panel').hidden = false; $('panel').querySelector('.close').onclick = closePanel; }
function closePanel() { $('panel').hidden = true; $('panel').innerHTML = ''; }
function openHelp() {
  openPanel(`
    <h2>🎄 Christmas Town Builder</h2>
    <p>Build your own snowy Christmas town! 🏘️</p>
    <ul>
      <li><b>Drag</b> a house, shop, tree or animal from the bottom bar onto the snow.</li>
      <li>🛣️ <b>Roads &amp; Lakes</b>: pick one, then drag across the snow to paint.</li>
      <li>🧱 <b>Build Your Own</b>: pick a color, then tap to stack blocks into your own house!</li>
      <li>🖐️ <b>Look</b>: drag to move around. ${isTouch ? 'Pinch with two fingers to zoom.' : 'Scroll to zoom.'} Drag a thing to move it.</li>
      <li>👆 <b>Select</b>: tap something you already built to turn it, move it, change its color or delete it.</li>
      <li>🚶 <b>Walk</b>: walk around your town! ${isTouch ? 'Left thumb walks, right thumb looks.' : 'WASD or arrow keys to walk, Space to jump, drag the mouse to look.'}</li>
      <li>🚪 <b>Go inside</b>: while walking, walk into a door! Every house and shop has a room inside. Build your own house with a 🚪 Door block to get a room you can decorate with 🛋️ <b>Decorate</b>.</li>
      <li>🌙 Turn on <b>night</b> to see all the Christmas lights glow!</li>
    </ul>
    ${isTouch ? '' : '<p class="small">Keys: <b>R</b> turn · <b>Q</b>/<b>E</b> spin the view · <b>X</b> eraser · <b>Esc</b> look · <b>Ctrl+Z</b> undo · <b>N</b> night</p>'}
    <p class="small">Friends who join your room build the same town with you!</p>
    <button class="big" id="help-ok">Let's build! 🔨</button>`);
  $('help-ok').onclick = closePanel;
}
function openTownMenu() {
  const host = room.isHost();
  openPanel(`
    <h2>🏘️ ${esc(town.name)}</h2>
    <p>${town.items.size} things built</p>
    ${host ? `<label>Town name <input id="tn" maxlength="24" value="${esc(town.name)}"></label>
      <button class="big" id="t-name">✏️ Rename</button>
      <hr>
      <button class="big" id="t-empty">❄️ Start a new empty town</button>
      <button class="big" id="t-starter">🏡 Start a new starter town</button>
      <p class="small">Your town saves by itself on this ${isTouch ? 'device' : 'computer'}.</p>`
    : `<p>You're building in <b>${esc(room.player(room.players[0]?.id)?.name || 'the host')}</b>'s town. 🔨</p>`}`);
  if (!host) return;
  $('t-name').onclick = () => { doOp({ type: 'name', name: cleanName($('tn').value) }); closePanel(); };
  const fresh = data => {
    if (!confirm('Start a new town? Your town will be gone!')) return;
    town.reset(data); seq++; sendTown(); undoStack.length = 0; scheduleSave(); closePanel();
    $('town-name').textContent = town.name;
  };
  $('t-empty').onclick = () => fresh(emptyTown(device));
  $('t-starter').onclick = () => fresh(starterTown(device));
}
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// ---------- Little messages ----------
function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = text;
  $('toasts').appendChild(t);
  setTimeout(() => t.remove(), 2200);
}
function hint(text) { $('hint').textContent = text; }

// ---------- Falling snow ----------
const snowGeo = new THREE.BufferGeometry();
const flakes = new Float32Array(1500 * 3);
for (let k = 0; k < 1500; k++) { flakes[k * 3] = (Math.random() - 0.5) * 70; flakes[k * 3 + 1] = Math.random() * 30; flakes[k * 3 + 2] = (Math.random() - 0.5) * 70; }
snowGeo.setAttribute('position', new THREE.BufferAttribute(flakes, 3));
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.12, transparent: true, opacity: 0.85, depthWrite: false }));
scene.add(snow);

// ---------- Every frame ----------
let last = performance.now(), time = 0;
function frame(now = performance.now()) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
  // arrow keys / WASD move the view
  const kx = (keysDown.has('arrowright') || keysDown.has('d') ? 1 : 0) - (keysDown.has('arrowleft') || keysDown.has('a') ? 1 : 0);
  const kz = (keysDown.has('arrowdown') || keysDown.has('s') ? 1 : 0) - (keysDown.has('arrowup') || keysDown.has('w') ? 1 : 0);
  if (kx || kz) {
    const sp = cam.dist * 0.9 * dt;
    cam.x += (Math.cos(cam.yaw) * kx + Math.sin(cam.yaw) * kz) * sp;
    cam.z += (-Math.sin(cam.yaw) * kx + Math.cos(cam.yaw) * kz) * sp;
  }
  if (!walker.active) updateCamera(dt);
  walker.update(dt);
  if (decorOpen) updateNear();
  updateSelection();
  for (const m of animated) m.userData.animate(time, dt);
  const p = snowGeo.attributes.position;
  for (let k = 0; k < 1500; k++) {
    let y = p.array[k * 3 + 1] - dt * (1 + (k % 5) * 0.2);
    if (y < 0) y += 30;
    p.array[k * 3 + 1] = y;
    p.array[k * 3] += Math.sin(time + k) * dt * 0.2;
  }
  p.needsUpdate = true;
  snow.position.set(cam.x, 0, cam.z);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
selectTool('hand');
drawAllGround();
requestAnimationFrame(frame);
if (!localStorage.getItem('christmas-town-helped')) { localStorage.setItem('christmas-town-helped', '1'); openHelp(); }

// For testing: lets an automated test peek at the game.
window.__game = { walker, town, cam, room, camera, selectTool, setNightMode, doOp, meshes, undo, get tool() { return tool; } };
