// Squishy Christmas Tower: a game idea by Gracie!
// Climb a 5-floor Christmas tower with your family and friends.
// Tap things to find the Needohs, dumplings and other squishies hiding on each floor.
//
// How playing together works: the host keeps the "state" of the game
// (which floor, what's hiding where, who found what) and sends it to everyone.
// Other players send "search" messages to the host when they tap something.

import { showLobby } from '../../shared/lobby.js';
import { setLeaveNote } from '../../shared/arcade.js';
setLeaveNote('This game of the tower will end, but you can start a new one any time.');
import { FLOORS } from './floors.js';
import { SQUISHIES, randomKind, drawSquishy, pointsFor } from '../../shared/squishies.js';
import { randomSurprise, playSurprise, SURPRISES } from './surprises.js';
import { squishSound, crunchSound, foundSound, clearedSound, winSound, goldenSound, setSound, soundOn } from '../../shared/sounds.js';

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

function makeFloor(theme, f) {
  const order = shuffle(theme.spots.map((_, i) => i));
  const hideIn = new Set(order.slice(0, theme.hidden));
  // 1 silly surprise per floor (2 on the top floor), in spots with no squishy.
  const surpriseIn = new Set(order.slice(theme.hidden, theme.hidden + (f === FLOORS.length - 1 ? 2 : 1)));
  return {
    spots: theme.spots.map((s, i) => ({
      hidden: hideIn.has(i) ? randomKind() : null,
      surprise: surpriseIn.has(i) ? randomSurprise() : null,
      color: Math.floor(Math.random() * 12),
      searched: false,
      by: null,
    })),
  };
}

// Hide the one golden squishy in an empty spot on a random floor.
function hideGolden(floors) {
  const f = Math.floor(Math.random() * floors.length);
  const empty = floors[f].spots.map((s, i) => (s.hidden || s.surprise ? -1 : i)).filter(i => i >= 0);
  floors[f].spots[empty[Math.floor(Math.random() * empty.length)]].golden = true;
  return floors;
}

// Gracie's rule: every game has at least one jack-in-the-box squishy.
function addJack(floors) {
  const all = floors.flatMap(fl => fl.spots.filter(s => s.surprise));
  if (!all.some(s => s.surprise === 'jack')) all[Math.floor(Math.random() * all.length)].surprise = 'jack';
  return floors;
}

// What's in a spot: 'golden', a kind like 'needoh', or null for nothing.
const kindOf = spot => (spot.golden ? 'golden' : spot.hidden);

function newGame() {
  clearTimeout(advanceTimer); advanceTimer = null;
  setState({
    game: Date.now(),             // tells everyone this is a brand new game
    floor: 0,
    floors: hideGolden(addJack(FLOORS.map(makeFloor))),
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
    if (kindOf(spot)) {
      const s = (state.scores[by] ||= {});
      s[kindOf(spot)] = (s[kindOf(spot)] || 0) + 1;
    }
    if (spot.hidden) {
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
  if (item?.classList.contains('glitter')) crunchSound(); else squishSound(); // glittery Needohs go CRUNCH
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
    btn.classList.toggle('has-item', Boolean(kindOf(s) && s.searched));
    btn.classList.toggle('hint', f === state.floor && state.hint === i);
    const justNow = old && !old.floors[f].spots[i].searched && s.searched;
    // At the end, show where a golden squishy nobody found was hiding.
    const reveal = s.golden && !s.searched && state.phase === 'won';
    if ((s.searched || reveal) && kindOf(s) && !btn.querySelector('.item')) {
      const p = s.searched && room.player(s.by);
      const el = document.createElement('div');
      el.className = 'item' + (s.golden ? ' golden' : '') + (s.hidden === 'glitter' ? ' glitter' : '') + (reveal ? ' missed' : '');
      el.innerHTML = drawSquishy(kindOf(s), s.color) +
        (p ? `<span class="tag" style="background:${p.color}">${p.name}</span>` : '');
      if (!justNow) el.style.animationDelay = '-1s, 0s'; // already found: no pop
      btn.appendChild(el);
      if (justNow) {
        const what = SQUISHIES[kindOf(s)]?.a || 'a squishy';
        const who = s.by === room.me.id ? 'You' : (p ? p.name : 'Someone');
        if (s.golden) {
          goldenSound();
          sparkleBurst(btn);
          toast(`🌟 ${who} found ${what}! +5 points! 🌟`, 'gold');
        } else if (s.hidden === 'glitter') {
          crunchSound();
          sparkleBurst(btn);
          toast(`✨ ${who} found ${what}! +${pointsFor("glitter")} points! ✨`, 'gold');
        } else {
          foundSound();
          toast(s.by === room.me.id ? `You found ${what}! 🎉` : `${who} found ${what}!`);
        }
      }
    } else if (justNow && s.surprise) {
      playSurprise(s.surprise, btn.closest('.floor'), btn);
      toast(SURPRISES[s.surprise].message(FLOORS[f].spots[i].label));
    } else if (justNow && !kindOf(s)) {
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
      ⭐ ${points(p)}</div>`;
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
    const ranked = [...room.players].sort((a, b) => points(b) - points(a));
    const team = room.players.reduce((n, p) => n + count(p), 0);
    const goldFinder = room.players.find(p => state.scores[p.id]?.golden);
    let goldSpot = null;
    state.floors.forEach((fl, f) => fl.spots.forEach((s, i) => { if (s.golden) goldSpot = { f, i, s }; }));
    const goldNote = goldFinder
      ? `🌟 ${goldFinder.name} found the golden squishy!`
      : goldSpot ? `The golden squishy was hiding in the ${FLOORS[goldSpot.f].spots[goldSpot.i].label} on Floor ${goldSpot.f + 1}! Look for it next time 👀` : '';
    ov.innerHTML = `
      <div class="card">
        <h2>You climbed the Squishy Christmas Tower! 🎄</h2>
        <div class="big-squishy">${drawSquishy('golden')}</div>
        <p>Your team found <b>${team}</b> squishies!</p>
        <p class="gold-note">${goldNote}</p>
        <ul class="final">${ranked.map(p => {
          const s = state.scores[p.id] || {};
          const found = Object.keys(SQUISHIES).filter(k => s[k])
            .map(k => `<span class="got">${drawSquishy(k, 1)}${s[k]}</span>`).join('') || 'no squishies this time';
          return `<li><span class="dot" style="background:${p.color}"></span><b>${p.name}</b> ⭐${points(p)} ${found}</li>`;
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

// How many squishies a player found, and how many points they're worth.
function count(p) {
  return Object.values(state.scores[p.id] || {}).reduce((a, b) => a + b, 0);
}
function points(p) {
  return Object.entries(state.scores[p.id] || {}).reduce((n, [k, v]) => n + v * pointsFor(k), 0);
}

function sparkleBurst(btn) {
  for (let k = 0; k < 12; k++) {
    const sp = document.createElement('span');
    sp.className = 'burst';
    sp.textContent = k % 2 ? '✨' : '🌟';
    const angle = (k / 12) * Math.PI * 2;
    sp.style.setProperty('--dx', Math.cos(angle) * 14 + 'cqw');
    sp.style.setProperty('--dy', Math.sin(angle) * 14 + 'cqw');
    btn.appendChild(sp);
    setTimeout(() => sp.remove(), 1200);
  }
}

function toast(text, kind = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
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
  `<div class="kind${k === 'golden' ? ' gold' : ''}">${drawSquishy(k, 0)}<span>${q.name}</span>${q.note ? `<small>${q.note}</small>` : ''}</div>`).join('');

// ---------- Sound button ----------
$('sound').onclick = () => {
  setSound(!soundOn());
  $('sound').textContent = soundOn() ? '🔊 Sound on' : '🔇 Sound off';
};
