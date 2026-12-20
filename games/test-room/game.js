// Test Room: a tiny example game that shows how the multiplayer kit works.
// Everyone moves a dot. The host decides where the star is and keeps score.

import { showLobby } from '../../shared/lobby.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height, R = 20, SPEED = 4;

const room = await showLobby({ game: 'test-room', title: '🧪 Test Room' });

const me = { x: 100 + Math.random() * (W - 200), y: 100 + Math.random() * (H - 200) };
const others = {};          // id -> { x, y }
let star = null;            // { x, y }   (the host decides)
let scores = {};            // id -> number (the host decides)
let target = null;          // where a tap asked us to go
const keys = {};

// ---- Messages from other players ----
room.on('pos', (p, from) => { others[from] = p; });
room.on('state', s => { star = s.star; scores = s.scores; });
room.on('grab', (_, from) => { if (room.isHost()) grabStar(from); });

room.onPlayers(players => {
  for (const id in others) if (!room.player(id)) delete others[id];
  // If we just became the host (or are the first), make sure there's a star.
  if (room.isHost() && !star) newStar();
});

// ---- Host-only logic ----
function newStar() {
  star = { x: 40 + Math.random() * (W - 80), y: 40 + Math.random() * (H - 80) };
  shareState();
}
function grabStar(id) {
  if (!star) return;
  scores[id] = (scores[id] || 0) + 1;
  newStar();
}
function shareState() { room.send('state', { star, scores }); }
setInterval(() => { if (room.isHost()) shareState(); }, 1000); // keeps late joiners in sync

// ---- Controls ----
addEventListener('keydown', e => { keys[e.key] = true; target = null; });
addEventListener('keyup', e => { keys[e.key] = false; });
canvas.addEventListener('pointerdown', e => {
  const r = canvas.getBoundingClientRect();
  target = { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
});

// ---- Game loop ----
let lastSent = 0, grabbing = false;
function tick(now) {
  let dx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
  let dy = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0);
  if (target) {
    dx = target.x - me.x; dy = target.y - me.y;
    if (Math.hypot(dx, dy) < SPEED) target = null;
  }
  const len = Math.hypot(dx, dy);
  if (len) { me.x += dx / len * SPEED; me.y += dy / len * SPEED; }
  me.x = Math.max(R, Math.min(W - R, me.x));
  me.y = Math.max(R, Math.min(H - R, me.y));

  if (now - lastSent > 66) { room.send('pos', me); lastSent = now; } // ~15 times a second

  if (star && Math.hypot(star.x - me.x, star.y - me.y) < R + 16) {
    if (room.isHost()) grabStar(room.me.id);
    else if (!grabbing) { grabbing = true; room.send('grab', {}); setTimeout(() => grabbing = false, 300); }
  }

  draw();
  requestAnimationFrame(tick);
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  if (star) { ctx.font = '36px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⭐', star.x, star.y); }
  for (const p of room.players) {
    const pos = p.id === room.me.id ? me : others[p.id];
    if (!pos) continue;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(pos.x, pos.y, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif';
    ctx.fillText(p.name, pos.x, pos.y - R - 10);
  }
  document.getElementById('scores').innerHTML = room.players
    .map(p => `<span style="color:${p.color}">${p.name}: ${scores[p.id] || 0}</span>`).join('');
}

requestAnimationFrame(tick);
