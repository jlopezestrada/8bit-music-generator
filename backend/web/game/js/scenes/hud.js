// The strip at the top: hearts, the beat of the music, notes, keys and the tool. Also what shows
// over the world for a while: the name of a place, the life of a guardian, and "Saved".

import { VIEW_W, VIEW_H, HUD_H, PLAY_H, clamp, approach } from "../core/const.js";
import { tr } from "../core/i18n.js";
import { textWidth } from "../gfx/font.js";
import { WHITE_OUT } from "../gfx/palette.js";
import { ITEMS } from "../data/items.js";
import { inkText } from "./title.js";
import "../sprites/screens.js";

const MIDDLE = VIEW_W / 2;
const COMBO_TICKS = 150; // the player forgets a combo after this time
const SAVED_TICKS = 100;
const ease = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;

/** What moves in the strip, for each world. drawHud only gets the world, so it is kept here. */
const strips = new WeakMap();

class Strip {
  constructor(world) {
    const { state, game } = world;
    this.world = world;
    this.tick = null;
    this.age = 0;
    this.notes = state.notes; // the number that shows, which runs after the real one
    this.notesGlow = 0;
    this.life = state.life;
    this.maxLife = state.maxLife;
    this.lost = 0; // ticks that the lost hearts still flash
    this.won = 0;
    this.lostFrom = state.life;
    this.tool = state.tool;
    this.toolAge = 99;
    this.keys = 0;
    this.keyAge = 99;
    this.combo = 0;
    this.comboAge = 999;
    this.tab = 0; // how far the tab of the combo hangs out
    this.saved = 999;
    this.boss = null; // stays for a while after the guardian is free
    this.bossShow = 0;
    this.bossFill = 0;
    this.bossGhost = 0;
    this.bossHit = 99;
    const listen = (name, react) => {
      const stop = game.on(name, (data) => {
        if (game.world === world) react(data);
        else stop();
      });
    };
    listen("intime", ({ combo }) => {
      this.combo = combo;
      this.comboAge = 0;
    });
    listen("save", () => {
      if (this.age > 60 && this.saved > SAVED_TICKS) this.saved = 0;
    });
  }

  /** Let the time pass until this frame. Tests do not draw every tick. */
  advance(tick) {
    const ticks = this.tick === null ? 1 : clamp(tick - this.tick, 0, 600);
    this.tick = tick;
    for (let i = 0; i < ticks; i++) this.#step();
  }

  #step() {
    const { world } = this;
    const { state } = world;
    this.age++;
    if (this.notes !== state.notes) {
      const gap = state.notes - this.notes;
      if (this.age % 2 === 0) this.notes += Math.sign(gap) * Math.ceil(Math.abs(gap) / 14);
      this.notesGlow = Math.sign(gap) * 16;
    } else this.notesGlow = approach(this.notesGlow, 0, 1);
    if (state.life < this.life) [this.lost, this.lostFrom] = [26, Math.max(this.life, this.lost ? this.lostFrom : 0)];
    if (state.life > this.life || state.maxLife > this.maxLife) this.won = 24;
    this.life = state.life;
    this.maxLife = state.maxLife;
    this.lost = Math.max(0, this.lost - 1);
    this.won = Math.max(0, this.won - 1);
    if (state.tool !== this.tool) [this.tool, this.toolAge] = [state.tool, 0];
    this.toolAge++;
    const keys = state.keys[dungeonOf(world)] ?? 0;
    if (keys !== this.keys) [this.keys, this.keyAge] = [keys, 0];
    this.keyAge++;
    this.comboAge++;
    if (!world.player?.combo || this.comboAge > COMBO_TICKS) this.combo = this.comboAge < 34 ? this.combo : 0;
    this.tab = approach(this.tab, this.combo ? 1 : 0, 1 / 8);
    this.saved++;
    this.#stepBoss();
  }

  #stepBoss() {
    const { boss, dialog } = this.world;
    if (boss && boss !== this.boss) Object.assign(this, { boss, bossFill: 0, bossGhost: 0, bossHit: 99, bossHp: boss.hp });
    const here = this.world.boss && !(dialog && !dialog.top);
    this.bossShow = approach(this.bossShow, here ? 1 : 0, 1 / 20);
    if (!this.boss) return;
    if (this.bossShow === 0 && !this.world.boss) {
      this.boss = null;
      return;
    }
    const share = this.world.boss ? clamp(this.boss.hp / this.boss.maxHp, 0, 1) : 0;
    if (this.boss.hp < this.bossHp) this.bossHit = 0;
    this.bossHp = this.boss.hp;
    this.bossHit++;
    if (this.bossShow === 1 || this.bossFill > 0) this.bossFill = this.bossFill < share ? Math.min(share, this.bossFill + 1 / 70) : share;
    // The white shadow waits a moment, and then follows.
    if (this.bossGhost < this.bossFill) this.bossGhost = this.bossFill;
    else if (this.bossHit > 24) this.bossGhost = Math.max(this.bossFill, this.bossGhost - 1 / 160);
  }
}

const dungeonOf = (world) => world.map?.options?.dungeonId ?? world.map?.id;

/** Paint something over the world that shows its own colours, however dark the world is. */
export function paintLit(screen, x, y, w, h, paint) {
  if (!screen.lit) return paint();
  const x0 = clamp(Math.round(x), 0, screen.w), x1 = clamp(Math.round(x + w), 0, screen.w);
  const y0 = clamp(Math.round(y), 0, screen.h), y1 = clamp(Math.round(y + h), 0, screen.h);
  const { pixels, light } = screen;
  const before = pixels.slice(y0 * screen.w, y1 * screen.w);
  paint();
  for (let j = y0; j < y1; j++) {
    for (let at = j * screen.w + x0; at < j * screen.w + x1; at++) if (pixels[at] !== before[at - y0 * screen.w]) light[at] = Math.max(1, light[at]);
  }
}

export function drawHud(screen, world) {
  if (world.entities.some((entity) => entity.cinema && !entity.dead)) return; // a picture of the story covers it
  let strip = strips.get(world);
  if (!strip) strips.set(world, strip = new Strip(world));
  strip.advance(screen.tick);
  screen.rect(0, 0, VIEW_W, HUD_H, "0");
  screen.rect(0, HUD_H - 1, VIEW_W, 1, "1");
  drawHearts(screen, world, strip);
  if (world.settings?.beat ?? true) drawBeat(screen, world, strip);
  drawPurse(screen, world, strip);
  drawTool(screen, world, strip);
  if (strip.tab) paintLit(screen, MIDDLE - 60, HUD_H, 120, 16, () => drawCombo(screen, strip));
  if (world.banner) paintLit(screen, 0, HUD_H, VIEW_W, 48, () => drawBanner(screen, world, strip));
  if (strip.bossShow) paintLit(screen, 0, VIEW_H - 32, VIEW_W, 32, () => drawBoss(screen, strip));
  else if (strip.saved < SAVED_TICKS) paintLit(screen, VIEW_W - 100, VIEW_H - 20, 100, 20, () => drawSaved(screen, strip));
}

function drawHearts(screen, world, strip) {
  const { life, maxLife } = world.state;
  const hearts = Math.ceil(maxLife / 2), rows = hearts > 10 ? 2 : 1;
  const low = life > 0 && life <= 2 && maxLife > 2;
  for (let i = 0; i < hearts; i++) {
    const left = life - i * 2, row = Math.floor(i / 10);
    const x = 8 + (i % 10) * 10;
    let y = rows === 1 ? 14 : 9 + row * 9;
    // The last hearts beat when there are few, and the new ones hop.
    if (low && left > 0 && world.beat.phase < 0.25) y--;
    if (strip.won && left > 0 && (24 - strip.won) / 24 * hearts > i && (24 - strip.won) / 24 * hearts < i + 2) y -= 2;
    const flash = strip.lost && strip.lost % 8 > 3 && strip.lostFrom > i * 2 && left < 2;
    screen.sprite("hud_heart", left >= 2 ? "full" : left === 1 ? "half" : "empty", x, y, flash ? { table: WHITE_OUT } : undefined);
  }
}

// The beat: notes come from both sides and meet in the middle on each beat. The mark in the
// middle glows while a hit would be in time.

const REACH = 33, GAP = 15;

function drawBeat(screen, world, strip) {
  const { count, phase, playing } = world.beat;
  const y = 9;
  screen.rect(MIDDLE - REACH, 2, REACH * 2 + 1, 15, "1");
  screen.rect(MIDDLE - REACH - 1, 4, 1, 11, "2");
  screen.rect(MIDDLE + REACH + 1, 4, 1, 11, "2");
  for (const line of [5, 9, 13]) screen.rect(MIDDLE - REACH, line, REACH * 2 + 1, 1, "2");
  if (!playing) {
    // A rest: nothing plays here.
    screen.rect(MIDDLE - 3, 9, 7, 3, "3");
    screen.rect(MIDDLE - 5, 9, 11, 1, "3");
    return;
  }
  const now = world.inTime;
  for (let k = 0; k < 3; k++) {
    const d = Math.round((k + 1 - phase) * GAP);
    if (d > REACH - 1) continue;
    const strong = (count + k + 1) % 4 === 0;
    const colour = strong ? (d < 10 ? "B" : "A") : d < 10 ? "7" : d < 22 ? "5" : "4";
    for (const side of [-1, 1]) {
      const x = MIDDLE + side * d;
      screen.rect(x - 1, y, 2, 2, colour);
      screen.rect(x, y - (strong ? 6 : 4), 1, strong ? 7 : 5, colour);
      if (strong) screen.px(x + 1, y - 5, colour);
    }
  }
  // The mark
  const hit = strip.comboAge < 14, big = phase < 0.16;
  screen.disc(MIDDLE, y, 4, "0");
  screen.circle(MIDDLE, y, 4, now ? "p" : "3");
  screen.disc(MIDDLE, y, now ? (big ? 3 : 2) : 1, now ? (big ? "q" : "o") : "2");
  if (hit) {
    const r = 4 + strip.comboAge * 1.2;
    screen.setClip(MIDDLE - REACH, 1, REACH * 2 + 1, 17);
    screen.circle(MIDDLE, y, r, strip.comboAge < 7 ? "7" : "p");
    screen.resetClip();
    if (strip.comboAge < 9) screen.sprite("hud_beat", "beat0", MIDDLE, y + 5);
  }
}

function drawCombo(screen, strip) {
  const text = strip.combo > 1 || !strip.combo ? `×${Math.max(2, strip.combo)}` : tr("In time!");
  if (strip.combo) strip.tabText = text;
  const label = strip.tabText ?? text, w = Math.max(23, textWidth(label) + 10), hop = strip.comboAge < 8 ? Math.round(Math.sin((strip.comboAge / 8) * Math.PI) * 2) : 0;
  const y = HUD_H - 13 + Math.round(strip.tab * 12) + hop;
  screen.setClip(0, HUD_H - 1, VIEW_W, 30);
  const x = MIDDLE - Math.floor(w / 2);
  screen.rect(x, y, w, 11, "0");
  screen.rect(x + 1, y + 11, w - 2, 1, "0");
  const colour = strip.combo >= 8 ? "q" : strip.combo >= 4 ? "o" : "A";
  screen.rect(x + 1, y + 10, Math.round((w - 2) * clamp(1 - strip.comboAge / COMBO_TICKS, 0, 1)), 1, colour);
  screen.text(label, MIDDLE + 1, y + 2, colour, { align: "center" });
  screen.resetClip();
}

/** Notes, and below them the keys of a dungeon. */
function drawPurse(screen, world, strip) {
  const { state, map } = world;
  const id = dungeonOf(world), keys = state.keys[id] ?? 0;
  const inside = Boolean(map?.options?.dungeon) || keys > 0;
  const x = 208, y = inside ? 9 : 14;
  screen.sprite("hud_note", undefined, x, y - (strip.notesGlow > 0 && strip.age % 8 < 4 ? 1 : 0));
  screen.text(String(strip.notes), x + 7, y - 8, strip.notesGlow > 0 ? "w" : strip.notesGlow < 0 ? "l" : "7");
  if (!inside) return;
  const hop = strip.keyAge < 20 ? Math.round(Math.abs(Math.sin(strip.keyAge / 6)) * -2) : 0;
  screen.sprite("hud_key", undefined, x, 18 + hop);
  screen.text(String(keys), x + 7, 11, keys ? "7" : "4");
  if (state.dungeon[id]?.bossKey) screen.sprite("screen_clef", undefined, x + 24, 19);
}

function drawTool(screen, world, strip) {
  const { state, game } = world;
  if (!state.tool) return;
  const x = VIEW_W - 20, fresh = strip.toolAge < 12;
  screen.rect(x, 0, 19, 19, "1");
  screen.frame(x, 0, 19, 19, fresh ? "p" : "4");
  for (const [dx, dy] of [[0, 0], [18, 0], [0, 18], [18, 18]]) screen.px(x + dx, dy, "0");
  screen.sprite(ITEMS[state.tool].icon, undefined, x + 9 + (state.tools.length > 1 && fresh ? Math.round((12 - strip.toolAge) / 4) : 0), 18);
  const name = game.buttonName?.("tool") ?? "B", drums = state.tool === "drum";
  screen.text(name, x - 3, drums ? 1 : 6, "p", { align: "right" });
  if (drums) screen.text(String(state.drums), x - 3, 10, state.drums ? "7" : "k", { align: "right" });
}

/** The name of a place, on a ribbon that opens and closes. */
function drawBanner(screen, world, strip) {
  const { text, ticks } = world.banner;
  const open = ticks < 180 ? ease((ticks - 2) / 22) : 1 - ease((ticks - 180) / 18);
  const full = Math.max(92, textWidth(text) + 44), half = Math.round((full / 2) * open);
  if (half < 4) return;
  const y = HUD_H + 7 + Math.round(strip.tab * 9), h = 17;
  screen.shade(MIDDLE - half + 2, y + h, half * 2 - 3, 2, 1);
  // The ends of the ribbon, behind it
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const cut = Math.max(0, 5 - Math.abs(9 - i) * 1.2);
      const x = MIDDLE + side * (half + i - 3);
      screen.rect(x, y + 4, 1, h / 2 - cut, "I");
      screen.rect(x, y + 4 + h / 2 + cut, 1, h / 2 - cut, "I");
    }
  }
  const left = MIDDLE - half;
  screen.rect(left, y, half * 2 + 1, h, "J");
  screen.rect(left, y, half * 2 + 1, 1, "I");
  screen.rect(left, y + h - 1, half * 2 + 1, 1, "I");
  screen.rect(left, y + 2, half * 2 + 1, 1, "o");
  screen.rect(left, y + h - 3, half * 2 + 1, 1, "o");
  screen.setClip(left, y, half * 2 + 1, h);
  inkText(screen, text, MIDDLE, y + 5, ticks < 34 && ticks > 12 ? "7" : "q", "center", "I");
  for (const side of [-1, 1]) {
    const x = MIDDLE + side * (full / 2 - 11);
    screen.rect(x - 2, y + 8, 5, 1, "p");
    screen.rect(x, y + 6, 1, 5, "p");
    screen.px(x, y + 8, "7");
  }
  screen.resetClip();
}

const BAR = { x: 54, w: 212, y: VIEW_H - 14, h: 8 };

function drawBoss(screen, strip) {
  const { boss, bossShow } = strip;
  if (!boss) return;
  const { x, w, h } = BAR, y = BAR.y + Math.round((1 - ease(bossShow)) * 34);
  const shake = strip.bossHit < 8 ? (strip.bossHit & 1 ? 1 : -1) : 0;
  // Its name, on the frame of the bar
  const name = tr(boss.name ?? "");
  screen.rect(x - 2, y - 2, w + 4, h + 4, "0");
  screen.rect(x - 3, y - 1, w + 6, h + 2, "0");
  screen.frame(x - 1, y - 1, w + 2, h + 2, boss.open ? "p" : "4");
  screen.rect(x, y, w, h, "1");
  const row = (from, to, colours) => {
    const left = Math.round(from * w), right = Math.round(to * w);
    if (right > left) [...colours].forEach((colour, i) => screen.rect(x + left, y + i, right - left, 1, colour));
  };
  row(strip.bossFill, strip.bossGhost, "77776666");
  row(0, strip.bossFill, strip.bossHit < 6 ? "77777777" : "lkkkjjji");
  // A mark where each new phase starts
  for (const share of boss.stats?.parts ?? []) {
    const at = x + Math.round(share * w), gone = strip.bossFill <= share;
    screen.rect(at, y, 1, h, "0");
    screen.rect(at - 1, y - 3, 3, 2, gone ? "3" : "p");
    screen.px(at, y - 1, gone ? "3" : "p");
  }
  for (const side of [-1, 1]) {
    const cx = side < 0 ? x - 6 : x + w + 5;
    for (let i = -4; i <= 4; i++) screen.rect(cx - (4 - Math.abs(i)), y + 4 + i, (4 - Math.abs(i)) * 2 + 1, 1, "0");
    for (let i = -3; i <= 3; i++) screen.rect(cx - (3 - Math.abs(i)), y + 4 + i, (3 - Math.abs(i)) * 2 + 1, 1, i < 0 ? "p" : "o");
    screen.px(cx - 1, y + 3, "7");
  }
  inkText(screen, name, MIDDLE + shake, y - 12, "7");
}

function drawSaved(screen, strip) {
  const { saved } = strip;
  const show = Math.min(ease(saved / 14), 1 - ease((saved - SAVED_TICKS + 16) / 16));
  const text = tr("Saved"), w = textWidth(text) + 22;
  const x = VIEW_W - Math.round((w + 3) * show), y = HUD_H + PLAY_H - 18;
  screen.panel(x, y, w, 14, { fill: "1", border: "3", inner: null });
  screen.sprite("screen_bell", saved < 46 ? (saved % 16 < 8 ? "left" : "right") : "left", x + 9, y + 12);
  screen.text(text, x + 17, y + 4, "6");
}
