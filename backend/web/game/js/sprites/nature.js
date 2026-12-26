// Bits that fly around when plants, stones, pots and snow break. Each sprite has four bits,
// which turn as they fall when they are shown one after the other.

import { defineSprite } from "../gfx/sprite.js";

const falling = { fly: { frames: ["bit0", "bit1", "bit2", "bit3"], rate: 5 } };

defineSprite("bush_bits", {
  frames: {
    bit0: `
      ....00
      ..00w0
      .0wvu0
      .0vut0
      0sut0.
      .000..`,
    bit1: `
      .000..
      0wvv0.
      0vuuu0
      .0stt0
      ..000.
      ......`,
    bit2: `
      ......
      .00.00
      0wv0v0
      0vuvu0
      .0tt0.
      ..00..`,
    bit3: `
      ..00..
      .0wv0.
      .0vu0.
      .0ut0.
      .0t0..
      ..s...`,
  },
  anims: falling,
});

defineSprite("grass_bits", {
  frames: {
    bit0: `
      ....sw
      ...swv
      ..swvs
      .suvs.
      sutts.
      sss...`,
    bit1: `
      ......
      ssss..
      swwvs.
      .stuvs
      ..sttu
      ....ss`,
    bit2: `
      ws....
      vws...
      suvs..
      .suus.
      ..stus
      ...sts`,
    bit3: `
      ..ws..
      .swvs.
      .svvs.
      .suus.
      ..sts.
      ...s..`,
  },
  anims: falling,
});

defineSprite("rock_bits", {
  frames: {
    bit0: `
      ..000.
      .0650.
      065440
      054430
      .03320
      ..000.`,
    bit1: `
      ......
      .0000.
      066540
      054430
      .0320.
      ..00..`,
    bit2: `
      .00...
      0650..
      06540.
      054430
      .03320
      ..000.`,
    bit3: `
      ......
      ..00..
      .0650.
      .0430.
      ..00..
      ......`,
  },
  anims: falling,
});

defineSprite("pot_bits", {
  frames: {
    bit0: `
      .000..
      0fee0.
      0eedd0
      0dd0c0
      .00.0.
      ......`,
    bit1: `
      ...00.
      ..0fe0
      .0fed0
      0oodc0
      0dcc0.
      .000..`,
    bit2: `
      ......
      .0..00
      0f00e0
      0eeed0
      .0dc0.
      ..00..`,
    bit3: `
      ......
      ..00..
      .0fe0.
      .0ed0.
      ..0c0.
      ...0..`,
  },
  anims: falling,
});

defineSprite("snow_bits", {
  frames: {
    bit0: `
      ..FF..
      .F77F.
      F777HF
      F77HGF
      .FHGF.
      ..FF..`,
    bit1: `
      ......
      ..FF..
      .F77F.
      .F7GF.
      ..FF..
      ......`,
    bit2: `
      ..G...
      G.7.G.
      .777..
      G.7.G.
      ..G...
      ......`,
    bit3: `
      ......
      .F7F..
      .7HGF.
      .FGF..
      ......
      ......`,
  },
  anims: falling,
});
