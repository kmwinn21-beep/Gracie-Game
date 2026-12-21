// Squishy Search: a 3D game idea by Gracie!
// Make a character, walk around the house with friends, search everything
// for squishies, hunt for rare ones, find hidden outfits, and trade.
//
// How playing together works: the host keeps track of what's hiding where
// (the "world") and tells everyone. Everybody sends where they're walking.

import * as THREE from 'three';
import { showLobby } from '../../shared/lobby.js';
import { onSave } from '../../shared/arcade.js';
import { randomKind, SQUISHIES } from '../../shared/squishies.js';
import { foundSound, jackSound, emptySound, outfitSound, jumpSound, setSound, soundOn } from '../../shared/sounds.js';
import { buildWorld, roomAt } from './world.js';
import { buildAvatar, nameTag } from './avatar.js';
import { createControls } from './controls.js';
import { createPlayer, createCamera, BODY } from './player.js';
import { popSquishy, floatText, puff, sparkleBurst, jackInTheBox, rareMesh, outfitMesh, updateEffects, RARES, kindA } from './items.js';
import { save, persist, newItem, addItem, showCollection, setupTrading, closePanel, panelOpen, openPanel, squishItemSound } from './collection.js';
import { openWardrobe } from './wardrobe.js';
onSave(persist); // your squishies, outfits and character (saved after every change too)
import { setupGuessGame } from './guess.js';
import { HIDDEN_PIECES, cleanLook } from './outfits.js';

const $ = id => document.getElementById(id);

// ---------- 1. Make a character (first time only) ----------
if (!save.look) await openWardrobe({ first: true });

// ---------- 2. Make or join a room ----------
const room = await showLobby({ game: 'squishy-search', title: '🔍 Squishy Search' });
document.body.classList.add('playing');

// ---------- 3. Set up the 3D world ----------
const isTouch = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: !isTouch });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color('#14284b');
scene.fog = new THREE.Fog('#14284b', 28, 80);
scene.add(new THREE.HemisphereLight('#c9d8ff', '#6b4a2e', 1.7));
const moon = new THREE.DirectionalLight('#dfe8ff', 1.1);
moon.position.set(10, 20, 8);
scene.add(moon);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const W = buildWorld(scene);
const me = createPlayer(W.colliders, { x: (Math.random() - 0.5) * 3, z: 1.5 });
const cam = createCamera(camera, W.blockers);
const controls = createControls(renderer.domElement);

// ---------- Characters ----------
const shadowGeo = new THREE.CircleGeometry(0.42, 20);
const shadowMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.28, depthWrite: false });
function makeCharacter(look, name, color, showTag) {
  const holder = new THREE.Group();
  const av = buildAvatar(look);
  holder.add(av.root);
  if (showTag) holder.add(nameTag(name, color));
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  scene.add(holder); scene.add(shadow);
  return { holder, av, shadow, look };
}
function removeCharacter(c) { scene.remove(c.holder); scene.remove(c.shadow); }

const myColor = () => room.player(room.me.id)?.color || '#ff5fa2';
let mine = makeCharacter(save.look, room.me.name, myColor(), false);

const others = new Map(); // id -> { char, look, cur, target }
function otherFor(id) {
  let o = others.get(id);
  if (!o) {
    const p = room.player(id);
    if (!p) return null;
    o = { look: null, char: null, cur: { x: 0, y: 0, z: 0, h: 0 }, target: null, s: 0, a: false };
    others.set(id, o);
  }
  return o;
}
function setOtherLook(id, look) {
  const o = otherFor(id);
  if (!o) return;
  const p = room.player(id);
  if (o.char) removeCharacter(o.char);
  o.look = cleanLook(look);
  o.char = makeCharacter(o.look, p.name, p.color, true);
}

const sendLook = () => room.send('me', { look: save.look });
room.on('me', (d, from) => { if (d && room.player(from)) setOtherLook(from, d.look); });
room.on('pos', (d, from) => {
  const o = otherFor(from);
  if (!o || !d) return;
  const t = { x: +d.x || 0, y: +d.y || 0, z: +d.z || 0, h: +d.h || 0 };
  if (!o.target) o.cur = { ...t };
  o.target = t; o.s = +d.s || 0; o.a = Boolean(d.a);
  if (!o.char) setOtherLook(from, null);
});
room.onPlayers(players => {
  for (const [id, o] of others) if (!players.some(p => p.id === id)) { if (o.char) removeCharacter(o.char); others.delete(id); }
  sendLook();
  renderPlayers();
});
setInterval(sendLook, 4000);

// ---------- The world: what's hiding where (the host decides) ----------
let world = null;
const containerById = Object.fromEntries(W.containers.map(c => [c.id, c]));
const spotById = Object.fromEntries(W.rareSpots.map(s => [s.id, s]));
let nextRareAt = 0;

function fillContainer(c) {
  const r = Math.random();
  c.jack = r < 0.1;
  c.kind = !c.jack && r < 0.8 ? randomKind(['glitter']) : null;
  c.color = Math.floor(Math.random() * 12);
  c.refillAt = c.kind || c.jack ? 0 : Date.now() + 30000;
}
function newWorld() {
  world = { containers: {}, rares: [] };
  for (const c of W.containers) { world.containers[c.id] = {}; fillContainer(world.containers[c.id]); }
  hostTick();
}
function shareWorld() { if (room.isHost() && world) room.send('world', world); }

function hostTick() {
  if (!room.isHost()) return;
  if (!world) newWorld();
  let changed = false;
  for (const c of Object.values(world.containers)) {
    if (!c.kind && !c.jack && c.refillAt && Date.now() > c.refillAt) { fillContainer(c); changed = true; }
  }
  // Keep 2 rare squishies hidden somewhere in the house.
  if (world.rares.length < 2 && Date.now() > nextRareAt) {
    const free = W.rareSpots.filter(s => !world.rares.some(r => r.spot === s.id));
    const spot = free[Math.floor(Math.random() * free.length)];
    const kind = Math.random() < 0.6 ? 'glitter' : 'butter';
    world.rares.push({ spot: spot.id, kind, color: Math.floor(Math.random() * RARES[kind].colors.length) });
    nextRareAt = Date.now() + 8000;
    changed = true;
  }
  if (changed) { shareWorld(); syncRares(); }
}
setInterval(hostTick, 1000);
setInterval(shareWorld, 3000);

room.on('world', d => { if (!room.isHost() && d?.containers) { world = d; syncRares(); } });

// Searching
function hostSearch(cid, by) {
  const c = world?.containers[cid];
  if (!c) return;
  const result = { c: cid, by, kind: c.kind, color: c.color, jack: c.jack };
  c.kind = null; c.jack = false; c.refillAt = Date.now() + 30000 + Math.random() * 20000;
  room.send('found', result);
  onFound(result);
  shareWorld();
}
room.on('search', (d, from) => { if (room.isHost()) hostSearch(d?.c, from); });
room.on('found', d => { if (!room.isHost()) onFound(d); });

function posOf(id) {
  if (id === room.me.id) return { x: me.x, y: me.y + 1.2, z: me.z };
  const o = others.get(id);
  return o ? { x: o.cur.x, y: o.cur.y + 1.2, z: o.cur.z } : { x: 0, y: 1, z: 0 };
}
const nameOf = id => (id === room.me.id ? 'You' : room.player(id)?.name || 'Someone');

function onFound(r) {
  const c = containerById[r?.c];
  if (!c) return;
  const mineToo = r.by === room.me.id;
  if (r.jack) {
    jackInTheBox(scene, c);
    jackSound();
    if (mineToo) toast(`BOO! A jack-in-the-box popped out of the ${c.name}! 😱`);
  } else if (r.kind && SQUISHIES[r.kind]) {
    popSquishy(scene, r.kind, r.color, { x: c.x, y: c.y + 0.3, z: c.z }, () => posOf(r.by));
    foundSound();
    if (mineToo) {
      addItem(newItem(r.kind, r.color));
      toast(`You found ${kindA(r.kind)} in the ${c.name}! 🎉`);
      updateHud();
    } else toast(`${nameOf(r.by)} found ${kindA(r.kind)}!`, 'small');
  } else if (mineToo) {
    puff(scene, { x: c.x, y: c.y + 0.2, z: c.z });
    emptySound();
    floatText(scene, 'Nothing here… check back later!', { x: c.x, y: c.y + 0.8, z: c.z }, { size: 0.28, stroke: '#1c3d6e' });
  }
}

// Rare squishies
const rareMeshes = new Map(); // spot id -> mesh
function syncRares() {
  const active = new Set((world?.rares || []).map(r => r.spot));
  for (const [spot, m] of rareMeshes) if (!active.has(spot)) { scene.remove(m); rareMeshes.delete(spot); }
  for (const r of world?.rares || []) {
    const s = spotById[r.spot];
    if (!s || rareMeshes.has(r.spot) || !RARES[r.kind]) continue;
    const m = rareMesh(r.kind, r.color);
    m.position.set(s.x, s.y, s.z);
    scene.add(m);
    rareMeshes.set(r.spot, m);
  }
}
function hostGrab(spot, by) {
  const k = world?.rares.findIndex(r => r.spot === spot);
  if (k === undefined || k < 0) return;
  const [r] = world.rares.splice(k, 1);
  nextRareAt = Date.now() + 25000;
  const msg = { spot, by, kind: r.kind, color: r.color };
  room.send('gotRare', msg);
  onGotRare(msg);
  shareWorld();
}
room.on('grab', (d, from) => { if (room.isHost()) hostGrab(d?.spot, from); });
room.on('gotRare', d => { if (!room.isHost()) onGotRare(d); });
function onGotRare(r) {
  const s = spotById[r?.spot];
  if (!s || !RARES[r.kind]) return;
  if (world) world.rares = world.rares.filter(x => x.spot !== r.spot);
  syncRares();
  sparkleBurst(scene, s);
  squishItemSound(r.kind);
  if (r.by === room.me.id) {
    addItem(newItem(r.kind, r.color));
    toast(`✨ You found ${kindA(r.kind)}! ✨`, 'gold');
    updateHud();
  } else toast(`✨ ${nameOf(r.by)} found ${kindA(r.kind)}!`, 'gold');
}

// Hidden outfits (everyone can find each one for themselves)
const outfitMeshes = new Map();
for (const piece of HIDDEN_PIECES) {
  const spot = W.outfitSpots[piece.id];
  if (!spot || save.outfits.includes(piece.id)) continue;
  const m = outfitMesh(piece.emoji);
  m.position.set(spot.x, spot.y, spot.z);
  scene.add(m);
  outfitMeshes.set(piece.id, m);
}
function foundOutfit(piece) {
  const m = outfitMeshes.get(piece.id);
  scene.remove(m); outfitMeshes.delete(piece.id);
  save.outfits.push(piece.id); persist();
  sparkleBurst(scene, m.position, ['#ff6b6b', '#ffd43b', '#51cf66', '#4dabf7', '#cc5de8']);
  outfitSound();
  toast(`👕 You found the ${piece.name}! Press O (or tap 👕) to wear it!`, 'gold');
  updateHud();
}

// Can my body reach this spot?
const touching = (p) => Math.hypot(p.x - me.x, p.z - me.z) < 0.75 && p.y > me.y - 0.3 && p.y < me.y + BODY.height + 0.2;

// ---------- Screens and buttons ----------
const trading = setupTrading(room, (t) => toast(t));
function pause(on) { controls.enabled = !on; if (on) controls.release(); }
// Guess the Squishy room (Gracie's idea!)
const guessGame = setupGuessGame({
  room, W, toast: (t, k) => toast(t, k), pause,
  whereIs: id => id === room.me.id ? me : others.get(id)?.cur,
  onSquish: () => { W.guessBlob.scale.y = 0.45; },
  onPrize: () => updateHud(),
});
$('panel').addEventListener('closed', () => pause(false));
function openCollection() { pause(true); showCollection(); }
function openTrade() { pause(true); trading.open(); }
async function changeOutfit() {
  if (panelOpen()) closePanel();
  pause(true);
  const look = await openWardrobe();
  removeCharacter(mine);
  mine = makeCharacter(look, room.me.name, myColor(), false);
  sendLook();
  pause(false);
}
function openHelp() {
  pause(true);
  openPanel(`
    <h2>🔍 How to play Squishy Search</h2>
    <p>Walk around the house and <b>search</b> presents, jars, toy boxes and more to find squishies!</p>
    <p>✨ <b>Rare squishies</b> (glittery Needohs and squishy butter sticks) hide in tricky spots. You may need to jump on things!</p>
    <p>🎁 <b>Rainbow presents</b> have outfits inside. Find them all!</p>
    <p>❓ Go to the <b>Guess the Squishy Room</b> (through the bedroom) with friends. Take turns giving clues and squishing a secret squishy. <b>CRUNCH!</b> Guess it right and you win <b>2</b> of that squishy!</p>
    <div class="help-cols">
      <div><h3>💻 Computer</h3>
        <p><b>W A S D</b> or <b>arrow keys</b>: walk<br><b>Space</b>: jump<br><b>E</b>: search<br><b>Drag the mouse</b>: look around<br><b>Mouse wheel</b>: zoom</p>
        <p><b>C</b>: collection · <b>T</b>: trade · <b>O</b>: outfits · <b>H</b>: help</p></div>
      <div><h3>📱 Phone / iPad</h3>
        <p><b>Left thumb</b>: walk joystick<br><b>Right thumb</b>: look around<br>Tap <b>Jump</b> and <b>Search</b></p></div>
    </div>
    <button class="big" id="help-ok">Let's search! 🔍</button>`);
  $('help-ok').onclick = closePanel;
}
$('b-collection').onclick = openCollection;
$('b-trade').onclick = openTrade;
$('b-wardrobe').onclick = changeOutfit;
$('b-help').onclick = openHelp;
$('b-sound').onclick = () => { setSound(!soundOn()); $('b-sound').textContent = soundOn() ? '🔊' : '🔇'; };
$('b-sound').textContent = soundOn() ? '🔊' : '🔇';
controls.onKey = k => {
  if (!$('wardrobe').hidden) return false;
  if (k === 'escape' && panelOpen()) { closePanel(); return true; }
  if (panelOpen()) return false;
  const actions = { c: openCollection, t: openTrade, o: changeOutfit, h: openHelp };
  if (actions[k]) { actions[k](); return true; }
  return false;
};
$('room-code').textContent = room.code;
if (!localStorage.getItem('squishy-search-helped')) { localStorage.setItem('squishy-search-helped', '1'); openHelp(); }

function updateHud() {
  $('count').textContent = save.items.length;
  $('rare-count').textContent = save.items.filter(i => RARES[i.kind]).length;
}
function renderPlayers() {
  $('players').innerHTML = room.players.map(p => `<span><i class="dot" style="background:${p.color}"></i>${p.name}</span>`).join('');
}
updateHud(); renderPlayers();

function toast(text, kind = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = text;
  $('toasts').appendChild(t);
  setTimeout(() => t.remove(), 3200);
}

let shownRoom = '';
function showRoomName(name) {
  const el = $('room-name');
  el.textContent = name;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}

// ---------- Game loop ----------
let lastFrame = performance.now();
let lastSent = 0, lastSentKey = '', searchCooldown = 0, grabCooldown = 0, time = 0;
function nearestContainer() {
  let best = null, bestD = 1.9;
  for (const c of W.containers) {
    const d = Math.hypot(c.x - me.x, c.z - me.z);
    if (d < bestD && Math.abs(c.y - (me.y + 1)) < 2) { best = c; bestD = d; }
  }
  return best;
}

function frame(now = performance.now()) {
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  time += dt;
  controls.update();
  me.update(dt, controls.move, controls.takeJump(), cam.yaw);
  if (me.justJumped) jumpSound();
  cam.update(me, controls.takeLook(), controls.takeZoom(), dt);

  // my character
  mine.holder.position.set(me.x, me.y, me.z);
  mine.holder.rotation.y = me.heading;
  mine.av.update(dt, me.speed01, !me.onGround);
  if (me.onGround) mine.shadow.position.set(me.x, me.y + 0.02, me.z); else mine.shadow.position.x = me.x, mine.shadow.position.z = me.z;

  // other players glide to where they are
  for (const o of others.values()) {
    if (!o.target || !o.char) continue;
    const k = Math.min(1, dt * 10);
    o.cur.x += (o.target.x - o.cur.x) * k; o.cur.y += (o.target.y - o.cur.y) * k; o.cur.z += (o.target.z - o.cur.z) * k;
    let dh = o.target.h - o.cur.h;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    o.cur.h += dh * k;
    o.char.holder.position.set(o.cur.x, o.cur.y, o.cur.z);
    o.char.holder.rotation.y = o.cur.h;
    o.char.av.update(dt, o.s, o.a);
    if (!o.a) o.char.shadow.position.set(o.cur.x, o.cur.y + 0.02, o.cur.z);
  }

  // tell others where I am (often while moving, now and then while still)
  const key = `${me.x.toFixed(2)},${me.y.toFixed(2)},${me.z.toFixed(2)},${me.heading.toFixed(2)}`;
  if ((key !== lastSentKey && time - lastSent > 0.12) || time - lastSent > 1) {
    room.send('pos', { x: +me.x.toFixed(2), y: +me.y.toFixed(2), z: +me.z.toFixed(2), h: +me.heading.toFixed(2), s: +me.speed01.toFixed(1), a: !me.onGround });
    lastSent = time; lastSentKey = key;
  }

  // searching
  const near = nearestContainer();
  $('prompt').hidden = !near || !controls.enabled;
  if (near) $('prompt').innerHTML = controls.isTouch ? `Tap <b>Search</b>: ${near.name}` : `Press <b>E</b> to search the <b>${near.name}</b>`;
  document.body.classList.toggle('can-search', Boolean(near));
  searchCooldown -= dt;
  if (controls.takeSearch() && near && searchCooldown <= 0) {
    searchCooldown = 0.6;
    if (room.isHost()) hostSearch(near.id, room.me.id);
    else room.send('search', { c: near.id });
  }

  // grabbing rare squishies and outfits
  grabCooldown -= dt;
  if (grabCooldown <= 0) for (const r of world?.rares || []) {
    const s = spotById[r.spot];
    if (s && touching(s)) {
      grabCooldown = 0.8;
      if (room.isHost()) hostGrab(r.spot, room.me.id); else room.send('grab', { spot: r.spot });
      break;
    }
  }
  for (const [id, m] of outfitMeshes) if (touching(m.position)) foundOutfit(HIDDEN_PIECES.find(p => p.id === id));

  // room names
  const rn = roomAt(W, me.x, me.z);
  if (rn !== shownRoom) { shownRoom = rn; showRoomName(rn); }

  for (const f of W.animated) f(time, dt);
  for (const m of rareMeshes.values()) m.userData.animate(time);
  for (const m of outfitMeshes.values()) m.userData.animate(time);
  updateEffects(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
sendLook();
hostTick();

// For testing: lets an automated test peek at the game.
window.__game = { me, world: () => world, W, cam, save, guess: guessGame, others, room };
