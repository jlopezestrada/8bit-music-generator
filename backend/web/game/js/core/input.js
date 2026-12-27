// The buttons of the game, whatever moves them: a keyboard, a gamepad, a touch screen or a test.

export const BUTTONS = ["up", "down", "left", "right", "attack", "tool", "roll", "menu", "map", "prev", "next"];
const REPEAT_FIRST = 22, REPEAT_NEXT = 7; // ticks before a held direction repeats in menus

export class Input {
  constructor() {
    this.down = new Set(); // what is held right now. Set by press and release
    this.taps = new Set(); // pressed since the last tick, even if already released
    this.held = {}; // ticks that each button has been held
    this.pressed = {}; // true in the tick when it goes down
    this.released = {}; // the ticks it was held, in the tick when it goes up
    this.since = {}; // ticks since it went down, to accept a button pressed a bit too soon
    this.stick = null; // { x, y } of an analogue stick, from -1 to 1
    for (const button of BUTTONS) {
      this.held[button] = 0;
      this.since[button] = 999;
    }
  }

  press(button) {
    if (!this.down.has(button)) this.taps.add(button);
    this.down.add(button);
  }

  release(button) {
    this.down.delete(button);
  }

  releaseAll() {
    this.down.clear();
    this.stick = null;
  }

  tick() {
    for (const button of BUTTONS) {
      const down = this.down.has(button) || this.taps.has(button);
      this.pressed[button] = down && this.held[button] === 0;
      this.released[button] = !down && this.held[button] > 0 ? this.held[button] : 0;
      this.held[button] = down ? this.held[button] + 1 : 0;
      this.since[button] = this.pressed[button] ? 0 : this.since[button] + 1;
    }
    this.taps.clear();
  }

  /** Use up a press, so that nothing else reacts to it. */
  consume(button) {
    this.pressed[button] = false;
    this.since[button] = 999;
  }

  /** Whether a button was pressed in the last ticks. It is used up. */
  buffered(button, ticks = 7) {
    if (this.since[button] > ticks) return false;
    this.consume(button);
    return true;
  }

  /** For menus: true when pressed, and again and again while held. */
  repeats(button) {
    const held = this.held[button];
    return this.pressed[button] || (held > REPEAT_FIRST && (held - REPEAT_FIRST) % REPEAT_NEXT === 0);
  }

  /** Where the player wants to go, as a vector of length 0 to 1. */
  direction() {
    if (this.stick && Math.hypot(this.stick.x, this.stick.y) > 0.3) {
      const { x, y } = this.stick;
      const length = Math.hypot(x, y);
      // A stick held almost straight goes straight.
      const angle = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * (Math.PI / 4);
      return { x: round(Math.cos(angle)), y: round(Math.sin(angle)), force: Math.min(1, length * 1.2) };
    }
    let x = (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);
    let y = (this.held.down ? 1 : 0) - (this.held.up ? 1 : 0);
    if (x && y) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y, force: x || y ? 1 : 0 };
  }

  any() {
    return BUTTONS.some((button) => this.pressed[button]);
  }

  /** Forget everything that was pressed, when another scene starts. */
  flush() {
    for (const button of BUTTONS) {
      this.pressed[button] = false;
      this.since[button] = 999;
    }
  }
}

const round = (value) => (Math.abs(value) < 0.01 ? 0 : value);
