# Faded Isle

A tiny co-op pixel game. Six islands have lost their colour: build, farm and calm the creatures of the night to bring it back, one island at a time, from a meadow to the polar ice. Two players on one keyboard, or up to four online.

No game engine and no build step. The whole game is about 175 KB.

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
| `public/pillow.txt` | The pillow talk questions and answers, fetched at bedtime |
| `src/worker.js` | The WebSocket server |
| `wrangler.jsonc` | Cloudflare settings |

Good places to start changing things in `game.js`:

- `ITEMS`, `COST`, `REACH`: what can be built, its price, and how far it spreads colour
- `FOLK`: villagers, their lines and trades
- `FOES`: night creatures, their lines and what they like
- `LEVELS`: the six islands: colours, tree shapes, how many trees and rocks, weather, and the line said on arrival
- `BOSSES`: one boss per level: name, look, what it likes, its attacks (`moves`) and lines
- `W`, `H`, `ZONE`, `SEA0`, `SEA1`, `MZ`: the map size, the building land (everything left of `ZONE`), the strip of sea, and where the raw materials island starts
- `HOMES_NEED`, `COLOUR_NEED`: how many homes with someone living in them, and how much colour, before a level's boss comes
- `TOWNSFOLK`, `LEVEL_SAY`: the people who walk the town by day, and what they say
- `TIDE_IN`, `TIDE_OUT`: when the tide covers the sand on the beach (you can still wade through it, at half speed)
- `DAY`, `DUSK`, `NIGHT`, `DAWN`: length of the day in seconds
- `battle()`: the dodge patterns
- `SEASONS`, `SEASON_DAYS`, `WXODDS`: seasons, how long they last, and how likely each weather is in each
- `MAXH`, `ROOF_AT`, `ROOF_MAX`: how tall walls can go, how tall they must be before a room can take a roof, and how many tiles a roof can cover
- `ROOF_STYLES`, `RC`, `drawRoof()`: the roof styles (shingles, flat, cone, dome), their colours, and how each is drawn
- `KID_AT`, `KIDS_EACH`, `KIDS_MAX`, `KID_YEAR`, `KID_STAGE`, `KID_TALK`: when a couple can have a child, how many, how fast they grow, and what they say
- `QUIZ`, `FAVOURS`, `HOLIDAYS`, `HOURS`, `EXHIBITS`, `EMOTES`: the couple's quiz questions, the staff favours, the holidays, the opening hours, the museum cases and the emotes
- `BLD`: the town buildings: name, size in tiles, cost, colours, and each room's furniture (`props`) and staff (`npcs`, with what they say and what they can do for you); `drawBld()` draws the outside and `drawRoom()` the inside. `TRADES` and `TIPS` are the shop's swaps and the librarian's tips
- `FURN`, `FURN_ART`: the furniture pieces, their costs, and their pictures as rectangles (`drawRug()` for rugs). `CODES` lists every kind of thing a tile can hold; a tile is sent online as two bytes, so there is plenty of room for more
- `PILLOW`, `PILLOW_EACH`: the bedtime questions and answers, and how many each player answers before the night goes by
- `KISS_AT`, `SLEEP_AT`, `LOVE_PTS`: love points needed before kissing and before sharing a bed, and how many points each action gives
- `FESTS`, `WISHES`, `THANKS`, `PETTED`, `VISITS`: the festival names, shooting-star wishes, and what townsfolk and pets say
- `GIFTS`, `LETTERS`, `WANTS`, `REQ_THANKS`, `CONSTS`: what is in a gift, the letters in the mailbox, what townsfolk ask for, how they say thanks, and the shapes in the night sky
- `TUNE`, `CHORDS`: the music box's notes, and the four chords the piano's keys follow
- `MEAL_MAX`, `NOTE_MAX`, `NOTES_MAX`, `BOOK_MAX`: most meals kept, letters in a note, notes on an island, and entries in the memory book
- `NAME_MAX`, `PET_NAME`, `THINGS_MAX`: letters in a house name and a pet's name, and how many signs, music boxes and gifts an island keeps text for
- `LOOPS.lull`, `ambience()`: the indoor night lullaby, and the rain, waves, birds, crickets and fire sounds
- `NEAR`, `FAR` in `voice.js`: how far voices carry, in pixels

## How a game goes

- Each level has a big building land, three screens by three, and the view follows you whichever way you walk. Every tile of it can be walked on: it is grey until you bring the colour back. Trees, rocks and boulders grow only on the raw materials island, across a wide strip of sea. Nothing can be built on water, so the boat is the only way across, and nothing can be built where the boat is.
- The boat waits at a pier. Hit it to get in: the first one in steers, anyone else rides along. Hit next to land to get off; when the one steering gets off, everyone does. If the boat is on the other side, hit the water at an empty pier to call it back.
- Floors and grass both bring colour back. Grass costs a seed, and sown over a floor it turns it back into grass.
- Paths, 1 stone a tile, bring colour back like floors. Tiles of the same kind side by side join up, with a kerb along the edges. Hitting one takes it up and gives the stone back. They are drawn in code onto the ground picture, so they cost no image memory.
  - Road (cobbles): for vehicles. Townsfolk walk around roads; players can cross them.
  - Footpath (paving slabs): for people on foot. Players walk 25% faster on it, and townsfolk like to stroll along it. A lamp can stand on it.
  - Cycle track (red, with a dashed line that follows its turns): for bikes. Townsfolk keep off it; players can cross it.
  - Roads and cycle tracks are kept clear: nothing can be built on them, except vehicles. No path goes inside a roofed house, and no floor, grass or crops go on a path.
- Vehicles: a Car (4 wood, 4 stone) is built on an empty road tile and a Bike (2 wood, 1 stone) on an empty cycle track tile, up to 8 on an island. Face one and press the love key to get in; the direction keys drive (a car about twice walking speed, a bike a bit slower), and it only goes along its own kind of path, lining itself up at turnings. Hit sounds the horn or the bell. The love key again parks it where it is, and you step out to the side. A parked vehicle stands in the way, and hitting it takes it apart for its cost back. Online, the one driving is pose 6 (car) or 7 (bike) in the flags byte, and where the parked ones stand and who is in which go with the island's stats; if a driver leaves, their vehicle is parked where they last were on the road. Vehicles are drawn in code (an open-top car with the driver showing, a bike with its rider), so they cost no image memory.
- Zebra crossings and traffic lights: a Zebra crossing (1 stone) is painted on a road tile. Cars stop before it while anyone on foot is on it (players, townsfolk or pets), nobody may park on it, and it is the one bit of road townsfolk walk on: now and then they cross the road there. Hitting it makes it plain road again, for the stone back. A Traffic light (1 wood, 2 stone) stands right beside a road or cycle track, and blocks the way like a lamp. It is green 6 seconds, amber 2, red 8, by the island's clock, so everyone online sees the same colour. A light above or below a road is for traffic going left and right; one to the side of a road is for traffic going up and down, and the two kinds take turns, so round a crossroads only one way is green at a time. On red, nothing drives onto the road tile beside the light, or onto a crossing just along from it, so a light can stand at the kerb by a crossing: townsfolk then wait at the kerb until the cars have red. The light is drawn in code and glows a little at night. A zebra crossing is floor 6 in the tile code, and the light is one more object code.
- Town buildings: one item on the bar, Town building, opens a menu of nine, one of each per island, each with its own price: Hospital (80 wood, 60 stone, 15 by 8 tiles), Museum (70, 55), Cinema (60, 45), Party club (55, 40), Restaurant (50, 30), Library (45, 35), Gym (45, 30), Shop (35, 25) and Café (30, 20), the smallest 7 by 5. Face up and place it: the door goes on the tile in front of you and the building stands behind it. It needs plain land or grass with nothing on it, away from the sea and the map edge. Its footprint blocks walking. Hit it ten times in a row to take it down for its cost back.
  - Face the door and press the love key to go in; a second player on the same computer comes in too. Online, each player goes in on their own. Inside is one small room you walk around in, with staff to talk to: face someone and press the love key for what they can do. The nurse gives a check-up (cures a cold and tiredness), and the beds let you rest. The museum guide tells you a memory from the book. The cinema has films and popcorn, the club a DJ, a bar and a dance floor (it opens at dusk and everyone is sent out at sunrise). The restaurant waiter brings dinner, 2 crops once a day. The librarian has stories and tips. The gym coach runs a five-second workout that makes you 20% quicker for the rest of the day. The shop swaps wood, stone, seeds and crops. The café has cocoa (warms you up) and coffee (quicker for a minute and a half). Walk out through the gap in the bottom wall.
  - Opening hours, by the island clock: the museum 9am to 6pm, the cinema noon to midnight, the restaurant 11am to 11pm, the library and the shop 8am to 8pm, the gym 6am to 10pm, the café 6am to 6pm, the club dusk to sunrise, and the hospital day and night. A shut building has a SHUT sign and a dark door, and everyone inside is sent out at closing time.
  - Townsfolk pop in by day: the café, gym, shop or library in the morning, the restaurant, museum and others by day, the cinema, restaurant or café in the evening. They sit on a free seat or stand about, stay half a minute or so, and can be talked to like the staff. At most two in a building at once.
  - Favours: one member of staff in each building needs something once a day (4 wood for the nurse's new bed frame, 2 crops for the popcorn machine, and so on). "Help out" in their menu hands it over, and they give something else back. The first favour in each building goes in the memory book.
  - The museum hall: eight glass cases along the front fill up as the island's story goes on, one keepsake for each guardian calmed, one for the first kiss and one for the first night side by side. Face a case for what it is, or how to fill it; Mira the guide shows you round.
  - Three games for two players (they must both be in the room; one game at a time on the island): the couple's quiz at the cinema (Rex the usher), six questions where one of you answers about yourself and the other guesses, +2 love for each match, and the best score is kept; a dance-off at the club (DJ Vee), 24 arrows for everyone in the club, pressed with the direction keys as they reach the line (2 points for perfect, 1 for good), +2 love for each pair taking part; and arm wrestling at the gym (Coach Max): press hit as fast as you can, 15 ahead wins, or whoever is ahead after 12 seconds, +2 love either way.
  - Two players dancing together at the club, sitting side by side at the cinema, or sitting at one table in the restaurant or café get +1 love every 8 seconds. Opening each building and each one's first visit go in the memory book.
  - Buildings are drawn in code, as are their rooms and staff, so they cost no image memory. After dark their windows light up.
- A roof goes on a closed room of up to 1000 tiles (a great hall fits) whose walls are at least 4 high. Floors inside make no difference. While you hold the roof, the line under the island says what the room in front of you still needs: gaps in its walls (marked in red), walls that are too low (marked in red), or too many tiles inside, and how many. Placing it opens a menu of styles: shingles, flat, cone or dome. Placing it again on a roofed house changes the style for free. The styles are drawn in code, not from the sprite sheet, so they cost no image memory.
- Inner walls divide a house into rooms. They are not outer walls, so they need no height and the roof stays up; doors can go in them. A wood or stone wall placed inside a roofed house would bring the roof down, so it is refused, with a hint to use the inner wall. From outside, only the doors in a house front wall show on its roof; back, side and inner doors are hidden under it. Inside, only the room you stand in opens (in a doorway, the rooms on both sides); the other rooms of the house are dark inside their walls, and nothing in them is drawn.
- Locks: stand inside a room, face its door and place a Door on it to lock it (free); place again to unlock. A locked door shows a padlock and blocks everyone: players, townsfolk and night creatures. From outside, hitting it only knocks while someone is inside; with nobody inside, it opens. The lock is the door tile height (doors have none otherwise), so it is saved and sent online with the walls.
- Night creatures float over everything except walls, inner walls and locked doors, so a closed house keeps them out. Townsfolk only stroll to spots in plain sight, give up on a spot if a wall is in the way, and all head home together at dusk.
- Furniture: one item on the bar for a couch, table, bookshelf, kitchen counter, TV, plant, rug, chair, wardrobe, fireplace, piano, music box, clock, mailbox, bathtub, hammock, wind chimes, sign, gift box or campfire. Rugs can be walked on and join the rugs beside them into one carpet. Placing it opens a menu of the pieces with their costs; it starts on the last one chosen. Pieces block walking, cannot stand in front of a door, and hitting one gives its cost back. They are drawn as a few rectangles in the island colours, so, like the roof styles, they take no image memory.
- Emotes: Q (K for player 2, or the Feel button on the touch pad) opens a list: a heart, a note, !, ?, Zzz, ha ha or hello. It shows as a bubble over your head for three seconds, to everyone on the island.
- Holidays, by the computer's own calendar: Christmas (24 to 26 December, with snow in the air), New Year (31 December and 1 January, with fireworks at night), Valentine's Day (holding hands, hugs and kisses count double), Halloween, and the island's birthday (the date it was first played). The buildings are strung with lights, the townsfolk say so, and the first time the island sees each one it goes in the memory book.
- The love key (E, or L for player 2) uses whatever you face; with nothing to use and someone next to you, it opens the love menu:
  - A couch or chair: sit down. A couch has room for two: a second player can sit down next to the first. Two players sitting together get +1 love every 10 seconds. A TV within a few tiles of someone sitting comes on and plays four little shows in turn. Moving gets you up; a direction key still held down from walking over does not count, so you can sit, lie down or get into a bath without letting go first. Sitting on a couch for a while at night, you nod off; moving wakes you.
  - A kitchen counter: cook 2 crops into a meal (up to 9 kept, shown in the header). The love menu then offers "Share a meal": if the other says yes, it is eaten, +4 love. Two players sitting on chairs at the same table have a tea party instead: +6 love (the love menu reaches across the table). Facing a townsperson, the love key gives them a meal, and they give 3 wood, stone or seeds back.
  - A table: read the note left on it, leave a new one (up to 80 characters), or take it away. Tables with a note show a slip of paper.
  - Water: fish. Wait for the float to bob under, then press the love key (or hit) quickly. A fish counts as a crop. Moving stops fishing.
  - A calmed creature: the first press adopts it as your pet (one each). It follows you, a step behind, wearing a tag in your colour, and still waters dry crops. Press again for a small menu: Pet it, Name it (the name is used whenever it speaks and on its menu), or Let it go, and it goes back to wandering the island (you can adopt it again later).
  - A piano: sit down to play. The number keys are a real keyboard from middle C: 1 to 7 play C, D, E, F, G, A and B, and Shift with 1, 2, 4, 5 or 6 plays the sharp (C#, D#, F#, G#, A#). The - and = keys move down and up an octave, from octave 2 to octave 6 (it starts at 4). The four direction keys each play a note of the chord of the moment (four chords in turn, two seconds each), so whatever you press fits. The music rests while you play, and everyone close by hears it. The love key gets you up.
  - A music box: write a tune of 16 notes (click a step to change its note, shift-click to go back). Close by, it plays instead of the music.
  - A clock: tells the day, the season and the time of day. Its hands and pendulum move.
  - A mailbox: once a day a letter from one of the townsfolk, with two seeds in it. The flag is up while a letter waits.
  - A bathtub: a bath, with bubbles. There is room for two: a second player can climb in with the first, and bathing together is +1 love every 6 seconds. It warms you right up on the polar island. Townsfolk do not use it.
  - A hammock: climb in and it rocks you, to the lullaby; after a while you doze. On a clear night you can watch the stars from it.
  - Wind chimes: ring them. They also ring by themselves in the wind, and now and then on a still day.
  - A sign: name the house (up to 24 letters). Anyone walking past sees the name.
  - A gift box: whoever places one has wrapped it. Someone else opens it with the love key and finds a little present inside, and 3 wood, stone or seeds; the two of them get +3 love.
  - A campfire: built outside from 2 wood and 2 stone. It lights the night like a lamp and warms you. At night, with someone by it, a couple of townsfolk come and sit round it and tell stories.
  - Snowy ground (in winter, or on the polar island) or sand, with nothing on it and nobody next to you: build a snowman or a sandcastle (with someone next to you, it is in the love menu). Both last three days (a snowman melts sooner if spring comes); hitting either knocks it down.
  - A townsperson with a "!" over their head wants something today: 4 wood, 3 stone, 2 seeds, 2 crops or a meal. Press the love key next to them to hand it over, and they give something back. Talking to them (hit) tells you what they need. One a day.
  - Standing on a rug: lie down (from the love menu if someone is next to you). On a clear night out of doors the sky fills the view, and now and then a star shoots across: press the love key to make a wish. Lying side by side, a wish is +3 love.
- Children: once a pair has over 500 love, the love menu has Have a child. The one who picks it types the child's name (up to 16 letters), and the other is asked, and says yes with the love key: +10 love, and it goes in the memory book. Up to three children for each pair, and six on the island.
  - They grow by the island's own calendar, a year every 12 days (four seasons of three days): a baby for the first year, carried in a parent's arms; a toddler to 3; a child to 13; a teenager to 20; then grown up, at 240 days (about 16 hours of play). Each step is announced and goes in the memory book. They are drawn in a few rectangles, taller as they grow, with their own hair and skin, in one parent's colour.
  - They follow one of their parents about, a step behind (the other parent, if that one is not playing). At night they nap by the nearest bed or fire. They go into buildings, cars and the boat with you, out of sight, and come along to every island. Grown-ups water dry crops on the way, like pets.
  - Hit facing a child to talk to them; what they say depends on their age. The love key facing one opens a menu: Hug (a parent's hug is +1 love for the pair, once every 30 seconds), Come with me (or Pick up, for a baby) and Stay here, which leaves them waiting on that spot (a baby in a little basket) until a parent comes back for them. Next to the other parent, the love menu has Hold and the baby's name, to take them. The name of the child nearest you shows over their head.
  - The memory book's page for each pair lists their children, with their ages.
- The love menu also has Spank, once a pair has over 150 love: a cheeky spank, with no asking, a smack and a jump, +1 love (once every 20 seconds).
- The love menu also has Dance: two players dancing close together get +1 love every 8 seconds. Moving stops the dance. On a windy day out of doors the love menu has Fly a kite; two players flying kites side by side get +1 love every 10 seconds. The kite comes down when the wind drops, or reel it in from the menu. Sharing a meal while both of you stand on a rug out of doors by day is a picnic: +6 love instead of 4.
- The fireplace burns all the time. It lights up the night like a lamp, warms you on the polar island, keeps creatures off, and two players standing close together by it get +1 love every 12 seconds.
- At night, the front walls of a roofed house with a lamp or fire inside have lit windows. Indoors at night the music turns into a soft lullaby. The island has quiet sounds of its own: rain (muffled on the roof when indoors), waves near the sea, birds by day, crickets at night, and the crackle of a fire. Only one tab plays sound: a tab in the background is silent (an online host tab keeps the game running there), and with two windows of the game open, the one you used last plays.
- When rain stops on a clear day, a rainbow comes out for about a minute. After rain, puddles lie about for a couple of minutes, and walking through one splashes. On clear mornings the grass sparkles with dew. The light turns gold in the last of the afternoon and pink at sunrise. Walking leaves footprints in sand, and in the desert and the snow; they fade after a while.
- While stargazing, two shapes show in the stars each night (the Kite, the Teapot, the Little Boat, the Heron, the Lantern and the Sleeping Cat). Seeing one for the first time goes in the memory book.
- Photo (a button at the top) saves a picture of the island as it is now, twice the size, to your downloads.
- Walking into a house tells you how cosy it is, from 0 to 5: different kinds of furniture, rugs, plants, lamps and a fire each make it cosier. It is said again only when it changes. Townsfolk prefer to visit cosier houses, and say what they think.
- Townsfolk stop to listen when someone plays the piano close by, sway to it, and dance at festivals. In the rain they carry umbrellas, and in the cold they wear scarves. Players open an umbrella in their own colour too, whenever it rains or storms and they are out of doors; under any roof (indoors, or in a doorway) it folds away. At night a pet naps by the nearest fire or bed, and follows you again by day.
- Seasons: on the first island, petals drift in spring, fireflies are out in summer, leaves fall in autumn, and in winter snow lies on the roofs (on the polar island, always).
- On the middle day of every season there is a festival: the Blossom Fair, Lantern Night, the Harvest Supper and Winter Lights. From dusk, strings of paper lanterns hang between lamps and the townsfolk stay out late; at nightfall sky lanterns rise, no creatures come, and every pair standing together gets +3 love.
- Peaceful (a button at the top, for the host): no creatures come ashore at night. The guardian of the island still comes once the town is ready, since calming it finishes the island.
- Memories (a button at the top) is a book the island writes itself: firsts (hand held, hug, kiss, a shared bed or meal, a picnic, a dance, a pet, a fish, a note, a roof, a fire, a gift, a letter, a tea party, a shared bath, the first road, footpath and cycle track, the first car and bike, the first zebra crossing and traffic light, a tune, a house name, a rainbow, a shape in the stars, helping a townsperson, villagers moving in, townsfolk visiting), wishes, festivals and islands finished, with the day and season. It keeps the latest 60 and is saved with the island. At the top, a page for each pair of players: what they are now (Just met, Friends, Sweethearts, Head over heels, Soulmates, Two halves of one heart, Forever and always, by love), the day they met, how many hugs, kisses, meals, nights side by side and games they have had, their favourite building, and their best quiz score.
- As the town grows, townsfolk come out of the doors by day: one for each home, and one more for every five lamps, up to ten. They walk about and go back in at dusk. Hit next to one to talk: they each have their own things to say, and they talk about the weather, the island and how the town is doing. Now and then one walks into a house whose door is not locked, finding the way round walls and through doors, sits on a couch or chair a while, says hello to whoever is near, and leaves.
- A bed goes inside a closed room. Two players with over 100 love can ask to sleep in it together (from the love menu, next to the bed). In bed you talk: one picks a question from three, the other picks one of three answers, and you swap. There are over a thousand questions, each with three answers, and each night offers the next eighteen, so it takes about two months of nights to hear them all. They are in `public/pillow.txt`, fetched the first time anyone gets into a bed, so they cost no memory or download until then; if it cannot be fetched, eighteen built into the game are used. Each answer is +1 love. Once each of you has answered three, you fall asleep, and once everyone on the island is asleep the night goes by, with +5 love for each pair. "Get up" in the menu, or the love key while it is not your turn, gets you up. Nobody can sleep through the night a boss is due.
- Two players on one keyboard share one view, so they cannot walk more than a screen apart.
- The boss comes once the town is big enough: enough homes with someone living in them (4 on the first island, one more on each after) and a quarter of the building land coloured in. The header shows how close you are. Each player faces it alone, one at a time, and the level is done once everyone has calmed it. Whoever faints rests until the next night. Saying the same thing twice in a row does nothing.
- Then a plane lands on the west of the building island. Everyone stands next to it to fly to the next level, or back to an old one. The chest and love points come along; each level keeps its own buildings.
- Each level has one twist: the beach tide covers the sand at midday, the jungle is dim and busier at night, the desert dries watered crops, mountain gusts push you about, and the polar cold sends you back to the middle unless you stay near lamps or under a roof.
- Only one level is in memory at a time. The others are saved as short strings, about 20 KB each, and a level's colours, trees and boss are painted into the same places in the sprite sheet, so more levels cost no more memory. Only the part of the ground around the view is kept as a picture, in a canvas a tile bigger than the screen, so the big map uses less image memory than the old small one.
- An island saved by an older version keeps its houses: its building land is set down in the middle of the new, bigger one. Old trees and rocks on it are cleared, and the water around it becomes land.

A new kind of tile also needs a letter in `CODES`, which is how tiles are sent online, two bytes each.

## How online play works

The server never runs the game. The host's browser owns the island; guests move themselves and send short actions. Each island code gets its own Durable Object, which passes messages along and stamps who sent them.

- Positions go out as bytes, 12 times a second at most, and only when something moved. Tiles are sent only when they change; a guest joining gets the whole map as one short base64 message, two bytes a tile.
- If the host leaves, the next player takes over and the island carries on. Nobody's own saved island is overwritten.
- The Leave game button at the top saves and goes back to the start screen. Online, it asks first, then takes you back to your own island.
- A dropped player reconnects to the same place.
- Wall heights and roofs go out as bytes too, one per tile, and only when they change.
- The level, the boss turns and the boat (where it is and who is in it) go with the rest of the island's state. The one steering sends their own position, and the boat goes where they are.
- The buildings go with the island's stats, as building number and spot. A player inside a room sends their room position with 1200 added to y (the map is far smaller), so the others know they are inside and which room from the stats. Going in, coming out, and asking the staff for anything are short actions to the host. Opening hours go by the island clock, which everyone shares. Townsfolk in a building go with the stats, as do the pair pages of the memory book and the museum cases.
- Emotes, quiz answers, starting a game and game scores are short actions to the host, who passes emotes on to everyone. The quiz question goes only to the player who answers it. A dance-off sends everyone the same random seed, so each device makes the same arrows and keeps its own players' score, sending only the total at the end; arm wrestling sends each player's press count a few times a second.
- Children go with the island's stats: name, parents, birthday, looks, who they follow and where they were told to stay. Every device works out where they walk from the players' positions, so they cost no messages while you move. A guest's child name goes through the server like a pet's name (stamped, cut, hidden characters removed); the hug, come and stay are short actions to the host.
- In bed, a guest sends which of the three questions or answers they picked (0, 1 or 2); the host works out which question that is, the same way the guest did.
- Voice is only on while both players have their mic on, and gets quieter with distance. The sound goes straight between the two browsers (WebRTC), so players on an island can see each other's network address. The server only passes along the set-up messages, and only between two players whose mics are both on. A Cloudflare STUN server helps browsers find each other. Some strict networks block direct connections, and then voice cannot connect; fixing that needs a TURN relay server, which this does not have yet.
- Hold hands, hug, kiss and sharing a meal are always asked first, and only happen if the other player says yes.
- Sitting, lying down, fishing, dancing and playing the piano go out with each player's position, so everyone sees them. Cooking, fishing, wishes, pets, piano notes, gifts, the mailbox and townsfolk requests are short actions to the host; the host passes piano notes on to everyone close enough to hear. A note, a house name, a pet's name or a tune a guest writes goes through the server, which stamps who wrote it, cuts it to 80 characters and removes hidden characters, and passes it to the host only. Only the pet's owner can name it. The memory book goes out whenever it changes.
- Chat goes through the server, which stamps who sent each line and passes it to everyone on the island. Press Enter or T to chat and Escape to stop. Lines are cut to 120 characters, hidden and line-break characters are removed, and each player can send one line every 0.6 seconds. Nothing is stored.
- Limits: 4 players per island, 60 messages a second per player, small message sizes, and connections only from the game's own site.

The host's browser is trusted, so a modified host could cheat on their own island. That is fine for friends, not for ranked play.

## Font

Pixelify Sans, SIL Open Font License 1.1. See `public/pixelify-LICENSE.txt`.
