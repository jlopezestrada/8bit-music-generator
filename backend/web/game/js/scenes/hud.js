// The strip at the top: hearts, notes, the tool, keys and the beat of the music.

import { VIEW_W, HUD_H } from "../core/const.js";
import { textWidth } from "../gfx/font.js";
import { ITEMS } from "../data/items.js";

export function drawHud(screen, world) {
  const { state } = world;
  screen.rect(0, 0, VIEW_W, HUD_H, "0");
  for (let i = 0; i < state.maxLife / 2; i++) {
    const left = state.life - i * 2;
    screen.sprite("hud_heart", left >= 2 ? "full" : left === 1 ? "half" : "empty", 9 + (i % 10) * 10, 10 + Math.floor(i / 10) * 9);
  }
  screen.sprite("hud_note", undefined, 118, 14);
  screen.text(String(state.notes), 125, 6);
  if (state.tool) screen.sprite(ITEMS[state.tool].icon, undefined, VIEW_W - 12, 18);
  if (state.tool === "drum") screen.text(String(state.drums), VIEW_W - 22, 6, state.drums ? "7" : "k", { align: "right" });
  if (world.banner) {
    const { text, ticks } = world.banner;
    const y = ticks < 16 ? HUD_H - 16 + ticks : ticks > 184 ? HUD_H - (ticks - 184) : HUD_H;
    const w = textWidth(text) + 28;
    screen.setClip(0, HUD_H, VIEW_W, 100);
    screen.panel((VIEW_W - w) / 2, y + 4, w, 17, { inner: null });
    screen.text(text, VIEW_W / 2, y + 9, "g", { align: "center" });
    screen.resetClip();
  }
}
