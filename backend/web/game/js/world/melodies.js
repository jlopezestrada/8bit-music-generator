// What happens in the world when Chip plays each melody.

import { tr } from "../core/i18n.js";

/** The arrows that play each melody, in the order in which they are pressed. */
export const MELODIES = {
  home: { name: "Homecoming", keys: ["up", "left", "down", "right", "up"] },
  rain: { name: "Rain Song", keys: ["down", "down", "right", "left", "down"] },
  dusk: { name: "Dusk and Dawn", keys: ["left", "up", "right", "down", "left"] },
  sleep: { name: "Lullaby", keys: ["right", "down", "left", "down", "right"] },
};

const RAIN_TICKS = 60 * 45;
const SLEEP_TICKS = 60 * 8;

/** Play a melody. bell is where Homecoming goes: { map, x, y, dir } or null. */
export function playMelody(world, id, { bell = null } = {}) {
  const { state } = world;
  if (id === "home") {
    // Some places do not let go: options.noHome of a map, such as the last one.
    if (world.map.options.noHome) return world.showBanner(tr("The song cannot leave this place"));
    if (bell) world.warp(bell.map, bell.spot ?? { x: bell.x, y: bell.y, dir: bell.dir ?? "down" }, { sound: "teleport" });
  } else if (id === "rain") {
    if (!world.weather.outdoors) return world.showBanner(tr("There is no sky here"));
    world.weather.override = "rain";
    world.rainTicks = RAIN_TICKS;
    world.signal("map:rain", true);
  } else if (id === "dusk") {
    if (!world.weather.outdoors) return world.showBanner(tr("There is no sky here"));
    // The day only comes back when the story is over.
    const light = state.flags.turn && !state.flags.won ? "dusk" : "day";
    state.sky = state.sky === "night" ? light : "night";
    world.flash(10);
    world.game.event("sky", { sky: state.sky });
    world.refreshMusic();
  } else if (id === "sleep") {
    for (const foe of world.foes) if (!foe.boss && world.sees(foe, 20)) foe.sleep?.(SLEEP_TICKS);
  }
  return true;
}
