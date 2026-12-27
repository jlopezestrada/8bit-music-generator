// What the pages of the songs and of the sound effects share.

import { headerLink } from "./generator.js";

const MAX_SEED = 2 ** 31 - 1;

export const $ = (id) => document.getElementById(id);

export function showHeaderLink() {
  $("link").textContent = headerLink.text;
  $("link").href = headerLink.href;
}

export function randomSeed() {
  return Math.floor(Math.random() * (MAX_SEED + 1));
}

export function showStatus(text) {
  $("status").classList.remove("error");
  $("status").textContent = text;
}

export function showError(error) {
  $("status").classList.add("error");
  $("status").textContent = error.message;
  $("status").scrollIntoView({ block: "nearest" });
}

export function title(text) {
  return text[0].toUpperCase() + text.slice(1);
}

export function soundTitle(sound) {
  return title(sound).replace(/bit$/, "-bit");
}

export function words(name) {
  return name.replaceAll("_", " ");
}

export function clock(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function semitones(pitch) {
  if (!pitch) return "";
  return `${pitch > 0 ? "+" : "−"}${Math.abs(pitch)} semitone${Math.abs(pitch) === 1 ? "" : "s"}`;
}

// Titles of jingles and sound effects, for the kinds that need more than their name.
const CLIP_TITLES = {
  levelup: "Level up", item: "Item found", rest: "Good night", gameover: "Game over", powerup: "Power-up", click: "Menu click", swing: "Sword", step: "Steps", talk: "Voice",
};

export function clipTitle(kind) {
  return CLIP_TITLES[kind] ?? title(kind);
}

export async function copyLink() {
  try {
    await navigator.clipboard.writeText(location.href);
    $("share").textContent = "Copied";
  } catch {
    $("share").textContent = "Copy it from the address bar";
  }
  setTimeout(() => { $("share").textContent = "Copy link"; }, 2500);
}

// Makes a card to choose an option, or several with the type "checkbox".
export function choice(name, value, label, details, type = "radio") {
  const input = Object.assign(document.createElement("input"), { type, name, value });
  const text = document.createElement("span");
  text.append(
    Object.assign(document.createElement("b"), { textContent: label }),
    Object.assign(document.createElement("small"), { textContent: details }),
  );
  const element = Object.assign(document.createElement("label"), { className: "choice" });
  element.append(input, text);
  return element;
}

// Downloads a file that is made on request, which takes a while for a long song.
export async function download(button, name, makeFile) {
  const details = button.querySelector("small");
  const text = details.textContent;
  details.textContent = "Preparing…";
  button.disabled = true;
  try {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await makeFile());
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    showStatus("");
  } catch (error) {
    showError(error);
  } finally {
    details.textContent = text;
    button.disabled = false;
  }
}

// Adds a link to the top of the list of this visit, unless it is already there.
export function addRecent(id, href, text) {
  const list = $("recent-list");
  let anchor = [...list.querySelectorAll("a")].find((other) => other.dataset.id === id);
  if (!anchor) {
    anchor = Object.assign(document.createElement("a"), { textContent: text });
    anchor.dataset.id = id;
    const element = document.createElement("li");
    element.append(anchor);
    list.prepend(element);
  }
  anchor.href = href;
  $("recent").hidden = list.children.length < 2;
}
