// Guess the Squishy! (Gracie's idea)
//
// Walk into the Guess the Squishy Room with friends. Players take turns:
//   1. The clue-giver secretly picks a squishy from their collection.
//   2. They give clues (picked from a list, so no typing) and SQUISH it.
//      Every squish is a big CRUNCH that everyone in the room hears!
//   3. Everyone else guesses which squishy it is. 3 tries each.
// Right guess: +2 points for the guesser, +1 for the clue-giver,
// and the guesser WINS 2 of that squishy for their collection!
//
// The host keeps the score and the secret, so everyone sees the same game.

import { bigCrunchSound, rightSound, wrongSound } from '../../shared/sounds.js';
import { drawItem, kindName } from './items.js';
import { save, ALL_KINDS, openPanel, closePanel, addItem, newItem } from './collection.js';

// The clues a clue-giver can choose from, for each squishy.
export const CLUES = {
  needoh: ['It is round like a ball', 'It is super stretchy', 'It is NOT an animal', 'It is NOT a food', 'Lots of people have one'],
  dumpling: ['It is a food', 'It is white and puffy', 'You can eat it with chopsticks', 'It has a little face', 'It is NOT an animal'],
  kitty: ['It is an animal', 'It says meow', 'It has pointy ears', 'It has whiskers', 'It likes yarn'],
  penguin: ['It is an animal', 'It lives where it is icy', 'It is black and white', 'It waddles', 'It is a bird that can\'t fly'],
  strawberry: ['It is a food', 'It is a fruit', 'It has tiny seeds on it', 'It has a green leafy top', 'It is sweet'],
  gingerbread: ['It is a food', 'It is a cookie', 'It has arms and legs', 'It is Christmassy', 'Run, run, as fast as you can!'],
  bunny: ['It is an animal', 'It has long ears', 'It hops', 'It likes carrots', 'It is a mochi'],
  glitter: ['It is RARE ✨', 'It is sparkly', 'It goes CRUNCH', 'It is round like a ball', 'It is NOT a food'],
  butter: ['It is RARE ✨', 'It is a food', 'It is shaped like a stick', 'You put it on toast', 'It is yellow'],
};
const TRIES = 3;

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const mystery = `<svg viewBox="0 0 100 100" class="mystery"><defs><radialGradient id="mq" cx="40%" cy="35%" r="70%">
  <stop offset="0" stop-color="#e599f7"/><stop offset="1" stop-color="#7048e8"/></radialGradient></defs>
  <ellipse cx="50" cy="56" rx="40" ry="36" fill="url(#mq)"/><ellipse cx="36" cy="40" rx="10" ry="6" fill="#fff" opacity="0.45"/>
  <text x="50" y="72" text-anchor="middle" font-size="48" font-weight="bold" fill="#fff" stroke="#5f3dc4" stroke-width="3">?</text></svg>`;

export function setupGuessGame({ room, W, whereIs, toast, pause, onSquish, onPrize }) {
  const R = W.guessRoom;
  const inRoom = p => p && p.x >= R.x0 && p.x <= R.x1 && p.z >= R.z0 && p.z <= R.z1;
  const name = id => (id === room.me.id ? 'You' : room.player(id)?.name || 'Someone');
  const iAmIn = () => inRoom(whereIs(room.me.id));

  let g = { phase: 'wait', players: [], turn: null, turnIdx: 0, clues: [], used: [], tries: {}, right: [], scores: {}, answer: null, until: 0 };
  let secret = null;    // host only: the clue-giver's squishy
  let mySecret = null;  // my own squishy, when it's my turn
  let collapsed = false;

  // ---------- The host runs the game ----------
  const guessers = () => g.players.filter(id => id !== g.turn);
  function share() { room.send('g-state', g); render(); }
  function startTurn(idx) {
    g.turnIdx = idx % g.players.length;
    g.turn = g.players[g.turnIdx];
    Object.assign(g, { phase: 'pick', clues: [], used: [], tries: {}, right: [], answer: null, until: Date.now() + 45000 });
    secret = null;
  }
  function reveal() { Object.assign(g, { phase: 'reveal', answer: secret, until: Date.now() + 6000 }); }

  function hostTick() {
    if (!room.isHost()) return;
    const before = JSON.stringify(g);
    g.players = room.players.map(p => p.id).filter(id => inRoom(whereIs(id)));
    for (const id of Object.keys(g.scores)) if (!room.player(id)) delete g.scores[id];
    const now = Date.now();
    if (g.phase === 'clue' && !secret) { // a new host took over in the middle of a turn
      if (g.turn === room.me.id && mySecret) secret = mySecret; else startTurn(g.turnIdx);
    }
    if (g.players.length < 2) { if (g.phase !== 'wait') { g.phase = 'wait'; g.turn = null; secret = null; } }
    else if (g.phase === 'wait') startTurn(0);
    else if (g.phase !== 'reveal' && !g.players.includes(g.turn)) startTurn(g.turnIdx); // the clue-giver walked away
    else if (g.phase === 'pick' && now > g.until) startTurn(g.turnIdx + 1);              // took too long to pick
    else if (g.phase === 'clue' && (now > g.until || guessers().every(id => g.right.includes(id) || (g.tries[id] || 0) >= TRIES))) reveal();
    else if (g.phase === 'reveal' && now > g.until) startTurn(g.players.indexOf(g.turn) + 1);
    if (JSON.stringify(g) !== before) share();
  }
  setInterval(hostTick, 500);
  setInterval(() => { if (room.isHost()) room.send('g-state', g); }, 2500);

  function hostAction(type, d, from) {
    if (type === 'g-pick' && g.phase === 'pick' && from === g.turn && CLUES[d?.kind]) {
      secret = { kind: d.kind, color: Math.abs(d.color | 0) % 12 };
      Object.assign(g, { phase: 'clue', until: Date.now() + 180000 });
    } else if (type === 'g-clue' && g.phase === 'clue' && from === g.turn && secret) {
      const k = d?.c | 0, text = CLUES[secret.kind][k];
      if (!text || g.used.includes(k)) return;
      g.used.push(k); g.clues.push(text);
    } else if (type === 'g-guess' && g.phase === 'clue' && secret && from !== g.turn && g.players.includes(from) && CLUES[d?.kind]) {
      if (g.right.includes(from) || (g.tries[from] || 0) >= TRIES) return;
      g.tries[from] = (g.tries[from] || 0) + 1;
      const right = d.kind === secret.kind;
      if (right) {
        g.right.push(from);
        g.scores[from] = (g.scores[from] || 0) + 2;
        g.scores[g.turn] = (g.scores[g.turn] || 0) + 1;
      }
      const said = { by: from, kind: d.kind, right, color: right ? secret.color : 0 };
      room.send('g-said', said); onSaid(said);
    } else if (type === 'g-show' && g.phase === 'clue' && from === g.turn && secret) reveal();
    else return;
    share();
    hostTick();
  }
  for (const type of ['g-pick', 'g-clue', 'g-guess', 'g-show']) room.on(type, (d, from) => { if (room.isHost()) hostAction(type, d, from); });
  const toHost = (type, d = {}) => (room.isHost() ? hostAction(type, d, room.me.id) : room.send(type, d));

  room.on('g-state', d => {
    if (room.isHost() || !d || !Array.isArray(d.players)) return;
    g = d;
    render();
  });
  room.on('g-said', d => { if (!room.isHost()) onSaid(d); });
  function onSaid(d) {
    if (!iAmIn() || !CLUES[d?.kind]) return;
    if (d.right && d.by === room.me.id) {
      // You win 2 of that squishy!
      const color = Math.abs(d.color | 0) % 12;
      addItem(newItem(d.kind, color)); addItem(newItem(d.kind, color));
      rightSound();
      toast(`✅ You got it! You win 2 ${kindName(d.kind)} squishies! 🎉`, 'gold');
      onPrize?.();
    } else if (d.right) { rightSound(); toast(`✅ ${name(d.by)} guessed it and won 2 squishies!`, 'gold'); }
    else { wrongSound(); toast(`${name(d.by)} guessed ${kindName(d.kind)}… ❌ nope!`, 'small'); }
  }

  // ---------- Squish! (crunchy, every time) ----------
  function squishNow() {
    bigCrunchSound();
    onSquish?.();
    const m = document.querySelector('#guess .squish-me');
    if (m) { m.classList.remove('crunch'); void m.offsetWidth; m.classList.add('crunch'); }
    const box = document.getElementById('guess');
    for (let k = 0; k < 8; k++) {
      const c = document.createElement('span');
      c.className = 'crumb'; c.textContent = ['✨', '💥', '•', '⭐'][k % 4];
      c.style.setProperty('--dx', `${Math.cos(k * 0.8) * (50 + Math.random() * 30)}px`);
      c.style.setProperty('--dy', `${Math.sin(k * 0.8) * (40 + Math.random() * 25) - 20}px`);
      box.querySelector('.squish-me')?.appendChild(c);
      setTimeout(() => c.remove(), 700);
    }
  }
  room.on('g-squish', (d, from) => { if (from === g.turn && iAmIn()) squishNow(); else onSquish?.(); });

  // ---------- Screens ----------
  function pickScreen() {
    pause(true);
    const items = save.items.length ? save.items : ALL_KINDS.map(kind => ({ id: kind, kind, color: 0 }));
    const seen = new Set(), list = items.filter(i => CLUES[i.kind] && !seen.has(i.kind + i.color) && seen.add(i.kind + i.color));
    const p = openPanel(`<h2>🤫 Pick a secret squishy</h2>
      <p class="tip">${save.items.length ? 'Pick one from your collection. Don\'t tell anyone!' : 'You don\'t have any squishies yet, so pick any one!'}</p>
      <div class="sq-grid">${list.map(i => `<button class="sq-card" data-kind="${i.kind}" data-color="${i.color}">${drawItem(i.kind, i.color)}<span>${esc(kindName(i.kind))}</span></button>`).join('')}</div>`);
    p.querySelectorAll('.sq-card').forEach(b => b.onclick = () => {
      if (g.phase !== 'pick' || g.turn !== room.me.id) return closePanel();
      mySecret = { kind: b.dataset.kind, color: +b.dataset.color };
      toHost('g-pick', mySecret);
      closePanel();
      render();
    });
  }
  function guessScreen() {
    pause(true);
    const p = openPanel(`<h2>🤔 Which squishy is it?</h2>
      <p class="tip">${g.clues.length ? 'Clues: ' + g.clues.map(esc).join(' · ') : 'No clues yet!'}</p>
      <div class="sq-grid">${ALL_KINDS.filter(k => CLUES[k]).map(k => `<button class="sq-card" data-kind="${k}">${drawItem(k, 0)}<span>${esc(kindName(k))}</span></button>`).join('')}</div>`);
    p.querySelectorAll('.sq-card').forEach(b => b.onclick = () => { toHost('g-guess', { kind: b.dataset.kind }); closePanel(); });
  }

  // ---------- The game card ----------
  let lastKey = '';
  function render() {
    const box = document.getElementById('guess');
    if (!iAmIn()) { box.hidden = true; lastKey = ''; return; }
    box.hidden = false;
    if (g.turn !== room.me.id || g.phase === 'reveal' || g.phase === 'wait') mySecret = null;
    // Only redraw when something changed (so buttons don't jump around under your finger).
    const key = JSON.stringify([g, mySecret, collapsed, room.players.map(p => p.name)]);
    if (key === lastKey) return;
    lastKey = key;
    const myTurn = g.turn === room.me.id;
    const scores = g.players.map(id => `<span>${esc(name(id))} <b>${g.scores[id] || 0}</b></span>`).join('');
    let body = '';
    if (g.phase === 'wait') body = `<p>Bring a friend into this room to play! 👫</p><p class="small">${g.players.length || 1} of 2 players here</p>`;
    else if (g.phase === 'pick') body = myTurn
      ? `<p>🎤 <b>Your turn!</b> Pick a secret squishy.</p><button class="big" id="g-pick">🤫 Pick my squishy</button>`
      : `<p>⏳ <b>${esc(name(g.turn))}</b> is picking a secret squishy…</p>`;
    else if (g.phase === 'clue' && myTurn && mySecret) {
      const left = CLUES[mySecret.kind].map((t, k) => g.used.includes(k) ? '' : `<button class="clue" data-c="${k}">${esc(t)}</button>`).join('');
      body = `<div class="secret"><div class="squish-me">${drawItem(mySecret.kind, mySecret.color)}</div>
          <p>Your secret: <b>${esc(kindName(mySecret.kind))}</b><br><span class="small">Give clues and squish it!</span></p></div>
        <button class="big crunchy" id="g-squish">💥 SQUISH! 💥</button>
        <p class="small">Give a clue:</p><div class="clues">${left || '<span class="small">No more clues!</span>'}</div>
        <p class="small">${guessers().map(id => `${esc(name(id))}: ${g.right.includes(id) ? '✅' : `${TRIES - (g.tries[id] || 0)} tries left`}`).join(' · ')}</p>
        <button id="g-show">👀 Show the answer</button>`;
    } else if (g.phase === 'clue') {
      const done = g.right.includes(room.me.id), out = (g.tries[room.me.id] || 0) >= TRIES;
      body = `<p><b>${esc(name(g.turn))}</b> has a secret squishy!</p>
        <div class="secret"><div class="squish-me">${mystery}</div>
          <ul class="clue-list">${g.clues.map(c => `<li>${esc(c)}</li>`).join('') || '<li class="small">Waiting for a clue…</li>'}</ul></div>
        ${done ? '<p>✅ <b>You got it!</b> You won 2 squishies! 🎉</p>'
          : out ? '<p>😅 Out of tries! Wait for the answer…</p>'
          : `<button class="big" id="g-guess">🤔 Make a guess (${TRIES - (g.tries[room.me.id] || 0)} left)</button>`}`;
    } else if (g.phase === 'reveal') {
      const a = g.answer;
      body = a ? `<div class="secret"><div class="squish-me">${drawItem(a.kind, a.color)}</div>
          <p>It was <b>${esc(kindName(a.kind))}</b>!<br><span class="small">${g.right.length ? g.right.map(id => esc(name(id))).join(', ') + ' guessed it! 🎉' : 'Nobody guessed it! 😮'}</span></p></div>`
        : '<p>Next turn coming up…</p>';
    }
    const html = `<div class="g-head"><b>❓ Guess the Squishy</b><button id="g-min" title="Hide">${collapsed ? '▼' : '▲'}</button></div>
      ${collapsed ? '' : `${body}<div class="scores">${scores}</div>`}`;
    box.innerHTML = html;
    box.classList.toggle('mine', myTurn && g.phase !== 'wait');
    const on = (id, fn) => { const el = box.querySelector('#' + id); if (el) el.onclick = fn; };
    on('g-min', () => { collapsed = !collapsed; render(); });
    on('g-pick', pickScreen);
    on('g-guess', guessScreen);
    on('g-show', () => toHost('g-show'));
    on('g-squish', () => { squishNow(); room.send('g-squish', {}); });
    box.querySelectorAll('.clue').forEach(b => b.onclick = () => toHost('g-clue', { c: +b.dataset.c }));
  }
  setInterval(render, 400); // notices when I walk in or out of the room

  return { state: () => g, squish: squishNow };
}
