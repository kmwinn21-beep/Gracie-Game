// The town: what's on the ground and what's built where.
//
// Every change is an "op" (operation), like { type: 'place', item } or { type: 'remove', id }.
// When playing together, the host checks each op, numbers it and sends it to everyone,
// so all the towns stay exactly the same.

import { ITEMS, MAX_STACK } from './catalog.js';
import { hasInside, canPutFurniture, cleanFurniture, MAX_FURNITURE } from './interior.js';

export const N = 40;           // the town is N x N squares
export const MAX_ITEMS = 2500;

export function footprint(item) {
  const def = ITEMS[item.t];
  return item.r % 2 ? [def.d, def.w] : [def.w, def.d];
}

export class Town {
  constructor() {
    this.listeners = {};
    this.reset(emptyTown());
  }
  on(type, fn) { (this.listeners[type] ||= []).push(fn); }
  emit(type, ...args) { for (const fn of this.listeners[type] || []) fn(...args); }

  reset(data) {
    this.name = cleanName(data.name);
    this.owner = String(data.owner || '');
    this.ground = new Uint8Array(N * N);
    const g = String(data.ground || '');
    for (let k = 0; k < N * N; k++) this.ground[k] = Math.min(6, Number(g[k]) || 0);
    this.items = new Map();
    this.occ = new Array(N * N).fill(null);  // which object is on each square
    this.stacks = new Map();                 // square -> [block ids, bottom first]
    this.interiors = new Map();              // building id -> furniture you added inside
    this.emit('reset');
    for (const it of (data.items || []).slice(0, MAX_ITEMS)) this.apply({ type: 'place', item: it }, true);
    if (data.interiors && typeof data.interiors === 'object') {
      for (const [b, list] of Object.entries(data.interiors)) {
        if (!Array.isArray(list)) continue;
        for (const f of list.slice(0, MAX_FURNITURE)) this.apply({ type: 'furn', b, add: f }, true);
      }
    }
  }

  toJSON() {
    return { v: 1, name: this.name, owner: this.owner, ground: Array.from(this.ground).join(''), items: [...this.items.values()],
      interiors: Object.fromEntries([...this.interiors].filter(([, l]) => l.length)) };
  }

  tilesOf(item) {
    const [fw, fd] = footprint(item), out = [];
    for (let i = item.x; i < item.x + fw; i++) for (let j = item.z; j < item.z + fd; j++) out.push(j * N + i);
    return out;
  }
  inBounds(item) {
    const [fw, fd] = footprint(item);
    return item.x >= 0 && item.z >= 0 && item.x + fw <= N && item.z + fd <= N;
  }
  canPlace(item, ignoreId = null) {
    const def = ITEMS[item.t];
    if (!def || def.kind === 'ground' || !this.inBounds(item)) return false;
    for (const k of this.tilesOf(item)) {
      if (this.occ[k] && this.occ[k] !== ignoreId) return false;
      const stack = (this.stacks.get(k) || []).filter(id => id !== ignoreId);
      if (def.kind === 'block' ? stack.length >= MAX_STACK : stack.length) return false;
    }
    return true;
  }
  // The item (top block first) on a square.
  topAt(k) {
    const stack = this.stacks.get(k);
    if (stack?.length) return this.items.get(stack[stack.length - 1]);
    return this.occ[k] ? this.items.get(this.occ[k]) : null;
  }

  // Do one op. Returns false if it isn't allowed.
  apply(op, quiet = false) {
    if (!op || typeof op !== 'object') return false;
    if (op.type === 'place') {
      const item = cleanItem(op.item);
      if (!item || this.items.has(item.id) || this.items.size >= MAX_ITEMS || !this.canPlace(item)) return false;
      this.add(item);
      if (!quiet) this.emit('change');
      return true;
    }
    if (op.type === 'remove') {
      const item = this.items.get(op.id);
      if (!item) return false;
      this.take(item);
      this.emit('remove', item);
      if (this.interiors.delete(item.id)) this.emit('interior', item.id);
      this.emit('change');
      return true;
    }
    if (op.type === 'move') {
      const item = this.items.get(op.id);
      if (!item) return false;
      const moved = { ...item, x: op.x | 0, z: op.z | 0, r: ((op.r | 0) % 4 + 4) % 4 };
      if (op.c != null) moved.c = Math.abs(op.c | 0) % 12;
      if (!this.canPlace(moved, item.id)) return false;
      if (moved.x === item.x && moved.z === item.z) { // just turned or recolored: stay put (even in the middle of a stack)
        this.emit('remove', item);
        item.r = moved.r; item.c = moved.c;
        this.emit('add', item);
        this.emit('change');
        return true;
      }
      this.take(item);
      this.emit('remove', item);
      this.add(moved);
      this.emit('change');
      return true;
    }
    if (op.type === 'ground') {
      const changed = [];
      for (const [k, code] of (op.cells || []).slice(0, 400)) {
        if (!(k >= 0 && k < N * N) || !(code >= 0 && code <= 6)) continue;
        if (this.ground[k] !== code) { this.ground[k] = code; changed.push(k); }
      }
      if (!changed.length) return false;
      this.emit('ground', changed);
      this.emit('change');
      return true;
    }
    if (op.type === 'furn') { // furniture inside a building: { b, add } or { b, remove } or { b, turn, r }
      const building = this.items.get(op.b);
      if (!hasInside(building)) return false;
      const list = this.interiors.get(building.id) || [];
      if (op.add) {
        const f = cleanFurniture(op.add);
        if (!f || list.length >= MAX_FURNITURE || list.some(o => o.id === f.id) || !canPutFurniture(building, list, f)) return false;
        list.push(f);
      } else if (op.remove) {
        const k = list.findIndex(o => o.id === op.remove);
        if (k < 0) return false;
        list.splice(k, 1);
      } else if (op.turn) {
        const f = list.find(o => o.id === op.turn);
        if (!f) return false;
        const next = { ...f, r: ((op.r | 0) % 4 + 4) % 4 };
        if (!canPutFurniture(building, list, next, f.id)) return false;
        f.r = next.r;
      } else return false;
      this.interiors.set(building.id, list);
      this.emit('interior', building.id);
      if (!quiet) this.emit('change');
      return true;
    }
    if (op.type === 'name') { this.name = cleanName(op.name); this.emit('name'); this.emit('change'); return true; }
    return false;
  }

  add(item) {
    const def = ITEMS[item.t];
    this.items.set(item.id, item);
    if (def.kind === 'block') {
      const k = item.z * N + item.x;
      const stack = this.stacks.get(k) || [];
      item.y = stack.length;
      stack.push(item.id);
      this.stacks.set(k, stack);
    } else {
      item.y = 0;
      for (const k of this.tilesOf(item)) this.occ[k] = item.id;
    }
    this.emit('add', item);
  }
  take(item) {
    this.items.delete(item.id);
    if (ITEMS[item.t].kind === 'block') {
      const k = item.z * N + item.x;
      const stack = (this.stacks.get(k) || []).filter(id => id !== item.id);
      this.stacks.set(k, stack);
      stack.forEach((id, y) => { // blocks above fall down
        const b = this.items.get(id);
        if (b.y !== y) { b.y = y; this.emit('update', b); }
      });
    } else for (const k of this.tilesOf(item)) if (this.occ[k] === item.id) this.occ[k] = null;
  }
}

// ---------- Checking things other people send ----------
export function cleanItem(it) {
  if (!it || typeof it !== 'object' || !ITEMS[it.t] || ITEMS[it.t].kind === 'ground') return null;
  const id = String(it.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 12);
  if (!id) return null;
  return { id, t: it.t, x: it.x | 0, z: it.z | 0, r: ((it.r | 0) % 4 + 4) % 4, c: Math.abs(it.c | 0) % 12 };
}
export function cleanName(name) {
  return String(name || '').replace(/[^\p{L}\p{N} '!&-]/gu, '').trim().slice(0, 24) || 'Snowy Town';
}
export const newId = () => Math.random().toString(36).slice(2, 10);

// ---------- New towns ----------
export function emptyTown(owner = '', name = 'Snowy Town') {
  return { v: 1, name, owner, ground: '0'.repeat(N * N), items: [] };
}

// A little town to start with, so there's something to see right away.
export function starterTown(owner) {
  const g = new Array(N * N).fill(0);
  const set = (x, z, code) => { if (x >= 0 && z >= 0 && x < N && z < N) g[z * N + x] = code; };
  for (let k = 4; k < 36; k++) { set(k, 20, 1); set(20, k, 1); }          // main roads
  for (let k = 22; k < 34; k++) set(k, 27, 2);                          // dirt road
  for (let x = 8; x < 14; x++) for (let z = 26; z < 31; z++) if ((x - 10.5) ** 2 / 9 + (z - 28) ** 2 / 6 < 1) set(x, z, 5); // ice rink
  for (let x = 25; x < 33; x++) for (let z = 8; z < 15; z++) if ((x - 29) ** 2 / 14 + (z - 11.5) ** 2 / 9 < 1) set(x, z, 4); // lake
  for (let k = 14; k < 20; k++) set(k, 17, 3);
  let n = 0;
  const items = [];
  const put = (t, x, z, r = 0) => items.push({ id: 's' + (n++), t, x, z, r, c: 0 });
  put('cottage', 13, 16); put('bighouse', 21, 16); put('bakery', 13, 21, 2); put('toyshop', 21, 21, 2);
  put('bigtree', 16, 23); put('gingerbread', 6, 16); put('cabin', 26, 22, 2);
  put('squishyshop', 6, 21, 2); put('cafe', 24, 16);
  for (const [x, z] of [[12, 19], [24, 19], [19, 13], [19, 25], [12, 22], [24, 22]]) put('streetlight', x, z);
  for (const [x, z] of [[3, 5], [5, 3], [8, 6], [34, 33], [33, 30], [36, 34], [3, 34], [6, 35], [35, 4], [33, 2], [10, 9], [27, 31]]) put('pine', x, z);
  put('snowman', 15, 29); put('penguin', 12, 28); put('reindeer', 27, 17); put('dog', 17, 21); put('bunny', 28, 26);
  put('polarbear', 31, 15); put('presents', 18, 26); put('bench', 13, 31);
  for (let x = 9; x < 14; x++) put('lights', x, 25);
  return { v: 1, name: 'Snowy Town', owner, ground: g.join(''), items };
}
