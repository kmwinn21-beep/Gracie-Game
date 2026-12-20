// Shared multiplayer kit for every game in the arcade.
//
//   const room = await joinRoom({ game: 'my-game', code: 'ABCD', name: 'Gracie' });
//   room.on('move', (data, fromId) => { ... });   // hear messages
//   room.send('move', { x: 10, y: 20 });          // tell everyone else
//   room.onPlayers(players => { ... });           // who's here (sorted, with colors)
//   room.isHost()                                 // the first player in the room is the host
//   room.leave();
//
// Online mode uses Supabase Realtime (fill in shared/config.js).
// Without config it falls back to practice mode: tabs in the same browser.

import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const MAX_PLAYERS = 8;
export const PLAYER_COLORS = ['#ff5fa2', '#4dabf7', '#51cf66', '#ffd43b', '#b197fc', '#ff922b', '#3bc9db', '#f06595'];

// No I, L, O so codes are easy to read out loud.
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';

// Add ?practice to the page address to force practice mode (handy for testing).
export function isOnline() {
  const forcePractice = typeof location !== 'undefined' && new URLSearchParams(location.search).has('practice');
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY) && !forcePractice;
}

export function makeRoomCode() {
  let code = '';
  for (let i = 0; i < 4; i++) code += CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)];
  return code;
}

export function cleanCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
}

// Nicknames only: letters, numbers and spaces, short.
export function cleanName(name) {
  const n = String(name || '').replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 12);
  return n || 'Player';
}

export async function joinRoom({ game, code, name }) {
  code = cleanCode(code);
  if (code.length !== 4) throw new Error('Room codes have 4 letters.');
  const me = { id: crypto.randomUUID(), name: cleanName(name), joinedAt: Date.now() };
  const room = new Room(me, code);
  const channelName = `${game}-${code}`;
  room.transport = isOnline()
    ? await supabaseTransport(channelName, me, room)
    : localTransport(channelName, me, room);

  // Wait a moment to learn who is already here, then check the room isn't full.
  await new Promise(r => setTimeout(r, 800));
  if (room.players.findIndex(p => p.id === me.id) >= MAX_PLAYERS) {
    room.leave();
    throw new Error(`That room is full (${MAX_PLAYERS} players max).`);
  }
  return room;
}

class Room {
  constructor(me, code) {
    this.me = me;
    this.code = code;
    this.players = [{ ...me, color: PLAYER_COLORS[0] }];
    this.handlers = {};
    this.playerHandlers = [];
  }
  on(type, fn) { (this.handlers[type] ||= []).push(fn); }
  send(type, data) { this.transport.send({ type, data, from: this.me.id }); }
  onPlayers(fn) { this.playerHandlers.push(fn); fn(this.players); }
  isHost() { return this.players[0]?.id === this.me.id; }
  player(id) { return this.players.find(p => p.id === id); }
  leave() { this.transport?.leave(); }

  // Called by transports.
  _deliver(msg) {
    if (msg.from === this.me.id) return;
    for (const fn of this.handlers[msg.type] || []) fn(msg.data, msg.from);
  }
  _setPlayers(list) {
    const seen = new Map();
    for (const p of list) if (p && p.id) seen.set(p.id, p);
    seen.set(this.me.id, this.me);
    this.players = [...seen.values()]
      .sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1))
      .map((p, i) => ({ id: p.id, name: cleanName(p.name), joinedAt: p.joinedAt, color: PLAYER_COLORS[i % PLAYER_COLORS.length] }));
    for (const fn of this.playerHandlers) fn(this.players);
  }
}

// ---- Online: Supabase Realtime (broadcast + presence) ----
let supabaseClient;
async function supabaseTransport(channelName, me, room) {
  if (!supabaseClient) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  const ch = supabaseClient.channel(channelName, {
    config: { broadcast: { self: false }, presence: { key: me.id } },
  });
  ch.on('broadcast', { event: 'msg' }, ({ payload }) => room._deliver(payload));
  ch.on('presence', { event: 'sync' }, () => {
    room._setPlayers(Object.values(ch.presenceState()).map(entries => entries[0]));
  });
  await new Promise((resolve, reject) => {
    ch.subscribe(async status => {
      if (status === 'SUBSCRIBED') { await ch.track(me); resolve(); }
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reject(new Error('Could not connect. Check the internet and try again.'));
    });
  });
  return {
    send: msg => ch.send({ type: 'broadcast', event: 'msg', payload: msg }),
    leave: () => { ch.untrack(); supabaseClient.removeChannel(ch); },
  };
}

// ---- Practice mode: BroadcastChannel between tabs of one browser ----
function localTransport(channelName, me, room) {
  const bc = new BroadcastChannel('arcade-' + channelName);
  const lastSeen = new Map(); // id -> { player, time }
  const refresh = () => room._setPlayers([...lastSeen.values()].map(v => v.player));
  const announce = kind => bc.postMessage({ kind, player: me });

  bc.onmessage = ({ data }) => {
    if (data.kind === 'msg') return room._deliver(data.msg);
    if (data.kind === 'bye') { lastSeen.delete(data.player.id); return refresh(); }
    const isNew = !lastSeen.has(data.player.id);
    lastSeen.set(data.player.id, { player: data.player, time: Date.now() });
    if (data.kind === 'hello') announce('here');
    if (isNew) refresh();
  };
  const beat = setInterval(() => {
    announce('here');
    const cutoff = Date.now() - 5000;
    let changed = false;
    for (const [id, v] of lastSeen) if (v.time < cutoff) { lastSeen.delete(id); changed = true; }
    if (changed) refresh();
  }, 1500);
  const bye = () => announce('bye');
  addEventListener('pagehide', bye);
  announce('hello');

  return {
    send: msg => bc.postMessage({ kind: 'msg', msg }),
    leave: () => { clearInterval(beat); bye(); removeEventListener('pagehide', bye); bc.close(); },
  };
}
