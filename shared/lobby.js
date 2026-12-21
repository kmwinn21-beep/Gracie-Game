// Shared lobby screen: pick a nickname, make or join a room, wait for friends.
//
//   const room = await showLobby({ game: 'my-game', title: 'My Game' });
//   // ...everyone has pressed Start, the game begins!

import { joinRoom, makeRoomCode, cleanCode, isOnline } from './multiplayer.js';
import { showPlayersPanel } from './players-panel.js';
import './arcade.js'; // no stuck zooming + the way back to the arcade

export function showLobby({ game, title }) {
  return new Promise(resolve => {
    const box = document.createElement('div');
    box.className = 'lobby';
    document.body.appendChild(box);
    const savedName = localStorage.getItem('arcade-name') || '';
    const params = new URLSearchParams(location.search);
    const codeFromLink = cleanCode(params.get('room'));

    const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

    function startScreen(error = '') {
      box.innerHTML = `
        <div class="card">
          <h1>${esc(title)}</h1>
          ${isOnline() ? '' : '<p class="note">Practice mode: friends can only join from other tabs on this computer.</p>'}
          <label>Your nickname <input id="name" maxlength="12" value="${esc(savedName)}" placeholder="Nickname"></label>
          <button id="make" class="big">Make a room</button>
          <div class="or">or</div>
          <label>Room code <input id="code" maxlength="4" value="${esc(codeFromLink)}" placeholder="ABCD" class="code-input"></label>
          <button id="join" class="big">Join room</button>
          <p class="error">${esc(error)}</p>
          <a href="../../" class="back">← Back to the arcade</a>
        </div>`;
      const name = () => { const n = box.querySelector('#name').value; localStorage.setItem('arcade-name', n); return n; };
      box.querySelector('#make').onclick = () => enter(makeRoomCode(), name());
      box.querySelector('#join').onclick = () => enter(box.querySelector('#code').value, name());
    }

    async function enter(code, name) {
      box.innerHTML = '<div class="card"><h2>Connecting…</h2></div>';
      let room;
      try { room = await joinRoom({ game, code, name }); }
      catch (e) { return startScreen(e.message); }
      waitingScreen(room);
    }

    function waitingScreen(room) {
      let started = false;
      const begin = () => {
        if (started) return;
        started = true;
        box.remove();
        showPlayersPanel(room); // the see-through "who's playing" box
        resolve(room);
      };
      // Someone who arrives after Start asks "started?" and the host answers, so nobody gets stuck.
      room.on('start', begin);
      room.on('started?', () => { if (started && room.isHost()) room.send('start', {}); });
      room.send('started?', {});
      room.onPlayers(players => {
        if (started) return;
        box.innerHTML = `
          <div class="card">
            <h2>Room code</h2>
            <div class="room-code">${esc(room.code)}</div>
            <p>Tell your friends this code!</p>
            <ul class="players">${players.map(p =>
              `<li><span class="dot" style="background:${p.color}"></span>${esc(p.name)}${p.id === room.me.id ? ' (you)' : ''}</li>`).join('')}</ul>
            ${room.isHost()
              ? '<button id="start" class="big">Start!</button>'
              : '<p>Waiting for the host to start…</p>'}
          </div>`;
        const btn = box.querySelector('#start');
        if (btn) btn.onclick = () => { room.send('start', {}); begin(); };
      });
    }

    startScreen();
  });
}
