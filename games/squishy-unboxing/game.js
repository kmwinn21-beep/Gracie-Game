// Squishy Unboxing: a game idea by Gracie!
// Take turns opening Needoh boxes and dumpling baskets.
// Whoever opens the GLITTERY NEEDOH or the GOLDEN SQUISHY wins,
// and gets 5 different squishies for their Squishy Search backpack!
//
// How playing together works: the host keeps the game "state"
// (what's in each box, whose turn it is) and sends it to everyone.
// Players send "open" to the host when they tap a box on their turn.

import { showLobby } from '../../shared/lobby.js';
import { setLeaveNote } from '../../shared/arcade.js';
setLeaveNote('This round will end. Any squishies you already won are safe in your Squishy Search backpack.');
import { SQUISHIES, drawSquishy } from '../../shared/squishies.js';
import { squishSound, crunchSound, foundSound, winSound, goldenSound, setSound, soundOn } from '../../shared/sounds.js';

const room = await showLobby({ game: 'squishy-unboxing', title: '🎁 Squishy Unboxing' });

const $ = id => document.getElementById(id);
const BOXES = 20;          // how many boxes and baskets
const TURN_SECONDS = 20;   // with friends, your turn is skipped if you wait too long
const WINNERS = ['glitter', 'golden'];
// What can be inside each kind of package.
const INSIDE = {
  needoh: ['needoh', 'needoh', 'needoh', 'kitty', 'penguin', 'bunny'],
  dumpling: ['dumpling', 'dumpling', 'dumpling', 'strawberry', 'gingerbread', 'bunny'],
};
const PRIZE_KINDS = ['needoh', 'dumpling', 'kitty', 'penguin', 'strawberry', 'gingerbread', 'bunny'];

let state = null;
let turnEndsHere = 0; // when the current turn ends, in this device's clock

// ---------- Host: making the game ----------
const pick = list => list[Math.floor(Math.random() * list.length)];
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function newGame() {
  const types = shuffle(Array.from({ length: BOXES }, (_, i) => (i % 2 ? 'dumpling' : 'needoh')));
  const boxes = types.map(type => ({ type, kind: pick(INSIDE[type]), color: Math.floor(Math.random() * 12), opened: false, by: null }));
  // Hide the glittery Needoh in a Needoh box, and the golden squishy anywhere else.
  const needohBoxes = boxes.map((b, i) => (b.type === 'needoh' ? i : -1)).filter(i => i >= 0);
  const g = pick(needohBoxes);
  boxes[g].kind = 'glitter';
  boxes[pick(boxes.map((_, i) => i).filter(i => i !== g))].kind = 'golden';
  setState({
    game: Date.now(),
    boxes,
    turn: room.players[0].id,
    turnEnds: Date.now() + TURN_SECONDS * 1000,
    phase: 'play',     // 'play' | 'won'
    winner: null,
    prize: [],
  });
}

function update(change) {
  const next = structuredClone(state);
  change(next);
  setState(next);
}

function nextPlayer(id) {
  const ids = room.players.map(p => p.id);
  const k = ids.indexOf(id);
  return ids[(k + 1) % ids.length] ?? ids[0];
}

function open(i, by) {
  const box = state?.boxes[i];
  if (!box || box.opened || state.phase !== 'play' || by !== state.turn) return;
  update(s => {
    const b = s.boxes[i];
    b.opened = true; b.by = by;
    if (WINNERS.includes(b.kind)) {
      s.phase = 'won';
      s.winner = by;
      // The prize: 5 DIFFERENT squishies.
      s.prize = shuffle(PRIZE_KINDS).slice(0, 5).map(kind => ({ kind, color: Math.floor(Math.random() * 12) }));
    } else {
      s.turn = nextPlayer(by);
      s.turnEnds = Date.now() + TURN_SECONDS * 1000;
    }
  });
}

function setState(s) {
  const old = state;
  state = s;
  if (room.isHost()) send();
  render(old);
}
// sentAt lets other devices work out the turn timer, even if their clocks are different.
const send = () => room.send('state', { ...state, sentAt: Date.now() });
setInterval(() => { if (room.isHost() && state) send(); }, 1500);

// Skip a turn if someone waits too long (only when playing with friends).
setInterval(() => {
  if (!room.isHost() || !state || state.phase !== 'play' || room.players.length < 2) return;
  if (Date.now() > state.turnEnds) {
    const slow = room.player(state.turn)?.name;
    update(s => { s.turn = nextPlayer(s.turn); s.turnEnds = Date.now() + TURN_SECONDS * 1000; });
    if (slow) { room.send('skipped', { name: slow }); toast(`⏰ Too slow, ${slow}! Next turn.`); }
  }
}, 500);

// ---------- Messages ----------
room.on('state', s => {
  if (room.isHost() || !s?.boxes) return;
  turnEndsHere = Date.now() + (s.turnEnds - s.sentAt);
  delete s.sentAt;
  const old = state; state = s; render(old);
});
room.on('open', (d, from) => { if (room.isHost()) open(Number(d?.i), from); });
room.on('again', () => { if (room.isHost()) newGame(); });
room.on('skipped', d => toast(`⏰ Too slow, ${d?.name || 'friend'}! Next turn.`));

// ---------- Pictures of the packages ----------
const needohBox = `<svg viewBox="0 0 100 100" class="pkg" aria-hidden="true">
  <rect x="14" y="24" width="72" height="70" rx="10" fill="#ff8fc8" stroke="#d6336c" stroke-width="3"/>
  <circle cx="50" cy="62" r="21" fill="#fff" opacity="0.85"/>
  <text x="50" y="73" font-size="30" text-anchor="middle" fill="#d6336c" font-weight="bold">?</text>
  <g class="lid"><rect x="10" y="12" width="80" height="18" rx="7" fill="#f06595" stroke="#d6336c" stroke-width="3"/>
  <text x="50" y="26" font-size="11" text-anchor="middle" fill="#fff" font-weight="bold">NEEDOH</text></g>
</svg>`;
const dumplingBasket = `<svg viewBox="0 0 100 100" class="pkg" aria-hidden="true">
  <ellipse cx="50" cy="84" rx="42" ry="10" fill="#a0612b"/>
  <rect x="8" y="56" width="84" height="28" fill="#d9a35b"/>
  <path d="M8 64 H92 M8 72 H92 M8 80 H92" stroke="#b5803f" stroke-width="2"/>
  <ellipse cx="50" cy="56" rx="42" ry="10" fill="#c08a4a"/>
  <g class="lid"><path d="M8 54 Q50 8 92 54 Z" fill="#e8bd7a" stroke="#b5803f" stroke-width="2"/>
  <path d="M20 44 Q50 30 80 44 M14 50 Q50 38 86 50" stroke="#c99a55" stroke-width="2" fill="none"/>
  <circle cx="50" cy="22" r="5" fill="#a0612b"/>
  <text x="50" y="46" font-size="20" text-anchor="middle" fill="#7a4a1e" font-weight="bold">?</text></g>
</svg>`;

// ---------- Drawing ----------
let drawnGame = null;
function render(old) {
  if (!state) return;
  if (drawnGame !== state.game) { drawnGame = state.game; drawBoxes(); old = null; }
  updateBoxes(old);
  renderTop();
  renderOverlay(old);
}

function drawBoxes() {
  $('boxes').innerHTML = state.boxes.map((b, i) => `
    <button class="box ${b.type}" data-i="${i}" aria-label="Open the ${b.type === 'needoh' ? 'Needoh box' : 'dumpling basket'}">
      ${b.type === 'needoh' ? needohBox : dumplingBasket}<div class="inside"></div>
    </button>`).join('');
  $('boxes').querySelectorAll('.box').forEach(btn => btn.addEventListener('pointerdown', onTap));
}

function onTap(e) {
  e.preventDefault();
  const btn = e.currentTarget, i = Number(btn.dataset.i);
  if (!state || state.phase !== 'play' || state.boxes[i].opened) return;
  if (state.turn !== room.me.id) {
    btn.classList.remove('nope'); void btn.offsetWidth; btn.classList.add('nope');
    toast(`Wait for your turn! It's ${room.player(state.turn)?.name || 'someone'}'s turn.`, 'small');
    return;
  }
  btn.classList.add('shake');
  if (room.isHost()) open(i, room.me.id); else room.send('open', { i });
}

function updateBoxes(old) {
  document.querySelectorAll('.box').forEach(btn => {
    const i = Number(btn.dataset.i), b = state.boxes[i];
    btn.classList.toggle('my-turn', state.phase === 'play' && state.turn === room.me.id && !b.opened);
    if (!b.opened || btn.classList.contains('opened')) return;
    const justNow = old && !old.boxes[i].opened;
    const p = room.player(b.by);
    btn.classList.add('opened'); btn.classList.remove('shake');
    if (!justNow) btn.classList.add('already');
    if (WINNERS.includes(b.kind)) btn.classList.add('winner');
    btn.querySelector('.inside').innerHTML = drawSquishy(b.kind, b.color) +
      (p ? `<span class="tag" style="background:${p.color}">${esc(p.name)}</span>` : '');
    if (justNow) {
      const who = b.by === room.me.id ? 'You' : p?.name || 'Someone';
      const what = SQUISHIES[b.kind]?.a || 'a squishy';
      if (b.kind === 'glitter') { setTimeout(crunchSound, 350); sparkles(btn); }
      else if (b.kind === 'golden') { setTimeout(goldenSound, 350); sparkles(btn); }
      else { setTimeout(squishSound, 350); setTimeout(foundSound, 500); toast(`${who} opened ${what}!`, 'small'); }
    }
  });
}

function renderTop() {
  if (!state) return;
  $('goal').innerHTML = `Open the boxes! Find the <span class="mini">${drawSquishy('glitter', 1)}</span><b>Glittery Needoh</b>
    or the <span class="mini">${drawSquishy('golden')}</span><b>Golden Squishy</b> to win! 🏆`;
  const turnP = room.player(state.turn);
  $('turn').innerHTML = state.phase !== 'play' ? ''
    : state.turn === room.me.id ? '👉 <b>Your turn!</b> Tap a box or basket to open it!'
    : `⏳ <span class="dot" style="background:${turnP?.color}"></span> <b>${esc(turnP?.name || '…')}</b> is opening a box…`;
  $('turn').classList.toggle('mine', state.phase === 'play' && state.turn === room.me.id);
  const counts = {};
  for (const b of state.boxes) if (b.opened) counts[b.by] = (counts[b.by] || 0) + 1;
  $('scores').innerHTML = room.players.map(p => `<span class="score ${p.id === state.turn && state.phase === 'play' ? 'now' : ''}">
    <span class="dot" style="background:${p.color}"></span>${esc(p.name)} 🎁 ${counts[p.id] || 0}</span>`).join('');
}

// The turn timer bar.
setInterval(() => {
  const bar = $('timer');
  const show = state?.phase === 'play' && room.players.length > 1;
  bar.hidden = !show;
  if (!show) return;
  const ends = room.isHost() ? state.turnEnds : turnEndsHere;
  const left = Math.max(0, ends - Date.now()) / (TURN_SECONDS * 1000);
  bar.firstElementChild.style.width = (left * 100).toFixed(1) + '%';
  bar.classList.toggle('hurry', left < 0.3);
}, 200);

function renderOverlay(old) {
  const ov = $('overlay');
  if (state.phase !== 'won') { ov.hidden = true; ov.innerHTML = ''; return; }
  if (old && old.phase === 'won' && old.game === state.game) return;
  const winner = room.player(state.winner);
  const iWon = state.winner === room.me.id;
  const box = state.boxes.find(b => b.opened && WINNERS.includes(b.kind));
  if (iWon) givePrize();
  const show = () => {
    ov.hidden = false;
    ov.innerHTML = `
      <div class="card">
        <h2>${iWon ? '🏆 YOU WIN! 🏆' : `🏆 ${esc(winner?.name || 'Someone')} wins! 🏆`}</h2>
        <div class="big-squishy">${drawSquishy(box.kind, box.color)}</div>
        <p>${iWon ? 'You' : esc(winner?.name || 'They')} opened ${SQUISHIES[box.kind].a}!</p>
        <h3>🎁 Prize: 5 different squishies!</h3>
        <div class="prize">${state.prize.map(p => `<div>${drawSquishy(p.kind, p.color)}<small>${SQUISHIES[p.kind].name}</small></div>`).join('')}</div>
        ${iWon ? '<p class="small">They\'re in your <b>Squishy Search</b> backpack now! 🎒</p>' : ''}
        ${room.isHost() ? '<button id="again" class="big">Play again! 🔁</button>' : '<p>The host can start a new game.</p>'}
        <a href="../../" class="back">← Back to the arcade</a>
      </div>`;
    const again = $('again');
    if (again) again.onclick = () => newGame();
  };
  if (old) { setTimeout(() => { winSound(); confetti(); show(); }, 1300); } else show();
}

// ---------- The prize goes into your Squishy Search collection ----------
// (Same save as Squishy Search. ?profile=name keeps a separate one, just like there.)
function givePrize() {
  const profile = (new URLSearchParams(location.search).get('profile') || '').replace(/[^a-z0-9]/gi, '').slice(0, 20);
  const key = 'squishy-search-save-v1' + (profile ? '-' + profile : '');
  const claimed = 'unboxing-prize-' + state.game;
  if (localStorage.getItem(claimed)) return; // already got this prize
  let save;
  try { save = JSON.parse(localStorage.getItem(key)) || {}; } catch { save = {}; }
  save.items = Array.isArray(save.items) ? save.items : [];
  for (const p of state.prize) save.items.push({ id: crypto.randomUUID().slice(0, 12), kind: p.kind, color: p.color });
  localStorage.setItem(key, JSON.stringify(save));
  localStorage.setItem(claimed, '1');
}

// ---------- Little effects ----------
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
function toast(text, kind = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = text;
  $('toasts').appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
function sparkles(btn) {
  for (let k = 0; k < 12; k++) {
    const sp = document.createElement('span');
    sp.className = 'burst';
    sp.textContent = k % 2 ? '✨' : '🌟';
    const a = (k / 12) * Math.PI * 2;
    sp.style.setProperty('--dx', Math.cos(a) * 70 + 'px');
    sp.style.setProperty('--dy', Math.sin(a) * 70 + 'px');
    btn.appendChild(sp);
    setTimeout(() => sp.remove(), 1200);
  }
}
function confetti() {
  const bits = ['🎉', '⭐', '✨', '🎁', '💖', '🌟'];
  for (let k = 0; k < 40; k++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.textContent = bits[k % bits.length];
    c.style.left = Math.random() * 100 + 'vw';
    c.style.animationDuration = 2 + Math.random() * 2 + 's';
    c.style.animationDelay = Math.random() * 1.5 + 's';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 6000);
  }
}

$('sound').textContent = soundOn() ? '🔊 Sound on' : '🔇 Sound off';
$('sound').onclick = () => { setSound(!soundOn()); $('sound').textContent = soundOn() ? '🔊 Sound on' : '🔇 Sound off'; };

// ---------- Start! (the host makes the first game) ----------
room.onPlayers(() => {
  if (room.isHost()) {
    if (!state) newGame();
    else if (state.phase === 'play' && !room.player(state.turn)) { // whoever's turn it was left
      update(s => { s.turn = room.players[0].id; s.turnEnds = Date.now() + TURN_SECONDS * 1000; });
    }
  }
  if (state) renderTop();
});

// For testing: lets an automated test peek at the game.
window.__game = { state: () => state, room };
