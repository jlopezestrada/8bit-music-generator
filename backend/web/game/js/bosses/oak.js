// The guardians of Hollow Oak: Webster Senior, who has manners, and Grumbole, who has none
// before breakfast.

import "../sprites/boss-oak.js";
import "../entity/things-oak.js";
import { clamp } from "../core/const.js";
import { register } from "../entity/entity.js";
import { Boss } from "../entity/boss.js";

/** What a guardian says. The box stays away from its face. */
function* tell(c, boss, text) {
  yield* c.say(text, { name: boss.name, top: boss.y - boss.world.bounds.top > 104 });
}

/** What Webster Senior says at his table, once he is free. */
export function* teaTime(c) {
  const name = "Webster Senior";
  if (!c.is("oak_tea")) {
    c.flag("oak_tea");
    yield* c.say("Tea? It is fly tea. No? More for me, then.", { name });
  } else yield* c.say("Elbows off the table, please. Both of them. I have to manage eight.", { name });
}

/** What Grumbole says in his bed, once he is free. */
export function* bedTime(c) {
  const name = "Grumbole";
  yield* c.say(c.is("oak_bed") ? "Five more minutes... or winters..." : "Do come in. Hum as loud as you like. I sleep so well with music.", { name });
  c.flag("oak_bed");
}

// Webster Senior

/**
 * He steps to the beat, and can be hit while he does. Three attacks: a leap (his monocle
 * shines before it), teacups, which the fork sends back, and a drop from the ceiling. After a leap and
 * after a drop he has to sort his legs, and that is the best moment.
 */
class WebsterSenior extends Boss {
  static stats = { hp: 24, damage: 1, speed: 1.5, w: 34, h: 18, sprite: "webster_senior", name: "Webster Senior", parts: [0.5], shadow: 20 };
  static song = "miniboss";

  onSpawn() {
    super.onSpawn();
    this.z = 150;
    this.turn = 0;
  }

  *arrive(c) {
    yield 20;
    yield* this.#comeDown(70);
    this.play("talk");
    yield* tell(c, this, "A visitor! At tea time! And without an invitation.");
    this.play("idle");
    yield 16;
    this.play("talk");
    yield* tell(c, this, "I am a gentleman. I only eat guests who forget to wipe their paws.");
    this.play("glint");
    c.sound("star");
    yield 30;
    yield* tell(c, this, "... Oh, those are VERY dirty paws.");
    this.play("idle");
  }

  *#comeDown(ticks) {
    this.play("jump");
    const from = this.z;
    for (let i = 1; i <= ticks; i++) {
      this.z = from * (1 - i / ticks);
      yield;
    }
    this.z = 0;
    this.play("idle");
  }

  tickBody() {
    // His thread holds him: he does not fall by himself.
    const { z } = this;
    super.tickBody();
    this.z = z;
    this.vz = 0;
  }

  /** A teacup of his that comes back makes him forget everything else. */
  blocks(hit) {
    if (hit.source?.props?.cup) {
      this.shock = true;
      return false;
    }
    return super.blocks(hit);
  }

  onHit(hit) {
    if (this.z > 16) return false;
    return super.onHit(hit);
  }

  *brain() {
    if (this.z > 0) yield* this.#comeDown(40);
    while (true) {
      const list = this.phase === 1 ? ["leap", "cups", "drop"] : ["drop", "cups", "leap", "cups"];
      const next = list[this.turn++ % list.length];
      yield* this.#pace(this.phase === 1 ? 3 : 2);
      if (this.shock) yield* this.#dizzy();
      else if (next === "leap") yield* this.#leap();
      else if (next === "cups") yield* this.#cups();
      else yield* this.#drop();
    }
  }

  /** Some steps on the beat. He can be hit now, until he has had enough of it. */
  *#pace(steps) {
    this.open = true;
    this.blows = 0;
    for (let i = 0; i < steps && !this.shock && this.blows < 2; i++) {
      this.play("idle");
      yield* this.untilBeat();
      this.play("move");
      const goal = this.inRoom(this.target.x + (i % 2 ? 40 : -40), this.target.y - 10, 34);
      yield* this.walkTo(goal.x, goal.y, 20, this.speed);
    }
    this.play("idle");
    this.open = false;
  }

  *#leap() {
    this.play("glint");
    this.world.sound("star");
    this.world.fx("exclaim", this.x + 5, this.top - 40, { life: 30 });
    yield 38;
    const { x, y } = this.inRoom(this.target.x, this.target.y, 26);
    this.world.sound("charge_enemy");
    yield* this.leap(x, y, 26, 5);
    this.#thump(20, 1);
    this.play("land");
    yield 12;
    yield* this.#open(85, 4);
  }

  *#cups() {
    const more = this.phase > 1;
    for (let i = 0; i < 3 && !this.shock; i++) {
      this.faceTarget();
      this.play("windup");
      this.world.sound("lift");
      yield more ? 26 : 34;
      this.play("throw");
      this.world.sound("throw");
      const cup = { speed: more ? 1.7 : 1.45, spin: 1.4, returnable: true, cup: true, source: this, dy: -4, z: 12, burst: smash, life: 200 };
      if (more && i === 2) this.fan("oak_teacup", 3, 0.16, cup);
      else this.shoot("oak_teacup", null, cup);
      for (let t = 0; t < 26 && !this.shock; t++) yield;
    }
    for (let t = 0; t < 50 && !this.shock; t++) yield;
    if (this.shock) yield* this.#dizzy();
  }

  *#drop() {
    this.play("crouch");
    this.world.sound("spin");
    yield 26;
    this.play("jump");
    for (let i = 1; i <= 34; i++) {
      this.z = 150 * (i / 34) ** 1.6;
      yield;
    }
    // Only his shadow is left. It follows the player, and stops before he falls.
    const ticks = this.phase === 1 ? 110 : 80;
    for (let i = 0; i < ticks; i++) {
      const dx = this.target.x - this.x, dy = this.target.y - this.y, d = Math.hypot(dx, dy);
      if (d > 2) this.world.move(this, (dx / d) * 1.15, (dy / d) * 1.15);
      yield;
    }
    this.world.sound("fall");
    yield 24;
    for (let i = 1; i <= 10; i++) {
      this.z = 150 * (1 - i / 10);
      yield;
    }
    this.z = 0;
    this.#thump(26, 2);
    if (this.phase > 1) this.ring("shot_needle", 6, { speed: 1.2, life: 60, turn: 1 / 12, turned: true });
    this.play("land");
    yield 14;
    yield* this.#open(120, 5);
  }

  /** Where he lands, it hurts. */
  #thump(r, damage) {
    const { world } = this;
    world.shake(16, 3);
    world.sound("land");
    world.sound("quake", { volume: 0.5 });
    for (const side of [-1, 1]) world.fx("dust", this.x + side * 24, this.bottom);
    world.strike({ x: this.x - r, y: this.y - r * 0.7, w: r * 2, h: r * 1.4 }, { kind: "touch", damage, team: "foe", x: this.x, y: this.y, source: this });
  }

  *#open(ticks, blows) {
    this.play("dizzy");
    this.world.sound("stun");
    this.calm = true;
    yield* this.rest(ticks, blows);
    this.calm = false;
    this.shock = false;
    this.play("idle");
    yield 14;
  }

  *#dizzy() {
    this.world.fx("glint", this.x, this.top - 20);
    yield* this.#open(100, 4);
  }

  onTouch(player) {
    if (!this.calm) super.onTouch(player);
  }

  *freed(c) {
    yield* tell(c, this, "Good heavens. Did I say \"eat guests\"? I meant \"eat WITH guests\".");
    yield 16;
    yield* tell(c, this, "It went so quiet, and then I was so hungry... Do forgive an old spider.");
    yield* tell(c, this, "Take my saucer. It has a lovely ring, and it always finds its way back.");
    c.sound("spin");
    for (let i = 1; i <= 46; i++) {
      this.z = 170 * (i / 46) ** 1.7;
      yield;
    }
    this.away = true;
  }

  draw(screen) {
    if (this.away) return;
    if (this.z > 0) {
      const from = this.bottom - this.z - 46, top = this.world.bounds.top - 8;
      screen.rect(this.x, top, 1, Math.max(0, from - top), "6");
    }
    super.draw(screen);
    if (this.calm && !this.gone) this.world.drawStars(screen, { x: this.x, top: this.bottom - 50, z: 0 });
  }
}
register("webster_senior", WebsterSenior);

function smash(shot) {
  shot.world.scatter(shot.x, shot.y - 6, "snow", 6);
  shot.world.soundAt("break", shot, { volume: 0.4 });
}

// Grumbole

const STRINGS = [40, 88, 136, 184, 232, 280]; // pixels from the left wall of his room
const STAGE = { x: 160, y: 72 };

/**
 * He digs after the player: the earth moves, trembles, and then he pops out and shouts.
 * A Cymbal in that moment leaves him dizzy. After it he plays his bass: six roots that shake on
 * the beat, and hurt who stands on them. Playing makes him tired, which helps who does not throw well.
 */
class Grumbole extends Boss {
  static stats = { hp: 40, damage: 1, speed: 1.2, w: 44, h: 22, sprite: "grumbole", name: "Grumbole", shadow: 0 };

  onSpawn() {
    super.onSpawn();
    const { left } = this.world.bounds;
    this.strings = STRINGS.map((x, n) => this.world.spawn("bass_string", left + x, this.world.bounds.top + 80, { n }));
    this.place(STAGE);
    this.missed = 0;
    this.play("sleep");
  }

  /** Go to a place, in pixels of the room. */
  place({ x, y }) {
    const { left, top } = this.world.bounds;
    this.x = left + x;
    this.y = top + y;
  }

  *arrive(c) {
    this.play("sleep");
    c.world.fx("zzz", this.x + 20, this.top - 50, { rise: 0.3 });
    yield* tell(c, this, "Zzz... four hundred acorns... zzz... four hundred and one...");
    yield* c.say("tick", "He looks peaceful. Quick, hum something. What could go wrong?", { top: false });
    yield 20;
    c.sound("rumble");
    c.world.shake(30, 2);
    yield* c.emote(this, "exclaim", 30);
    this.play("talk");
    yield* tell(c, this, "WHO. IS. HUMMING. In MY oak. Under MY blanket. At THIS hour!");
    this.play("chord");
    yield 20;
    this.play("strike");
    c.sound("boss_roar");
    c.world.shake(40, 3);
    for (const string of this.strings) string.swing = 8;
    yield 44;
    this.play("talk");
    yield* tell(c, this, "Then I shall play YOU something. Something very, VERY low.");
    this.play("idle");
  }

  *brain() {
    while (true) {
      yield* this.#dig();
      yield* this.#dive();
      yield* this.#travel(STAGE, 3.2);
      yield* this.#rise(false);
      yield* this.#play();
      yield* this.#tired();
    }
  }

  // Below the ground

  *#dive() {
    this.solid = false;
    this.play("dive", true);
    this.world.sound("quake", { volume: 0.6 });
    this.#throwEarth(10);
    yield 18;
    this.under = true;
    this.layer = "floor"; // the earth that he pushes up is below Chip
    this.play("hill");
  }

  /** Move below the ground to a place of the room. */
  *#travel(place, speed) {
    const { left, top } = this.world.bounds;
    const goal = { x: left + place.x, y: top + place.y };
    for (let i = 0; i < 200; i++) {
      const dx = goal.x - this.x, dy = goal.y - this.y, d = Math.hypot(dx, dy);
      if (d < speed) break;
      this.x += (dx / d) * speed;
      this.y += (dy / d) * speed;
      this.#crumbs();
      yield;
    }
    Object.assign(this, goal);
  }

  /** Follow the player below the ground. */
  *#hunt(ticks, speed) {
    this.play("hill");
    for (let i = 0; i < ticks; i++) {
      const { x, y } = this.inRoom(this.target.x, this.target.y, 24);
      const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy);
      if (d > speed) {
        this.x += (dx / d) * speed;
        this.y += (dy / d) * speed;
      } else if (i > ticks * 0.4) break;
      this.#crumbs();
      yield;
    }
  }

  #crumbs() {
    const { world } = this;
    if (this.age % 5 === 0) world.burst(this.x, this.bottom - 2, { count: 3, colours: "bcde", size: 2, speed: 0.9, up: 1 });
    if (this.age % 14 === 0) world.sound("rumble", { volume: 0.35, pitch: 1.3 });
  }

  #throwEarth(count) {
    this.world.burst(this.x, this.bottom - 4, { count, colours: "bcdee", size: 2, speed: 2.2, up: 2, life: 34 });
  }

  /** Come out. If it is an attack, it hurts who stands there. */
  *#rise(attack) {
    this.under = false;
    this.layer = "stand";
    this.play("rise", true);
    this.world.sound(attack ? "boss_roar" : "land", { volume: attack ? 0.8 : 0.5 });
    this.world.shake(attack ? 18 : 8, attack ? 3 : 1);
    this.#throwEarth(attack ? 34 : 14);
    if (attack) this.world.strike({ x: this.x - 27, y: this.y - 18, w: 54, h: 34 }, { kind: "touch", damage: 2, team: "foe", x: this.x, y: this.y, source: this });
    yield 9;
    this.solid = true;
    this.play("idle");
  }

  /** The hunt: one time, two times, three times in a row. */
  *#dig() {
    const { phase } = this;
    yield* this.#dive();
    for (let i = 0; i < phase; i++) {
      yield* this.#hunt(i ? 70 : 120, 1.15 + phase * 0.13);
      // The ground trembles: time to leave.
      this.play("big");
      this.world.sound("quake");
      const wait = phase === 1 ? 46 : 38;
      for (let t = 0; t < wait; t++) {
        if (t % 6 === 0) this.world.burst(this.x, this.bottom - 6, { count: 5, colours: "cdef", size: 2, speed: 1.4, up: 1.6 });
        if (t === wait - 16) this.world.sound("count");
        yield;
      }
      yield* this.#rise(true);
      if (phase > 1) this.ring("oak_clod", phase === 2 ? 6 : 8, { speed: 1.15, life: 90, spin: 1, dy: -4, z: 6, turn: 1 / 16 });
      this.play("pop");
      this.shock = false;
      this.shouting = true;
      for (let t = 0; t < 66 && !this.shock; t++) yield;
      this.shouting = false;
      if (this.shock) {
        this.missed = 0;
        yield* this.#dizzy();
        return;
      }
      if (i + 1 < phase) yield* this.#dive();
    }
    this.missed++;
    if (this.missed === 1 || this.missed === 3) this.#advice();
  }

  #advice() {
    const again = this.missed > 1;
    this.world.run(function* (c) {
      if (again) yield* c.say("tick", "Wait until he shouts with both arms up. Then {tool}, right at his nose!");
      else yield* c.say("tick", "Your fork just bounces off his hat. When he pops out and shouts, throw the Cymbal!");
    });
  }

  *#dizzy() {
    this.play("dizzy");
    this.world.sound("stun");
    this.world.shake(8, 2);
    this.calm = true;
    yield* this.rest(this.phase === 1 ? 180 : 155, 6);
    this.calm = this.shock = false;
    this.#shakeOff();
    yield 16;
  }

  *#tired() {
    this.play("tired");
    this.calm = true;
    yield* this.rest([90, 74, 64][this.phase - 1], 2);
    this.calm = false;
    this.#shakeOff();
    yield 12;
  }

  /** He pushes away who is too close. It does not hurt. */
  #shakeOff() {
    const { player } = this;
    this.play("idle");
    this.world.sound("squeak", { pitch: 0.5 });
    if (this.distance(player) < 52) player.push(player.x - this.x, player.y - this.y + 4, 3.4);
  }

  // The bass

  /** The strings from the closest one to the player to the furthest. */
  #closest() {
    const { target } = this;
    return [...this.strings].sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x));
  }

  *#strum(strings, beats, how = "pluck") {
    const ticks = Math.round((60 / (this.world.beat.tempo || 160)) * 60 * beats);
    this.play(strings.length > 2 ? "chord" : "ready");
    for (const string of strings) string[how](ticks);
    this.world.sound("lift", { pitch: 0.7 });
    yield ticks - 4;
    this.play(strings.length > 2 ? "strike" : "pluck");
    yield 18;
  }

  *#play() {
    this.play("idle");
    yield* this.untilBeat(2);
    const { phase } = this;
    if (phase === 1) {
      // The string below the player and one far away from it.
      for (let i = 0; i < 4; i++) {
        const [one] = this.#closest();
        yield* this.#strum([one, this.strings[(one.n + 3) % 6]], 2);
        yield* this.untilBeat();
      }
    } else if (phase === 2) {
      yield* this.#run([0, 1, 2, 3, 4, 5]);
      this.#acorns(3);
      yield* this.untilBeat(3);
      yield* this.#run([5, 4, 3, 2, 1, 0]);
      yield* this.untilBeat(2);
      const [one, two] = this.#closest();
      yield* this.#strum([one, two, this.strings[(one.n + 3) % 6]], 2.5);
    } else {
      // Chords with one gap. It never moves far.
      let gap = clamp(this.#closest()[0].n, 1, 4);
      for (let i = 0; i < 4; i++) {
        gap = clamp(gap + (i === 0 ? 0 : i % 2 ? 1 : -2), 0, 4);
        yield* this.#strum(this.strings.filter(({ n }) => n !== gap && n !== gap + 1), i ? 2.5 : 3);
        if (i % 2) this.#acorns(2);
        yield* this.untilBeat();
      }
      for (let i = 0; i < 4; i++) {
        const [one, two] = this.#closest();
        yield* this.#strum(i % 2 ? [two] : [one], 1.5, "wave");
      }
    }
    this.play("idle");
    yield 20;
  }

  /** One string after the other, a beat apart, like a scale. */
  *#run(order) {
    this.play("ready");
    const beat = (60 / (this.world.beat.tempo || 160)) * 60;
    for (const n of order) {
      this.play(n % 2 ? "ready" : "pluck");
      this.strings[n].pluck(Math.round(beat * 2), 16);
      yield Math.round(beat * 0.9);
    }
    yield Math.round(beat * 2);
  }

  /** Acorns come down where the player is. Some have a heart inside, when it is needed. */
  #acorns(count) {
    const { world } = this;
    for (let i = 0; i < count; i++) {
      const at = this.inRoom(this.target.x + (i ? world.rng.range(-70, 70) : 0), this.target.y + (i ? world.rng.range(-40, 40) : 0), 20);
      const kind = world.state.life <= 2 && !world.all("pickup").length ? "heart" : null;
      this.drop(at.x, at.y, { sprite: "oak_acorn", ticks: 58 + i * 14, damage: 1, r: 9, after: () => kind && i === 0 && world.spawn("pickup", at.x, at.y, { kind, pop: true }) });
    }
  }

  // Hits

  onHit(hit) {
    if (this.under) return false;
    if (hit.kind === "cymbal" && this.shouting && !this.shock) {
      this.shock = true;
      this.world.sound("cymbal_hit");
      this.world.sound("boss_hit");
      this.world.fx("glint", this.x, this.top - 40);
      this.world.burst(this.x, this.top - 30, { count: 16, colours: "7pq", speed: 2, up: 1.4 });
      this.world.hitStop(8);
      return true;
    }
    return super.onHit(hit);
  }

  /** The candle on his hat, which goes out when he is dizzy. */
  tick() {
    super.tick();
    this.light = this.under || ["dizzy", "sleep"].includes(this.anim) ? null : { r: 74, strength: 0.95 };
  }

  onTouch(player) {
    if (!this.under && !this.calm && this.anim !== "sleep") super.onTouch(player);
  }

  onPhase() {
    this.world.shake(24, 3);
    this.world.sound("boss_roar");
    for (const string of this.strings) string.swing = 8;
  }

  defeat() {
    for (const string of this.strings) string.hush();
    this.solid = false;
    this.calm = true;
    this.play("dizzy");
    super.defeat();
  }

  /** The light that leads out does not come up below him. */
  exitPlace() {
    const { left, top } = this.world.bounds;
    return [left + 160, top + 112];
  }

  *freed(c) {
    yield* tell(c, this, "Oh dear. Oh dear, oh dear. Did I play all of that?");
    yield 14;
    yield* tell(c, this, "A tall crane came by, very polite. Then it was so quiet that I could not even snore.");
    yield* c.say("tick", "You COULD snore. Believe me.");
    yield* tell(c, this, "Something is humming in my belly, small one. I think that it wants to go with you.");
    // He stays in his bed, and has more to say.
    const calm = c.world.spawn("decor", this.x, this.y, { sprite: "grumbole_free", w: 48, h: 20, text: bedTime });
    calm.age = this.age;
  }

  draw(screen) {
    super.draw(screen);
    if (this.calm && !this.gone && !this.ended && this.anim === "dizzy") this.world.drawStars(screen, { x: this.x + 4, top: this.bottom - 78, z: 0 });
  }
}
register("grumbole", Grumbole);
