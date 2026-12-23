# Faded Isle

A tiny co-op pixel game. An island has lost its colour: build, farm and calm the creatures of the night to bring it back. Two players on one keyboard, or up to four online.

No game engine and no build step. The whole game is about 90 KB.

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
| `public/net.js` | Online play in the browser |
| `public/timer.js` | Keeps the host's island running in a hidden tab |
| `src/worker.js` | The WebSocket server |
| `wrangler.jsonc` | Cloudflare settings |

Good places to start changing things in `game.js`:

- `ITEMS`, `COST`, `REACH`: what can be built, its price, and how far it spreads colour
- `FOLK`: villagers, their lines and trades
- `FOES`: night creatures, their lines and what they like
- `DAY`, `DUSK`, `NIGHT`, `DAWN`: length of the day in seconds
- `battle()`: the dodge patterns

A new kind of tile also needs a letter in `CODES`, which is how tiles are sent online. Up to 42 kinds of tile fit in one byte.

## How online play works

The server never runs the game. The host's browser owns the island; guests move themselves and send short actions. Each island code gets its own Durable Object, which passes messages along and stamps who sent them.

- Positions go out as bytes, 12 times a second at most, and only when something moved. Tiles are sent only when they change.
- If the host leaves, the next player takes over and the island carries on. Nobody's own saved island is overwritten.
- A dropped player reconnects to the same place.
- Chat goes through the server, which stamps who sent each line and passes it to everyone on the island. Press Enter or T to chat and Escape to stop. Lines are cut to 120 characters, hidden and line-break characters are removed, and each player can send one line every 0.6 seconds. Nothing is stored.
- Limits: 4 players per island, 60 messages a second per player, small message sizes, and connections only from the game's own site.

The host's browser is trusted, so a modified host could cheat on their own island. That is fine for friends, not for ranked play.

## Font

Pixelify Sans, SIL Open Font License 1.1. See `public/pixelify-LICENSE.txt`.
