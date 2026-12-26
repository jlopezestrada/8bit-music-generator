// All the sprites of the game, by name. Each one is a set of frames and animations.

import { Image, Painter } from "./image.js";
import { remap } from "./palette.js";

const sprites = new Map();

/**
 * Add a sprite.
 *
 * definition.frames gives each frame as one of these:
 *   - text, one row per line and one character per pixel
 *   - { half: text }: only the left half, which is mirrored
 *   - { flip: "name" } or { flipY: "name" }: another frame, turned around
 *   - { base: "name", dx, dy, over: text, at: [x, y] }: another frame, moved and painted over
 *   - (p) => {...}: a function that paints it with a Painter of definition.size
 * definition.size is [width, height], which only functions and "base" frames need.
 * definition.anims gives each animation as { frames: [names], rate: ticks per frame, loop }.
 * definition.beat makes an animation follow the music when it is true.
 * definition.anchor is [x, y] from the left top corner, for the point that touches the
 * ground. By default it is the middle of the bottom edge.
 */
export function defineSprite(name, definition) {
  if (sprites.has(name)) throw new Error(`There are two sprites called ${name}`);
  sprites.set(name, { name, ...definition, images: new Map(), anims: definition.anims ?? {} });
}

/** Add a sprite that is another one in other colours. */
export function defineRecolour(name, base, from, to) {
  if (sprites.has(name)) throw new Error(`There are two sprites called ${name}`);
  sprites.set(name, { name, recolour: base, table: remap(from, to), images: new Map() });
}

export function spriteNames() {
  return [...sprites.keys()];
}

export function hasSprite(name) {
  return sprites.has(name);
}

// A missing picture must not stop the game: a small box takes its place, and the tests find it.
const missing = new Set();
const box = { size: [12, 12], anims: {}, images: new Map(), frames: { box: (p) => p.rect(0, 0, 12, 12, "P").rect(1, 1, 10, 10, "I").line(1, 1, 10, 10, "P").line(10, 1, 1, 10, "P") } };

/** Names of sprites and frames that were asked for and do not exist. */
export function missingSprites() {
  return [...missing];
}

export function getSprite(name) {
  const sprite = sprites.get(name);
  if (!sprite) {
    missing.add(String(name));
    return { ...box, name };
  }
  if (sprite.recolour && !sprite.frames) {
    const base = getSprite(sprite.recolour);
    Object.assign(sprite, { frames: base.frames, anims: base.anims, size: base.size, anchor: base.anchor, beat: base.beat });
  }
  return sprite;
}

/** The picture of a frame. The first frame if no name is given. */
export function getFrame(name, frame) {
  const sprite = getSprite(name);
  frame ??= Object.keys(sprite.frames)[0];
  if (sprite.frames[frame] === undefined) {
    if (sprites.has(name)) missing.add(`${name}.${frame}`);
    frame = Object.keys(sprite.frames)[0];
  }
  let image = sprite.images.get(frame);
  if (!image) {
    image = sprite.recolour ? recoloured(sprite, frame) : makeFrame(sprite, frame);
    sprite.images.set(frame, image);
  }
  return image;
}

function recoloured(sprite, frame) {
  const image = getFrame(sprite.recolour, frame).clone();
  image.data.forEach((colour, i) => { image.data[i] = sprite.table[colour]; });
  return image;
}

function makeFrame(sprite, frame) {
  const source = sprite.frames[frame];
  const label = `${sprite.name}.${frame}`;
  if (source === undefined) throw new Error(`There is no frame called ${label}`);
  if (typeof source === "string") return Image.parse(source, label);
  if (typeof source === "function") {
    const painter = new Painter(...sprite.size);
    source(painter);
    return painter.image;
  }
  if (source.half) {
    const half = Image.parse(source.half, label);
    const image = new Image(half.w * 2, half.h);
    return image.paste(half, 0, 0).paste(half.flipX(), half.w, 0);
  }
  if (source.flip) return getFrame(sprite.name, source.flip).flipX();
  if (source.flipY) return getFrame(sprite.name, source.flipY).flipY();
  if (source.base) {
    const base = getFrame(sprite.name, source.base);
    const image = new Image(base.w, base.h).paste(base, source.dx ?? 0, source.dy ?? 0);
    if (source.over) image.paste(Image.parse(source.over, label), ...(source.at ?? [0, 0]));
    return image;
  }
  throw new Error(`${label} is not a frame`);
}

/**
 * The frame of an animation after some ticks. A sprite without an animation called "idle"
 * shows all its frames, one after another.
 */
export function animFrame(name, anim, ticks) {
  const sprite = getSprite(name);
  let animation = sprite.anims[anim];
  if (!animation) {
    if (sprite.frames[anim] !== undefined) return anim; // a single frame
    if (anim !== "idle") missing.add(`${name}.${anim}`);
    animation = Object.values(sprite.anims)[0] ?? { frames: Object.keys(sprite.frames) };
    if (anim === "idle") sprite.anims.idle = animation;
  }
  const { frames, rate = 8, loop = true } = animation;
  const step = Math.floor(ticks / rate);
  return frames[loop ? step % frames.length : Math.min(step, frames.length - 1)];
}

export function hasAnim(name, anim) {
  const sprite = getSprite(name);
  return anim in sprite.anims || anim in sprite.frames;
}

/** How long an animation takes, in ticks. */
export function animLength(name, anim) {
  const animation = getSprite(name).anims[anim];
  return animation ? animation.frames.length * (animation.rate ?? 8) : 1;
}
