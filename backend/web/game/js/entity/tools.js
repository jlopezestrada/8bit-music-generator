// The tools of the player: what each one does when its button is pressed.

import { TILE, DIRS } from "../core/const.js";
import { getSprite, animFrame } from "../gfx/sprite.js";
import { register, Entity } from "./entity.js";
import { Actor } from "./actor.js";

const HOOK_REACH = 112; // pixels
const HOOK_SPEED = 5;
const COLD_TICKS = 60 * 7; // how long water stays frozen

const TOOLS = {
  cymbal(player) {
    const { world } = player;
    if (world.all("cymbal").length) return;
    const { x, y } = DIRS[player.dir];
    world.spawn("cymbal", player.x + x * 8, player.y + y * 6, { dx: x, dy: y });
    act(player, "attack");
    world.sound("cymbal");
  },

  drum(player) {
    const { world, data } = player;
    if (!data.drums) return world.sound("error");
    data.drums--;
    const { x, y } = DIRS[player.dir];
    const drum = world.spawn("boomdrum", player.x, player.y, {});
    if (!world.blocks(drum, player.x + x * 14, player.y + y * 12)) {
      drum.x += x * 14;
      drum.y += y * 12;
    }
    world.sound("lift");
    act(player, "carry_idle", 8);
  },

  lamp(player) {
    const { world } = player;
    const { x, y } = DIRS[player.dir];
    world.spawn("flame", player.x + x * 14, player.y + y * 12, { team: "hero", life: 34, vx: x * 0.7, vy: y * 0.7 });
    world.sound("fire");
    act(player, "attack");
  },

  hook(player) {
    const { world } = player;
    const { x, y } = DIRS[player.dir];
    player.become("hook");
    player.play(`attack_${player.dir}`, true);
    world.spawn("harphook", player.x + x * 6, player.y + y * 4 - 2, { dx: x, dy: y });
    world.sound("hook");
  },

  chime(player) {
    const { world } = player;
    if (world.all("coldring").length) return;
    world.spawn("coldring", player.x, player.y, {});
    world.sound("chime");
    act(player, "play", 20);
  },

  mirror(player) {
    const { world } = player;
    const { decoy } = world;
    if (decoy && !decoy.dead) {
      // Change places with the echo.
      const spot = { x: player.x, y: player.y, dir: player.dir };
      if (world.blocks(player, decoy.x, decoy.y)) return world.sound("error");
      world.fx("teleport", player.x, player.bottom);
      world.fx("teleport", decoy.x, decoy.bottom);
      [player.x, player.y, player.dir] = [decoy.x, decoy.y, decoy.dir];
      [decoy.x, decoy.y, decoy.dir] = [spot.x, spot.y, spot.dir];
      decoy.swapped = true;
      player.safe = Math.max(player.safe, 20);
      world.sound("swap");
      return;
    }
    world.decoy = world.spawn("echo", player.x, player.y, { dir: player.dir });
    world.sound("mirror");
    act(player, "play", 12);
  },

  horn(player) {
    const { world } = player;
    act(player, "attack", 20);
    world.sound("horn");
    world.spawn("sunblast", player.x, player.y, { dir: player.dir });
  },
};

function act(player, anim, ticks = 14) {
  player.become("tool");
  player.toolTicks = ticks;
  player.play(anim === "play" ? "play" : `${anim}_${player.dir}`, true);
}

export function useTool(player) {
  const { tool, tools } = player.data;
  if (!tool || !tools.includes(tool)) return;
  if (player.world.silenced > player.world.age) return player.world.sound("error");
  TOOLS[tool](player);
}

/** Called when something stops the player in the middle of using a tool. */
export function releaseTool(player) {
  for (const hook of player.world.all("harphook")) hook.dead = true;
  if (player.state === "hook") player.letGo();
}

/** Flies out, turns around and comes back. */
class Cymbal extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 10, h: 10, ...props });
    this.team = "hero";
    this.mover = "fly";
    this.z = 5;
    this.speed = 3.6;
    this.back = false;
    this.shadow = 4;
    this.hitSet = new Set();
    this.roams = true;
  }

  tick() {
    const { world, props } = this;
    const { player } = world;
    if (!this.back) {
      this.speed -= 0.062; // about 6.5 tiles
      const bump = world.move(this, props.dx * this.speed, props.dy * this.speed);
      if (bump.x || bump.y) {
        world.sound("cymbal_hit");
        world.fx("hit_spark", this.x, this.y);
        this.turnBack();
      }
      if (this.speed <= 0.2) this.turnBack();
    } else {
      this.speed = Math.min(4.4, this.speed + 0.14);
      const d = this.distance(player);
      if (d < 9) {
        this.dead = true;
        return;
      }
      this.x += ((player.x - this.x) / d) * this.speed;
      this.y += ((player.y - this.y) / d) * this.speed;
    }
    const struck = world.strike(this.box(3), { kind: "cymbal", damage: 0.5, team: "hero", x: this.x, y: this.y, knock: 1, source: this }, this.hitSet);
    world.breakTiles(this.box(), "cut");
    if (struck.some((thing) => thing.team === "foe")) this.turnBack();
    if (this.age % 9 === 0) world.sound("swing3", { volume: 0.25 });
  }

  turnBack() {
    this.back = true;
    this.mover = "ghost";
  }

  draw(screen) {
    screen.anim("cymbal", "idle", this.age, this.x, this.bottom - this.z);
  }
}
register("cymbal", Cymbal);

/** Beats three times with the music, and then blasts. */
class BoomDrum extends Actor {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 10, ...props });
    this.falls = true;
    this.beats = 0;
    this.last = 0;
    this.shadow = 6;
    this.squash = 0;
  }

  // It can be lifted and thrown like a pot.
  interact(player) {
    player.lift(this);
  }

  get noPrompt() { return true; }

  lifted() {
    this.carried = true;
  }

  thrown(vx, vy) {
    this.carried = false;
    this.vx = vx;
    this.vy = vy;
    this.vz = 0.8;
    this.mover = "fly";
  }

  onLand() {
    this.mover = "walk";
    this.vx *= 0.3;
    this.vy *= 0.3;
    this.world.sound("land");
  }

  tick() {
    if (!this.carried) {
      this.tickBody();
      if (this.z === 0 && this.world.groundAt(this.x, this.y).fall) {
        this.dead = true;
        this.world.sound("fall");
        return;
      }
    }
    if (this.squash > 0) this.squash--;
    // The first beat has to wait a little, so that there is always time to run.
    const rhythm = this.world.beat.playing ? this.world.beatTick : (this.age - this.last) >= 30;
    if (rhythm && this.age - this.last > 18) {
      this.last = this.age;
      if (++this.beats > 3) return this.blast();
      this.squash = 8;
      this.world.sound("drum_tick", { pitch: 0.9 + this.beats * 0.12 });
    }
    if (this.age > 60 * 5) this.blast();
  }

  onHit(hit) {
    if (hit.kind === "fire" || hit.kind === "sun" || hit.kind === "blast") {
      this.blast();
      return true;
    }
    if (hit.kind === "fork" || hit.kind === "spin") {
      this.push(this.x - hit.x, this.y - hit.y, 4);
      this.hop(1.2);
      return true;
    }
    return false;
  }

  blast() {
    if (this.dead) return;
    this.dead = true;
    const { world } = this;
    if (world.player.held === this) {
      world.player.held = null;
      world.player.become("walk");
    }
    blast(world, this.x, this.y - this.z, { team: "none" });
  }

  draw(screen) {
    const stage = Math.min(3, this.beats);
    screen.sprite("boomdrum", drumFrame(stage), this.x, this.bottom - this.z, { scale: this.squash > 4 ? 1.2 : 1 });
  }
}
register("boomdrum", BoomDrum);

function drumFrame(stage) {
  const { anims, frames } = getSprite("boomdrum");
  if (!stage) return animFrame("boomdrum", "idle", 0);
  const list = anims.tick?.frames ?? Object.keys(frames);
  return list[Math.min(stage - 1, list.length - 1)];
}

/** A blast that hurts everybody, and breaks what can be broken. */
export function blast(world, x, y, { damage = 4, reach = 26, team = "none", quiet = false } = {}) {
  world.fx("blast", x, y + 24);
  if (!quiet) world.sound("boom");
  world.shake(16, 3);
  const area = { x: x - reach, y: y - reach, w: reach * 2, h: reach * 2 };
  world.strike(area, { kind: "blast", damage, team: "hero", x, y, knock: 4 });
  world.breakTiles(area, "blast");
  world.breakTiles(area, "cut");
  if (team !== "hero" && world.player.touches(area)) world.player.hurt(2, { x, y });
}

/** The string of the harp: it pulls the player to things, or things to the player. */
class HarpHook extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 6, h: 6, ...props });
    this.mover = "fly";
    this.roams = true;
    this.start = { x, y };
    this.mode = "out";
    this.layer = "sky";
    this.always = false;
  }

  tick() {
    const { world, props } = this;
    const { player } = world;
    if (player.state !== "hook") {
      this.dead = true;
      return;
    }
    if (this.mode === "out") {
      for (let i = 0; i < HOOK_SPEED && this.mode === "out"; i++) this.#fly(props.dx, props.dy);
      if (this.mode === "out" && Math.hypot(this.x - this.start.x, this.y - this.start.y) > HOOK_REACH) this.mode = "back";
    } else if (this.mode === "back") {
      const d = Math.hypot(player.x - this.x, player.y - this.y);
      if (d < 8) return this.#finish();
      this.x += ((player.x - this.x) / d) * 6;
      this.y += ((player.y - this.y) / d) * 6;
      if (this.prey && !this.prey.dead) {
        this.prey.x = this.x;
        this.prey.y = this.y;
      }
    } else if (this.mode === "pull") {
      // The player flies over holes, water and whatever is low.
      const gx = this.goal.x - player.x, gy = this.goal.y - player.y;
      const d = Math.hypot(gx, gy);
      player.safe = Math.max(player.safe, 4);
      if (d <= 4.5) {
        player.x = this.goal.x;
        player.y = this.goal.y;
        return this.#finish();
      }
      player.x += (gx / d) * 4.5;
      player.y += (gy / d) * 4.5;
      if (this.age % 5 === 0) world.sound("hook", { volume: 0.2, pitch: 1.4 });
    }
  }

  #fly(dx, dy) {
    const { world } = this;
    const { player } = world;
    this.x += dx;
    this.y += dy;
    for (const thing of world.entities) {
      if (thing === this || thing.dead || !thing.touches(this.box(2))) continue;
      if (thing.hookable === "pull") return this.#grab({ x: this.x - dx * 14, y: this.y - dy * 14 });
      if (thing.team === "foe" || thing.hookable === "take") {
        const hit = thing.onHit({ kind: "hook", damage: thing.stats?.hookDamage ?? 0.5, team: "hero", x: player.x, y: player.y, knock: 0, source: this });
        if (hit || thing.hookable === "take") {
          if (thing.team !== "foe" || (!thing.stats?.heavy && !thing.dead)) this.prey = thing;
          this.mode = "back";
          world.sound("hook_hit");
          return;
        }
      }
    }
    const tx = this.tx, ty = this.ty;
    if (!world.map.inside(tx, ty)) {
      this.mode = "back";
      return;
    }
    const over = world.map.overTile(tx, ty);
    if (over.catch) {
      // Stop on the tile before the post.
      return this.#grab({ x: (tx - dx + 0.5) * TILE, y: (ty - dy + 0.5) * TILE });
    }
    if (world.tileBlocks(tx, ty, this)) {
      this.mode = "back";
      world.sound("cymbal_hit", { volume: 0.5 });
      world.fx("hit_spark", this.x, this.y + 4);
    }
  }

  #grab(goal) {
    const { world } = this;
    // There must be room to stand at the end.
    if (world.blocks(world.player, goal.x, goal.y)) {
      this.mode = "back";
      return;
    }
    this.goal = goal;
    this.mode = "pull";
    world.sound("hook_hit");
  }

  #finish() {
    this.dead = true;
    this.world.player.letGo();
  }

  draw(screen) {
    const { player } = this.world;
    const from = { x: player.x, y: player.y - 6 };
    const to = { x: this.x, y: this.y - 4 };
    const links = Math.max(2, Math.floor(Math.hypot(to.x - from.x, to.y - from.y) / 5));
    for (let i = 1; i < links; i++) screen.sprite("hook_link", undefined, from.x + ((to.x - from.x) * i) / links, from.y + ((to.y - from.y) * i) / links + 2);
    const names = Object.keys(getSprite("hook_tip").frames);
    const dir = this.props.dx ? (this.props.dx < 0 ? "left" : "right") : this.props.dy < 0 ? "up" : "down";
    screen.sprite("hook_tip", names.includes(dir) ? dir : names[0], to.x, to.y + 4);
  }
}
register("harphook", HarpHook);

/** The cold ring of the Frost Chime. */
class ColdRing extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.team = "hero";
    this.layer = "sky";
    this.hitSet = new Set();
    this.ticks = 26;
  }

  tick() {
    const { world } = this;
    const reach = 6 + (this.age / this.ticks) * 30;
    const area = { x: this.x - reach, y: this.y - reach, w: reach * 2, h: reach * 2 };
    world.strike(area, { kind: "ice", damage: 0, team: "hero", x: this.x, y: this.y, source: this }, this.hitSet);
    if (this.age % 4 === 0) {
      for (let ty = Math.floor(area.y / TILE); ty <= Math.floor((area.y + area.h) / TILE); ty++) {
        for (let tx = Math.floor(area.x / TILE); tx <= Math.floor((area.x + area.w) / TILE); tx++) {
          if (Math.hypot((tx + 0.5) * TILE - this.x, (ty + 0.5) * TILE - this.y) <= reach + 4) freezeTile(world, tx, ty);
        }
      }
    }
    if (this.age >= this.ticks) this.dead = true;
  }

  draw(screen) {
    const frames = Object.keys(getSprite("frost_ring").frames);
    screen.sprite("frost_ring", frames[Math.min(frames.length - 1, Math.floor((this.age / this.ticks) * frames.length))], this.x, this.y + 32);
  }
}
register("coldring", ColdRing);

/** Turn water into ice, or lava into stone, for a while. */
export function freezeTile(world, tx, ty, ticks = COLD_TICKS) {
  if (!world.map.inside(tx, ty)) return;
  const ground = world.map.groundTile(tx, ty);
  if (ground.name !== "water" && ground.name !== "lava") return;
  if (world.room && !(tx >= world.room.x && ty >= world.room.y && tx < world.room.x + world.room.w && ty < world.room.y + world.room.h)) return;
  world.setTile(tx, ty, { ground: ground.name === "water" ? "frozen" : "crust" });
  world.spawn("thaw", (tx + 0.5) * TILE, (ty + 0.5) * TILE, { ground: ground.name, ticks });
}

/** Counts the time until a frozen tile melts again. */
class Thaw extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 16, h: 16, ...props });
    this.layer = "floor";
    this.ticksLeft = props.ticks;
    this.keep = true;
  }

  tick() {
    const { world } = this;
    if (--this.ticksLeft > 0) return;
    // It never melts below somebody's feet.
    if (this.overlaps(world.player, 2) && world.player.state !== "swim") {
      this.ticksLeft = 20;
      return;
    }
    world.setTile(this.tx, this.ty, { ground: this.props.ground });
    if (world.sees(this)) world.fx("splash", this.x, this.y + 6);
    this.dead = true;
  }

  draw(screen) {
    if (this.ticksLeft < 90 && this.age % 16 < 8) screen.shade(this.x - 8, this.y - 8, 16, 16, this.props.ground === "lava" ? -1 : 1);
  }
}
register("thaw", Thaw);

/** An echo of the player. It stands on switches, and enemies go after it. */
class Echo extends Actor {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 10, h: 8, ...props });
    this.team = "hero";
    this.dir = props.dir;
    this.life = 60 * 12;
    this.weight = true; // floor switches feel it
    this.shadow = 6;
  }

  tick() {
    this.tickBody();
    if (--this.life <= 0) this.vanish();
  }

  vanish() {
    this.dead = true;
    this.world.fx("teleport", this.x, this.bottom);
    if (this.world.decoy === this) this.world.decoy = null;
  }

  // It breaks when an enemy hits it.
  onHit(hit) {
    if (hit.team === "foe") this.vanish();
    return hit.team === "foe";
  }

  draw(screen) {
    if (this.life < 120 && this.age % 10 < 3) return;
    screen.anim("chip_echo", `idle_${this.dir}`, this.age, this.x, this.bottom + 1, { ghost: this.age % 3 === 0 });
  }
}
register("echo", Echo);

/** The fire of the Sun Horn, a cone that gets wider. */
class SunBlast extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.team = "hero";
    this.layer = "sky";
    this.hitSet = new Set();
    this.light = { r: 90, strength: 1.2 };
  }

  tick() {
    const { world } = this;
    const { x: dx, y: dy } = DIRS[this.dir];
    const t = this.age / 22;
    const far = 14 + t * 46, wide = 10 + t * 26;
    const cx = world.player.x + dx * far, cy = world.player.y - 2 + dy * far;
    this.x = cx;
    this.y = cy;
    const area = { x: cx - (dx ? 14 : wide / 2), y: cy - (dy ? 14 : wide / 2), w: dx ? 28 : wide, h: dy ? 28 : wide };
    const hit = { kind: "sun", damage: 2, team: "hero", x: world.player.x, y: world.player.y, knock: 4, source: this };
    world.strike(area, hit, this.hitSet);
    world.breakTiles(area, "light");
    world.breakTiles(area, "melt");
    if (this.age % 2 === 0) {
      const { rng } = world;
      world.fx("sun_flame", cx + rng.range(-wide, wide) * (dy ? 0.5 : 0.2), cy + 8 + rng.range(-wide, wide) * (dx ? 0.5 : 0.2), { life: 12, vx: dx, rise: -dy });
    }
    if (this.age > 22) this.dead = true;
  }
}
register("sunblast", SunBlast);

/** Fire on the ground, or a spark that moves. It lights torches and burns webs. */
class Flame extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 12, ...props });
    this.team = props.team ?? "foe";
    this.life = props.life ?? 60;
    this.light = { r: 40, strength: 0.8 };
    this.mover = "fly";
    this.hitSet = new Set();
  }

  tick() {
    const { world, props } = this;
    if (props.vx || props.vy) world.move(this, props.vx, props.vy);
    if (--this.life <= 0) this.dead = true;
    if (this.team === "hero") {
      if (this.age % 5 === 0) {
        world.strike(this.box(2), { kind: "fire", damage: 1, team: "hero", x: this.x, y: this.y, knock: 1, source: this }, this.hitSet);
        world.breakTiles(this.box(3), "light");
      }
      if (this.age % 40 === 0) this.hitSet.clear();
    }
    if (["water", "shallow"].includes(world.groundAt(this.x, this.y).name)) this.dead = true;
  }

  onTouch(player) {
    if (this.team === "foe" && this.age > 6) player.hurt(this.props.damage ?? 1, this);
  }

  onHit(hit) {
    if (hit.kind !== "ice" || this.team !== "foe") return false;
    this.dead = true;
    return true;
  }

  draw(screen) {
    screen.anim("sun_flame", "idle", this.age, this.x, this.bottom, { ghost: this.life < 14 });
  }
}
register("flame", Flame);
