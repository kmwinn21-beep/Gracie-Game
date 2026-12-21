// "Who's playing" panel (Gracie's idea!): a see-through box on every game
// that shows who is playing with you, and who has left.
// The lobby turns it on for every game, so new games get it for free.

import { goToArcade } from './arcade.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function showPlayersPanel(room) {
  const box = document.createElement('div');
  box.id = 'players-panel';
  document.body.appendChild(box);

  const seen = new Map(); // id -> { name, color, online, isNew }
  let small = localStorage.getItem('arcade-panel-small') === '1';

  function update(players) {
    const now = new Set(players.map(p => p.id));
    for (const p of players) {
      const old = seen.get(p.id);
      seen.set(p.id, { name: p.name, color: p.color, online: true, isNew: Boolean(seen.size && !old?.online && p.id !== room.me.id) });
    }
    for (const [id, p] of seen) if (!now.has(id)) { p.online = false; p.isNew = false; }
    draw(players[0]?.id);
  }

  function draw(hostId) {
    const list = [...seen.entries()];
    const online = list.filter(([, p]) => p.online).length;
    box.className = small ? 'small' : '';
    box.innerHTML = `
      <button class="pp-home" title="Back to the arcade">🏠 Arcade</button>
      <button class="pp-head" title="Show or hide">👥 <b>${online}</b> playing ${small ? '▸' : '▾'}</button>
      ${small ? '' : `<ul>${list.map(([id, p]) => `
        <li class="${p.online ? 'on' : 'off'} ${p.isNew ? 'new' : ''}">
          <span class="pp-dot" style="background:${p.online ? p.color : '#868e96'}"></span>
          <span class="pp-name">${esc(p.name)}${id === room.me.id ? ' (you)' : ''}${id === hostId && p.online ? ' 👑' : ''}</span>
          <span class="pp-status">${p.online ? '🟢' : 'left'}</span>
        </li>`).join('')}</ul>`}`;
    box.querySelector('.pp-home').onclick = goToArcade;
    box.querySelector('.pp-head').onclick = () => {
      small = !small;
      localStorage.setItem('arcade-panel-small', small ? '1' : '0');
      draw(room.players[0]?.id);
    };
    for (const p of seen.values()) p.isNew = false; // only flash once
  }

  room.onPlayers(update);
}
