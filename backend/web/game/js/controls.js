// Turns keys, gamepad buttons and touches into the buttons of the game.

const KEYS = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
  KeyZ: "attack", Space: "attack", KeyJ: "attack",
  KeyX: "tool", KeyK: "tool",
  KeyC: "roll", ShiftLeft: "roll", ShiftRight: "roll", KeyL: "roll",
  Enter: "menu", Escape: "menu", KeyP: "menu",
  KeyM: "map", Tab: "map",
  KeyQ: "prev", KeyE: "next",
};
const KEY_NAMES = { attack: "Z", tool: "X", roll: "C", menu: "Enter", map: "M", prev: "Q", next: "E" };
const TOUCH_NAMES = { attack: "A", tool: "B", roll: "C", menu: "Menu", map: "Map", prev: "⇄", next: "⇄" };
const PAD_NAMES = { attack: "A", tool: "X", roll: "B", menu: "Start", map: "Select", prev: "L", next: "R" };
// Buttons of a standard gamepad.
const PAD = { 0: "attack", 1: "roll", 2: "tool", 3: "tool", 4: "prev", 5: "next", 6: "prev", 7: "next", 8: "map", 9: "menu", 12: "up", 13: "down", 14: "left", 15: "right" };

let device = "keyboard";

/** The name of a button on the device that was used last. */
export function buttonName(button) {
  return ({ keyboard: KEY_NAMES, touch: TOUCH_NAMES, gamepad: PAD_NAMES }[device])[button] ?? button;
}

export function currentDevice() {
  return device;
}

export function connectKeyboard(input) {
  addEventListener("keydown", (event) => {
    const button = KEYS[event.code];
    if (!button || event.target.closest?.("dialog") || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest?.("input, textarea, select")) return;
    event.preventDefault();
    device = "keyboard";
    if (!event.repeat) input.press(button);
  });
  addEventListener("keyup", (event) => {
    const button = KEYS[event.code];
    if (button) input.release(button);
  });
  addEventListener("blur", () => input.releaseAll());
}

const padDown = new Set();

export function readGamepad(input) {
  const pad = [...(navigator.getGamepads?.() ?? [])].find((one) => one?.connected);
  if (!pad) return;
  for (const [index, button] of Object.entries(PAD)) {
    const pressed = pad.buttons[index]?.pressed;
    const key = `${index}`;
    if (pressed && !padDown.has(key)) {
      padDown.add(key);
      device = "gamepad";
      input.press(button);
    } else if (!pressed && padDown.has(key)) {
      padDown.delete(key);
      input.release(button);
    }
  }
  const [x = 0, y = 0] = pad.axes;
  if (Math.hypot(x, y) > 0.3) {
    device = "gamepad";
    input.stick = { x, y, pad: true };
    stickButtons(input, x, y);
  } else if (input.stick?.pad) {
    input.stick = null;
    stickButtons(input, 0, 0);
  }
}

const stickDown = new Set();

/** The stick also moves menus, which look at the four directions. */
function stickButtons(input, x, y) {
  for (const [button, on] of [["left", x < -0.5], ["right", x > 0.5], ["up", y < -0.5], ["down", y > 0.5]]) {
    if (on && !stickDown.has(button)) {
      stickDown.add(button);
      input.press(button);
    } else if (!on && stickDown.has(button)) {
      stickDown.delete(button);
      input.release(button);
    }
  }
}

/** The pad and the buttons on touch screens. root holds [data-stick] and [data-button] elements. */
export function connectTouch(input, root) {
  if (!root) return;
  addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") {
      device = "touch";
      document.body.classList.add("touch");
    }
  }, { capture: true });
  const stick = root.querySelector("[data-stick]");
  const knob = stick.querySelector("i");
  let stickId = null;
  const moveStick = (event) => {
    const box = stick.getBoundingClientRect();
    const radius = box.width / 2;
    let x = (event.clientX - box.left - radius) / radius, y = (event.clientY - box.top - radius) / radius;
    const length = Math.hypot(x, y);
    if (length > 1) [x, y] = [x / length, y / length];
    knob.style.transform = `translate(${x * radius * 0.5}px, ${y * radius * 0.5}px)`;
    input.stick = { x, y };
    stickButtons(input, x, y);
  };
  stick.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    stickId = event.pointerId;
    stick.setPointerCapture(event.pointerId);
    moveStick(event);
  });
  stick.addEventListener("pointermove", (event) => { if (event.pointerId === stickId) moveStick(event); });
  for (const name of ["pointerup", "pointercancel"]) {
    stick.addEventListener(name, (event) => {
      if (event.pointerId !== stickId) return;
      stickId = null;
      input.stick = null;
      stickButtons(input, 0, 0);
      knob.style.transform = "";
    });
  }
  for (const element of root.querySelectorAll("[data-button]")) {
    const button = element.dataset.button;
    element.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      element.setPointerCapture(event.pointerId);
      element.classList.add("down");
      input.press(button);
    });
    for (const name of ["pointerup", "pointercancel"]) {
      element.addEventListener(name, () => {
        element.classList.remove("down");
        input.release(button);
      });
    }
  }
  root.addEventListener("contextmenu", (event) => event.preventDefault());
}
