// Sizes and directions that the whole game shares.

export const VIEW_W = 320;
export const VIEW_H = 180;
export const TILE = 16;
export const HUD_H = 20; // strip at the top of the screen
export const PLAY_H = VIEW_H - HUD_H; // the world shows below the strip: 20 x 10 tiles
export const ROOM_W = VIEW_W / TILE;
export const ROOM_H = PLAY_H / TILE;
export const FPS = 60; // the game always advances in steps of 1/60 of a second, called ticks

export const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
export const OPPOSITE = { up: "down", down: "up", left: "right", right: "left", n: "s", s: "n", e: "w", w: "e" };

export const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sign = Math.sign;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Direction name for a vector. The longer axis wins. */
export function dirOf(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "up" : "down";
}

/** Move a value towards another by at most a step. */
export function approach(value, target, step) {
  return value < target ? Math.min(value + step, target) : Math.max(value - step, target);
}
