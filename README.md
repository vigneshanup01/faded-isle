# Faded Isle

A tiny co-op pixel game. Six islands have lost their colour: build, farm and calm the creatures of the night to bring it back, one island at a time, from a meadow to the polar ice. Two players on one keyboard, or up to four online.

No game engine and no build step. The whole game is about 160 KB.

## Run it

Needs Node 22.19 or newer.

    npm install
    npm run dev

Open the address it prints. To try online play on one computer, host in a normal window and join from a private window.

## Put it online

**From GitHub:** in the Cloudflare dashboard, open Workers & Pages, choose to create an application, and import this repository. Keep the Worker name `faded-isle` (it must match `wrangler.jsonc`), leave the build command empty, and use `npx wrangler deploy` as the deploy command. Every push to the main branch then updates the site.

**From your computer:** `npm run deploy`. It opens a browser to sign in the first time.

## Where things are

| File | What it does |
| --- | --- |
| `public/index.html`, `public/style.css` | The page around the game |
| `public/game.js` | The game: sprites, world, villagers, creatures, dodge box, sound, input, drawing |
| `public/net.js` | Online play in the browser, and chat |
| `public/voice.js` | Proximity voice chat |
| `public/timer.js` | Keeps the host's island running in a hidden tab |
| `src/worker.js` | The WebSocket server |
| `wrangler.jsonc` | Cloudflare settings |

Good places to start changing things in `game.js`:

- `ITEMS`, `COST`, `REACH`: what can be built, its price, and how far it spreads colour
- `FOLK`: villagers, their lines and trades
- `FOES`: night creatures, their lines and what they like
- `LEVELS`: the six islands: colours, tree shapes, how many trees and rocks, weather, and the line said on arrival
- `BOSSES`: one boss per level: name, look, what it likes, its attacks (`moves`) and lines
- `SEA0`, `SEA1`: the strip of sea between the building island and the raw materials island
- `TIDE_IN`, `TIDE_OUT`: when the tide covers the sand on the beach
- `DAY`, `DUSK`, `NIGHT`, `DAWN`: length of the day in seconds
- `battle()`: the dodge patterns
- `SEASONS`, `SEASON_DAYS`, `WXODDS`: seasons, how long they last, and how likely each weather is in each
- `MAXH`, `ROOF_AT`: how tall walls can go, and how tall they must be before a room can take a roof
- `KISS_AT`, `SLEEP_AT`, `LOVE_PTS`: love points needed before kissing and before sharing a bed, and how many points each action gives
- `NEAR`, `FAR` in `voice.js`: how far voices carry, in pixels

## How a game goes

- Each level is two islands, two screens wide, and the view slides to follow you. You build on the left island. Trees, rocks and boulders grow only on the right one, across a strip of sea. Any left on the building island from an older save are cleared away when it loads.
- The boat waits at a pier. Hit it to get in: the first one in steers, anyone else rides along. Hit next to land to get off; when the one steering gets off, everyone does. If the boat is on the other side, hit the water at an empty pier to call it back.
- A bed goes inside a closed room. Two players with over 100 love can ask to sleep in it together (from the love menu, next to the bed). Once everyone on the island is asleep, the night goes by and each pair in a bed gets +5 love. Any key gets you up. Nobody can sleep through the night a boss is due.
- Two players on one keyboard share one view, so they cannot walk more than a screen apart.
- When the building island is all coloured in, that level's boss comes at night. Each player faces it alone, one at a time, and the level is done once everyone has calmed it. Whoever faints rests until the next night. Saying the same thing twice in a row does nothing.
- Then a plane lands on the west of the building island. Everyone stands next to it to fly to the next level, or back to an old one. The chest and love points come along; each level keeps its own buildings.
- Each level has one twist: the beach tide covers the sand at midday, the jungle is dim and busier at night, the desert dries watered crops, mountain gusts push you about, and the polar cold sends you back to the middle unless you stay near lamps or under a roof.
- Only one level is in memory at a time. The others are saved as short strings, a few KB each, and a level's colours, trees and boss are painted into the same places in the sprite sheet, so more levels cost no more memory.
- An island saved before levels existed becomes level 1, with the raw materials island added on the right. If it was won, it counts as done.

A new kind of tile also needs a letter in `CODES`, which is how tiles are sent online. Up to 42 kinds of tile fit in one byte.

## How online play works

The server never runs the game. The host's browser owns the island; guests move themselves and send short actions. Each island code gets its own Durable Object, which passes messages along and stamps who sent them.

- Positions go out as bytes, 12 times a second at most, and only when something moved. Tiles are sent only when they change.
- If the host leaves, the next player takes over and the island carries on. Nobody's own saved island is overwritten.
- A dropped player reconnects to the same place.
- Wall heights and roofs go out as bytes too, one per tile, and only when they change.
- The level, the boss turns and the boat (where it is and who is in it) go with the rest of the island's state. The one steering sends their own position, and the boat goes where they are.
- Voice is only on while both players have their mic on, and gets quieter with distance. The sound goes straight between the two browsers (WebRTC), so players on an island can see each other's network address. The server only passes along the set-up messages, and only between two players whose mics are both on. A Cloudflare STUN server helps browsers find each other. Some strict networks block direct connections, and then voice cannot connect; fixing that needs a TURN relay server, which this does not have yet.
- Hold hands, hug and kiss are always asked first, and only happen if the other player says yes.
- Chat goes through the server, which stamps who sent each line and passes it to everyone on the island. Press Enter or T to chat and Escape to stop. Lines are cut to 120 characters, hidden and line-break characters are removed, and each player can send one line every 0.6 seconds. Nothing is stored.
- Limits: 4 players per island, 60 messages a second per player, small message sizes, and connections only from the game's own site.

The host's browser is trusted, so a modified host could cheat on their own island. That is fine for friends, not for ranked play.

## Font

Pixelify Sans, SIL Open Font License 1.1. See `public/pixelify-LICENSE.txt`.
