// What falls out of bushes, pots and enemies.

import { register, Entity } from "../entity/entity.js";
import { approach } from "../core/const.js";

/** Chances out of 100 of each thing. The rest of the times, nothing falls. */
const TABLES = {
  grass: { note1: 9, heart: 4 },
  bush: { note1: 22, heart: 8, drum: 3, note5: 1 },
  pot: { note1: 28, heart: 16, drum: 8, note5: 4 },
  foe: { note1: 26, heart: 16, drum: 8, note5: 7 },
  tough: { note5: 34, heart: 26, drum: 16, note20: 6 },
  rich: { note20: 60, note5: 40 },
  none: {},
};

const SPRITES = { note1: "pickup_note1", note5: "pickup_note5", note20: "pickup_note20", heart: "pickup_heart", drum: "pickup_drum" };

/** Drop something at a place, chosen from a table by its name. */
export function drop(world, x, y, table) {
  const { rng, state } = world;
  const chances = { ...TABLES[table] };
  // Be kind: more hearts when they are needed, and nothing that cannot be used.
  if (chances.heart) chances.heart *= state.life <= 2 ? 2.2 : state.life >= state.maxLife ? 0.4 : 1;
  if (!state.tools.includes("drum")) delete chances.drum;
  if (state.worn.includes("coin")) for (const kind of ["note1", "note5", "note20"]) if (chances[kind]) chances[kind] *= 1.6;
  let roll = rng.next() * 100;
  for (const [kind, chance] of Object.entries(chances)) {
    roll -= chance;
    if (roll < 0) return world.spawn("pickup", x, y, { kind, pop: true });
  }
  return null;
}

/** Something small to take by touching it. Properties: kind, and pop to jump out. */
export class Pickup extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 10, h: 10, ...props });
    this.kind = props.kind ?? "note1";
    this.shadow = 4;
    this.life = props.stay ? Infinity : 60 * 9;
    this.mover = "fly";
    if (props.pop) {
      this.z = 6;
      this.vz = 1.8;
      const angle = world.rng.next() * Math.PI * 2;
      this.vx = Math.cos(angle) * 0.7;
      this.vy = Math.sin(angle) * 0.7;
    } else {
      this.vx = this.vy = this.vz = 0;
    }
  }

  tick() {
    if (this.z > 0 || this.vz > 0) {
      this.z = Math.max(0, this.z + this.vz);
      this.vz -= 0.16;
      if (this.z === 0) this.vz = this.vz < -1.2 ? -this.vz * 0.4 : 0;
      this.world.move(this, this.vx, this.vy);
    } else {
      this.vx = approach(this.vx, 0, 0.1);
      this.vy = approach(this.vy, 0, 0.1);
      this.world.move(this, this.vx, this.vy);
    }
    const { player, state } = this.world;
    if (state.worn.includes("spiral") && this.age > 20 && this.distance(player) < 56) {
      this.x += Math.sign(player.x - this.x) * 1.4;
      this.y += Math.sign(player.y - this.y) * 1.4;
    }
    if (--this.life <= 0) this.dead = true;
  }

  onTouch() {
    if (this.age < 12 && this.props.pop) return;
    this.take();
  }

  take() {
    if (this.dead) return;
    this.dead = true;
    this.world.pickUp(this.kind, this);
  }

  // The cymbal and the hook bring things back.
  onHit(hit) {
    if (hit.kind !== "cymbal" && hit.kind !== "hook" && hit.kind !== "fork") return false;
    if (this.age > 12) this.take();
    return false;
  }

  draw(screen) {
    if (this.life < 120 && this.age % 8 < 3) return;
    const sprite = this.props.sprite ?? SPRITES[this.kind] ?? "pickup_key";
    screen.anim(sprite, "idle", this.age, this.x, this.bottom - this.z);
  }
}
register("pickup", Pickup);
