// Your saved stuff (squishies, outfits, character) + the Collection and Trade screens.
//
// Right now everything is saved on this device (localStorage).
// To save online instead, only load() and persist() need to change.

import { SQUISHIES } from '../../shared/squishies.js';
import { squishSound, crunchSound, butterSound, tradeSound } from '../../shared/sounds.js';
import { RARES, drawItem, kindName, isRare } from './items.js';
import { HIDDEN_PIECES } from './outfits.js';

// Add ?profile=name to the address to keep a separate save (e.g. siblings sharing a computer).
const profile = (new URLSearchParams(location.search).get('profile') || '').replace(/[^a-z0-9]/gi, '').slice(0, 20);
const KEY = 'squishy-search-save-v1' + (profile ? '-' + profile : '');

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY)) || {};
    return { look: d.look || null, items: Array.isArray(d.items) ? d.items : [], outfits: Array.isArray(d.outfits) ? d.outfits : [] };
  } catch { return { look: null, items: [], outfits: [] }; }
}
export const save = load();
export function persist() { localStorage.setItem(KEY, JSON.stringify(save)); }

export const ALL_KINDS = [...new Set([...Object.keys(SQUISHIES).filter(k => k !== 'golden'), ...Object.keys(RARES)])];
const kindOrder = k => (isRare(k) ? -10 : 0) + ALL_KINDS.indexOf(k);

export function newItem(kind, color) {
  return { id: crypto.randomUUID().slice(0, 12), kind, color: color | 0 };
}
export function addItem(item) { save.items.push(item); persist(); }
export const hasItems = ids => ids.every(id => save.items.some(i => i.id === id));
export function removeItems(ids) { save.items = save.items.filter(i => !ids.includes(i.id)); persist(); }

// Make sure items from other players are real squishies.
export function cleanItems(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 500).filter(i => i && typeof i.id === 'string' && i.id.length <= 40 && ALL_KINDS.includes(i.kind))
    .map(i => ({ id: i.id, kind: i.kind, color: Math.abs(i.color | 0) % 12 }));
}

export function squishItemSound(kind) {
  if (kind === 'glitter') crunchSound(); else if (kind === 'butter') butterSound(); else squishSound();
}

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const sorted = items => [...items].sort((a, b) => kindOrder(a.kind) - kindOrder(b.kind) || a.color - b.color);

function card(item, extra = '') {
  return `<button class="sq-card ${isRare(item.kind) ? 'rare' : ''} ${extra}" data-id="${esc(item.id)}" title="${esc(kindName(item.kind))}">
    ${drawItem(item.kind, item.color)}<span>${esc(kindName(item.kind))}</span></button>`;
}

// ---------- The panel that opens over the game ----------
const panel = () => document.getElementById('panel');
export function openPanel(html, onClose) {
  const p = panel();
  p.innerHTML = `<div class="panel-card">${html}<button class="close" aria-label="Close">✕</button></div>`;
  p.hidden = false;
  p.querySelector('.close').onclick = () => { closePanel(); onClose?.(); };
  return p;
}
export function closePanel() { panel().hidden = true; panel().innerHTML = ''; panel().dispatchEvent(new Event('closed')); }
export const panelOpen = () => !panel().hidden;

function squishOnClick(root, items) {
  root.querySelectorAll('.sq-card').forEach(btn => btn.addEventListener('click', () => {
    const item = items.find(i => i.id === btn.dataset.id);
    if (!item) return;
    btn.classList.remove('squish'); void btn.offsetWidth; btn.classList.add('squish');
    squishItemSound(item.kind);
  }));
}

export function showCollection() {
  const items = sorted(save.items);
  const counts = {};
  for (const i of items) counts[i.kind] = (counts[i.kind] || 0) + 1;
  const guide = ALL_KINDS.map(k => `<div class="guide-kind ${counts[k] ? '' : 'missing'} ${isRare(k) ? 'rare' : ''}">
      ${drawItem(k, 0)}<b>${counts[k] || 0}</b><small>${esc(kindName(k))}</small></div>`).join('');
  const outfitsFound = HIDDEN_PIECES.filter(p => save.outfits.includes(p.id)).length;
  const p = openPanel(`
    <h2>🎒 My Squishy Collection</h2>
    <p>${items.length} squishies · ${items.filter(i => isRare(i.kind)).length} rare · ${outfitsFound} of ${HIDDEN_PIECES.length} outfits found</p>
    <div class="guide">${guide}</div>
    ${items.length ? `<p class="tip">Tap a squishy to squish it!</p><div class="sq-grid">${items.map(i => card(i)).join('')}</div>`
      : '<p class="tip">No squishies yet. Go search the house! Press <b>E</b> (or tap <b>Search</b>) next to presents, jars, toy boxes…</p>'}
  `);
  squishOnClick(p, items);
}

// ---------- Trading ----------
// Messages (only for players in the same room):
//   trade-peek  -> "what squishies do you have?"
//   trade-list  <- "here they are"
//   trade-offer -> "I'll give you these for those"
//   trade-yes / trade-no / trade-cancel
export function setupTrading(room, toast) {
  let pending = null;   // an offer I sent, waiting for an answer
  let incoming = null;  // an offer someone sent me
  let peekWaiting = null;

  room.on('trade-peek', (d, from) => { if (d?.to === room.me.id) room.send('trade-list', { to: from, items: save.items }); });
  room.on('trade-list', (d, from) => { if (d?.to === room.me.id && peekWaiting === from) { peekWaiting = null; offerScreen(from, cleanItems(d.items)); } });

  room.on('trade-offer', (d, from) => {
    if (d?.to !== room.me.id) return;
    if (incoming || pending) return room.send('trade-no', { to: from, id: d.id, why: 'busy' });
    incoming = { from, id: String(d.id), give: cleanItems(d.give), get: cleanItems(d.get) };
    showIncoming();
  });
  room.on('trade-cancel', (d, from) => {
    if (d?.to === room.me.id && incoming?.from === from && incoming.id === d.id) { incoming = null; hideIncoming(); toast(`${name(from)} changed their mind about the trade.`); }
  });
  room.on('trade-yes', (d, from) => {
    if (d?.to !== room.me.id || !pending || pending.to !== from || pending.id !== d.id) return;
    const got = cleanItems(d.items || pending.get);
    if (!hasItems(pending.give.map(i => i.id))) { pending = null; return; }
    removeItems(pending.give.map(i => i.id));
    got.forEach(i => save.items.push(i)); persist();
    pending = null;
    tradeSound();
    toast(`🤝 Trade done with ${name(from)}!`);
    if (panelOpen()) showCollection();
  });
  room.on('trade-no', (d, from) => {
    if (d?.to !== room.me.id || !pending || pending.to !== from) return;
    pending = null;
    toast(d.why === 'busy' ? `${name(from)} is busy trading. Try again in a moment!` : d.why === 'gone' ? 'Oops, those squishies were already traded.' : `${name(from)} said no thanks.`);
    if (panelOpen()) closePanel();
  });
  room.onPlayers(players => { // someone left in the middle of a trade
    if (pending && !players.some(p => p.id === pending.to)) { pending = null; if (panelOpen()) closePanel(); }
    if (incoming && !players.some(p => p.id === incoming.from)) { incoming = null; hideIncoming(); }
  });

  const name = id => room.player(id)?.name || 'Someone';

  function choosePlayer() {
    const others = room.players.filter(p => p.id !== room.me.id);
    const p = openPanel(`
      <h2>🤝 Trade Squishies</h2>
      ${others.length
        ? `<p>Who do you want to trade with?</p><div class="who">${others.map(o =>
            `<button class="big who-btn" data-id="${esc(o.id)}"><span class="dot" style="background:${o.color}"></span>${esc(o.name)}</button>`).join('')}</div>`
        : `<p>Nobody else is here yet! Tell a friend your room code: <b class="code">${esc(room.code)}</b></p>`}
    `);
    p.querySelectorAll('.who-btn').forEach(b => b.onclick = () => {
      peekWaiting = b.dataset.id;
      openPanel(`<h2>🤝 Trade</h2><p>Looking at ${esc(name(b.dataset.id))}'s squishies…</p>`, () => { peekWaiting = null; });
      room.send('trade-peek', { to: b.dataset.id });
    });
  }

  function offerScreen(otherId, theirs) {
    const mine = sorted(save.items);
    theirs = sorted(theirs);
    const give = new Set(), get = new Set();
    const p = openPanel(`
      <h2>🤝 Trade with ${esc(name(otherId))}</h2>
      <p class="tip">Pick squishies to give and squishies you'd like. Then send your offer!</p>
      <div class="trade-cols">
        <div><h3>You give</h3><div class="sq-grid small" id="t-give">${mine.map(i => card(i)).join('') || '<p>You have no squishies yet.</p>'}</div></div>
        <div><h3>You get</h3><div class="sq-grid small" id="t-get">${theirs.map(i => card(i)).join('') || '<p>They have no squishies yet.</p>'}</div></div>
      </div>
      <button class="big" id="t-send" disabled>Send offer</button>
    `);
    const update = () => { p.querySelector('#t-send').disabled = !give.size && !get.size; };
    p.querySelectorAll('#t-give .sq-card').forEach(b => b.onclick = () => { b.classList.toggle('picked'); give.has(b.dataset.id) ? give.delete(b.dataset.id) : give.add(b.dataset.id); update(); });
    p.querySelectorAll('#t-get .sq-card').forEach(b => b.onclick = () => { b.classList.toggle('picked'); get.has(b.dataset.id) ? get.delete(b.dataset.id) : get.add(b.dataset.id); update(); });
    p.querySelector('#t-send').onclick = () => {
      pending = { to: otherId, id: crypto.randomUUID().slice(0, 8), give: mine.filter(i => give.has(i.id)), get: theirs.filter(i => get.has(i.id)) };
      room.send('trade-offer', { to: otherId, id: pending.id, give: pending.give, get: pending.get });
      openPanel(`<h2>🤝 Offer sent!</h2><p>Waiting for ${esc(name(otherId))} to answer…</p><button class="big" id="t-cancel">Cancel offer</button>`, cancel);
      p.querySelector('#t-cancel').onclick = () => { cancel(); closePanel(); };
    };
  }
  function cancel() {
    if (!pending) return;
    room.send('trade-cancel', { to: pending.to, id: pending.id });
    pending = null;
  }

  const offerBox = () => document.getElementById('offer');
  function showIncoming() {
    const o = incoming, box = offerBox();
    const list = items => items.length ? `<div class="sq-grid small">${items.map(i => card(i)).join('')}</div>` : '<p>nothing</p>';
    box.innerHTML = `<div class="panel-card">
      <h2>🤝 ${esc(name(o.from))} wants to trade!</h2>
      <div class="trade-cols"><div><h3>You get</h3>${list(o.give)}</div><div><h3>You give</h3>${list(o.get)}</div></div>
      <div class="row"><button class="big" id="o-yes">Yes, trade!</button><button class="big no" id="o-no">No thanks</button></div>
    </div>`;
    box.hidden = false;
    box.querySelector('#o-yes').onclick = () => {
      if (!hasItems(o.get.map(i => i.id))) { room.send('trade-no', { to: o.from, id: o.id, why: 'gone' }); }
      else {
        removeItems(o.get.map(i => i.id));
        o.give.forEach(i => save.items.push(i)); persist();
        room.send('trade-yes', { to: o.from, id: o.id, items: o.get });
        tradeSound();
        toast(`🤝 Trade done with ${name(o.from)}!`);
        if (panelOpen()) showCollection();
      }
      incoming = null; hideIncoming();
    };
    box.querySelector('#o-no').onclick = () => { room.send('trade-no', { to: o.from, id: o.id }); incoming = null; hideIncoming(); };
  }
  function hideIncoming() { offerBox().hidden = true; offerBox().innerHTML = ''; }

  return { open: choosePlayer };
}
