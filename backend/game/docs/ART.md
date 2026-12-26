# How to draw for the game

Pixel art is code. `js/gfx/palette.js` has the 62 colours, each with one character. `js/gfx/sprite.js` explains every way to write a frame, and `js/gfx/image.js` has the `Painter` for drawing with shapes.

```js
import { defineSprite, defineRecolour } from "../gfx/sprite.js";

defineSprite("mumble", {
  size: [16, 16],
  frames: {
    idle0: { half: `
      ........
      ......00
      ....00vv
      ...` },            // the left half, mirrored
    idle1: `...`,        // the whole frame
    jump: (p) => p.ball(8, 9, 6, 5, "stuv").outline("0"), // drawn with shapes
    hurt: { base: "idle0", dy: 1 },
  },
  anims: { idle: { frames: ["idle0", "idle1"], rate: 15 } },
});
defineRecolour("mumble_red", "mumble", "stuv", "hijk");
```

Put sprites in `js/sprites/<group>.js` and import that file from `js/sprites/index.js`.

## See what you draw

```bash
node game/tools/sheet.mjs mumble chip --scale 6 --out /path/sheet.png   # every frame of some sprites
node game/tools/sheet.mjs --file enemies-meadows --scale 5 --out ...    # every sprite of a file in js/sprites
node game/tools/sheet.mjs mumble --bg grass                             # on another ground colour
```

Then open the PNG and look at it. Always look, fix what is wrong, and look again: at least three rounds for each sprite. Ask of each one:

- Can I tell what it is at its real size, without its name? Is its shape clear when it is all black?
- Is the light from the top left, with a lighter colour at the top and a darker one at the bottom?
- Do all the frames keep the same size and place, so that nothing trembles?
- Does it have an outline, so that it shows on grass, sand, snow and dark floors?
- Is it charming? Large eyes, a clear mood, one funny detail.

## Sizes

- Chip and people: 16 wide and 20 tall (ears and hats may use the top). Their feet touch the bottom row. The collision box is about 10 x 8 at the feet.
- Small enemies 16 x 16, big ones 24 x 24 or 32 x 32, bosses 48 to 80.
- Icons of things to carry: 16 x 16. Portraits for dialogues: 32 x 32.

## Names of the animations

People: `idle_down`, `idle_up`, `idle_left`, `idle_right`, `walk_down`, `walk_up`, `walk_left`, `walk_right`. The right ones are the left ones flipped. A person who never walks only needs `idle_down`. Enemies: at least `idle` and `move`, and the names that their code uses.
