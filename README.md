# 🎮 Gracie's Arcade

A home for the family's games: the home page has a button for Gracie's, Isabel's and Ellie's games. Every game can be played together online:
one person makes a room, friends join with the 4-letter room code.

## Folder map

```
index.html          The arcade home page (shows every game in games.js)
games.js            The list of games and whose they are (owner: gracie / isabel / ellie).
CLAUDE.md           Notes for Claude (always ask whose game a new game is)
games/<name>/       One folder per game
games/squishy-search/ Squishy Search: 3D house, make a character, collect and trade squishies, Guess the Squishy room (by Gracie!)
games/squishy-unboxing/ Squishy Unboxing: take turns opening boxes, find the Glittery Needoh or Golden Squishy to win (by Gracie!)
games/christmas-town/   Christmas Town Builder: build a snowy town together, then walk around in it (by Isabel!)
games/squishy-tower/  Squishy Christmas Tower: find the Needohs and dumplings (by Gracie!)
games/test-room/    Example game: grab the stars together (copy this to start a new game)
shared/             Things every game can use
  multiplayer.js    Rooms, players, sending messages
  lobby.js          The "nickname / make room / join room" screen
  players-panel.js  See-through "who's playing" box the lobby adds to every game
  style.css         The arcade look
  config.js         Supabase settings for online play
  squishies.js      Squishy kinds and their pictures (used by both squishy games)
  sounds.js         Squish, boing, crunch and other sound effects
  vendor/three/     Three.js (the 3D engine), saved here so no download is needed
```

## Play it on this computer

Games use JavaScript modules, so open them through a small web server rather than double-clicking:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Without Supabase set up, games run in **practice mode**:
multiplayer works between tabs in the same browser (open two tabs to test).

Handy URL extras:
- `?practice` forces practice mode even though Supabase is set up (good for testing offline).
- `?profile=sam` (Squishy Search) keeps a separate character and collection, so two tabs can be two players.

Squishy Search saves each player's character, collection and outfits on their own device (browser storage).

## Turn on online play (one-time, for a grown-up)

✅ Done: `shared/config.js` has the family's Supabase project. These steps are kept for reference.

1. Make a free account at supabase.com and create a new project.
2. In the project, go to **Project Settings → API** and copy the **Project URL** and the **anon / publishable key**.
3. Paste them into `shared/config.js`. The anon key is meant to be public, so it's fine in the code.
   Never put the `service_role` / secret key here.
4. Put the site online (for example Vercel or GitHub Pages: it's just static files, no build step).

Note: free Supabase projects pause after about a week with no use. Un-pause it from the Supabase dashboard.

No database tables are needed for playing together: it uses Supabase Realtime only.
A database can be added later for things like a high-score board.

## Safety choices

- Private room codes only, no public list of rooms.
- Nicknames only (letters and numbers, 12 characters max). No accounts, no chat.
- Up to 8 players per room.

## Making a new game

1. Copy `games/test-room` to `games/<new-name>`.
2. Add an entry for it in `games.js`, with `owner` set to whose game it is.
3. In the new game, call `showLobby({ game: '<new-name>', title: '...' })` and build from there.

How the multiplayer kit works:

```js
const room = await showLobby({ game: 'my-game', title: 'My Game' });
room.send('move', { x, y });               // tell everyone else something
room.on('move', (data, fromId) => { });    // hear what others send
room.onPlayers(players => { });            // who's here: [{ id, name, color }]
room.isHost();                             // first player in the room is the host
```

Tip: let the **host** decide shared things (where the star is, the score) and send them to everyone,
so all players see the same game.
