// The editor of the sections of a piece. One section is chosen at a time, and the tools
// change it or add another one after it. An intro and an ending go to their own places.

const INTRO = "intro";
const ENDING = "ending"; // can only be the last one
const EPISODE = "episode-";

export class SectionEditor {
  #list;
  #tools;
  #names = ["intro", "theme", "episode-1", "theme", "ending"];
  #chosen = 1;
  #bars;
  #maxBars = Infinity;
  #onChange;

  // Takes the list and the buttons of the page, the bars of each kind of section, and a
  // function to call after each change.
  constructor(list, tools, bars, onChange) {
    this.#list = list;
    this.#tools = [...tools];
    this.#bars = bars;
    this.#onChange = onChange;
    for (const tool of this.#tools) {
      tool.addEventListener("click", () => {
        this.#show(this.#after(tool.value));
        this.#onChange();
      });
    }
    this.#show({ names: this.#names, chosen: this.#chosen });
  }

  get names() {
    return this.#names;
  }

  set names(names) {
    this.#show({ names, chosen: Math.min(this.#chosen, names.length - 1) });
  }

  get bars() {
    return this.#count(this.#names);
  }

  // Tools that would make the piece longer than this stop working.
  set maxBars(bars) {
    this.#maxBars = bars;
    this.#showTools();
  }

  // Get the sections after using a tool, or nothing if it cannot be used now.
  #after(tool) {
    const names = [...this.#names];
    let chosen = this.#chosen;
    const name = names[chosen];
    const step = { left: -1, right: 1 }[tool];

    if (step) {
      const other = names[chosen + step];
      if (!other || name === ENDING || other === ENDING) return;
      [names[chosen], names[chosen + step]] = [other, name];
      chosen += step;
    } else if (tool === "remove") {
      if (names.length === 1) return;
      names.splice(chosen, 1);
      chosen = Math.min(chosen, names.length - 1);
    } else {
      const added = { repeat: name, episode: this.#newEpisode() }[tool] ?? tool;
      if (added === ENDING && names.includes(ENDING) || tool === INTRO && names[0] === INTRO) return;
      if (tool === INTRO) chosen = 0;
      else if (added === ENDING) chosen = names.length;
      else if (name !== ENDING) chosen += 1;
      names.splice(chosen, 0, added);
      if (this.#count(names) > this.#maxBars) return;
    }
    return { names, chosen };
  }

  #newEpisode() {
    const numbers = this.#names.filter((name) => name.startsWith(EPISODE)).map((name) => Number(name.slice(EPISODE.length)));
    return EPISODE + (Math.max(0, ...numbers) + 1);
  }

  #count(names) {
    return names.reduce((sum, name) => sum + this.#bars[name.split("-")[0]], 0);
  }

  #show({ names, chosen }) {
    this.#names = names;
    this.#list.replaceChildren(...names.map((name, index) => {
      const text = (name[0].toUpperCase() + name.slice(1)).replace("-", " ");
      const button = Object.assign(document.createElement("button"), { type: "button", textContent: text });
      button.addEventListener("click", () => this.#choose(index));
      return button;
    }));
    this.#choose(chosen);
  }

  #choose(index) {
    this.#chosen = index;
    [...this.#list.children].forEach((button, i) => button.setAttribute("aria-pressed", i === index));
    this.#showTools();
  }

  #showTools() {
    for (const tool of this.#tools) tool.disabled = !this.#after(tool.value);
  }
}
