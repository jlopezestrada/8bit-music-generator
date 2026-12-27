// The book that opens when the game is paused. Its pages are the bag, the map, the notebook,
// the charms, the songs and the system. Open it with { page: "map" } for one of them.

import { VIEW_W, VIEW_H, FPS, clamp } from "../core/const.js";
import { TOOLS, VOICES } from "../core/state.js";
import { tr } from "../core/i18n.js";
import { percent, TOTALS } from "../core/percent.js";
import { LINE, textWidth, wrapText } from "../gfx/font.js";
import { ITEMS, CHARMS } from "../data/items.js";
import { QUESTS } from "../story/quests.js";
import { TALKS } from "../story/talks.js";
import { check } from "../world/progress.js";
import { MELODIES } from "../world/melodies.js";
import * as atlas from "../world/atlas.js";
import {
  drawCursor, drawHints, drawKey, drawPaper, drawSlot, fillText, fit, keyName, nextThing, outlined, ownColours,
} from "../sprites/screens-play.js";
import { Scene, addScene } from "./scene.js";

const PAPER = { x: 4, y: 18, w: 312, h: 160 };
const INK = "b", RED = "i", DIM = "d";
const SLIDE_TICKS = 13, OPEN_TICKS = 9;

const ease = (t) => 1 - (1 - t) ** 3;

class Page {
  constructor(menu) {
    this.menu = menu;
    this.game = menu.game;
    this.world = menu.world;
    this.state = menu.game.state;
    this.at = 0;
  }

  /** Called each time the page comes up. */
  open() {}

  /** Called when the button to go back is pressed. Returns true if the page used it. */
  back() {
    return false;
  }

  tick(input) {}
  draw(screen) {}

  sound(name, options) {
    this.menu.sound(name, options);
  }

  /** Move among things that have a place. At the edge of the page, it turns. */
  move(input, things) {
    for (const dir of ["up", "down", "left", "right"]) {
      if (!input.repeats(dir)) continue;
      const next = nextThing(things, this.at, dir);
      if (next >= 0) {
        this.at = next;
        this.sound("menu_move");
        return true;
      }
      if (input.pressed[dir]) this.turn(dir);
    }
    return false;
  }

  turn(dir) {
    if (dir === "left") this.menu.turn(-1);
    if (dir === "right") this.menu.turn(1);
  }

  /** Name and text of what is chosen, at the bottom of the page. */
  describe(screen, name, text, note = "") {
    screen.rect(14, 134, 292, 1, "8");
    screen.rect(14, 136, 292, 1, "8");
    screen.text(tr(name), 14, 141, RED);
    if (note) screen.text(note, 306, 141, DIM, { align: "right" });
    screen.text(wrapText(fillText(this.game, text), 290).slice(0, 2).join("\n"), 14, 153, INK);
  }
}

const heading = (screen, text, x, y) => {
  screen.text(tr(text), x, y, DIM);
  screen.rect(x, y + 10, textWidth(tr(text)), 1, "8");
};

// ---------------------------------------------------------------- the bag

class BagPage extends Page {
  open() {
    this.#list();
    this.at = Math.max(0, this.slots.findIndex((slot) => slot.tool && slot.id === this.state.tool));
  }

  #list() {
    const { state } = this;
    const slots = [];
    TOOLS.forEach((id, i) => { if (state.tools.includes(id)) slots.push({ id, tool: true, x: 14 + (i % 4) * 25, y: 38 + Math.floor(i / 4) * 25 }); });
    const gear = [
      state.fork ? ["fork", "fork2", "fork3"][state.fork - 1] : null,
      state.scarf ? `scarf${Math.min(2, state.scarf)}` : null,
      state.gear.flippers ? "flippers" : null,
      state.gear.gloves ? "gloves" : null,
    ];
    gear.forEach((id, i) => { if (id) slots.push({ id, x: 128 + (i % 2) * 25, y: 38 + (i >> 1) * 25 }); });
    const things = Object.keys(state.items).filter((id) => ITEMS[id] && state.items[id] > 0);
    const step = things.length > 11 ? Math.floor(272 / (things.length - 1)) : 27;
    things.forEach((id, i) => slots.push({ id, count: state.items[id], x: 14 + i * step, y: 106 }));
    this.things = things.length;
    this.slots = slots;
  }

  tick(input) {
    const { state } = this;
    if (this.slots.length) this.move(input, this.slots);
    else for (const dir of ["left", "right"]) if (input.pressed[dir]) this.turn(dir);
    const slot = this.slots[this.at];
    if (!slot || !(input.pressed.attack || input.pressed.tool)) return;
    if (!slot.tool) return this.sound("menu_back", { volume: 0.6 });
    if (state.tool !== slot.id) this.taken = 20;
    state.tool = slot.id;
    this.sound("menu_ok");
  }

  draw(screen) {
    const { state, game, menu } = this;
    if (this.taken > 0) this.taken--;
    heading(screen, "Tools", 14, 24);
    heading(screen, "With you", 128, 24);
    heading(screen, "Things", 14, 92);
    for (let i = 0; i < 8; i++) if (i < TOOLS.length) drawSlot(screen, 14 + (i % 4) * 25, 38 + (i >> 2) * 25, { empty: true });
    for (let i = 0; i < 4; i++) drawSlot(screen, 128 + (i % 2) * 25, 38 + (i >> 1) * 25, { empty: true });
    for (let i = this.things; i < 11; i++) drawSlot(screen, 14 + i * 27, 106, { empty: true });
    for (const slot of this.slots) {
      const mine = slot.tool && slot.id === state.tool;
      drawSlot(screen, slot.x, slot.y, { on: mine });
      const hop = mine && this.taken > 0 ? Math.round(Math.sin((this.taken / 20) * Math.PI) * 5) : 0;
      screen.sprite(ITEMS[slot.id].icon, undefined, slot.x + 10, slot.y + 18 - hop);
      if (slot.count > 1) outlined(screen, String(slot.count), slot.x + 20, slot.y + 12, "7", "0", { align: "right" });
      if (slot.id === "drum") outlined(screen, String(state.drums), slot.x + 20, slot.y + 12, "7", "0", { align: "right" });
      if (mine && slot !== this.slots[this.at]) drawKey(screen, slot.x + 13, slot.y - 4, keyName(game, "tool"), "p");
    }
    this.#drawStatus(screen);
    const slot = this.slots[this.at];
    if (!slot) return this.describe(screen, "An empty bag", "Nothing in it yet. It is a very good bag, though.");
    drawCursor(screen, slot.x, slot.y, 20, 20, menu.age);
    const item = ITEMS[slot.id];
    const note = slot.tool ? (slot.id === state.tool ? tr("On your button") : "") : slot.id === "cricket" ? `${slot.count}/${TOTALS.crickets}` : "";
    this.describe(screen, item.name, item.text, note);
    if (slot.tool && slot.id !== state.tool) drawHints(screen, game, 306, 141, [["tool", "Use this one"]], { ink: DIM });
  }

  /** Chip, the heart pieces, the money, and what belongs to the dungeon. */
  #drawStatus(screen) {
    const { state, world, menu } = this;
    const x = 194;
    screen.rect(184, 26, 1, 98, "9");
    screen.sprite("icon_heart_piece", undefined, x + 8, 42);
    for (let i = 0; i < 4; i++) {
      screen.rect(x + 20 + i * 8, 30, 7, 7, i < state.pieces ? "j" : "9");
      screen.frame(x + 20 + i * 8, 30, 7, 7, i < state.pieces ? "i" : "8");
    }
    screen.text(`${state.pieces}/4`, x + 56, 30, INK);
    screen.sprite("pickup_note5", undefined, x + 8, 59);
    screen.text(String(state.notes), x + 20, 49, INK);
    if (state.tools.includes("drum")) {
      screen.sprite("pickup_drum", undefined, x + 8, 77);
      screen.text(`${state.drums}/${state.maxDrums}`, x + 20, 67, INK);
    }
    const { dungeon, dungeonId } = world.map.options;
    if (dungeon) {
      const id = dungeonId ?? world.map.id, has = state.dungeon[id] ?? {};
      const things = [["icon_key", state.keys[id] ?? 0], ["icon_map", has.map], ["icon_compass", has.compass], ["icon_bosskey", has.bossKey]];
      things.forEach(([icon, count], i) => {
        const left = x + i * 27;
        drawSlot(screen, left, 80, { empty: !count });
        if (count) screen.sprite(icon, undefined, left + 10, 98);
        if (count > 1) outlined(screen, String(count), left + 20, 92, "7", "0", { align: "right" });
      });
    }
    screen.shadow(286, 72, 11, 4);
    screen.anim("chip", this.taken > 0 ? "get" : "idle_down", menu.age, 286, 73);
  }
}

// ---------------------------------------------------------------- the map

const MAP = { x: 8, y: 20, w: 236, h: 156 }; // the window for the map on the page
const SIDE = 280; // the middle of the column at its right

class MapPage extends Page {
  open() {
    const { map, state: { visited } } = this.world;
    this.inside = Boolean(map.options.dungeon) && map.rooms.length > 0;
    this.dungeon = this.inside;
    this.zoom = 1;
    this.hasWorld = Boolean(visited.squares) || Boolean(atlas.playerPlace(this.world));
    this.markers = this.#findMarkers();
    this.at = 0;
    this.camera = null;
  }

  #findMarkers() {
    const { state, world } = this;
    const markers = [];
    const place = atlas.playerPlace(world);
    if (place) markers.push({ ...place, kind: "map_chip", name: state.name, text: "You are here" });
    const quest = mainQuest(world);
    if (quest?.at) markers.push({ ...quest.at, kind: "map_goal", name: quest.name, text: "Your next goal" });
    for (const { place: at, name, bell } of atlas.listBells()) {
      if (!at || !(state.bells.includes(bell) || atlas.isSeen(state, at.x, at.y))) continue;
      const rung = state.bells.includes(bell);
      markers.push({ ...at, kind: rung ? "map_bell" : "map_bell_off", name, text: rung ? "This bell knows you" : "A silent bell" });
    }
    for (const { name, x, y, id } of atlas.listDungeons()) {
      if (atlas.isSeen(state, x, y) || state.visited[id]) markers.push({ x, y: y - 1, kind: "map_door", name, text: state.visited[id] ? "You have been inside" : "What is in there?" });
    }
    return markers;
  }

  back() {
    if (this.zoom === 1) return false;
    this.#setZoom(1);
    return true;
  }

  #setZoom(zoom) {
    this.zoom = zoom;
    this.sound(zoom > 1 ? "menu_ok" : "menu_back");
    this.camera = null;
  }

  tick(input) {
    if (this.inside && input.pressed.tool && this.hasWorld) {
      this.dungeon = !this.dungeon;
      this.sound("page");
      return;
    }
    if (this.dungeon || !this.markers.length) {
      for (const dir of ["left", "right"]) if (input.pressed[dir]) this.turn(dir);
      return;
    }
    if (input.pressed.attack) this.#setZoom(this.zoom === 1 ? 2 : 1);
    else if (this.zoom === 1) this.move(input, this.markers);
    else this.#look(input);
  }

  /** Move the picture when it is large. */
  #look(input) {
    const { x, y } = input.direction();
    const { camera, zoom } = this;
    if (!camera) return;
    camera.x = clamp(camera.x + x * 3, 0, 240 * zoom - MAP.w);
    camera.y = clamp(camera.y + y * 3, 0, 160 * zoom - MAP.h);
    const middle = { x: (camera.x + MAP.w / 2) / zoom, y: (camera.y + MAP.h / 2) / zoom };
    let least = 40;
    this.markers.forEach((marker, i) => {
      const far = Math.hypot(marker.x - middle.x, marker.y - middle.y);
      if (far < least) [least, this.at] = [far, i];
    });
  }

  draw(screen) {
    screen.frame(MAP.x - 1, MAP.y - 1, MAP.w + 2, MAP.h + 2, "c");
    if (this.dungeon) this.#drawDungeon(screen);
    else this.#drawWorld(screen);
  }

  #drawWorld(screen) {
    const { world, zoom, menu, state } = this;
    const { image, clouds } = atlas.mapView(state, zoom);
    const marker = this.markers[this.at];
    const { camera } = (this.camera ??= null) ? this : this.#startCamera(marker, image);
    const left = MAP.x - Math.round(camera.x), top = MAP.y - Math.round(camera.y);
    clipped(screen, MAP, () => {
      screen.image(image, left, top);
      clouds.forEach(([x, y, kind], i) => screen.sprite("map_cloud", String(kind), left + x + Math.sin(menu.age * 0.012 + i * 2) * 4, top + y));
      for (const region of atlas.seenRegions(state)) {
        const words = tr(region.name).split(" "), x = left + (region.x + region.w / 2) * zoom, y = top + (region.y + region.h * 0.3) * zoom - words.length * 5;
        words.forEach((word, i) => outlined(screen, word, x, y + i * 9, "g", "a", { align: "center" }));
      }
      const order = ["map_bell_off", "map_bell", "map_door", "map_goal", "map_chip"];
      for (const one of [...this.markers].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))) {
        const x = left + (one.x + 0.5) * zoom, y = top + (one.y + 0.5) * zoom;
        const lift = one.kind === "map_goal" ? Math.abs(Math.sin(menu.age * 0.08)) * 3 + 4 : 0;
        if (one.kind === "map_chip") {
          const ring = (menu.age % 60) / 60;
          if (ring < 0.7) screen.circle(x, y, 4 + ring * 12, ring < 0.35 ? "7" : "p");
          if (menu.age % 40 > 31) continue;
        }
        screen.sprite(one.kind, undefined, x, y - lift);
      }
      if (marker && zoom === 1) drawCursor(screen, left + marker.x - 5, top + marker.y - 5, 12, 12, menu.age);
    });
    this.#drawSide(screen, marker?.name ?? tr("Arpeggia"), marker?.text ?? "Nobody has drawn it yet");
    const hints = [];
    if (this.markers.length) hints.push(["attack", zoom === 1 ? "Closer" : "Further"]);
    if (this.inside) hints.push(["tool", "Rooms"]);
    this.#drawSideHints(screen, hints);
    const rung = state.bells.length;
    if (rung) {
      screen.sprite("map_bell", undefined, SIDE - 12, 131);
      screen.text(`${rung}/${atlas.bellCount(state)}`, SIDE - 4, 127, INK);
    }
  }

  #startCamera(marker, image) {
    const { zoom } = this;
    const x = marker ? marker.x * zoom - MAP.w / 2 : 0, y = marker ? marker.y * zoom - MAP.h / 2 : 0;
    this.camera = { x: clamp(x, 0, Math.max(0, image.w - MAP.w)), y: clamp(y, 0, Math.max(0, image.h - MAP.h)) };
    return this;
  }

  #drawSide(screen, name, text) {
    screen.sprite("compass_rose", undefined, SIDE, 60);
    let y = 66;
    for (const line of wrapText(tr(name), 66).slice(0, 3)) {
      screen.text(line, SIDE, y, RED, { align: "center" });
      y += LINE;
    }
    for (const line of wrapText(tr(text), 66).slice(0, 3)) {
      screen.text(line, SIDE, y + 2, DIM, { align: "center" });
      y += 10;
    }
  }

  #drawSideHints(screen, hints) {
    hints.forEach(([button, text], i) => {
      const y = 164 - (hints.length - 1 - i) * 14, name = keyName(this.game, button);
      drawKey(screen, 252, y - 2, name);
      screen.text(fit(tr(text), 60 - textWidth(name)), 252 + textWidth(name) + 10, y, INK);
    });
  }

  #drawDungeon(screen) {
    const { world, state, menu } = this;
    const { map } = world;
    const id = map.options.dungeonId ?? map.id;
    const has = state.dungeon[id] ?? {}, visited = state.visited[map.id] ?? [];
    const { rooms } = map;
    const [x0, y0] = [Math.min(...rooms.map((room) => room.x)) / 20, Math.min(...rooms.map((room) => room.y)) / 10];
    const columns = Math.max(...rooms.map((room) => room.x + room.w)) / 20 - x0, rows = Math.max(...rooms.map((room) => room.y + room.h)) / 10 - y0;
    const gap = 4;
    const zoom = [3, 2].find((size) => columns * (20 * size + gap) <= MAP.w - 6 && rows * (10 * size + gap) <= MAP.h - 24) ?? 1;
    const cw = 20 * zoom + gap, ch = 10 * zoom + gap;
    const left = Math.round(MAP.x + (MAP.w - columns * cw + gap) / 2), top = Math.round(MAP.y + 18 + (MAP.h - 18 - rows * ch + gap) / 2);
    const place = (room) => ({ x: left + (room.x / 20 - x0) * cw, y: top + (room.y / 10 - y0) * ch, w: (room.w / 20) * cw - gap, h: (room.h / 10) * ch - gap });
    /** Where a tile of the map is on the page, or null if its room is not drawn. */
    const point = (tx, ty) => {
      const room = map.room(Math.floor(tx), Math.floor(ty));
      if (!room || !(has.map || visited.includes(room.id))) return null;
      const box = place(room);
      return { x: box.x + ((tx - room.x + 0.5) / room.w) * box.w, y: box.y + ((ty - room.y + 0.5) / room.h) * box.h };
    };

    clipped(screen, MAP, () => {
      screen.rect(MAP.x, MAP.y, MAP.w, MAP.h, "x");
      for (let x = 4; x < MAP.w; x += 12) screen.rect(MAP.x + x, MAP.y, 1, MAP.h, "C");
      for (let y = 4; y < MAP.h; y += 12) screen.rect(MAP.x, MAP.y + y, MAP.w, 1, "C");
      outlined(screen, tr(map.name), MAP.x + MAP.w / 2, MAP.y + 6, "g", "0", { align: "center" });
      const known = rooms.filter((room) => has.map || visited.includes(room.id));
      for (const room of known) this.#drawExits(screen, room, place(room), zoom, visited.includes(room.id));
      for (const room of known) {
        const { x, y, w, h } = place(room), here = room === world.room;
        if (visited.includes(room.id)) {
          screen.image(atlas.roomPicture(map, room, zoom), x, y);
          screen.frame(x - 1, y - 1, w + 2, h + 2, here ? (menu.age % 40 < 26 ? "q" : "o") : "6");
        } else {
          screen.rect(x, y, w, h, "D");
          for (let i = 3; i < w + h; i += 4) for (let j = 0; j < h; j++) if (i - j >= 0 && i - j < w) screen.px(x + i - j, y + j, "C");
          screen.frame(x - 1, y - 1, w + 2, h + 2, "E");
        }
      }
      if (has.compass) {
        for (const chest of atlas.closedChests(world)) {
          const at = point(chest.x, chest.y);
          if (at) screen.sprite("map_chest", undefined, at.x, at.y);
        }
        const room = atlas.guardianRoom(map);
        if (room && atlas.guardianWaits(world)) {
          const at = point(room.x + room.w / 2 - 0.5, room.y + room.h / 2 - 0.5);
          if (at) screen.sprite("map_boss", undefined, at.x, at.y + (menu.age % 50 < 25 ? 0 : 1));
        }
      }
      const at = point(world.player.tx, world.player.ty);
      if (at && menu.age % 40 < 32) screen.sprite("map_chip", undefined, at.x, at.y);
    });

    heading(screen, "Found here", 252, 26);
    const things = [["icon_key", state.keys[id] ?? 0], ["icon_map", has.map], ["icon_compass", has.compass], ["icon_bosskey", has.bossKey]];
    things.forEach(([icon, count], i) => {
      const x = 254 + (i % 2) * 27, y = 44 + (i >> 1) * 26;
      drawSlot(screen, x, y, { empty: !count });
      if (count) screen.sprite(icon, undefined, x + 10, y + 18);
      if (icon === "icon_key" && count) outlined(screen, String(count), x + 20, y + 12, "7", "0", { align: "right" });
    });
    const seen = rooms.filter((room) => visited.includes(room.id)).length;
    screen.text(tr("Rooms"), SIDE, 102, DIM, { align: "center" });
    screen.text(has.map ? `${seen}/${rooms.length}` : String(seen), SIDE, 113, INK, { align: "center" });
    if (this.hasWorld) this.#drawSideHints(screen, [["tool", "World"]]);
  }

  /** The openings between the rooms: gold for a lock, red for the door of the guardian. */
  #drawExits(screen, room, box, zoom, seen) {
    for (const { side, kind, at, open } of atlas.knownExits(this.world.map, room, this.state)) {
      const colour = open ? (seen ? "6" : "E") : kind === "key" ? "p" : kind === "boss" ? "k" : "4";
      const across = side === "n" || side === "s", wide = zoom * 2 + (zoom === 1 ? 1 : 0);
      if (across) screen.rect(box.x + at * zoom, side === "n" ? box.y - 4 : box.y + box.h, wide, 4, colour);
      else screen.rect(side === "w" ? box.x - 4 : box.x + box.w, box.y + at * zoom, 4, wide, colour);
    }
  }
}

function clipped(screen, { x, y, w, h }, draw) {
  const before = screen.clip;
  const [left, top, right, bottom] = before;
  const x0 = Math.max(left, x + screen.ox), y0 = Math.max(top, y + screen.oy);
  screen.setClip(x0, y0, Math.max(0, Math.min(right, x + w + screen.ox) - x0), Math.max(0, Math.min(bottom, y + h + screen.oy) - y0));
  draw();
  screen.clip = before;
}

// ---------------------------------------------------------------- the notebook

/** The quests that the player knows, as { id, name, region, text, at, main, done }. The story comes first, and finished ones last. */
export function listQuests(world) {
  const known = [];
  for (const [id, quest] of Object.entries(QUESTS)) {
    if (!check(world, quest.start)) continue;
    const done = quest.done !== undefined && check(world, quest.done);
    const step = (quest.steps ?? []).filter(([when]) => check(world, when)).at(-1);
    known.push({ id, name: quest.name, region: quest.region ?? "", text: step?.[1] ?? "", at: step?.[2] ?? quest.at ?? null, main: Boolean(quest.main), done });
  }
  const rank = (quest) => (quest.done ? 2 : 0) + (quest.main ? 0 : 1);
  return known.map((quest, i) => [quest, i]).sort(([a, i], [b, j]) => rank(a) - rank(b) || i - j).map(([quest]) => quest);
}

const mainQuest = (world) => listQuests(world).find((quest) => quest.main && !quest.done);

const QUEST_ROWS = 11;

class NotebookPage extends Page {
  open() {
    this.quests = listQuests(this.world);
    this.at = clamp(this.at, 0, Math.max(0, this.quests.length - 1));
    this.top = 0;
  }

  tick(input) {
    const { quests } = this;
    for (const [dir, step] of [["up", -1], ["down", 1]]) {
      if (!input.repeats(dir) || !quests.length) continue;
      const next = clamp(this.at + step, 0, quests.length - 1);
      if (next !== this.at) this.sound("menu_move");
      this.at = next;
    }
    for (const dir of ["left", "right"]) if (input.pressed[dir]) this.turn(dir);
    this.top = clamp(this.top, this.at - QUEST_ROWS + 1, this.at);
    if (input.pressed.attack && this.#knows(quests[this.at])) {
      // Tick comes out of the scarf and says what they think.
      this.game.closeScene();
      this.world.run(TALKS.tick_hint);
    }
  }

  /** Whether Tick has a hint for a quest. */
  #knows(quest) {
    return Boolean(quest?.main && !quest.done && TALKS.tick_hint && !this.world.busy);
  }

  draw(screen) {
    const { quests, menu } = this;
    // Two pages, with a shadow where they meet and lines to write on.
    screen.rect(159, 19, 1, 158, "8");
    screen.rect(160, 19, 1, 158, "e");
    screen.rect(161, 19, 2, 158, "9");
    for (let y = 47; y < 174; y += 12) {
      screen.rect(12, y, 140, 1, "9");
      screen.rect(170, y, 138, 1, "9");
    }
    heading(screen, "Things to do", 14, 23);
    if (!quests.length) {
      screen.text(wrapText(tr("Nothing written yet. People always need something, so talk to everybody!"), 132).join("\n"), 14, 50, INK);
      screen.anim("tick", "idle", menu.age, 238, 100);
      return;
    }
    quests.slice(this.top, this.top + QUEST_ROWS).forEach((quest, row) => {
      const y = 38 + row * 12, chosen = quest === quests[this.at];
      if (chosen) screen.rect(11, y - 1, 144, 11, "f");
      screen.sprite("quest_marks", quest.done ? "done" : quest.main ? "main" : "open", 18, y + 9);
      const name = fit(tr(quest.name), 126);
      screen.text(name, 27, y + 1, quest.done ? DIM : chosen ? RED : INK);
      if (quest.done) screen.rect(26, y + 5, textWidth(name) + 2, 1, "e");
    });
    if (this.top > 0) screen.text("↑", 148, 24, RED);
    if (this.top + QUEST_ROWS < quests.length) screen.text("↓", 148, 169, RED);
    const finished = quests.filter((quest) => quest.done).length;
    screen.text(`${finished}/${quests.length}`, 140, 24, DIM, { align: "right" });

    const quest = quests[this.at];
    let y = 25;
    for (const line of wrapText(tr(quest.name), 134).slice(0, 2)) {
      screen.text(line, 170, y, RED);
      y += 12;
    }
    if (quest.region) screen.text(tr(quest.region), 170, y, DIM);
    y += 14;
    for (const line of wrapText(fillText(this.game, quest.text), 136).slice(0, 8)) {
      screen.text(line, 170, y, INK);
      y += 12;
    }
    if (quest.done) screen.sprite("seal_done", undefined, 290, 172);
    else if (quest.main) screen.anim("tick", "idle", menu.age, 292, 168);
    if (this.#knows(quest)) drawHints(screen, this.game, 280, 160, [["attack", "Ask Tick"]], { ink: DIM });
  }
}

// ---------------------------------------------------------------- the charms

class CharmsPage extends Page {
  open() {
    this.ids = Object.keys(CHARMS);
    this.places = this.ids.map((id, i) => ({ x: 20 + (i % 8) * 36, y: 82 + Math.floor(i / 8) * 25 }));
    this.shake = 0;
    if (!this.seen) this.at = Math.max(0, this.ids.findIndex((id) => this.state.charms.includes(id)));
    this.seen = true;
  }

  tick(input) {
    const { state } = this;
    if (this.shake > 0) this.shake--;
    this.move(input, this.places);
    if (!input.pressed.attack) return;
    const id = this.ids[this.at];
    if (!state.charms.includes(id)) return this.sound("error");
    if (state.worn.includes(id)) state.worn = state.worn.filter((other) => other !== id);
    else if (state.worn.length < state.charmSlots) state.worn.push(id);
    else {
      this.shake = 24;
      this.sound("error");
      return this.menu.toast(state.charmSlots < 4 ? "No free thread. Take one off, or find another thread." : "No free thread. Take one off first.");
    }
    this.sound("swap");
  }

  draw(screen) {
    const { state, menu } = this;
    heading(screen, "Worn", 14, 24);
    heading(screen, "Found", 14, 68);
    screen.text(`${state.charms.length}/${this.ids.length}`, 306, 68, DIM, { align: "right" });
    // A thread across the page. The charms in use hang from it.
    const sag = (x) => 30 + Math.round(10 * Math.sin(((x - 60) / 240) * Math.PI));
    for (let x = 60; x <= 300; x++) screen.rect(x, sag(x), 1, 2, x % 6 < 3 ? "j" : "i");
    screen.disc(60, 30, 2, "d");
    screen.disc(300, 30, 2, "d");
    const jolt = this.shake ? Math.round(Math.sin(this.shake * 1.3) * 2) : 0;
    for (let i = 0; i < 4; i++) {
      const x = 90 + i * 60, y = sag(x), id = state.worn[i];
      if (i >= state.charmSlots) {
        screen.text("×", x, y + 5, "8", { align: "center" });
        continue;
      }
      const swing = id ? Math.round(Math.sin(menu.age * 0.05 + i) * 1.4) : 0;
      screen.line(x, y, x + swing + jolt, y + 5, "i");
      if (id) screen.sprite(CHARMS[id].icon, undefined, x + swing + jolt, y + 22);
      else screen.circle(x + jolt, y + 13, 7, "8");
    }
    this.ids.forEach((id, i) => {
      const { x, y } = this.places[i], found = state.charms.includes(id), worn = state.worn.includes(id);
      drawSlot(screen, x, y, { on: worn, empty: !found });
      if (found) screen.sprite(CHARMS[id].icon, undefined, x + 10, y + 18);
      else screen.text("?", x + 8, y + 6, "8");
    });
    const { x, y } = this.places[this.at], id = this.ids[this.at];
    drawCursor(screen, x, y, 20, 20, menu.age);
    if (!state.charms.includes(id)) return this.describe(screen, "???", "This one is still out there somewhere.");
    this.describe(screen, CHARMS[id].name, CHARMS[id].text);
    drawHints(screen, this.game, 306, 141, [["attack", state.worn.includes(id) ? "Take it off" : "Wear it"]], { ink: DIM });
  }
}

// ---------------------------------------------------------------- the songs

const VOICE_NAMES = { bass: "Bass", drums: "Drums", harmony: "Harmony", pads: "Choir", echo: "Echo", lead: "Lead" };

class SongsPage extends Page {
  open() {
    const { state } = this;
    this.rows = [...Object.keys(MELODIES).filter((id) => state.melodies.includes(id)), ...(state.fork ? [null] : [])];
    this.at = clamp(this.at, 0, Math.max(0, this.rows.length - 1));
  }

  tick(input) {
    const { rows } = this;
    for (const [dir, step] of [["up", -1], ["down", 1]]) {
      if (!input.repeats(dir) || rows.length < 2) continue;
      this.at = (this.at + step + rows.length) % rows.length;
      this.sound("menu_move");
    }
    for (const dir of ["left", "right"]) if (input.pressed[dir]) this.turn(dir);
    if (!input.pressed.attack || !rows.length) return;
    this.sound("menu_ok");
    this.menu.play(rows[this.at]);
  }

  draw(screen) {
    const { state, menu, rows, world } = this;
    heading(screen, "Melodies", 14, 24);
    heading(screen, "Voices", 212, 24);
    screen.rect(202, 26, 1, 98, "9");
    rows.forEach((id, i) => {
      const y = 38 + i * 18, chosen = i === this.at;
      if (chosen) screen.rect(11, y, 186, 17, "f");
      screen.text(id ? tr(MELODIES[id].name) : tr("Play freely"), 24, y + 5, chosen ? RED : INK);
      if (chosen) screen.text("→", 13 + (menu.age % 30 < 15 ? 0 : 1), y + 5, RED);
      if (id) MELODIES[id].keys.forEach((key, k) => screen.sprite(`key_${key}`, chosen && Math.floor(menu.age / 14) % 8 === k ? "bright" : "idle", 122 + k * 16, y + 8));
      else screen.text("? ? ?", 154, y + 5, "8", { align: "center" });
    });
    if (!rows.length) screen.text(wrapText(tr("You do not know any melody yet. Old stones remember some."), 176).join("\n"), 14, 44, INK);
    const phase = world.beat?.phase ?? 0;
    VOICES.forEach((voice, i) => {
      const x = 223 + (i % 3) * 36, y = 64 + Math.floor(i / 3) * 46;
      if (state.voices.includes(voice)) {
        screen.shadow(x, y + 2, 8, 3);
        screen.anim(`voice_${voice}`, "idle", menu.age + i * 7, x, y - Math.round(Math.max(0, 1 - phase * 3) * 3));
        screen.text(fit(tr(VOICE_NAMES[voice]), 36), x, y + 5, INK, { align: "center" });
      } else {
        screen.disc(x, y - 9, 8, "9");
        screen.circle(x, y - 9, 8, "8");
        screen.text("?", x, y - 12, "8", { align: "center" });
      }
    });
    const id = rows[this.at];
    if (id) this.describe(screen, MELODIES[id].name, ITEMS[`melody_${id}`]?.text ?? "");
    else if (rows.length) this.describe(screen, "Play freely", "Any notes you like. Some places, and some songs, may listen.");
    else this.describe(screen, "Silence", "It is not empty. It is waiting.");
  }
}

// ---------------------------------------------------------------- the system

const time = (ticks) => {
  const minutes = Math.floor(ticks / FPS / 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
};

class SystemPage extends Page {
  open() {
    this.at = 0;
    this.asking = null;
    this.saved = 0;
    this.share = clamp(Math.floor(percent(this.state)), 0, 100);
  }

  get rows() {
    return this.asking ? ["Yes, save and leave", "Yes, but do not save", "No, keep playing"] : ["Save", "Options", "Back to the title"];
  }

  back() {
    if (!this.asking) return false;
    this.asking = null;
    this.at = 2;
    this.sound("menu_back");
    return true;
  }

  tick(input) {
    const { rows, menu, game } = this;
    if (this.saved > 0) this.saved--;
    for (const [dir, step] of [["up", -1], ["down", 1]]) {
      if (!input.repeats(dir)) continue;
      this.at = (this.at + step + rows.length) % rows.length;
      this.sound("menu_move");
    }
    if (!this.asking) for (const dir of ["left", "right"]) if (input.pressed[dir]) this.turn(dir);
    if (!input.pressed.attack) return;
    this.sound("menu_ok");
    if (this.asking) {
      if (this.at === 2) return this.back();
      if (this.at === 0) this.#save();
      game.switchScene("title");
    } else if (this.at === 0) {
      const here = this.#save();
      this.saved = 60;
      this.sound("bell", { volume: 0.5 });
      menu.toast(here ? "Saved. You will go on right here." : "Saved. You will go on from the last way in.");
    } else if (this.at === 1) {
      menu.hide(() => game.openScene("options", { back: true }));
    } else {
      this.asking = true;
      this.at = 2;
    }
  }

  /** Outside, the game goes on where the player is. Returns whether it does. */
  #save() {
    const { world, game } = this;
    const { player, map } = world;
    const safe = map.regions.length > 0 && player.z === 0 && !["swim", "fall", "hook"].includes(player.state) && !world.tileBlocks(player.tx, player.ty, player);
    if (safe && !map.groundTile(player.tx, player.ty).deep) world.remember();
    else game.save();
    return safe;
  }

  draw(screen) {
    const { state, menu, rows } = this;
    heading(screen, this.asking ? "Leave the story here?" : "System", 14, 24);
    rows.forEach((row, i) => {
      const y = 42 + i * 18, chosen = i === this.at;
      if (chosen) screen.rect(11, y - 5, 142, 17, "f");
      if (chosen) screen.text("→", 14 + (menu.age % 30 < 15 ? 0 : 1), y, RED);
      screen.text(tr(row), 26, y, chosen ? RED : INK);
    });
    const ring = this.saved > 0 ? Math.sin(this.saved * 0.5) * 0.06 : 0;
    screen.sprite("chip", this.saved > 0 ? "get1" : "sit", 60, 166);
    screen.sprite("tick", undefined, 92, 166, { angle: ring });
    screen.rect(14, 167, 136, 1, "8");

    screen.rect(162, 26, 1, 146, "9");
    heading(screen, "Your story so far", 174, 24);
    let y = 42;
    screen.text(`${this.share}%`, 304, y, RED, { align: "right" });
    screen.text(tr("Music in the world"), 174, y, INK);
    screen.rect(174, y + 11, 130, 6, "d");
    screen.rect(175, y + 12, 128, 4, "9");
    for (let i = 0; i < Math.round((128 * this.share) / 100); i++) screen.rect(175 + i, y + 12, 1, 4, "jkopvzFL"[i >> 4]);
    y += 24;
    const { stats } = state;
    const freed = Object.values(state.freed).reduce((sum, count) => sum + count, 0);
    const lines = [
      ["Time", time(state.ticks)],
      ["Voices", `${state.voices.length}/${VOICES.length}`],
      ["Hearts", String(state.maxLife / 2)],
      ["Crickets", `${state.items.cricket ?? 0}/${TOTALS.crickets}`],
      ["Bells", `${state.bells.length}/${atlas.bellCount(state)}`],
      ["Records", `${state.records.length}/${TOTALS.records}`],
      ["Creatures freed", String(freed)],
      ["Hits in time", stats.hits ? `${Math.round((stats.inTime / stats.hits) * 100)}%` : "-"],
    ];
    for (const [name, value] of lines) {
      const label = tr(name), end = 304 - textWidth(value);
      screen.text(label, 174, y, INK);
      for (let x = 174 + textWidth(label) + 4; x < end - 3; x += 4) screen.px(x, y + 6, "8");
      screen.text(value, 304, y, RED, { align: "right" });
      y += 13;
    }
  }
}

// ---------------------------------------------------------------- the book

const PAGES = [
  ["bag", "Bag", BagPage], ["map", "Map", MapPage], ["book", "Notebook", NotebookPage],
  ["charm", "Charms", CharmsPage], ["note", "Songs", SongsPage], ["gear", "System", SystemPage],
];
// Other names for the pages, for who opens the menu.
const NAMES = { notebook: "book", quests: "book", charms: "charm", songs: "note", system: "gear" };

class MenuScene extends Scene {
  enter() {
    this.transparent = true;
    this.world = this.data.world ?? this.game.world;
    this.age = 0;
    this.hidden = false; // while a melody is played over the world
    this.sliding = null;
    this.message = null;
    this.pages = PAGES.map(([, , Kind]) => new Kind(this));
    const wanted = NAMES[this.data.page] ?? this.data.page;
    this.index = Math.max(0, PAGES.findIndex(([id]) => id === wanted));
    this.page.open();
    this.sound("page");
  }

  get page() {
    return this.pages[this.index];
  }

  /** The name of the page that is open. */
  get pageName() {
    return PAGES[this.index][0];
  }

  turn(step) {
    this.show((this.index + step + PAGES.length) % PAGES.length, step);
  }

  show(index, step = Math.sign(index - this.index)) {
    if (index === this.index || this.sliding) return;
    this.sliding = { from: this.page, step, ticks: 0 };
    this.index = index;
    this.page.open();
    this.sound("page");
  }

  toast(text) {
    this.message = { text: tr(text), ticks: 0 };
  }

  /** Open another scene without the book in front of the world. */
  hide(open) {
    this.hidden = true;
    open();
  }

  /** Close the book half way and let the player play a melody. */
  play(id) {
    this.played = false;
    this.hide(() => this.game.openScene("melody", { id, world: this.world, done: (result) => { this.played = Boolean(result); } }));
  }

  resume() {
    this.hidden = false;
    if (this.played) this.close();
    else this.page.open();
  }

  tick(input) {
    this.age++;
    if (this.message && ++this.message.ticks > 130) this.message = null;
    if (this.sliding) {
      if (++this.sliding.ticks >= SLIDE_TICKS) this.sliding = null;
      else return;
    }
    if (input.pressed.menu) return this.#shut();
    if (input.pressed.roll) return this.page.back() ? undefined : this.#shut();
    if (input.pressed.map) return this.pageName === "map" ? this.#shut() : this.show(1);
    if (input.pressed.prev) return this.turn(-1);
    if (input.pressed.next) return this.turn(1);
    this.page.tick(input);
  }

  #shut() {
    this.sound("menu_back");
    this.close();
  }

  draw(screen) {
    if (this.hidden) return;
    ownColours(screen);
    screen.shade(0, 0, VIEW_W, VIEW_H, 2);
    screen.oy = this.age < OPEN_TICKS ? Math.round((1 - ease(this.age / OPEN_TICKS)) * 70) : 0;
    const { sliding } = this;
    const draw = (page, offset) => {
      screen.ox = Math.round(offset);
      drawPaper(screen, PAPER.x, PAPER.y, PAPER.w, PAPER.h, this.pages.indexOf(page) + 1);
      page.draw(screen);
      screen.ox = 0;
    };
    if (sliding) {
      const t = ease(sliding.ticks / SLIDE_TICKS);
      draw(sliding.from, -sliding.step * t * VIEW_W);
      draw(this.page, sliding.step * (1 - t) * VIEW_W);
    } else {
      draw(this.page, 0);
    }
    this.#drawTabs(screen);
    this.#drawMessage(screen);
    screen.oy = 0;
  }

  #drawTabs(screen) {
    const { game } = this;
    screen.rect(0, 0, VIEW_W, 18, "0");
    let x = 24;
    PAGES.forEach(([id, name], i) => {
      const on = i === this.index, label = tr(name), w = on ? textWidth(label) + 27 : 21;
      const y = on ? 2 : 5;
      screen.rect(x + 1, y, w - 2, 19 - y, "c");
      screen.rect(x, y + 1, w, 18 - y, "c");
      screen.rect(x + 1, y + 1, w - 2, on ? 19 - y : 17 - y, on ? "g" : "8");
      if (on) screen.rect(x + 1, y + 1, w - 2, 1, "7");
      else screen.rect(x + 1, 17, w - 2, 1, "d");
      screen.sprite(`tab_${id}`, undefined, x + 10, y + 13);
      if (on) screen.text(label, x + 20, y + 4, RED);
      x += w + 2;
    });
    const prev = keyName(game, "prev"), next = keyName(game, "next");
    if (prev) drawKey(screen, 7, 5, prev);
    if (next) drawKey(screen, x + 3, 5, next);
    screen.sprite("pickup_note5", undefined, 286, 17);
    outlined(screen, String(this.game.state.notes), 295, 6, "7", "0");
  }

  #drawMessage(screen) {
    if (!this.message) return;
    const { text, ticks } = this.message;
    const w = textWidth(text) + 24, y = VIEW_H - 24 + (ticks < 8 ? (8 - ticks) * 3 : ticks > 122 ? (ticks - 122) * 3 : 0);
    screen.shade(Math.round((VIEW_W - w) / 2) + 2, y + 2, w, 18, 2);
    screen.panel(Math.round((VIEW_W - w) / 2), y, w, 18, { inner: null });
    screen.text(text, VIEW_W / 2, y + 5, "g", { align: "center" });
  }
}
addScene("menu", MenuScene);
