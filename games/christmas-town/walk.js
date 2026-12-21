// Walk mode: put your character in the town and walk around at street level!
// It uses the character, joysticks and walking from Squishy Search, made smaller
// to fit the town. Friends who are walking show up too.
//
// Computer: WASD / arrow keys to walk, Space to jump, drag the mouse to look, Esc to stop.
// Phone / iPad: left thumb walks, right thumb looks, plus a Jump button.

import * as THREE from 'three';
import { buildAvatar, nameTag } from '../squishy-search/avatar.js';
import { createControls } from '../squishy-search/controls.js';
import { createPlayer, BODY } from '../squishy-search/player.js';
import { defaultLook, cleanLook } from '../squishy-search/outfits.js';
import { ITEMS, BLOCK_H } from './catalog.js';
import { N } from './town.js';
import { hasInside, doorSpot, roomOrigin, buildRoom, roomColliders, ROOM, themeOf, FURNITURE, furnFootprint, furnCenter, canPutFurniture, frontDir } from './interior.js';

const SCALE = 0.42; // characters are smaller here, so houses look the right size
// Make the walking fit the smaller character.
Object.assign(BODY, { radius: 0.15, height: 0.85, speed: 2.4, jump: 5.2, gravity: 20, step: 0.22 });

// Your Squishy Search character, if you've made one there.
function myLook() {
  try {
    const d = JSON.parse(localStorage.getItem('squishy-search-save-v1'));
    if (d?.look) return cleanLook(d.look);
  } catch { /* no character yet */ }
  return defaultLook('girl');
}

function makeCharacter(scene, look, name, color) {
  const holder = new THREE.Group();
  const av = buildAvatar(look);
  av.root.scale.setScalar(SCALE);
  holder.add(av.root);
  if (name) { const tag = nameTag(name, color); tag.position.y = 1.15; tag.scale.set(0.64, 0.16, 1); holder.add(tag); }
  scene.add(holder);
  return { holder, av };
}

export function createWalker({ scene, camera, canvas, town, meshes, room, onChange, onInside }) {
  const controls = createControls(canvas);
  controls.enabled = false;
  const look = myLook();
  let me = null, mine = null, colliders = [], dirty = true;
  let doors = [];      // doors you can walk through: { id, x, z, nx, nz }
  let inside = null;   // the room you're in: { id, origin, room }
  const cam = { yaw: 0, pitch: 0.3, dist: 2.6, shown: 2.6 };
  const W = { active: false };

  // ---------- What you bump into ----------
  const box = new THREE.Box3();
  function buildColliders() {
    colliders.length = 0; // same list, so the walking code sees the changes
    dirty = false;
    if (inside) { colliders.push(...roomColliders(inside.room, inside.origin)); return; }
    doors = [];
    for (const item of town.items.values()) {
      const def = ITEMS[item.t], m = meshes.get(item.id);
      if (!m || def.cat === 'animals') continue;
      if (def.kind === 'block') {
        const x = item.x - N / 2, z = item.z - N / 2, y = item.y * BLOCK_H;
        const c = { x0: x, x1: x + 1, y0: y, y1: y + (item.t === 'snowtop' ? 0.18 : BLOCK_H), z0: z, z1: z + 1 };
        colliders.push(c);
        if (hasInside(item)) doors.push({ id: item.id, ...doorSpot(item, c) });
        continue;
      }
      box.setFromObject(m, true);
      const c = { x0: box.min.x, x1: box.max.x, y0: 0, y1: box.max.y, z0: box.min.z, z1: box.max.z };
      if (/pine|bigtree|candycane/.test(item.t)) { // trees: only the trunk is in the way
        const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2, r = item.t === 'bigtree' ? 0.5 : 0.15;
        Object.assign(c, { x0: cx - r, x1: cx + r, z0: cz - r, z1: cz + r });
      }
      colliders.push(c);
      if (hasInside(item)) doors.push({ id: item.id, ...doorSpot(item, c) });
    }
    const H = N / 2, wall = (x0, x1, z0, z1) => colliders.push({ x0, x1, y0: 0, y1: 50, z0, z1 });
    wall(-H - 1, -H, -H - 1, H + 1); wall(H, H + 1, -H - 1, H + 1); wall(-H - 1, H + 1, -H - 1, -H); wall(-H - 1, H + 1, H, H + 1);
  }
  town.on('change', () => { dirty = true; });
  town.on('reset', () => { dirty = true; });
  let roomDirty = false;
  town.on('interior', id => { if (inside?.id === id) roomDirty = true; });

  // ---------- Going inside buildings ----------
  function showRoom() {
    const item = town.items.get(inside.id);
    if (inside.room) scene.remove(inside.room.group);
    inside.room = buildRoom(item, town.interiors.get(item.id) || []);
    inside.room.group.position.set(inside.origin.x, 0, inside.origin.z);
    scene.add(inside.room.group);
    buildColliders();
  }
  function enter(id) {
    const item = town.items.get(id);
    if (!item) return;
    inside = { id, origin: roomOrigin(item), room: null };
    showRoom();
    me.x = inside.origin.x; me.z = inside.origin.z + ROOM.d / 2 - 1.25; me.y = 0; me.vy = 0;
    me.heading = Math.PI; cam.yaw = Math.PI; cam.pitch = 0.5; cam.shown = 1;
    onInside?.(item);
  }
  function leave() {
    const id = inside.id;
    scene.remove(inside.room.group);
    inside = null;
    buildColliders();
    const d = doors.find(o => o.id === id);
    if (d) {
      me.x = d.x + d.nx * 0.45; me.z = d.z + d.nz * 0.45;
      me.heading = Math.atan2(d.nx, d.nz); cam.yaw = me.heading;
    } else { me.x = W.outside.x; me.z = W.outside.z; } // the building is gone
    me.y = 0; me.vy = 0; cam.shown = 1;
    onInside?.(null);
  }
  // Is the walker pushing into a door?
  const facing = () => [Math.sin(me.heading), Math.cos(me.heading)];
  function checkDoors() {
    if (me.speed01 < 0.1) return;
    const [fx, fz] = facing();
    if (inside) {
      const o = inside.origin;
      if (me.z > o.z + ROOM.d / 2 - 0.3 && Math.abs(me.x - o.x) < 0.55 && fz > 0.5) leave();
      return;
    }
    for (const d of doors) {
      const dx = me.x - d.x, dz = me.z - d.z;
      if (dx * dx + dz * dz < 0.4 * 0.4 && -(fx * d.nx + fz * d.nz) > 0.5) { W.outside = { x: me.x, z: me.z }; return enter(d.id); }
    }
  }
  function keepRoomRight() {
    const item = town.items.get(inside.id);
    if (!item) return leave();
    const o = roomOrigin(item);
    if (o.x !== inside.origin.x || o.z !== inside.origin.z) { // someone moved the building while you were in it
      me.x += o.x - inside.origin.x; me.z += o.z - inside.origin.z;
      inside.origin = o; roomDirty = true;
    }
    if (roomDirty) { roomDirty = false; showRoom(); }
  }

  // ---------- Decorating (furniture goes right in front of you) ----------
  // Where you are in room squares (0,0 = back-left corner).
  const roomPos = () => ({ x: me.x - inside.origin.x + ROOM.w / 2, z: me.z - inside.origin.z + ROOM.d / 2 });
  W.inside = () => inside && { id: inside.id, item: town.items.get(inside.id), theme: inside.room?.theme };
  W.spotInFront = t => {
    if (!inside) return null;
    const item = town.items.get(inside.id), added = town.interiors.get(inside.id) || [];
    const [fx, fz] = facing(), p = roomPos();
    // turn it to face you
    let r = 0, best = -9;
    for (let k = 0; k < 4; k++) { const [nx, nz] = frontDir(k), dot = -(nx * fx + nz * fz); if (dot > best) { best = dot; r = k; } }
    const [fw, fd] = furnFootprint({ t, r });
    const notOnMe = f => !(p.x > f.x - 0.2 && p.x < f.x + fw + 0.2 && p.z > f.z - 0.2 && p.z < f.z + fd + 0.2);
    const want = { x: p.x + fx * (0.6 + Math.max(fw, fd) / 2), z: p.z + fz * (0.6 + Math.max(fw, fd) / 2) };
    const spots = [];
    for (let x = 0; x <= ROOM.w - fw; x++) for (let z = 0; z <= ROOM.d - fd; z++) {
      const dist = (x + fw / 2 - want.x) ** 2 + (z + fd / 2 - want.z) ** 2;
      if (dist < 6.5) spots.push({ x, z, dist });
    }
    spots.sort((a, b) => a.dist - b.dist);
    for (const s of spots) { const f = { t, x: s.x, z: s.z, r }; if (notOnMe(f) && canPutFurniture(item, added, f)) return f; }
    return null;
  };
  // The furniture you added that's closest in front of you.
  W.nearFurniture = () => {
    if (!inside) return null;
    const [fx, fz] = facing(), p = roomPos(), q = { x: p.x + fx * 0.7, z: p.z + fz * 0.7 };
    let best = null, bd = 1.5 * 1.5;
    for (const f of town.interiors.get(inside.id) || []) {
      const c = furnCenter(f), d = (c.x + ROOM.w / 2 - q.x) ** 2 + (c.z + ROOM.d / 2 - q.z) ** 2;
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  };
  // A yellow ring under the furniture you're about to change.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 24), new THREE.MeshBasicMaterial({ color: '#ffd43b', transparent: true, opacity: 0.8, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
  W.markFurniture = f => {
    ring.visible = Boolean(f && inside);
    if (!ring.visible) return;
    const c = furnCenter(f), [fw, fd] = furnFootprint(f);
    ring.position.set(inside.origin.x + c.x, 0.03, inside.origin.z + c.z);
    ring.scale.set(Math.max(fw, fd), Math.max(fw, fd), 1);
  };

  // ---------- Start and stop ----------
  W.start = (x, z, yaw) => {
    inside = null;
    buildColliders();
    me = createPlayer(colliders, { x, z });
    W.outside = { x, z };
    me.heading = yaw + Math.PI;
    if (!mine) mine = makeCharacter(scene, look);
    mine.holder.visible = true;
    cam.yaw = yaw + Math.PI; cam.pitch = 0.3; cam.shown = cam.dist;
    controls.takeLook(); controls.takeZoom(); controls.takeJump();
    controls.enabled = true;
    W.active = true;
    document.body.classList.add('walking');
    onChange?.(true);
  };
  W.stop = () => {
    if (inside) leave();
    ring.visible = false;
    controls.release();
    controls.enabled = false;
    W.active = false;
    if (mine) mine.holder.visible = false;
    document.body.classList.remove('walking');
    room.send('walk-stop', {});
    onChange?.(false);
  };

  // ---------- Every frame ----------
  let lastSent = 0, lastKey = '', lastLook = 0, time = 0;
  const target = new THREE.Vector3(), dir = new THREE.Vector3();
  W.update = dt => {
    time += dt;
    updateOthers(dt);
    if (!W.active) return;
    if (inside) keepRoomRight();
    if (dirty) buildColliders();
    controls.update();
    me.update(dt, controls.move, controls.takeJump(), cam.yaw);
    checkDoors();
    const l = controls.takeLook();
    cam.yaw -= l.dx;
    cam.pitch = Math.max(-0.2, Math.min(1.2, cam.pitch + l.dy));
    cam.dist = Math.max(1.2, Math.min(6, cam.dist + controls.takeZoom() * 0.3));
    mine.holder.position.set(me.x, me.y, me.z);
    mine.holder.rotation.y = me.heading;
    mine.av.update(dt, me.speed01, !me.onGround);
    // camera above and behind; it moves closer instead of going through walls
    target.set(me.x, me.y + 0.75, me.z);
    dir.set(-Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch));
    const want = Math.max(0.5, rayHit(target, dir, cam.dist) - 0.15);
    cam.shown = want < cam.shown ? want : cam.shown + (want - cam.shown) * Math.min(1, dt * 4);
    camera.position.copy(target).addScaledVector(dir, cam.shown);
    camera.lookAt(target);
    // tell friends where I am
    const key = `${me.x.toFixed(2)},${me.y.toFixed(2)},${me.z.toFixed(2)},${me.heading.toFixed(2)}`;
    if ((key !== lastKey && time - lastSent > 0.12) || time - lastSent > 1) {
      const msg = { x: +me.x.toFixed(2), y: +me.y.toFixed(2), z: +me.z.toFixed(2), h: +me.heading.toFixed(2), s: +me.speed01.toFixed(1), a: !me.onGround };
      if (time - lastLook > 3) { msg.look = look; lastLook = time; }
      room.send('walk', msg);
      lastSent = time; lastKey = key;
    }
  };
  // How far a ray goes before hitting something tall (so the camera stays out of walls).
  function rayHit(o, d, far) {
    let best = far;
    for (const c of colliders) {
      if (c.y1 < 0.6 || c.y1 > 40) continue;
      let t0 = 0, t1 = best, ok = true;
      for (const [oo, dd, lo, hi] of [[o.x, d.x, c.x0, c.x1], [o.y, d.y, c.y0, c.y1], [o.z, d.z, c.z0, c.z1]]) {
        if (Math.abs(dd) < 1e-6) { if (oo < lo || oo > hi) { ok = false; break; } continue; }
        let a = (lo - oo) / dd, b = (hi - oo) / dd;
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
        if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 > 0.05) best = Math.min(best, t0);
    }
    return best;
  }

  // ---------- Friends who are walking ----------
  const others = new Map(); // id -> { char, cur, target, look }
  room.on('walk', (d, from) => {
    const p = room.player(from);
    if (!p || !d) return;
    let o = others.get(from);
    const t = { x: +d.x || 0, y: +d.y || 0, z: +d.z || 0, h: +d.h || 0 };
    if (!o) { o = { cur: { ...t }, look: null, char: null }; others.set(from, o); }
    if (d.look && !o.char) { o.char = makeCharacter(scene, cleanLook(d.look), p.name, p.color); }
    if (!o.char) { o.char = makeCharacter(scene, defaultLook('girl'), p.name, p.color); }
    o.target = t; o.s = +d.s || 0; o.a = Boolean(d.a);
  });
  const drop = id => { const o = others.get(id); if (o?.char) scene.remove(o.char.holder); others.delete(id); };
  room.on('walk-stop', (d, from) => drop(from));
  room.onPlayers(players => { for (const id of others.keys()) if (!players.some(p => p.id === id)) drop(id); });
  function updateOthers(dt) {
    for (const o of others.values()) {
      if (!o.char || !o.target) continue;
      const k = Math.min(1, dt * 10);
      for (const a of ['x', 'y', 'z']) o.cur[a] += (o.target[a] - o.cur[a]) * k;
      let dh = o.target.h - o.cur.h;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      o.cur.h += dh * k;
      o.char.holder.position.set(o.cur.x, o.cur.y, o.cur.z);
      o.char.holder.rotation.y = o.cur.h;
      o.char.av.update(dt, o.s, o.a);
    }
  }

  W.controls = controls;
  W.setYaw = y => { cam.yaw = y; };
  W.me = () => me;
  return W;
}
