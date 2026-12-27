# How to add things to the game

The code of the game is in `web/game/js/`. It is plain JavaScript modules without any build step or dependency, and all of it runs in Node too, without a browser. Read [DESIGN.md](DESIGN.md) for what the game is, [STORY.md](STORY.md) for who owns what, and [ART.md](ART.md) for sprites.

Positions: maps count in **tiles** of 16 pixels, and things in the world (`entity.x`) in **pixels**, for the middle of their box. A screen shows 20 x 10 tiles. Time is in **ticks**, 60 per second.

## Where things go

| To add | File |
| --- | --- |
| A dungeon or a house | `maps/<name>.js` with `defineRooms` |
| A region of the world | `maps/world/<region>.js`, painted with a `Builder` (`world/builder.js`) |
| An enemy | `enemies/<region>.js`, a class that extends `Enemy` (`entity/enemy.js`) |
| A guardian or mini-boss | `bosses/<dungeon>.js`, a class that extends `Boss` (`entity/boss.js`) |
| A new kind of thing | a class that extends `Entity` or `Actor`, added with `register(name, Class)` |
| Conversations | `story/<region>.js`, with `addTalks({ name: function* (c, npc) {...} })` |
| Items | `data/items.js`. People: `data/people.js` |
| A screen | `scenes/<name>.js`, with `addScene` |

Each folder has an `index.js` that imports its files. Everything that exists is added by importing it.

## Tools to see and test

Run these from `backend/`:

```bash
node game/tools/mapshot.mjs oak --out /tmp/oak.png            # a picture of a whole map (--room NAME, --rect x,y,w,h, --scale N, --grid)
node game/tools/sheet.mjs mumble --out /tmp/mumble.png        # every frame of a sprite
node game/tools/check.mjs oak                                 # mistakes in a map, and a visit to each of its rooms
node game/tools/solve.mjs oak --have fork                     # what can be reached, in order, and what cannot
```

`game/tools/sim.mjs` plays without a browser:

```js
import { startSim } from "../tools/sim.mjs";
const sim = await startSim({ map: "oak", spot: "start", state: { fork: 1, tools: ["cymbal"], tool: "cymbal" } });
sim.goTo(12, 5);            // walk to a tile of the map, around walls. Returns false if it cannot
sim.hold("right", 30);      // hold a button for some ticks (up down left right attack tool roll menu map prev next)
sim.tap("attack");
sim.wait(60);
sim.talk([1]);              // read all the texts until the scene ends, giving these answers. Returns the texts
sim.game.immortal = true;   // nothing hurts Chip
sim.fight();                // hit everything until the room is clear or the guardian is free
sim.world.load("oak", { x: 45, y: 6, dir: "up" });   // go somewhere at once
sim.shot("/tmp/oak.png", 3);  // what the player sees. Look at it!
new Solver({ state, within: { map: "world", x: 160, y: 106, w: 80, h: 54 }, only: ["world", "coast_shop"] });  // one region (tools/solver.mjs)
```

Always look at pictures of what you make. A thing that passes the tests can still look wrong.

## Maps with rooms

`defineRooms` in `world/map.js` explains every option at its top, and `maps/test.js` is a small example. In short:

```js
defineRooms({
  id: "oak", name: "Hollow Oak", theme: "oak", music: "oak", dungeon: true, dark: 0,
  legend: {                                   // small letters and digits: objects that every room can use
    m: { type: "mumble" }, p: { type: "pot" }, t: { type: "torch", lit: true },
  },
  rooms: {
    hall: {
      at: [1, 2],                             // column and row in the grid of rooms. size: [2, 1] for a wide one
      tiles: `
        ####################
        #..p............p..#
        ...`,                                 // 10 rows of 20 characters for each screen
      legend: { c: { type: "chest", item: "key", id: "c", hidden: true } },
      exits: { n: "key", e: "open", s: { kind: "open", at: 9 } },
      logic: [{ when: "clear", do: { show: "c" } }],
      dark: 0.8, music: "cave", name: "...", weather: "spores",   // all optional
    },
  },
  spots: { start: ["hall", 9, 8, "up"] },
});
```

- **Walls**: a wall shows its front face, two tiles high in the drawing, where there is floor to its south, so leave the top row of a room as `#` and do not put things in the first row of floor that would be hidden. Exits are cut into the wall for you: two tiles wide, at columns 9 and 10 or rows 4 and 5 unless `at` says otherwise. The tiles around an exit inside of the room must be free.
- **Exits** need one on each side. Kinds: `open`, `key`, `boss` (needs the clef key), `shut` (opens with logic), `crack` (a drum opens it), `oneway`. Put the same kind on both sides, except for `shut`, where the other side can be `open`.
- **The way in** of a dungeon is a `warp` object in the wall of the first room: `{ type: "warp", to: "world", spot: "door:oak", w: 2 }` on floor tiles at the south edge.
- **Tiles**: `world/tiles.js` lists the characters: `.` floor, `,` other floor, `#` wall, `~` water, `-` shallow, `_` pit, `A` lava, `@` ice, `(` mud, `!` spikes, `$` carpet, `^ v < >` belts, `+ |` bridges, `/` stairs, `T P Y D` trees, `B` bush, `"` tall grass, `O` cracked boulder, `R` heavy rock, `W` web, `Z` thorns, `K` hook post, `L` ledge, `I` pillar, `X` crate, `J` black ice, `U` cracked wall, `N` table, `V` shelf...

### Logic

```js
logic: [
  { when: "clear", do: { open: "n" } },
  { when: ["torch:a", "torch:b"], do: [{ show: "chest1" }, { sound: "secret" }] },
  { when: "plate:x", do: { open: "e" }, else: { shut: "e" }, keep: false },
]
```

`world/logic.js` lists every condition and action at its top. Rules that happened are remembered in the saved game, unless `keep` is false. Doors with logic must be of the kind `shut`.

Tiles that change for a whole map, such as the level of the water, are `changes`: `changes: [{ when: "tide_low", undo: true, room: "pool", swap: { water: "shallow" } }]` (see `World.#tickChanges`). `when` is a condition, such as a flag that a lever sets.

### Conditions

They are in `check()` of `world/progress.js`: `"flag"`, `"!flag"`, `"voice:bass"`, `"voices:3"`, `"tool:hook"`, `"gear:gloves"`, `"item:letter"`, `"charm:moon"`, `"melody:rain"`, `"sky:night"`, `"fork:2"`, `"notes:50"`, `"signal:map:x"`, a list of them, or a function of the world. Any object of a map can have `when`, and is only there if it is true when it comes into the world. With `live: true` it also comes and goes at the moment when the condition changes, in front of the player (props too).

## The world

`maps/world/<region>.js` exports `{ id, name, x, y, w, h, theme, music, weather, paint(b) {...} }`. `paint` gets a `Builder` whose positions count from the corner of the region. Its methods are explained in `world/builder.js`: `set`, `fill`, `blob`, `area`, `path`, `scatter`, `forest`, `plateau`, `rows` (draw with characters, with a legend), `prop`, `building` (with a way in), `object`, `foes`, `spot`, `change`, `seal` (closes the borders, except the gates of `maps/world/gates.js`), `gate(id)`.

- The world has no rooms, so it has no logic: use `b.change(when, x, y, w, h, tile)` with flags that levers and crystals set (`{ type: "lever", flag: "gate_east" }`).
- Things appear when they are about to come into the picture, and enemies come back when the player leaves and returns.
- `b.building("house_a", x, y, { to: "viola_house" })` puts a building, its way in, and the spot `door:viola_house` for the way back. Inside, the way out is `{ type: "warp", to: "world", spot: "door:viola_house", w: 2 }`.

## Kinds of thing

Each one lists its properties in a comment above its class.

- `entity/objects.js`: `chest` (item, big, hidden + id), `item`, `crystal` (id, toggle, time, flag), `plate` (id, stay, heavy), `lever` (id, flag), `torch` (id, lit, time, sprite), `block` (id, slides, once, dirs, goal), `colour_block` (colour, signal), `pot` (item, under, id), `rock` (needs the gloves; under), `decor` (any sprite, with text), `jet` (dir, on, off, beat), `platform` (path, speed, size).
- `entity/places.js`: `npc` (who, talk, walks, dir, reach), `sign` (text), `warp` (to, spot, w, h, open + text), `doorway`, `trigger` (run, once, if, w, h), `shrine` (bell, name), `cricket` (n), `critter`.
- `entity/special.js`: `songstone` (melody), `sprout` (item, tiles), `glint` (item), `beam`, `falling`, `seal`.
- `world/loot.js`: `pickup` (kind: note1, note5, note20, heart, drum).
- `entity/shot.js`: `shot`.
- `entity/machines.js`: machines for dungeons. `beat` is `4` (one beat of every four), `[1, 3]` (one beat on, three off) or `[0, 2, 3]` (these beats of the bar), with `offset`. `signal` makes them work only while it is on.
  - `gear` (size, dir, solid) is decor, `spin_gear` (size in tiles, dir, speed) turns who stands on it, also over a pit.
  - `beat_block` (on, bar, colour; `floor: true` for a floor over a pit).
  - `crusher` (beat, dir, length, damage).
  - `bellows` and `fan` (dir, length, wide, strength, beat or signal).
  - `cannon` (dir, beat, sprite, speed, damage).
  - `beam_source` (dir), `mirror` (face: "se", "sw", "nw", "ne"; push, fixed) and `beam_target` (id, stay): signal `beam:<id>`.
  - `echo_statue` (id, notes: "up left a") and `tone_stone` (tone: "a", "up", "down", "left", "right"): signal `song:<id>`.
  - `spinner` (length, count, speed, start, sprite: "ball" or "blade").
  - `ghost_wall` (tile, clue): put it on a tile of floor in a wall.
  - `crumble` (time, back, theme): a floor that falls, over a pit.
  - `bounce_shroom` (dir, tiles).

To make a new one, extend `Entity` (still) or `Actor` (moves, can be hurt), and `register` it. The parts to write are `tick()`, `draw(screen)`, `onHit(hit)` (return whether it was hit; `hit.kind` is `fork`, `spin`, `cymbal`, `blast`, `fire`, `sun`, `ice`, `hook`, `throw`, `shot`), `onTouch(player)`, `interact(player)`, `onPush(dir, player)`, and the fields `solid`, `wall`, `layer`, `light`, `weight` (plates feel it), `hookable` (`"pull"` or `"take"`).

## Enemies

```js
class Mumble extends Enemy {
  static stats = { hp: 2, damage: 1, speed: 0.6, w: 12, h: 9, sprite: "mumble", critter: "critter_frog" };
  *brain() {
    while (true) {
      yield* this.untilBeat(2);                 // they move with the music
      if (this.near(90)) { ... yield* this.leap(x, y, 22, 2.4); }
      else yield* this.wander(40);
    }
  }
}
register("mumble", Mumble);
```

A hit of the first fork takes 1, and 2 in time with the music. The Silver Fork takes 2, and the golden one 3. `damage` is in halves of a heart. The pieces for brains are at the end of `entity/enemy.js`: `untilBeat`, `walkFor`, `walkTo`, `wander`, `leap`, `shoot`, `linedUp`, `faceTarget`, `near`, `world.pathTo`. **Every attack must be announced** with a pose, a shake or a sound, at least 20 ticks before it can hurt. Sprites look to the left, or have an animation for each side (`move_left`, `move_up`...).

After a stun, frost or sleep, `brain()` starts again from its top, so set there what it changes (`this.mood`, `this.guard`...).

Guardians extend `Boss` (`entity/boss.js`), which gives them their arrival, life bar, phases, open moments (`yield* this.rest(ticks, blows)`), and their end with its reward. Put one in its room with `{ type: "grumbole", when: "!boss:grumbole", reward: ["heart_full", "voice_bass"], exit: { to: "world", spot: "door:oak" } }`.

## Talking and scenes

```js
addTalks({
  *reed(c, npc) {
    if (!c.is("met_reed")) {
      yield* c.say("reed", "Fish don't bite in silence.", { mood: "sad" });
      c.flag("met_reed");
    }
    const answer = yield* c.ask("reed", "Care to try?", ["Yes", "No"]);
    if (answer === 0 && c.pay(10)) yield* c.scene("fishing");
    if (c.take("pearl")) yield* c.give("flippers");
  },
});
```

`world/cutscene.js` has it all: `say`, `ask`, `give`, `reward`, `take`, `pay`, `walk`, `face`, `pose`, `emote`, `hop`, `spawn`, `remove`, `pan`, `panBack`, `fadeOut`, `fadeIn`, `travel`, `song`, `sound`, `shake`, `together`, `scene`, `is`, `flag`, and `yield 30` to wait. Moods depend on the face: `calm`, `happy`, `sad`, `angry`, `surprised`... An npc without a `talk` function can have texts: `talk: ["One.", "Two."]` (each talk says the next one), or `talk: [["First box.", "Second box."]]`.

Jingles go over the music; `noHome: true` in the options of a map forbids the song Homecoming there.

Texts are at most 90 characters, and appear in boxes of three lines. Colour words with `{y}gold{/}`. `{attack}`, `{tool}`, `{roll}`, `{menu}` and `{name}` are filled in.

**Tell the solver.** What code gives cannot be seen in a map, so write it next to the person or trigger: `{ type: "npc", who: "brine", talk: "brine", needs: ["item:pearl"], gives: ["flippers"], sets: ["met_brine"] }`.

A quest for the notebook of the player is added with `addQuests` (see `story/quests.js`). A step can have the place to go to as its third part: `[condition, text, { x, y }]`, in tiles of the world. To put something into a map that is not yours, such as a messenger of your quest, use `addObjects(mapId, [...])` of `world/map.js`.

`townie` (`entity/things-meadow.js`) is a person who dozes until a Voice is free and then dances: good for the crowd of a village.

## Sound and music

`world.sound(name, { volume, pitch, pan })` plays an effect of `data/sounds.js`. `world.soundAt(name, thing)` makes it quieter when it is far. Songs are in `data/songs.js`; a place says its own with `music`. `world.beatTick` is true during the whole tick of each beat (so a loop that looks at it yields first), also when there is no music, `world.beat` is `{ count, phase, tempo, playing }`, and `world.inTime` says whether a hit now would be in time.

## Looks

`world.fx(sprite, x, y, { rise, life, delay })` shows a picture once. `world.burst` and `world.scatter` throw bits. `world.shake`, `world.flash`, `world.hitStop`. In `draw(screen)`, use `screen.anim(sprite, anim, age, x, y, { flipX, angle, scale, table })`, `screen.sprite(sprite, frame, x, y)`, `rect`, `disc`, `px`, `text`. A thing's feet are at `this.x, this.bottom - this.z`.

## Style of the code

Follow what is there: ES modules, two spaces, double quotes, semicolons, private `#methods`, `const` first. Comments are short and in simple English: a line above each file, and a doc comment for what others use. No comments for what the code already says. No libraries. No emojis. Texts for the player use simple, warm English.
