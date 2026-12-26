// Chiptail: how they walk, fight, roll, swim, carry and fall.

import { TILE, DIRS, dirOf, clamp } from "../core/const.js";
import { hasAnim, getSprite } from "../gfx/sprite.js";
import { WHITE_OUT } from "../gfx/palette.js";
import { Actor } from "./actor.js";
import { useTool, releaseTool } from "./tools.js";

const SPEED = 1.3;
const SWING_TICKS = 15; // of a swing of the fork
const SWING_HITS = [2, 10]; // ticks of the swing that hit
const CHARGE_TICKS = 38; // holding the button this long readies the spin
const SPIN_TICKS = 24;
const ROLL_TICKS = 20;
const ROLL_SAFE = 13; // ticks at the start of a roll in which nothing hurts
const ROLL_REST = 12; // ticks before the next roll
const HURT_TICKS = 14;
const SAFE_TICKS = 70; // after being hurt
const FALL_TICKS = 34;
const PUSH_TICKS = 16; // of walking against a block before it moves
const HARM = { easy: 0.5, normal: 1, hard: 2 };

export class Player extends Actor {
  constructor(world, x, y) {
    super(world, x, y);
    this.type = "player";
    this.team = "hero";
    this.w = 10;
    this.h = 8;
    this.falls = true; // unlike enemies, it can fall into holes
    this.shadow = 6;
    this.roams = true;
    this.state = "walk";
    this.time = 0; // ticks in this state
    this.anim = "idle_down";
    this.posed = null; // the pose that a cutscene wants
    this.held = null; // what it carries over its head
    this.showing = null; // the icon that it holds up
    this.combo = 0;
    this.swing = 0; // to swing from one side and then from the other
    this.rest = 0;
    this.pushing = 0;
    this.chargeTime = 0;
    this.hidden = false;
    this.safeSpot = { x, y };
  }

  get data() { return this.world.state; }
  get swims() { return Boolean(this.data.gear.flippers); }
  wears(charm) { return this.data.worn.includes(charm); }

  place(x, y, dir) {
    this.x = x;
    this.y = y;
    this.dir = dir ?? this.dir;
    this.z = this.vx = this.vy = this.vz = 0;
    this.hidden = false;
    if (this.held) this.held = null;
    if (this.state !== "dead") this.become("walk");
  }

  become(state) {
    this.state = state;
    this.time = 0;
  }

  /** Stand still, for a cutscene. */
  stop() {
    if (["attack", "spin", "roll", "walk", "swim"].includes(this.state)) this.become("walk");
    this.chargeTime = 0;
    this.pushing = 0;
    this.vx = this.vy = 0;
    releaseTool(this);
  }

  pose(anim) {
    this.posed = anim;
  }

  holdUp(icon) {
    this.showing = icon;
  }

  // Each tick

  tick() {
    this.time++;
    this.posed = null;
    if (this.rest > 0) this.rest--;
    if (this.combo && this.age - this.comboAt > 150) this.combo = 0;
    this.friction = this.world.groundAt(this.x, this.y).slip && this.state !== "roll" ? 0.045 : 0.16;
    this.tickBody();
    this[`tick_${this.state}`]();
    if (["walk", "attack", "roll", "swim", "carry"].includes(this.state)) this.#checkGround();
    this.#steadyHeart();
  }

  /** What still moves while a cutscene runs. */
  tickStill() {
    if (this.safe > 0) this.safe--;
    if (this.state === "dead" || this.state === "fall") this[`tick_${this.state}`](this.time++);
  }

  tick_walk() {
    const { input } = this.world;
    const wish = input.direction();
    const moving = this.#go(wish, this.speed);
    if (wish.force) this.#turn(wish);
    this.play(`${moving ? (this.pushing > 4 ? "push" : "walk") : "idle"}_${this.dir}`);

    if (this.chargeTime) {
      if (input.held.attack) {
        this.chargeTime++;
        if (this.chargeTime === CHARGE_TICKS) {
          this.world.sound("charge");
          this.world.fx("glint", this.x, this.y - 8, { follow: this, dy: -10 });
        }
      } else {
        const ready = this.chargeTime >= CHARGE_TICKS;
        this.chargeTime = 0;
        if (ready) return this.#startSpin();
      }
    }
    if (input.pressed.attack) {
      const thing = this.reachable();
      if (thing) {
        input.consume("attack");
        this.chargeTime = 0;
        thing.interact(this);
        return;
      }
      if (this.#liftRock()) return;
    }
    if (input.buffered("attack") && this.data.fork) return this.#startSwing();
    if (input.buffered("roll", 5) && !this.rest) return this.#startRoll(wish);
    if (input.pressed.tool) useTool(this);
  }

  /** Take a heavy rock that is a tile of the map. */
  #liftRock() {
    const { world } = this;
    const tx = Math.floor((this.x + DIRS[this.dir].x * 14) / TILE), ty = Math.floor((this.y + DIRS[this.dir].y * 13) / TILE);
    if (!world.map.inside(tx, ty) || world.map.overTile(tx, ty).lift !== "gloves") return false;
    world.input.consume("attack");
    this.chargeTime = 0;
    const rock = world.spawn("rock", (tx + 0.5) * TILE, (ty + 0.5) * TILE);
    if (this.data.gear.gloves) world.setTile(tx, ty, { over: "none" });
    rock.interact(this);
    if (!this.data.gear.gloves) rock.remove();
    return true;
  }

  /** Walk the way the player wants. Returns whether it is walking. */
  #go(wish, speed) {
    if (!wish.force) {
      this.pushing = 0;
      return false;
    }
    const ground = this.world.groundAt(this.x, this.y);
    let pace = speed * wish.force * (ground.slow ? 0.55 : 1);
    if (ground.wade && !this.wears("drop")) pace *= 0.85;
    if (ground.slip) {
      // No grip: it keeps the way it was going.
      this.vx = clamp(this.vx + wish.x * 0.22, -1.9, 1.9);
      this.vy = clamp(this.vy + wish.y * 0.22, -1.9, 1.9);
      return true;
    }
    const bump = this.world.move(this, wish.x * pace, wish.y * pace);
    this.#slideAround(wish, pace, bump);
    this.#pushThings(wish, bump);
    if (this.age % 16 === 0) this.#step(ground);
    return true;
  }

  /** When a corner is in the way, move around it instead of stopping. */
  #slideAround(wish, pace, bump) {
    for (const [axis, other, size] of [["x", "y", "h"], ["y", "x", "w"]]) {
      if (!bump[axis] || wish[other] || bump[axis] instanceof Actor) continue;
      const ahead = Math.sign(wish[axis]) * 2;
      for (const side of [-1, 1]) {
        for (let shift = 1; shift <= 7; shift++) {
          const x = this.x + (axis === "x" ? ahead : side * shift), y = this.y + (axis === "x" ? side * shift : ahead);
          if (this.world.blocks(this, x, y)) continue;
          this.world.move(this, axis === "x" ? 0 : side * Math.min(pace, shift), axis === "x" ? side * Math.min(pace, shift) : 0);
          return;
        }
      }
    }
  }

  #pushThings(wish, bump) {
    const wall = Math.abs(wish.x) > 0.9 ? bump.x : Math.abs(wish.y) > 0.9 ? bump.y : null;
    if (!wall) {
      this.pushing = 0;
      return;
    }
    this.pushing++;
    if (this.pushing > PUSH_TICKS) {
      if (typeof wall === "object") wall.onPush?.(this.dir, this);
      else if (this.dir === "down") this.#tryLedge();
    }
  }

  /** Jump down from a ledge. */
  #tryLedge() {
    const { world } = this;
    const ty = Math.floor((this.bottom + 2) / TILE);
    if (!world.overAt(this.x, (ty + 0.5) * TILE).hop) return;
    let to = ty + 1;
    while (world.overAt(this.x, (to + 0.5) * TILE).hop) to++;
    const y = (to + 0.5) * TILE;
    if (world.blocks(this, this.x, y)) return;
    this.become("hop");
    this.jump = { from: this.y, to: y };
    world.sound("roll");
  }

  tick_hop() {
    const t = this.time / 22;
    this.y = this.jump.from + (this.jump.to - this.jump.from) * t;
    this.z = Math.sin(t * Math.PI) * 14;
    this.play("roll_down");
    if (t < 1) return;
    this.z = 0;
    this.y = this.jump.to;
    this.world.sound("land");
    this.world.fx("dust", this.x, this.bottom);
    this.become("walk");
  }

  #step(ground) {
    this.data.stats.steps++;
    const over = this.world.overAt(this.x, this.y);
    this.world.sound(`step_${over.step ?? ground.step ?? "stone"}`, { volume: 0.5 });
    if (ground.wade) this.world.fx("ripple", this.x, this.bottom + 2);
  }

  #turn({ x, y }) {
    // It keeps looking the same way in diagonals, which makes it easier to aim.
    const { x: dx, y: dy } = DIRS[this.dir];
    if (x * dx + y * dy > 0.5) return;
    this.dir = dirOf(x, y);
  }

  get speed() {
    return SPEED * (this.wears("boot") ? 1.2 : 1) * (this.chargeTime > 12 ? 0.6 : 1);
  }

  // The fork

  get power() {
    const { data } = this;
    let power = [0, 1, 2, 3][data.fork];
    if (this.wears("skull")) power *= 2;
    if (this.wears("moon") && data.sky === "night") power += 0.5;
    return power;
  }

  #startSwing() {
    const { world } = this;
    this.become("attack");
    this.inTime = world.inTime;
    this.swing = (this.swing + 1) % 2;
    this.struck = new Set();
    this.chargeTime = 1;
    this.play(`attack_${this.dir}`, true);
    world.sound(this.data.fork > 1 ? "swing2" : "swing");
    if (this.wears("star") && this.data.life >= this.data.maxLife) this.#throwTone();
  }

  /** With the charm Opening Act, a full heart throws the tone of the fork. */
  #throwTone() {
    const { x, y } = DIRS[this.dir];
    this.world.spawn("shot", this.x + x * 12, this.y + y * 12, { sprite: "shot_note", vx: x * 3, vy: y * 3, team: "hero", kind: "tone", damage: this.power * 0.5, life: 60 });
  }

  /** The area in front of it that the fork reaches. */
  reachArea(reach = 20, width = 26) {
    const { x: dx, y: dy } = DIRS[this.dir];
    const long = reach + (this.wears("sword") ? 7 : 0);
    const cx = this.x + dx * (long / 2 + 3), cy = this.y - 2 + dy * (long / 2 + 3);
    const w = dx ? long : width, h = dy ? long : width;
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }

  tick_attack() {
    const { world } = this;
    const wish = world.input.direction();
    world.move(this, wish.x * SPEED * 0.4, wish.y * SPEED * 0.4);
    if (this.time >= SWING_HITS[0] && this.time <= SWING_HITS[1]) this.#blow(this.reachArea(), "fork", 1);
    if (this.time < SWING_TICKS) return;
    if (!world.input.held.attack) this.chargeTime = 0;
    this.become("walk");
    if (world.input.buffered("attack", 9)) this.#startSwing();
  }

  /** Hit what is in an area with the fork. */
  #blow(area, kind, factor) {
    const { world, data } = this;
    const bonus = this.inTime ? 2 : 1;
    const rise = this.wears("bolt") ? Math.min(this.combo, 6) * 0.25 : 0;
    const hit = { kind, team: "hero", damage: (this.power + rise) * factor * bonus, x: this.x, y: this.y, inTime: this.inTime, source: this };
    const struck = world.strike(area, hit, this.struck);
    const cut = world.breakTiles(area, "cut");
    for (const thing of struck) {
      if (thing.team !== "foe") continue;
      data.stats.hits++;
      const x = (thing.x * 2 + this.x) / 3, y = (thing.y * 2 + this.y) / 3 - 4;
      if (this.inTime) {
        data.stats.inTime++;
        this.combo++;
        this.comboAt = this.age;
        data.stats.bestCombo = Math.max(data.stats.bestCombo ?? 0, this.combo);
        world.fx("beat_spark", x, y + 8);
        world.sound("hit_beat", { pitch: 1 + Math.min(this.combo, 8) * 0.06 });
        world.game.event("intime", { combo: this.combo });
      } else {
        this.combo = 0;
        world.fx("hit_spark", x, y + 6);
        world.sound("hit");
      }
    }
    return struck.length + cut;
  }

  #startSpin() {
    this.become("spin");
    this.inTime = this.world.inTime;
    this.struck = new Set();
    this.play("spin", true);
    this.world.sound("spin");
  }

  tick_spin() {
    const wish = this.world.input.direction();
    this.world.move(this, wish.x * SPEED * 0.6, wish.y * SPEED * 0.6);
    const reach = this.wears("sword") ? 30 : 25;
    this.#blow({ x: this.x - reach, y: this.y - reach - 2, w: reach * 2, h: reach * 2 }, "spin", 2);
    if (this.wears("flame") && this.time % 6 === 0) this.world.spawn("flame", this.x, this.y, { team: "hero", life: 70 });
    if (this.time >= SPIN_TICKS) this.become("walk");
  }

  // Roll

  #startRoll(wish) {
    this.become("roll");
    this.way = wish.force ? { x: wish.x, y: wish.y } : { ...DIRS[this.dir] };
    this.dir = dirOf(this.way.x, this.way.y);
    this.play(`roll_${this.dir}`, true);
    this.chargeTime = 0;
    this.data.stats.rolls++;
    this.world.sound("roll");
    this.world.fx("dust", this.x, this.bottom);
  }

  tick_roll() {
    const speed = 2.7 * (this.time < ROLL_TICKS * 0.7 ? 1 : 0.6);
    this.world.move(this, this.way.x * speed, this.way.y * speed);
    if (this.time < ROLL_TICKS) return;
    this.rest = ROLL_REST;
    this.become("walk");
  }

  get dodging() {
    return this.state === "roll" && this.time <= ROLL_SAFE;
  }

  // Lift and throw

  /** Take something over its head. thing is an entity with lifted() and thrown(). */
  lift(thing) {
    this.held = thing;
    thing.lifted?.(this);
    this.become("carry");
    this.world.sound("lift");
  }

  tick_carry() {
    const { input } = this.world;
    const wish = input.direction();
    const moving = this.#go(wish, SPEED * 0.8);
    if (wish.force) this.#turn(wish);
    this.play(`carry_${moving ? "walk" : "idle"}_${this.dir}`);
    if (!this.held) return this.become("walk");
    this.held.x = this.x;
    this.held.y = this.y + 0.5;
    this.held.z = 17;
    if (input.pressed.attack || input.pressed.tool || input.pressed.roll) {
      input.flush();
      this.throwHeld();
    }
  }

  throwHeld() {
    const thing = this.held;
    this.held = null;
    this.become("walk");
    if (!thing) return;
    const { x, y } = DIRS[this.dir];
    thing.thrown?.(x * 3, y * 3);
    this.world.sound("throw");
  }

  // Water and holes

  tick_swim() {
    const { input } = this.world;
    const wish = input.direction();
    if (wish.force) {
      this.#turn(wish);
      this.world.move(this, wish.x * this.swimSpeed, wish.y * this.swimSpeed);
      if (this.age % 26 === 0) this.world.sound("swim", { volume: 0.5 });
    }
    if (this.age % 14 === 0) this.world.fx("ripple", this.x, this.bottom);
    this.play(`swim_${this.dir}`);
  }

  get swimSpeed() {
    return this.wears("drop") ? 1.5 : 1;
  }

  #checkGround() {
    const { world } = this;
    if (this.z > 0 || world.platformAt(this.x, this.y + 1)) return;
    const ground = world.groundAt(this.x, this.y + 1);
    if (ground.fall) return this.#fallInto("fall");
    if (ground.name === "lava") return this.#fallInto("burn");
    const swimming = ground.deep && !ground.burn;
    if (swimming && !this.swims) return this.#fallInto("sink");
    if (swimming && this.state !== "swim") {
      if (this.held) this.throwHeld();
      this.become("swim");
      this.chargeTime = 0;
      this.shadow = 0;
      world.sound("splash");
      world.fx("splash", this.x, this.bottom);
    } else if (!swimming && this.state === "swim") {
      this.become("walk");
      this.shadow = 6;
    }
    if (ground.burn && !ground.deep && this.age % 10 === 0) this.hurt(ground.burn, { x: this.x, y: this.y + 1 });
    if (this.age % 12 === 0 && !this.dodging && this.state !== "swim") this.#rememberSafe();
  }

  /** Remember the last place where it stood well, to come back after a fall. */
  #rememberSafe() {
    const { world } = this;
    for (const [dx, dy] of [[0, 0], [-9, 0], [9, 0], [0, -9], [0, 9]]) {
      const ground = world.groundAt(this.x + dx, this.y + dy);
      if (ground.fall || ground.deep || ground.burn || ground.push || ground.name === "frozen" || ground.name === "crust") return;
    }
    this.safeSpot = { x: this.x, y: this.y };
  }

  #fallInto(how) {
    const { world } = this;
    if (this.held) this.throwHeld();
    this.become("fall");
    this.how = how;
    this.vx = this.vy = 0;
    // Slide to the middle of the hole.
    this.x = (this.tx + 0.5) * TILE * 0.6 + this.x * 0.4;
    this.play("fall", true);
    world.sound({ burn: "burn", sink: "splash" }[how] ?? "fall");
    if (how !== "fall") world.fx(how === "burn" ? "flame_puff" : "splash", this.x, this.y + 4);
    this.data.stats.falls++;
  }

  tick_fall() {
    if (this.time < FALL_TICKS) return;
    this.x = this.safeSpot.x;
    this.y = this.safeSpot.y;
    this.become("walk");
    this.safe = 0;
    this.hurt(this.how === "burn" ? 2 : 1, null);
    this.safe = SAFE_TICKS;
  }

  // Harm

  /**
   * Take harm. from is what caused it, or null for none.
   * @returns {boolean} Whether it was hurt.
   */
  hurt(damage, from) {
    const { world, data } = this;
    if (this.safe > 0 || this.dodging || this.hidden || ["dead", "fall", "hop", "hook"].includes(this.state) || world.busy || world.game.immortal) return false;
    let harm = damage * HARM[data.difficulty];
    harm *= [1, 0.75, 0.5][data.scarf] ?? 0.5;
    if (this.wears("skull")) harm *= 2;
    harm = Math.max(1, Math.round(harm)); // never less than half a heart
    data.life = Math.max(0, data.life - harm);
    data.stats.hurt += harm;
    this.combo = 0;
    this.safe = SAFE_TICKS * (this.wears("shield") ? 1.6 : 1);
    world.hitStop(4);
    world.shake(10, 2);
    world.sound("hurt");
    releaseTool(this);
    if (this.held) this.throwHeld();
    if (data.life <= 0) return this.#lose();
    if (this.state !== "swim") this.become("hurt");
    this.play(`hurt_${this.dir}`, true);
    if (from) this.push(this.x - from.x, this.y - from.y, 2.8);
    world.game.event("hurt", { harm });
    return true;
  }

  tick_hurt() {
    if (this.time >= HURT_TICKS) this.become("walk");
  }

  #lose() {
    const { world, data } = this;
    if ((data.items.potion_red ?? 0) > 0) {
      data.items.potion_red--;
      if (!data.items.potion_red) delete data.items.potion_red;
      this.#standUp(10);
      return true;
    }
    if (this.wears("sun") && this.encoreAt !== world.map.id) {
      this.encoreAt = world.map.id;
      this.#standUp(2);
      return true;
    }
    this.become("dead");
    this.play("dead", true);
    this.vx = this.vy = 0;
    data.stats.lost = (data.stats.lost ?? 0) + 1;
    world.audio.stop?.(0.4);
    world.sound("fall");
    return true;
  }

  #standUp(life) {
    this.data.life = Math.min(this.data.maxLife, life);
    this.world.sound("heart");
    this.world.fx("teleport", this.x, this.bottom);
    this.world.flash(12);
    this.safe = 150;
    this.become("walk");
  }

  tick_dead() {
    if (this.time === 80) this.world.game.event("gameover");
  }

  heal(halves) {
    this.data.life = Math.min(this.data.maxLife, this.data.life + halves);
  }

  /** With the charm Steady Heart, the last heart fills up again. */
  #steadyHeart() {
    if (this.wears("heart") && this.data.life <= 2 && this.data.life < this.data.maxLife && this.age % 600 === 0) this.heal(1);
    if (this.data.life <= 2 && this.data.maxLife > 2 && this.age % 70 === 0) this.world.sound("low_life", { volume: 0.4 });
  }

  // Things to use

  /** What it can use with the attack button right now, or null. */
  reachable() {
    const { x: dx, y: dy } = DIRS[this.dir];
    const area = { x: this.x + dx * 11 - 7, y: this.y + dy * 11 - 7, w: 14, h: 14 };
    let best = null, closest = Infinity;
    for (const thing of this.world.entities) {
      if (!thing.interact || thing.dead || thing.usable?.(this) === false || !thing.touches(area)) continue;
      const d = this.distance(thing);
      if (d < closest) {
        closest = d;
        best = thing;
      }
    }
    return best;
  }

  /** The hook leaves it free again. */
  letGo() {
    this.become("walk");
  }

  tick_hook() {} // tools.js moves it
  tick_tool() {
    if (this.time > (this.toolTicks ?? 14)) this.become("walk");
  }

  // Drawing

  draw(screen) {
    const { world } = this;
    if (this.safe > 0 && this.state !== "dead" && this.age % 6 < 2 && !this.dodging) return;
    let anim = this.anim, ticks = this.animTicks;
    if (this.showing) [anim, ticks] = ["get", this.age];
    else if (this.posed) {
      anim = hasAnim("chip", this.posed) ? this.posed : `${this.posed}_${this.dir}`;
      ticks = this.age;
    } else if (world.busy && !["fall", "dead"].includes(this.state)) {
      anim = this.held ? `carry_idle_${this.dir}` : this.state === "swim" ? `swim_${this.dir}` : `idle_${this.dir}`;
      if (world.slide) anim = anim.replace("idle", "walk");
    }
    if (this.chargeTime > 12 && this.state === "walk" && !this.posed) anim = `charge_${this.dir}`;
    if (!hasAnim("chip", anim)) anim = `idle_${this.dir}`;
    const charged = this.chargeTime >= CHARGE_TICKS && this.age % 8 < 3;
    const y = this.bottom - this.z + 1;
    const level = ["", "", "_2", "_3"][this.data.fork] ?? "";
    const behind = this.dir === "up";
    if (this.state === "attack" && behind) this.#drawSwing(screen, level, y);
    screen.anim("chip", anim, ticks, this.x, y, charged ? { table: WHITE_OUT } : undefined);
    if (this.state === "attack" && !behind) this.#drawSwing(screen, level, y);
    if (this.state === "spin") {
      const frames = Object.keys(getSprite("fork_spin").frames);
      screen.sprite("fork_spin", frames[Math.floor((this.time / SPIN_TICKS) * frames.length) % frames.length], this.x, y + 14);
    }
    if (this.showing) screen.sprite(this.showing, undefined, this.x, y - 22);
  }

  #drawSwing(screen, level, y) {
    const step = Math.min(3, Math.floor((this.time / SWING_TICKS) * 4));
    const reach = this.wears("sword") ? 1.15 : 1;
    screen.sprite(`fork_swing${level}`, `${this.dir}${step}`, this.x, y + 11, { scale: reach });
  }

  drawOver(screen) {
    if (this.world.busy || this.state !== "walk") return;
    const thing = this.reachable();
    if (!thing || thing.noPrompt) return;
    const bob = this.world.beat.playing ? Math.round((1 - this.world.beat.phase) * 2) : this.age % 40 < 20 ? 1 : 0;
    const x = thing.x, y = (thing.promptY ?? thing.top - 14) - bob;
    screen.disc(x, y - 3, 4, "0");
    screen.disc(x, y - 3, 3, "p");
    screen.px(x, y + 2, "0");
    screen.text("!", x, y - 6, "0");
  }
}
