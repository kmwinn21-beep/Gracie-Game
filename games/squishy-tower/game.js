// Squishy Christmas Tower: a game idea by Gracie!
// Climb a 5-floor Christmas tower with your family and friends.
// Tap things to find the Needohs, dumplings and other squishies hiding on each floor.
//
// How playing together works: the host keeps the "state" of the game
// (which floor, what's hiding where, who found what) and sends it to everyone.
// Other players send "search" messages to the host when they tap something.

import { showLobby } from '../../shared/lobby.js';
import { FLOORS } from './floors.js';
import { SQUISHIES, randomKind, drawSquishy, needohSVG } from './squishies.js';
import { squishSound, foundSound, clearedSound, winSound, setSound, soundOn } from './sounds.js';

const room = await showLobby({ game: 'squishy-tower', title: '🎄 Squishy Christmas Tower' });

const $ = id => document.getElementById(id);
let state = null;        // the shared game state (host decides it)
let shownFloor = -1;     // which floor is drawn on screen right now
let advanceTimer = null; // host only: timer to go up to the next floor

// ---------- Host: making and changing the game ----------

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function makeFloor(theme) {
  const hideIn = new Set(shuffle(theme.spots.map((_, i) => i)).slice(0, theme.hidden));
  return {
    spots: theme.spots.map((s, i) => ({
      hidden: hideIn.has(i) ? randomKind() : null,
      color: Math.floor(Math.random() * 12),
      searched: false,
      by: null,
    })),
  };
}

function newGame() {
  clearTimeout(advanceTimer); advanceTimer = null;
  setState({
    game: Date.now(),             // tells everyone this is a brand new game
    floor: 0,
    floors: FLOORS.map(makeFloor),
    scores: {},                   // playerId -> { needoh: 2, kitty: 1, ... }
    phase: 'play',                // 'play' | 'cleared' | 'won'
    hint: null,
    lastFind: Date.now(),
  });
}

// Host changes go through update(), which works on a copy so we can see what changed.
function update(change) {
  const next = structuredClone(state);
  change(next);
  setState(next);
}

function search(floor, i, by) {
  if (!state || state.phase !== 'play' || floor !== state.floor) return;
  if (!state.floors[floor].spots[i] || state.floors[floor].spots[i].searched) return;
  update(state => {
    const spot = state.floors[floor].spots[i];
    spot.searched = true;
    spot.by = by;
    if (spot.hidden) {
      const s = (state.scores[by] ||= {});
      s[spot.hidden] = (s[spot.hidden] || 0) + 1;
      state.lastFind = Date.now();
      if (state.hint === i) state.hint = null;
      const left = state.floors[floor].spots.filter(s => s.hidden && !s.searched).length;
      if (left === 0) { state.phase = 'cleared'; state.hint = null; }
    }
  });
  if (state.phase === 'cleared') scheduleAdvance();
}

function scheduleAdvance() {
  clearTimeout(advanceTimer);
  advanceTimer = setTimeout(() => {
    advanceTimer = null;
    if (!room.isHost() || state.phase !== 'cleared') return;
    update(state => {
      if (state.floor === FLOORS.length - 1) state.phase = 'won';
      else { state.floor++; state.phase = 'play'; state.lastFind = Date.now(); }
    });
  }, 3000);
}

// If nobody finds anything for a while, sparkle a hint.
setInterval(() => {
  if (!room.isHost() || !state || state.phase !== 'play' || state.hint !== null) return;
  if (Date.now() - state.lastFind < 15000) return;
  const spots = state.floors[state.floor].spots;
  const options = spots.map((s, i) => (s.hidden && !s.searched ? i : -1)).filter(i => i >= 0);
  if (options.length) update(s => { s.hint = options[Math.floor(Math.random() * options.length)]; });
}, 1000);

function setState(s) {
  const old = state;
  state = s;
  if (room.isHost()) room.send('state', state);
  render(old);
}
// The host also re-sends every so often, so late joiners catch up.
setInterval(() => { if (room.isHost() && state) room.send('state', state); }, 1500);

// ---------- Messages ----------

room.on('state', s => { if (!room.isHost()) setState(s); });
room.on('search', ({ floor, i }, from) => { if (room.isHost()) search(floor, i, from); });
room.on('again', () => { if (room.isHost()) newGame(); });

room.onPlayers(() => {
  if (room.isHost()) {
    if (!state) newGame();
    else if (state.phase === 'cleared' && !advanceTimer) scheduleAdvance(); // the old host left mid-way
  }
  if (state) renderScores();
});

// ---------- Drawing ----------

function render(old) {
  if (!state) return;
  const isNewGame = !old || old.game !== state.game;
  if (isNewGame) drawTower();
  updateFloors();
  updateSpots(isNewGame ? null : old);
  renderScores();
  renderMap();
  renderOverlay(old);
  if (state.floor !== shownFloor) {
    shownFloor = state.floor;
    // Slide the view up (or to) the floor we're playing on.
    setTimeout(() => floorEl(state.floor).scrollIntoView({ behavior: isNewGame ? 'auto' : 'smooth', block: 'center' }), isNewGame ? 0 : 50);
  }
}

const floorEl = f => document.querySelector(`.floor[data-f="${f}"]`);

// Draw the whole tower once: roof on top, floors stacked, front door at the bottom.
function drawTower() {
  shownFloor = -1;
  const floors = FLOORS.map((theme, f) => {
    const snow = Array.from({ length: 7 }, (_, k) =>
      `<i style="left:${k * 14 + 4}%;animation-delay:-${(k * 0.57 + f).toFixed(2)}s">❄</i>`).join('');
    return `
      <div class="floor" data-f="${f}">
        <div class="wall" style="background:${theme.wall}"></div>
        <div class="floorboards" style="background:${theme.floor}"></div>
        <div class="window">${snow}</div>
        <div class="garland">${'🔴🟢🟡'.repeat(14)}</div>
        <div class="room-name">Floor ${f + 1}: ${theme.name}</div>
        ${theme.spots.map((s, i) => `
          <button class="spot" data-f="${f}" data-i="${i}" style="left:${s.x}%;top:${s.y}%;font-size:${(8 * (s.size || 1)).toFixed(1)}cqw" aria-label="Search the ${s.label}">
            <span class="deco">${s.emoji}</span>
          </button>`).join('')}
        <div class="lock"><span>🔒</span>Floor ${f + 1}</div>
      </div>`;
  });
  $('tower').innerHTML = `
    <div class="roof"><div class="topper">⭐</div><div class="roof-shape"></div></div>
    <div class="walls">${floors.reverse().join('<div class="ledge"></div>')}</div>
    <div class="base"><div class="door">🚪</div><div class="sign">Squishy Christmas Tower</div></div>
    <div class="snowbank"></div>`;
  $('tower').querySelectorAll('.spot').forEach(btn => btn.addEventListener('pointerdown', onTap));
}

// Floors above us are locked and dark; floors below are finished and lit.
function updateFloors() {
  document.querySelectorAll('.floor').forEach(el => {
    const f = Number(el.dataset.f);
    el.classList.toggle('locked', f > state.floor);
    el.classList.toggle('current', f === state.floor);
    el.classList.toggle('done', f < state.floor || (f === state.floor && state.phase !== 'play'));
  });
}

function onTap(e) {
  e.preventDefault();
  const btn = e.currentTarget;
  const f = Number(btn.dataset.f), i = Number(btn.dataset.i);
  if (!state || f > state.floor) return; // locked floor
  // Squish whatever was tapped, right away, even before the host answers.
  const item = btn.querySelector('.item');
  const target = item || btn.querySelector('.deco');
  target.classList.remove('squish'); void target.offsetWidth; target.classList.add('squish');
  squishSound();
  if (state.phase !== 'play' || f !== state.floor) return;
  if (state.floors[f].spots[i].searched) return;
  if (room.isHost()) search(f, i, room.me.id);
  else room.send('search', { floor: f, i });
}

function updateSpots(old) {
  document.querySelectorAll('.spot').forEach(btn => {
    const f = Number(btn.dataset.f), i = Number(btn.dataset.i);
    const s = state.floors[f].spots[i];
    btn.classList.toggle('searched', s.searched);
    btn.classList.toggle('has-item', Boolean(s.hidden && s.searched));
    btn.classList.toggle('hint', f === state.floor && state.hint === i);
    const justNow = old && !old.floors[f].spots[i].searched && s.searched;
    if (s.searched && s.hidden && !btn.querySelector('.item')) {
      const p = room.player(s.by);
      const el = document.createElement('div');
      el.className = 'item';
      el.innerHTML = drawSquishy(s.hidden, s.color) +
        (p ? `<span class="tag" style="background:${p.color}">${p.name}</span>` : '');
      if (!justNow) el.style.animationDelay = '-1s, 0s'; // already found: no pop
      btn.appendChild(el);
      if (justNow) {
        foundSound();
        const what = SQUISHIES[s.hidden]?.a || 'a squishy';
        toast(s.by === room.me.id ? `You found ${what}! 🎉` : `${p ? p.name : 'Someone'} found ${what}!`);
      }
    } else if (justNow && !s.hidden) {
      const puff = document.createElement('span');
      puff.className = 'puff';
      puff.textContent = ['❄️', '💨', '✨'][i % 3];
      btn.appendChild(puff);
      setTimeout(() => puff.remove(), 1000);
    }
  });
}

function renderScores() {
  if (!state) return;
  $('scores').innerHTML = room.players.map(p => {
    return `<div class="score"><span class="dot" style="background:${p.color}"></span>${p.name}
      ${drawSquishy('needoh')} ${total(p)}</div>`;
  }).join('');
}

function renderMap() {
  $('tower-map').innerHTML = FLOORS.map((_, i) => {
    const done = i < state.floor || (i === state.floor && state.phase !== 'play');
    const cls = done ? 'done' : i === state.floor ? 'here' : '';
    return `<div class="level ${cls}">${i === FLOORS.length - 1 ? '⭐' : i + 1}</div>`;
  }).join('');
}

function renderOverlay(old) {
  const ov = $('overlay');
  const changed = !old || old.phase !== state.phase || old.game !== state.game;
  if (!changed) return;
  ov.classList.toggle('see-through', state.phase === 'cleared'); // so you can watch the tower go up
  if (state.phase === 'cleared') {
    ov.hidden = false;
    const last = state.floor === FLOORS.length - 1;
    ov.innerHTML = `<div class="banner">🎉 Floor cleared! 🎉<br>${last ? 'You made it to the top!' : 'Going up! ⬆️'}</div>`;
    if (old) clearedSound();
  } else if (state.phase === 'won') {
    ov.hidden = false;
    const ranked = [...room.players].sort((a, b) => total(b) - total(a));
    const team = room.players.reduce((n, p) => n + total(p), 0);
    ov.innerHTML = `
      <div class="card">
        <h2>You climbed the Squishy Christmas Tower! 🎄</h2>
        <div class="big-squishy">${needohSVG(['#fff3bf', '#f59f00'])}</div>
        <p>Your team found <b>${team}</b> squishies!</p>
        <ul class="final">${ranked.map(p => {
          const s = state.scores[p.id] || {};
          const found = Object.keys(SQUISHIES).filter(k => s[k])
            .map(k => `<span class="got">${drawSquishy(k, 1)}${s[k]}</span>`).join('') || 'no squishies this time';
          return `<li><span class="dot" style="background:${p.color}"></span><b>${p.name}</b> ${found}</li>`;
        }).join('')}</ul>
        ${room.isHost() ? '<button id="again" class="big">Play again! 🔁</button>' : '<p>The host can start a new game.</p>'}
        <a href="../../" class="back">← Back to the arcade</a>
      </div>`;
    const again = $('again');
    if (again) again.onclick = () => newGame();
    if (old) { winSound(); confetti(); }
  } else {
    ov.hidden = true;
    ov.innerHTML = '';
  }
}

function total(p) {
  const s = state.scores[p.id];
  return s ? Object.values(s).reduce((a, b) => a + b, 0) : 0;
}

function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  $('toasts').appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function confetti() {
  const bits = ['🎉', '⭐', '❄️', '🎄', '🎁', '✨'];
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

// ---------- Squishy Guide: every kind you can find ----------
$('guide').innerHTML = Object.entries(SQUISHIES).map(([k, q]) =>
  `<div class="kind">${drawSquishy(k, 0)}<span>${q.name}</span></div>`).join('');

// ---------- Sound button ----------
$('sound').onclick = () => {
  setSound(!soundOn());
  $('sound').textContent = soundOn() ? '🔊 Sound on' : '🔇 Sound off';
};
