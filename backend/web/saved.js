// The songs that someone saves. The browser keeps them, as links, for the next visits.

import { $ } from "./page.js";

const KEY = "8bit-saved-songs";

// Get the saved songs, from the newest to the oldest: { link, text }.
export function getSaved() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return []; // some browsers do not let a page keep anything
  }
}

export function isSaved(link) {
  return getSaved().some((song) => song.link === link);
}

// Saves a song, or removes it if it is already there. Returns whether it worked.
export function toggleSaved(song) {
  const others = getSaved().filter(({ link }) => link !== song.link);
  return write(isSaved(song.link) ? others : [song, ...others]);
}

function write(songs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(songs));
    return true;
  } catch {
    return false;
  }
}

// Shows whether a song is saved on the button that saves it.
export function showSaveButton(link) {
  $("save").textContent = isSaved(link) ? "★ Saved" : "☆ Save";
  $("save").setAttribute("aria-pressed", isSaved(link));
}

// Fills the list of saved songs, and calls a function after one is removed there.
export function showSaved(onRemove) {
  const songs = getSaved();
  $("saved").hidden = !songs.length;
  $("saved-list").replaceChildren(...songs.map((song) => {
    const link = Object.assign(document.createElement("a"), { href: song.link, textContent: song.text });
    const remove = Object.assign(document.createElement("button"), { type: "button", textContent: "Remove" });
    remove.setAttribute("aria-label", `Remove ${song.text}`);
    remove.addEventListener("click", () => {
      toggleSaved(song);
      showSaved(onRemove);
      onRemove();
    });
    const element = document.createElement("li");
    element.append(link, remove);
    return element;
  }));
}
