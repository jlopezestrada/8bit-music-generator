// The puzzles of a room: what happens when its enemies are gone, its switches are down...
//
// A room has a list of rules:
//
//   logic: [
//     { when: "clear", do: { open: "n" } },
//     { when: ["torch:a", "torch:b"], do: { show: "chest1" } },
//     { when: "plate:x", do: { open: "e" }, else: { shut: "e" }, keep: false },
//   ]
//
// when is a signal, or a list of them that must all be on: "clear" (no enemies are left),
// "plate:id", "switch:id", "torch:id", "block:id" (a block on its mark), "open:id" (a chest),
// or any condition of progress.js behind "?" ("?tool:hook"). "!" turns one around.
//
// do is one action, or a list of them:
//   { open: side } { shut: side }  doors of the room, by their side or id
//   { show: id } { hide: id }      objects with "hidden: true" and that id
//   { flag: name }                 remember something
//   { tiles: [[x, y, w, h, { ground, over }], ...] }  change tiles, counted from the room's corner
//   { signal: name, on }           turn another signal on
//   { seal: true } { seal: false } close every way out with lines of music, and open them again
//   { sound, shake, song }, { run: (world) => ... }
//
// Rules are remembered when they have happened, unless keep is false.

import { check, setFlag } from "./progress.js";

export class RoomLogic {
  constructor(world, room) {
    this.world = world;
    this.room = room;
    this.rules = (room?.logic ?? []).map((rule, i) => ({
      ...rule, flag: `logic:${world.map.id}:${room.id}:${rule.id ?? i}`, on: false,
      when: [rule.when].flat(), do: [rule.do].flat(), else: rule.else ? [rule.else].flat() : null,
    }));
    this.foes = 0;
    this.active = false;
    this.dirty = false;
  }

  /** Called when the room is ready. Rules that happened before are done again, quietly. */
  enter() {
    this.foes = this.world.foes.length;
    for (const rule of this.rules) {
      if (rule.keep !== false && this.world.state.flags[rule.flag]) {
        rule.on = true;
        this.#act(rule.do, true);
      }
    }
    if (!this.world.slide) this.arrive();
  }

  /** Called when the player is inside. Doors that shut behind them do it now. */
  arrive() {
    this.active = true;
    this.dirty = true;
  }

  leave() {
    this.active = false;
  }

  check() {
    this.dirty = true;
  }

  tick() {
    if (!this.active || !this.dirty) return;
    this.dirty = false;
    for (const rule of this.rules) {
      const now = rule.when.every((signal) => this.isOn(signal));
      if (now && !rule.on) {
        rule.on = true;
        if (rule.keep !== false) setFlag(this.world, rule.flag);
        this.#act(rule.do, false);
      } else if (!now && rule.on && rule.keep === false) {
        rule.on = false;
        if (rule.else) this.#act(rule.else, false);
      }
    }
  }

  isOn(signal) {
    if (signal.startsWith("!")) return !this.isOn(signal.slice(1));
    if (signal.startsWith("?")) return check(this.world, signal.slice(1));
    if (signal === "clear") return this.world.foes.length === 0 && (this.foes > 0 || this.world.state.flags[`clear:${this.world.map.id}:${this.room.id}`]);
    return Boolean(this.world.signals.get(`${this.room.id}/${signal}`) ?? this.world.signals.get(signal));
  }

  #act(actions, quiet) {
    const { world, room } = this;
    for (const action of actions) {
      if (action.open) for (const door of this.#doors(action.open)) door.open(quiet);
      if (action.shut) for (const door of this.#doors(action.shut)) door.shut(quiet);
      if (action.show) {
        for (const id of [action.show].flat()) {
          for (const entity of world.reveal(id)) {
            if (!quiet) {
              world.fx("poof", entity.x, entity.y);
              world.secretSoon = 10;
            }
          }
        }
      }
      if (action.hide) for (const id of [action.hide].flat()) world.find(id)?.remove();
      if (action.flag) setFlag(world, action.flag);
      for (const [x, y, w, h, tile] of action.tiles ?? []) {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) world.setTile(room.x + x + i, room.y + y + j, tile);
      }
      if (action.signal) world.signal(action.signal, action.on ?? true);
      if (quiet) continue;
      if (action.seal === true) world.sealRoom();
      if (action.seal === false) world.unsealRoom();
      if (action.sound) world.sound(action.sound);
      if (action.shake) world.shake(action.shake);
      if (action.song) world.playSong(action.song);
      if (action.run) action.run(world);
    }
  }

  #doors(which) {
    const names = [which].flat();
    return this.world.entities.filter((entity) => entity.type === "door" && (names.includes(entity.id) || names.includes(entity.props.side)) && entity.props.room === this.room.id);
  }
}
