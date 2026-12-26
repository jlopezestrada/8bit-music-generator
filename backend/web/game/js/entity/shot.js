// Things that fly and hit: seeds, snowballs, notes, fire...

import { register, Entity } from "./entity.js";
import { hasAnim } from "../gfx/sprite.js";

/**
 * Properties: sprite, vx, vy (pixels per tick), damage, team, kind of hit, life (ticks),
 * bounce (walls it bounces off), homing (how fast it turns to the player), wave (sideways
 * swing), pierce (goes on after a hit), solid (false to cross walls), returnable (the fork
 * sends it back), spin (turns per second), light, burst (called at its end).
 */
export class Shot extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 6, h: 6, ...props });
    const { vx = 0, vy = 0, damage = 1, team = "foe", kind = "shot", life = 180 } = props;
    Object.assign(this, { vx, vy, damage, team, kind, life });
    this.z = props.z ?? 4;
    this.mover = "fly";
    this.bounces = props.bounce ?? 0;
    this.light = props.light ?? null;
    this.shadow = props.shadow ?? 3;
    this.sprite = props.sprite;
    this.origin = props.source ?? null;
    this.hitSet = new Set();
  }

  tick() {
    const { world, props } = this;
    if (--this.life <= 0) return this.end();
    if (props.homing) {
      const wanted = Math.atan2(world.player.y - this.y, world.player.x - this.x);
      const speed = Math.hypot(this.vx, this.vy);
      let angle = Math.atan2(this.vy, this.vx);
      const turn = Math.atan2(Math.sin(wanted - angle), Math.cos(wanted - angle));
      angle += Math.max(-props.homing, Math.min(props.homing, turn));
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
    }
    let dx = this.vx, dy = this.vy;
    if (props.wave) {
      const swing = Math.cos(this.age * 0.18) * props.wave;
      const speed = Math.hypot(dx, dy) || 1;
      dx += (-this.vy / speed) * swing;
      dy += (this.vx / speed) * swing;
    }
    if (props.solid === false) {
      this.x += dx;
      this.y += dy;
      if (!world.sees(this, 60)) return this.end();
    } else {
      const bump = world.move(this, dx, dy);
      if (bump.x || bump.y) {
        if (this.bounces-- <= 0) return this.end();
        if (bump.x) this.vx *= -1;
        if (bump.y) this.vy *= -1;
      }
    }
    if (this.team === "hero" || props.hitsAll) {
      const struck = world.strike(this.box(2), this.hit(), this.hitSet);
      if (struck.length && !props.pierce) this.end();
    }
  }

  hit() {
    return { kind: this.kind, damage: this.damage, team: this.team, x: this.x - this.vx * 4, y: this.y - this.vy * 4, knock: this.props.knock, source: this };
  }

  onTouch(player) {
    if (this.team !== "foe" || this.dead) return;
    if (player.hurt(this.damage, this) && !this.props.pierce) this.end();
  }

  onHit(hit) {
    if (this.team !== "foe" || hit.team !== "hero") return false;
    if (hit.kind !== "fork" && hit.kind !== "spin" && hit.kind !== "sun") return false;
    // A swing sends it back where it came from.
    if (this.props.returnable) {
      const speed = Math.hypot(this.vx, this.vy) * 1.6;
      const target = this.origin && !this.origin.dead ? this.origin : { x: this.x - this.vx * 50, y: this.y - this.vy * 50 };
      const angle = Math.atan2(target.y - this.y, target.x - this.x);
      this.vx = Math.cos(angle) * speed;
      this.vy = Math.sin(angle) * speed;
      this.team = "hero";
      this.damage = hit.inTime ? 3 : 2;
      this.life = 150;
      this.world.sound("bounce");
    } else {
      this.end();
    }
    return true;
  }

  end() {
    if (this.dead) return;
    this.dead = true;
    if (this.props.burst) this.props.burst(this);
    else if (this.props.puff !== null) this.world.fx(this.props.puff ?? "dust", this.x, this.y - this.z + 4);
  }

  draw(screen) {
    const { sprite, props } = this;
    if (!sprite) return;
    const angle = props.spin ? (this.age / 60) * props.spin : props.turn ? Math.atan2(this.vy, this.vx) / (Math.PI * 2) : 0;
    const anim = hasAnim(sprite, "fly") ? "fly" : undefined;
    const at = [this.x, this.bottom - this.z];
    if (anim) screen.anim(sprite, anim, this.age, ...at, { angle });
    else screen.sprite(sprite, undefined, ...at, { angle });
  }
}
register("shot", Shot);
