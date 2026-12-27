// The main story: the night of the festival, the Great Quiet, the way to the first Voice, and what
// changes after it. Also the main quest of the notebook, and the hints of Tick.

import { TILE, VIEW_W, PLAY_H, clamp } from "../core/const.js";
import { VOICES } from "../core/state.js";
import { addObjects, loadMap } from "../world/map.js";
import { addTalks, TALKS } from "./talks.js";
import { addQuests } from "./quests.js";
import "../entity/things-story.js";

// ---------------------------------------------------------------- tools for scenes

/** Show a picture over the whole screen: see story_picture in entity/things-story.js. */
const picture = (c, name, options = {}) => c.spawn("story_picture", 0, 0, { picture: name, ...options });

/** Change a number of a thing little by little. */
function* slide(thing, key, to, ticks) {
  const from = thing[key];
  for (let i = 1; i <= ticks; i++) {
    const t = i / ticks;
    thing[key] = from + (to - from) * t * t * (3 - 2 * t);
    yield;
  }
}

/** Fade out, do something, and fade in. */
function* behind(c, change, { out = 26, wait = 6, back = 26, colour = "0" } = {}) {
  yield* c.fadeOut(out, colour);
  change();
  yield wait;
  yield* c.fadeIn(back);
}

/** Walk to a tile of the room. */
const go = (c, who, x, y, options) => c.walk(who, c.world.room.x + x, c.world.room.y + y, options);

const low = { top: false }; // for texts over a picture: always at the bottom

/** Look at another place of a large map at once. Without a place, look at the player again. */
function lookAt(c, x, y) {
  const { world } = c;
  world.cameraTarget = x === undefined ? null : { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE };
  const goal = world.cameraTarget ?? world.player;
  const { left, top, right, bottom } = world.bounds;
  world.camera.x = clamp(goal.x - VIEW_W / 2, left, right - VIEW_W);
  world.camera.y = clamp(goal.y - PLAY_H / 2, top, bottom - PLAY_H);
}

/** Everybody in the picture, who may be a kind of npc of any region. */
const crowd = (c) => c.world.entities.filter((entity) => entity.props.who && !entity.dead && c.world.sees(entity));

/** Move the actor of a picture. z is a hop. */
function* glide(actor, x, y, ticks, hop = 0) {
  const from = { x: actor.x, y: actor.y };
  for (let i = 1; i <= ticks; i++) {
    const t = i / ticks;
    actor.x = from.x + (x - from.x) * t;
    actor.y = from.y + (y - from.y) * t;
    actor.z = Math.sin(t * Math.PI) * hop;
    yield;
  }
}

/** Chip hums a few notes, and the colours around them grow a little. */
function* hum(c, notes = ["up", "right", "a", "up"], size = null) {
  const { world, player } = c;
  const hush = world.all("story_hush")[0];
  for (const [i, note] of notes.entries()) {
    c.sound(`play_${note}`, { volume: 0.7 });
    world.fx("music_note", player.x + 8 + i * 3, player.y - 14, { rise: 0.45, vx: 0.25, life: 50, frame: "abcd"[i % 4] });
    player.pose(i % 2 ? "wave" : "idle_down");
    if (hush) hush.r += 5;
    yield 20;
  }
  if (hush && size) hush.goal = size;
  player.pose(null);
}

/** Tick flies out of the scarf. Returns the beetle, for hide(). */
function appear(c) {
  const { player, world } = c;
  c.sound("squeak", { pitch: 1.5, volume: 0.6 });
  world.burst(player.x, player.y - 4, { count: 6, colours: "pq7", speed: 1 });
  return world.spawn("story_tick", player.x, player.y, {});
}
const hide = (tick) => { tick.hiding = true; };

// ---------------------------------------------------------------- the prologue

addTalks({
  /** A text about a thing: each part of the story has its own. */
  *story_look(c, text) {
    yield* c.say(text);
  },

  *story_intro(c) {
    const { world, player } = c;
    world.fade = world.fadeTarget = 1;
    player.pose("sleep");
    const view = picture(c, "land", { pan: 100 });
    c.song("credits", { restart: true });
    yield 20;
    yield* c.together(c.fadeIn(30), slide(view, "pan", 0, 190));
    yield* c.say("In Arpeggia, music keeps things alive. Rivers run on bass. Seeds sprout to drums.", low);
    yield* behind(c, () => { view.picture = "everchime"; });
    yield 70;
    yield* c.say("Every night the {y}Everchime{/} plays the Grand Song, with its six {y}Voices{/}.", low);
    yield 50;
    yield* behind(c, () => { view.picture = "land"; });
    yield 20;
    yield* c.say("And every night, somebody in the village of Prelude sleeps right through it.", low);
    yield* behind(c, () => {
      view.remove();
      c.song("festival");
    });

    const snore = function* (times) {
      for (let i = 0; i < times; i++) {
        world.fx("zzz", player.x + 9, player.y - 12, { rise: 0.25, life: 44 });
        yield 40;
      }
    };
    yield* snore(3);
    yield* c.say("viola", "Chip?");
    yield* snore(2);
    c.world.shake(14, 1);
    yield* c.say("viola", "Chiptail! The festival!", { mood: "angry" });
    yield* snore(1);
    yield* c.say("chip", "Mmh... five more nuts...", { mood: "shut" });
    yield* snore(1);
    c.world.shake(16, 2);
    yield* c.say("viola", "THE SOUP IS READY!", { mood: "angry" });
    player.pose("idle_down");
    yield* c.emote("player", "exclaim", 14);
    yield* c.together(go(c, "player", 6, 4, { speed: 1.4, anim: "fall" }), c.hop("player", 1));
    c.sound("land");
    world.burst(player.x, player.bottom, { count: 8, colours: "9f6", speed: 1.2 });
    player.dir = "down";
    yield 16;
    yield* c.say("chip", "I was awake! I was resting my ears!", { mood: "surprised" });
    yield* c.say("viola", "There is no soup, dear. There is a {y}bell{/} to ring! Come down to me!", { mood: "happy" });
    c.flag("story_intro");
    c.song(null);
    world.showBanner("The bell tower of Prelude");
    yield* c.say("Walk around, and press {attack} to look at things or to talk.");
  },

  *story_pots(c) {
    yield* c.say("chip", "My wall against mornings. It has never failed me.", { mood: "happy" });
    yield* c.say("Press {attack} in front of a pot to {y}lift{/} it, and once more to {y}throw{/} it.");
  },

  *story_roll(c) {
    yield* c.say("viola", "Mind the pendulum, dear! It does not stop for squirrels!");
    yield* c.say("Press {roll} while you walk to {y}roll{/} under it.");
  },

  *story_bonk(c, pendulum) {
    for (let i = 0; i < 24; i++) {
      c.world.player.tickBody(); // the blow still carries them away
      yield;
    }
    if (pendulum.bumps === 1) yield* c.say("viola", "Was that the clock, or your head? {y}Roll{/}, dear! With {roll}!", { mood: "happy" });
    else yield* c.say("chip", "I am winning. It is getting tired.", { mood: "angry" });
  },

  /** On the way up before the time has come. */
  *story_early(c) {
    yield* c.say("viola", "Down, Chip! I am {y}down here{/}! The other way of up!");
    yield* go(c, "player", 9.5, 9.4, { speed: 1.3 });
  },

  *story_viola(c, npc) {
    if (c.is("story_quiet")) return yield* c.say("Granny does not move. There is frost on her glasses, but it is not cold.");
    if (c.is("story_task")) return yield* c.say("viola", "Up you go, right under the roof! The last bar waits for nobody.");
    yield* c.say("viola", "There you are! And your fur is up. Good, that saves time.", { mood: "happy" });
    c.face(npc, "right");
    yield 14;
    yield* c.say("viola", "Look at my rope! Two hundred years it rings the great bell, and tonight it snaps.", { mood: "angry" });
    c.face(npc, "player");
    yield* c.say("viola", "Tonight the Everchime plays the Grand Song to its very {y}last bar{/}. For the first time!");
    const answer = yield* c.ask("viola", "Somebody must climb up there and push the bell by paw.", ["I will do it!", "So there is no soup?"]);
    if (answer === 1) yield* c.say("viola", "There is always soup. {y}After{/} the bell.");
    yield* c.hop("player");
    yield* c.say("viola", "Climb up under the roof, and push when the last bar comes. And Chip?");
    yield* c.say("viola", "Do {y}not{/} fall asleep up there.");
    yield* c.say("chip", "Me? Never!", { mood: "happy" });
    yield* c.emote(npc, "ellipsis", 44);
    c.flag("story_task");
  },

  *story_window(c) {
    if (c.is("awake")) return yield* c.say("Cadence, far away on its lake. You could cover it with one paw.");
    if (c.is("story_quiet")) return yield* c.say("tick", "The lights over there do not blink. I have watched them for two weeks. Not one.");
    yield* c.fadeOut(16);
    const view = picture(c, "land");
    yield* c.fadeIn(24);
    yield 60;
    yield* c.say("chip", "Cadence is all lit up! You can hear it all the way to here.", { mood: "happy", top: false });
    yield 20;
    yield* behind(c, () => view.remove(), { out: 18, back: 18 });
  },

  *story_bed(c) {
    if (!c.is("story_quiet")) return yield* c.say("chip", "It is still warm. No. Be strong, Chip.");
    if (!c.is("awake")) return yield* c.say("tick", "Do not even look at it. You have slept enough for the whole village.");
    const answer = yield* c.ask("Your own bed. Lie down for a while?", ["Yes", "No"]);
    if (answer !== 0) return;
    yield* c.fadeOut(30);
    c.state.life = c.state.maxLife;
    c.sound("sleep");
    yield 40;
    c.sound("heart");
    yield* c.fadeIn(30);
    yield* c.say("tick", "Eight hours, exactly. I counted. You drool in four four time.", { mood: "happy" });
  },

  // Under the roof

  *story_view(c) {
    const { world } = c;
    yield* go(c, "player", 13, 5, { speed: 1.3, dir: "up" });
    c.song("credits", { restart: true });
    yield 90;
    yield* c.say("chip", "Oh.", { mood: "surprised" });
    yield 40;
    let view;
    yield* behind(c, () => { view = picture(c, "everchime"); });
    yield 110;
    yield* c.say("chip", "There they are! Bass, drums, harmony, pads, echo and lead. All six {y}Voices{/}!", { mood: "happy", top: false });
    yield 60;
    yield* c.say("chip", "And Maestro Fermata. They say that he never let a note hang for too long.", low);
    yield 40;
    yield* behind(c, () => view.remove());
    c.face("player", "down");
    yield 20;
    yawn(c);
    yield 40;
    yield* c.say("chip", "The last bar is still a long... {d}yaaawn{/} ...way off.", { mood: "shut" });
    c.face("player", "left");
    yield* c.emote("player", "ellipsis", 40);
    yield* c.say("chip", "I bet it is nice and warm under that {y}bell{/}. Only for a minute.");
    world.showBanner("The great bell of Prelude");
  },

  *story_bell(c, bell) {
    if (c.is("awake")) {
      bell.ring();
      yield 60;
      yield* c.say("tick", "My ears! My beautiful, tiny ears!", { mood: "angry" });
      return;
    }
    if (c.is("story_quiet")) return yield* c.say("The great bell is warm. It kept you safe, and it knows it.");
    if (!c.is("story_view")) return yield* c.say("The great bell of Prelude, the second oldest of the land. It looks down on you.");
    const answer = yield* c.ask("chip", "Shall I crawl in, for one minute?", ["Only one minute", "No! I must stay awake!"]);
    if (answer === 1) {
      yield* c.say("chip", "I am a bell ringer. Bell ringers do not...", { mood: "angry" });
      c.player.pose("sleep");
      for (let i = 0; i < 2; i++) {
        c.world.fx("zzz", c.player.x + 8, c.player.y - 14, { rise: 0.25, life: 40 });
        yield 36;
      }
      c.player.pose(null);
      yield* c.say("chip", "...Fine. But {y}only{/} one minute.", { mood: "surprised" });
    }
    yield* asleep(c, bell);
    yield* TALKS.story_wake(c);
  },

  // The Quiet

  *story_wake(c) {
    const { world, player } = c;
    const bell = world.find("bell");
    world.audio.stop(0.2);
    world.audio.voices(c.state.voices);
    world.fade = world.fadeTarget = 1;
    const view = world.all("story_picture")[0] ?? picture(c, "eyes");
    view.picture = "eyes";
    view.open = 0;
    player.hidden = true;
    bell.sleeper = true;
    for (const hush of world.all("story_hush")) hush.remove();
    const hush = world.spawn("story_hush", 0, 0, { r: 0 });
    yield 50;
    world.fade = world.fadeTarget = 0;
    yield 50;
    yield* slide(view, "open", 0.35, 50);
    yield 20;
    yield* slide(view, "open", 0, 24);
    yield* c.say("chip", "Mmh. Five more minutes...", { mood: "shut", top: false });
    yield 70;
    yield* slide(view, "open", 1, 12);
    view.look = [-1, 0];
    yield 34;
    view.look = [1, 0];
    yield 34;
    view.look = [0, 0];
    yield 30;
    yield* c.say("chip", "...Why is it so quiet?", low);
    yield* behind(c, () => {
      view.remove();
      player.place(bell.x + 28, bell.y + 6, "down");
      player.hidden = true;
    }, { wait: 20 });
    yield 40;
    bell.sleeper = false;
    player.hidden = false;
    c.sound("roll");
    yield* c.hop("player");
    Object.assign(hush, { goal: 34, speed: 1 });
    yield 40;
    yield* go(c, "player", 13, 5, { speed: 1, dir: "up" });
    yield 30;
    yield* c.emote("player", "question", 50);
    yield* c.say("chip", "The rockets... are just {y}hanging{/} there.", { mood: "surprised" });
    c.face("player", "down");
    yield 30;
    yield* c.say("chip", "Hello?");
    yield 80;
    yield* c.say("chip", "HELLO?", { mood: "surprised" });
    yield* c.emote("player", "ellipsis", 70);
    yield* hum(c, ["up", "right", "a"], 44);
    yield 30;
    yield* hum(c, ["up", "right", "a", "left"], 50);

    yield* c.hop("player");
    const tick = appear(c);
    yield 40;
    yield* c.say("tick", "THERE! A {y}hum!{/} At last somebody in this tower makes a noise!", { mood: "surprised" });
    yield* c.say("chip", "My scarf can talk.", { mood: "surprised" });
    tick.to = { x: player.x + 26, y: player.y - 10 };
    yield* c.say("tick", "Your scarf has taste. I live in it. {y}Tick{/}, metronome beetle, first class.");
    tick.to = null;
    yield* c.say("tick", "You slept for {y}two weeks{/}. One million beats. I counted them, for company.", { mood: "angry" });
    yield 20;
    yield* c.say("tick", "The Maestro held the last note, and did not let go. So everything stopped with it.");
    yield* c.say("tick", "All the land lies in {y}the Great Quiet{/}. Only not you! You were in the bell.", { mood: "surprised" });
    c.flag("story_tick");
    c.song(null);
    yield* hum(c, ["a", "right", "up"], 52);
    yield* c.say("tick", "It is a thin little hum. But it is the only one we have. Keep it up!", { mood: "happy" });
    yield* c.emote("player", "exclaim", 30);
    yield* c.say("chip", "Granny! She is still {y}downstairs{/}!", { mood: "surprised" });
    hide(tick);
    world.remember("bell_tower", "bell");
  },

  *story_stopped(c) {
    yield* c.say("tick", "It stopped between tick and tock. There is no worse place to stop.");
  },

  *story_fork(c) {
    const { world } = c;
    const viola = c.find("viola");
    const hush = world.all("story_hush")[0] ?? world.spawn("story_hush", 0, 0, { r: 46 });
    yield* c.say("chip", "Granny!", { mood: "surprised" });
    yield* go(c, "player", 8, 4, { speed: 1.5, dir: "right" });
    yield 30;
    yield* c.say("chip", "Granny? You are all grey.", { mood: "sad" });
    yield* hum(c, ["up", "right", "a"], 62);
    c.sound("star");
    viola.cold = false;
    world.burst(viola.x, viola.y - 10, { count: 10, colours: "LMp7", speed: 1 });
    yield 40;
    yield* c.say("viola", "Ch... ip. You can still... hum.", { mood: "sad" });
    yield* c.say("viola", "I always said... that bell is good for... something.");
    yield* go(c, viola, 11.6, 4, { speed: 0.25, dir: "right" });
    yield 20;
    c.remove("fork");
    c.sound("chime", { volume: 0.5 });
    world.fx("ring_shout", viola.x + 8, viola.y - 4);
    yield 24;
    yield* go(c, viola, 9.6, 4, { speed: 0.3, dir: "left" });
    yield* c.say("viola", "My old {y}Tuning Fork{/}. It is the last thing here... that still rings.");
    yield* c.give("fork");
    world.fx("ring_shout", c.player.x, c.player.y);
    hush.goal = 70;
    yield 20;
    yield* c.say("viola", "The six Voices... are locked away. The {y}bass{/}... is the closest one.", { mood: "sad" });
    yield* c.say("viola", "You will find it... in Whisp...", { mood: "sad" });
    viola.cold = true;
    c.sound("freeze");
    world.fx("ice_shards", viola.x, viola.y - 6);
    hush.goal = 46;
    yield 50;
    yield* c.say("chip", "Granny? In whisp?", { mood: "sad" });
    const tick = appear(c);
    yield 24;
    yield* c.say("tick", "Whisp {y}what?{/} Whisper? Whisker? Whisk? What a place to stop!", { mood: "angry" });
    for (let i = 0; i < 3; i++) {
      c.sound("land", { pitch: 0.7 });
      world.shake(9, 2);
      c.face("player", "down");
      yield 32;
    }
    yield* c.say("tick", "Somebody knocks. With their {y}whole body{/}.", { mood: "surprised" });
    hide(tick);
    c.flag("story_fork");
    yield* fight(c);
  },

  /** The fight goes on here when the game was loaded in the middle of it. */
  *story_fight(c) {
    if (c.world.storyWave) return;
    yield* fight(c);
  },

  *story_outside(c) {
    const { world, player } = c;
    c.flag("story_outside");
    world.audio.stop();
    const hush = world.all("story_hush")[0] ?? world.spawn("story_hush", 0, 0, { r: 40 });
    hush.goal = 40;
    yield* c.walk("player", player.x / TILE - 0.5, player.y / TILE + 1.5, { speed: 1, dir: "down" });
    yield 40;
    yield* c.pan(119, 131, 120);
    yield 30;
    yield* c.say("chip", "Everybody is standing still. With their eyes {y}open{/}.", { mood: "sad" });
    yield* c.panBack(60);
    const tick = appear(c);
    yield 30;
    yield* c.say("tick", "They wait for the next note. For two weeks now! Such discipline.", { mood: "calm" });
    yield* c.say("tick", "Well? You have a fork and you have a hum. Do something {y}loud{/}!", { mood: "happy" });
    player.pose("play");
    for (const note of ["up", "left", "right", "a"]) {
      c.sound(`play_${note}`);
      world.fx("ring_shout", player.x, player.y);
      yield 22;
    }
    c.song(null);
    Object.assign(hush, { goal: 420, speed: 1.6 });
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2;
      world.fx("music_note", player.x + Math.cos(angle) * 14, player.y - 8 + Math.sin(angle) * 10, { vx: Math.cos(angle) * 0.9, rise: -Math.sin(angle) * 0.7, life: 80, frame: "abcd"[i % 4] });
      yield 8;
    }
    yield 100;
    player.pose(null);
    for (const one of crowd(c)) world.fx("question", one.x, one.top - 14, { life: 50, delay: world.rng.int(0, 30) });
    yield 60;
    yield* c.say("tick", "It is thin, and it wobbles. It is the best thing that I have heard in two weeks.", { mood: "happy" });
    yield* c.say("tick", "For more we need the {y}Voices{/}. And the first one is in {y}Whisperwood{/}!");
    yield* c.say("tick", "Take the road {y}north{/}, and go {y}west{/} at the fork. Ha! At the fork!", { mood: "happy" });
    hide(tick);
    world.remember("world", "door:bell_tower");
  },
});

/** A big yawn. */
function yawn(c) {
  const { player, world } = c;
  player.pose("get");
  c.sound("sleep", { volume: 0.5 });
  world.fx("zzz", player.x + 8, player.y - 16, { rise: 0.3, life: 40, delay: 14 });
  world.run(function* () {
    yield 38;
    player.pose(null);
  }, { free: true });
}

/** Chip falls asleep in the bell, the Maestro holds the last note, and the land goes quiet. */
function* asleep(c, bell) {
  const { world, player } = c;
  yield* go(c, "player", 8, 6.6, { speed: 1, dir: "left" });
  yield 10;
  c.sound("roll");
  player.hidden = true;
  bell.sleeper = true;
  yield 30;
  for (let i = 0; i < 4; i++) {
    world.fx("zzz", bell.x + 24, bell.y - 16, { rise: 0.25, life: 50 });
    yield 44;
  }
  yield* c.fadeOut(60);
  c.song("credits", { restart: true });
  const view = picture(c, "everchime");
  yield 30;
  yield* c.fadeIn(50);
  yield 140;
  yield* c.say("Then came the last bar. The Maestro raised his baton...", low);
  view.pose = "hold";
  c.sound("star");
  world.shake(8, 1);
  yield 80;
  yield* c.say("...and did not let it fall.", low);
  yield 30;
  for (const [i, voice] of VOICES.entries()) {
    view.lose(voice);
    world.audio.voices(view.voices);
    c.sound("teleport", { pitch: 0.9 - i * 0.07, volume: 0.8 });
    world.shake(10, 1);
    yield 58;
  }
  yield 40;
  world.audio.stop(1.6);
  view.still = true;
  yield* slide(view, "grey", 1, 120);
  yield 90;
  yield* behind(c, () => Object.assign(view, { picture: "land", grey: 0 }), { out: 40, wait: 14, back: 40 });
  yield 30;
  c.sound("wind", { volume: 0.8 });
  yield* slide(view, "grey", 1, 190);
  yield 60;
  yield* c.say("And all the land held its breath.", low);
  yield 60;
  yield* c.fadeOut(60);
  c.flag("story_quiet");
  yield 40;
}

/** The first fight: one mumble, and then two. watch() below goes on when they are free. */
function* fight(c) {
  const { world } = c;
  const floor = world.bounds.top;
  yield* c.fadeIn(1);
  c.sound("door_open");
  world.sealRoom();
  world.storyWave = 1;
  c.song("house");
  const mumble = world.spawn("mumble", 10 * TILE, floor + 9 * TILE, {});
  world.burst(mumble.x, mumble.y, { count: 10, colours: "456", speed: 1.4 });
  for (let t = 0; t <= 26; t++) {
    mumble.y = floor + (9 - (t / 26) * 2) * TILE;
    mumble.z = Math.sin((t / 26) * Math.PI) * 16;
    yield;
  }
  c.sound("bounce");
  world.remember("bell_tower", "hall");
  yield* c.say("tick", "A {y}mumble!{/} The Quiet has crawled into some poor animal.", { mood: "surprised" });
  yield* c.say("tick", "Shake it out with the {y}fork{/}! {attack}! On the beat it counts {y}double{/}!");
}

/** Two more come in. */
function* second(c) {
  const { world } = c;
  const { top } = world.bounds;
  yield 40;
  yield* c.say("tick", "Look, it was a {y}frog{/}! Under all that nothing, there is always somebody.", { mood: "happy" });
  c.sound("door_open");
  for (const side of [-1, 1]) {
    const mumble = world.spawn("mumble", (10 + side * 0.5) * TILE, top + 8.4 * TILE, {});
    world.burst(mumble.x, mumble.y, { count: 6, colours: "456", speed: 1.4 });
  }
  yield 10;
  yield* c.say("tick", "And it brought friends. {y}Hold{/} {attack}, and let go, to {y}spin{/}!", { mood: "surprised" });
}

/** The fork rings through the tower, and Viola ends her sentence. */
function* thaw(c) {
  const { world, player } = c;
  const viola = c.find("viola");
  const hush = world.all("story_hush")[0];
  yield 50;
  c.face("player", "viola");
  yield* c.say("chip", "Granny, listen! {y}Your{/} fork!", { mood: "sad" });
  player.pose("play");
  for (const note of ["up", "right", "a"]) {
    c.sound(`play_${note}`);
    world.fx("ring_shout", player.x, player.y);
    yield 20;
  }
  c.sound("bell", { volume: 0.5, pitch: 1.5 });
  if (hush) Object.assign(hush, { goal: 420, speed: 2.4 });
  yield 50;
  viola.cold = false;
  world.burst(viola.x, viola.y - 10, { count: 14, colours: "LMp7", speed: 1.3 });
  player.pose(null);
  yield 50;
  yield* c.hop(viola);
  yield* c.say("viola", "...erwood. In {y}Whisperwood{/}, dear. Why is there a frog on my floor?");
  const tick = appear(c);
  yield* c.say("tick", "Whisper{y}wood{/}! I was just about to say that.", { mood: "happy" });
  c.face(viola, "player");
  yield* c.say("viola", "It rang me awake! So ring it, Chip. At everything that has gone grey.", { mood: "happy" });
  yield* c.say("viola", "Bring back the bass, and the rest of us will follow. We only need a {y}floor{/} to stand on.");
  yield* c.say("viola", "I am going home to sit down. My knees have been standing for two weeks.");
  yield* go(c, viola, 9.5, 7, { speed: 0.8 });
  yield* go(c, viola, 9.5, 9, { speed: 0.8, dir: "down" });
  c.sound("door_open");
  viola.remove();
  world.unsealRoom();
  c.flag("awake");
  world.storyWave = 0;
  c.song(null);
  yield 20;
  yield* c.say("tick", "Out of the door, hero! And do not step on the frogs.", { mood: "happy" });
  hide(tick);
  world.remember("bell_tower", "door");
}

/** Called in each tick of the hall. */
TALKS.story_watch = (world) => {
  if (!world.storyWave || world.foes.length || world.busy) return;
  world.storyWave++;
  if (world.storyWave === 2) world.run(second);
  else if (world.storyWave === 3) world.run(thaw);
};

// ---------------------------------------------------------------- Syncope

/** Syncope comes down from above, next to a tile. */
function* land(c, x, y, dir) {
  const { world } = c;
  const bird = c.spawn("story_person", x, y, { id: "syncope", who: "syncope", solid: false, dir });
  bird.pose("dash");
  for (let z = 110; z > 0; z -= 5) {
    bird.z = z;
    yield;
  }
  bird.z = 0;
  bird.pose(null);
  c.sound("land");
  world.fx("dust", bird.x, bird.bottom + 2);
  world.burst(bird.x, bird.bottom, { count: 6, colours: "DE3", speed: 1.2 });
  yield 14;
  return bird;
}

/** And is gone again: a dash, and a jump over the trees. */
function* flee(c, bird, dir) {
  const way = dir === "left" ? -1 : 1;
  c.sound("laugh");
  bird.pose("laugh");
  yield 40;
  bird.dir = dir;
  bird.pose("dash");
  c.sound("roll");
  for (let i = 0; i < 70; i++) {
    bird.x += way * Math.min(5, 1 + i * 0.2);
    if (i > 12) bird.z += 2 + (i - 12) * 0.12;
    if (i % 5 === 0) c.world.fx("dust", bird.x - way * 8, bird.bottom - bird.z);
    yield;
  }
  bird.remove();
}

addTalks({
  *story_theft(c) {
    const { world, player, state } = c;
    world.audio.stop(0.3);
    yield 24;
    world.fx("story_feather", player.x - 30, player.y - 60, { vx: 0.14, rise: -0.55, life: 100, anim: "idle" });
    c.sound("laugh", { volume: 0.5 });
    yield 60;
    const tick = appear(c);
    yield* c.say("tick", "Did you hear that? Somebody laughed {y}between{/} the beats.", { mood: "surprised" });
    const x = player.x / TILE - 0.5, y = player.y / TILE - 0.5;
    const bird = yield* land(c, x - 3, y, "right");
    c.face("player", "left");
    c.song("syncope");
    yield* c.say("syncope", "Well, well! A squirrel with a fork. Is it lunch already?", { mood: "happy" });
    yield* c.say("tick", "That is a {y}Tuning Fork{/}, you feather duster!", { mood: "angry" });
    yield* c.say("syncope", "{y}Syncope{/}, please. Collector. I pick up things that sound nice.");
    bird.pose("laugh");
    yield* c.say("syncope", "And your pocket goes {y}jingle{/}.", { mood: "happy" });
    // Round and round
    const stolen = Math.min(20, state.notes);
    bird.pose("dash");
    c.sound("roll");
    for (let i = 0; i <= 56; i++) {
      const angle = Math.PI + (i / 56) * Math.PI * 4, r = 48 - Math.sin((i / 56) * Math.PI) * 26;
      bird.x = player.x + Math.cos(angle) * r;
      bird.y = player.y + Math.sin(angle) * r * 0.5;
      bird.dir = Math.sin(angle) > 0 ? "left" : "right";
      if (i % 8 === 0) {
        player.dir = ["left", "up", "right", "down"][(i / 8) % 4];
        c.sound("swing", { volume: 0.5 });
      }
      if (stolen && i > 20 && i % 6 === 0) {
        world.fx("pickup_note1", player.x, player.y - 8, { vx: (bird.x - player.x) * 0.05, rise: 0.6, life: 20 });
        c.sound("note1");
      }
      yield;
    }
    state.notes -= stolen;
    c.flag("story_stolen", stolen);
    bird.dir = "right";
    bird.pose(null);
    player.dir = "left";
    yield* c.hop("player");
    if (stolen) {
      yield* c.say("syncope", "Thank you! You will walk {y}much{/} lighter now.", { mood: "happy" });
      yield* c.say("chip", "Hey! My notes!", { mood: "angry" });
    } else {
      yield* c.say("syncope", "Nothing? {y}Nothing?{/} What kind of hero carries nothing?", { mood: "angry" });
      yield* c.give("notes:1", { quiet: true });
      c.sound("note1");
      yield* c.say("syncope", "Here. One note. Buy yourself a pocket. This is so embarrassing.", { mood: "sad" });
    }
    yield* c.say("syncope", "Catch me on the two and the four, little hum!", { mood: "happy" });
    yield* flee(c, bird, "left");
    c.song(null);
    yield 20;
    yield* c.say("tick", "A thief! And always half a beat too early! I will write a letter about this.", { mood: "angry" });
    yield* c.say("tick", "They went into the wood. So do we. Not because we are brave. Because it is on the way.");
    hide(tick);
  },

  *story_oak_bird(c) {
    const { world, player } = c;
    const bird = c.spawn("story_person", 27, 75, { id: "syncope", who: "syncope", solid: false, dir: "up" });
    yield* c.pan(27, 77, 50);
    c.song("syncope");
    yield 20;
    // One step towards the door, and two back
    yield* c.walk(bird, 27, 74, { speed: 0.5 });
    yield 20;
    c.sound("rumble", { volume: 0.7 });
    yield* c.shake(26, 1);
    yield* c.hop(bird);
    yield* c.walk(bird, 27, 76, { speed: 2.4, dir: "up" });
    yield* c.say("syncope", "I am not afraid. I am waiting out here on {y}purpose{/}.", { mood: "sad" });
    yield 14;
    c.face(bird, "player");
    yield* c.emote(bird, "exclaim", 34);
    yield* c.say("syncope", "Oh. The little hum. How long have you been standing there?");
    yield* c.panBack(20);
    const answer = yield* c.ask("syncope", "You are going in {y}there?{/} With {y}that?{/}", ["Come with me!", "Give me my notes!"]);
    if (answer === 0) yield* c.say("syncope", "Me? I work alone. It is not about the spiders. Who told you about the spiders?");
    else yield* c.say("syncope", "What notes? Oh, {y}those{/}. They are resting. In my pocket.", { mood: "happy" });
    c.sound("boss_roar", { volume: 0.5, pitch: 0.7 });
    yield* c.shake(40, 2);
    c.sound("squeak");
    yield* c.walk(bird, player.x / TILE + 0.6, player.y / TILE - 0.2, { speed: 4, dir: "left", anim: "dash" });
    yield* c.hop(bird, 2);
    yield* c.say("syncope", "It {y}snores{/}! Down there! And it has no rhythm! None at all!", { mood: "sad" });
    yield* c.say("syncope", "You go first. I will guard... that tree over there. The far one.");
    const [hx, hy] = [bird.x, bird.y];
    yield* flee(c, bird, "right");
    for (const side of [-1, 1]) world.spawn("pickup", hx + side * 7, hy, { kind: "heart", pop: true, stay: true });
    c.song(null);
    const tick = appear(c);
    yield 20;
    yield* c.say("tick", "They dropped two {y}hearts{/}. By accident, I am sure. That bird never does anything nice.");
    hide(tick);
  },
});

// ---------------------------------------------------------------- the first Voice is free

/** Look at people somewhere else, who dance on the next beats. */
function* dancers(c, beats) {
  const people = crowd(c);
  for (const one of people) if (one.type === "townie") one.always = true; // they dance by themselves
  const others = people.filter((one) => one.type !== "townie");
  for (let i = 0; i < beats; i++) {
    yield* c.beats(1);
    for (const one of others) c.world.run(() => c.hop(one), { free: true });
    if (i % 2 === 0) for (const one of people) if ((one.x + i) % 3 < 1.5) c.world.fx("music_note", one.x + 6, one.top - 12, { rise: 0.4, life: 40, frame: "abcd"[i % 4] });
  }
  for (const one of people) one.always = false;
}

addTalks({
  *story_bass(c) {
    const { world, player, state } = c;
    c.flag("story_bass");
    c.flag("wood_saw_free"); // the small scene of the wood says the same
    world.audio.stop(0.2);
    world.audio.voices(state.voices.filter((voice) => voice !== "bass"));
    const x = player.x / TILE - 0.5, y = player.y / TILE - 0.5;
    yield* c.walk("player", x, y + 2, { speed: 0.9, dir: "down" });
    yield 40;
    // The Voice rises over the wood.
    player.pose("get");
    world.cameraTarget = { x: player.x, y: player.y - 44 };
    const spirit = world.fx("voice_bass", player.x, player.y - 20, { loop: true });
    c.sound("star");
    for (let i = 0; i <= 100; i++) {
      const t = i / 100, ease = t * t * (3 - 2 * t);
      spirit.x = player.x + Math.sin(i * 0.09) * 18 * ease;
      spirit.y = player.y - 20 - ease * 52;
      if (i % 5 === 0) world.burst(spirit.x, spirit.y, { count: 2, colours: "EFG7", speed: 0.7, up: 0.2, life: 34 });
      yield;
    }
    yield 24;
    world.audio.voices(state.voices);
    c.song("whisperwood", { restart: true });
    c.sound("boom", { pitch: 0.6 });
    world.flash(16);
    for (let i = 0; i < 6; i++) {
      for (let k = 0; k < 10; k++) {
        const angle = (k / 10) * Math.PI * 2 + i;
        world.fx("music_note", spirit.x, spirit.y, { vx: Math.cos(angle) * 1.7, rise: Math.sin(angle) * 1.2, life: 60, frame: i % 2 ? "d" : "b" });
      }
      world.fx("ring_shout", spirit.x, spirit.y + 18, { scale: 1.5 });
      world.shake(12, 2);
      if (i % 2) world.run(() => c.hop("player"), { free: true });
      yield* c.beats(1);
    }
    player.pose(null);
    const tick = appear(c);
    yield 20;
    world.cameraTarget = null;
    yield* c.say("tick", "There! In your feet! That is the {y}BASS{/}! Oh, how I have missed the bass!", { mood: "happy" });

    // The land feels it.
    yield* behind(c, () => lookAt(c, 67, 88), { out: 20, back: 20 });
    yield* dancers(c, 5);
    yield* behind(c, () => {
      lookAt(c, 118, 130);
      c.song("village");
    }, { out: 20, back: 20 });
    yield* dancers(c, 4);
    yield* c.say("basso", "My knees! I can feel my {y}knees{/}! Everybody, the floor is back!", { mood: "happy" });
    yield* dancers(c, 2);
    let gate;
    yield* behind(c, () => {
      gate = world.addProp({ type: "prop", id: "story_barrier", prop: "meadow_barrier", x: 118, y: 98 });
      lookAt(c, 120, 101);
    }, { out: 20, back: 20 });
    yield* dancers(c, 2);
    yield* c.say("guard", "Honk! The ground hums. That is deep enough for me. {y}Open the road{/}!", { mood: "happy" });
    c.sound("gear");
    world.shake(20, 1);
    yield 24;
    world.removeProp(gate.object.id);
    c.sound("secret");
    for (let i = 0; i < 4; i++) world.fx("poof", (118.5 + i) * TILE, 99.4 * TILE);
    yield* dancers(c, 3);
    yield* behind(c, () => {
      lookAt(c);
      c.song(null);
    }, { out: 20, back: 20 });

    // What the Voice remembers
    spirit.x = player.x;
    spirit.y = player.y - 44;
    yield 30;
    yield* c.say("tick", "Chip? The Voice wants to {y}show{/} us something.", { mood: "surprised" });
    hide(tick);
    for (let i = 0; i < 40; i++) {
      spirit.y += 0.5;
      yield;
    }
    c.sound("warp");
    yield* story_memory(c);

    spirit.done = true;
    world.burst(player.x, player.y - 20, { count: 16, colours: "EFG7", speed: 1.4 });
    yield 40;
    yield* c.say("chip", "Who was that little bird?", { mood: "sad" });
    const again = appear(c);
    yield 20;
    yield* c.say("tick", "I do not know. But that was the {y}Maestro{/}. And he was smiling.");
    yield* c.emote("player", "ellipsis", 50);

    // Somebody else cannot stand still either.
    const bird = c.spawn("story_person", player.x / TILE - 4, player.y / TILE - 0.2, { id: "syncope", who: "syncope", solid: false, dir: "right" });
    world.fx("dust", bird.x, bird.bottom);
    c.face("player", "left");
    for (let i = 0; i < 4; i++) {
      yield* c.beats(1);
      yield* c.hop(bird);
    }
    yield* c.emote(bird, "exclaim", 30);
    yield* c.say("syncope", "What? I was not {y}dancing{/}! My foot slipped. Four times.", { mood: "angry" });
    yield* c.say("syncope", "Here. This purse is too heavy for my style. That is the only reason!");
    const purse = (Number(state.flags.story_stolen) || 0) + 10;
    const bag = world.fx("icon_note_bag", bird.x, bird.y - 8, { loop: true });
    const from = { x: bag.x, y: bag.y };
    for (let i = 1; i <= 24; i++) {
      bag.x = from.x + (player.x - from.x) * (i / 24);
      bag.y = from.y + (player.y - from.y) * (i / 24) - Math.sin((i / 24) * Math.PI) * 26;
      yield;
    }
    bag.done = true;
    yield* c.give(`notes:${purse}`);
    yield* flee(c, bird, "left");
    yield 10;
    yield* c.say("tick", "There is more in it than they took. I counted twice.", { mood: "surprised" });
    yield* c.say("tick", "The {y}drums{/} went east, to the sea. By the river east of Prelude hangs a {y}crystal{/}.");
    yield* c.say("tick", "Too far for a fork. But now we have something round that {y}flies{/}!", { mood: "happy" });
    hide(again);
    world.remember("world", "door:oak");
  },
});

/** The first memory: how the Maestro found Aria. */
function* story_memory(c) {
  const { world } = c;
  const maestro = { sprite: "fermata", anim: "conduct", x: 196, y: 160 };
  const aria = { sprite: "music_note", anim: "idle", x: 160, y: 158, z: 92, hidden: true };
  const up = { top: true };
  let view;
  world.audio.stop(0.6);
  yield* behind(c, () => {
    view = picture(c, "memory", { actors: { maestro, aria } });
  }, { out: 30, wait: 20, back: 50, colour: "7" });
  yield 60;
  yield* c.say("Many years ago, the Grand Song began, as on every night.", up);
  yield* c.say("fermata", "And... {y}one{/}.", up);
  maestro.anim = "baton_down";
  c.sound("bell", { volume: 0.8 });
  yield 30;
  // The first note falls out of the clock.
  aria.hidden = false;
  for (let i = 0; i <= 90; i++) {
    aria.z = 92 * (1 - (i / 90) ** 2);
    aria.x = 160 + Math.sin(i * 0.12) * 7;
    if (i % 14 === 0) c.sound("chime", { volume: 0.25, pitch: 1.6 - i / 120 });
    yield;
  }
  world.fadeColour = "7";
  c.sound("star");
  Object.assign(aria, { sprite: "aria", anim: "idle_right", z: 0 });
  c.song("aria");
  yield* glide(aria, 160, 158, 16, 8);
  yield 50;
  yield* c.say("aria", "La?", { ...up, mood: "happy" });
  maestro.anim = "idle_left";
  yield 40;
  yield* c.say("fermata", "You are a {y}note{/}. Notes go away again, little one. That is how it works.", up);
  aria.anim = "sing";
  yield* glide(aria, 170, 158, 18, 9);
  yield* glide(aria, 179, 159, 18, 9);
  yield* c.say("aria", "La!", { ...up, mood: "happy" });
  yield 30;
  maestro.anim = "kneel";
  aria.anim = "idle_right";
  yield 60;
  yield* c.say("fermata", "...Not this one, then.", { ...up, mood: "happy" });
  yield 50;
  // Some years later
  yield* behind(c, () => {
    Object.assign(aria, { x: 110, y: 134, anim: "idle_right" });
    Object.assign(maestro, { x: 132, y: 146, anim: "idle_left" });
  }, { out: 40, wait: 20, back: 40 });
  yield 50;
  yield* c.say("aria", "Papa? What comes after the {y}last bar{/}?", up);
  yield 50;
  maestro.anim = "sad";
  world.audio.stop(1.2);
  yield 110;
  yield* c.say("fermata", "...Nothing that you need to know, Aria. Go to sleep.", { ...up, mood: "sad" });
  yield 30;
  maestro.anim = "walk_right";
  yield* glide(maestro, 214, 150, 100);
  maestro.anim = "idle_right";
  yield 80;
  yield* behind(c, () => {
    view.remove();
    c.song(null);
  }, { out: 60, wait: 20, back: 40 });
}

// ---------------------------------------------------------------- the notebook, and what Tick knows

/** Where a way in of the world is. Regions that are not there yet use the place in the plan. */
let spots = null;
const goal = (name, x, y) => ({
  get x() { return (spots ??= loadMap("world").spots)[name]?.x ?? x; },
  get y() { return (spots ??= loadMap("world").spots)[name]?.y ?? y; },
});

addQuests({
  main: {
    name: "The Great Quiet", region: "Arpeggia", main: true, done: "won",
    steps: [
      [null, "The night of the festival! Granny Viola is calling from the hall of the bell tower."],
      ["story_task", "The rope has snapped. Climb up under the roof, and push the bell at the last bar."],
      ["story_quiet", "Everything has gone grey and silent. Find Granny Viola."],
      ["awake", "The first Voice is in Whisperwood. Take the road north of Prelude, then west at the fork.", { x: 80, y: 103 }],
      [["awake", "wood_welcome"], "Something deep sleeps in the middle of Whisperwood. Find a way through the trees.", goal("door:oak", 27, 73)],
      [["awake", "wood_saw_oak"], "The Hollow Oak! Somebody down there has their paws on the bass strings of the land.", goal("door:oak", 27, 73)],
      ["voice:bass", "The drums went east, to the sea. The Cymbal can reach the crystal by the river of Prelude.", { x: 150, y: 126 }],
      [["voice:bass", "coast_bridge"], "The bridge is down. The drums must be somewhere at the Tidewater Coast.", goal("door:tide", 210, 130)],
      ["voice:drums", "The Boom Drum breaks cracked rocks. North of the coast lies Murkmire, where a witch makes lamps.", goal("door:mire_witch", 200, 84)],
      [["voice:drums", "tool:lamp"], "With the Glow Lamp the dark pass north of Cadence is no problem. The harmony is up there.", goal("door:highpass_s", 120, 58)],
      ["voice:harmony", "Three Voices! Cadence holds a party. Nobody would miss that. Would they?", goal("door:tower", 120, 76)],
      ["turn", "The pads are in the cold of Frostfell, and the echo in the Golden Dunes. The Harp Hook leads to both.", goal("door:cathedral", 34, 20)],
      [["turn", "voice:pads"], "The echo is left, in a tomb in the Golden Dunes. The Harp Hook crosses the canyon.", goal("door:tomb", 40, 140)],
      [["turn", "voice:echo"], "The pads are left, in the cathedral of Frostfell. The Harp Hook crosses the chasm.", goal("door:cathedral", 34, 20)],
      [["turn", "voice:pads", "voice:echo"], "Only the lead is missing. It burns in the Cinder Peaks. The Frost Chime can cross the lava.", goal("door:forge", 200, 24)],
      ["voice:lead", "All six Voices! The Sun Horn melts the black ice on the doors of the Silent Opera. He is waiting.", goal("door:opera", 120, 76)],
      ["won", "The song has ended. And then it started again."],
    ],
  },
});

/** Hints for each part of the way, from the last to the first. Each time that the player asks, the next one. */
const HINTS = [
  ["won", "Nothing to do. I have waited my whole life to say that.", "Listen. All six. And nobody has to hold on to anything."],
  ["voice:lead", "The doors of the Opera are under black ice. Your {y}Sun Horn{/} is the only thing hot enough."],
  [["turn", "voice:pads", "voice:echo"], "East of the Highlands there is a river of lava. Freeze it with the {y}Frost Chime{/}, and run."],
  ["turn", "Look for {y}posts{/} on the far side of a gap. The Harp Hook loves posts.", "The cold or the sand? You choose. I only live in your scarf."],
  ["voice:harmony", "A party in {y}Cadence{/}! I have polished my pendulum."],
  [["voice:drums", "tool:lamp"], "The pass in the north of {y}Cadence{/} is as dark as a tuba. Good that we have a lamp."],
  ["voice:drums", "{y}Cracked{/} rocks! Put a drum down, count to three, and be somewhere else.", "North of the coast there is a swamp, and in it a witch with a big hat."],
  [["voice:bass", "coast_bridge"], "The bridge in the east is down. Follow the smell of salt."],
  ["voice:bass", "East of Prelude, over the river, there is a crystal. Throw the {y}Cymbal{/} at it!", "The guards let us into Cadence now. They have shops. And cake."],
  ["tool:cymbal", "The Cymbal comes back. So stand where it can {y}find{/} you.", "A monster that shouts has its mouth open. Think about it."],
  [["awake", "wood_saw_oak"], "That big tree with the angry face. Yes. We go {y}into{/} the face."],
  [["awake", "wood_welcome"], "In the lost glade, look which way the {y}mushrooms{/} lean.", "West, always west, until a tree is as big as a hill."],
  ["awake", "North road, then {y}west{/}. If you see geese in helmets, you have gone too far.", "Hit {y}on{/} the beat. It hurts them more, and it makes me happy.", "Ring the stone bells on the way. They remember you, and they heal you."],
  ["story_quiet", "Down the stairs! Granny Viola is in the {y}hall{/}."],
  [null, "..."],
];

addTalks({
  /** Tick says what to do next. The notebook of the menu asks for it. */
  *tick_hint(c) {
    const [, ...lines] = HINTS.find(([when]) => c.is(when));
    c.world.hintsTold = (c.world.hintsTold ?? -1) + 1;
    if (!c.is("story_quiet")) return yield* c.say("chip", "Granny is waiting for me. She is not good at waiting.");
    const tick = appear(c);
    yield 16;
    yield* c.say("tick", lines[c.world.hintsTold % lines.length], { mood: "happy" });
    hide(tick);
  },
});

// ---------------------------------------------------------------- people and triggers in the maps of others

addObjects("world", [
  { type: "story_scene", at: "door:bell_tower", run: "story_outside", hush: 40, silent: true, when: ["awake", "!story_outside"], sets: ["story_outside"] },
  { type: "trigger", x: 88, y: 100, w: 1, h: 9, run: "story_theft", once: "story_theft", if: "awake", needs: ["awake"], sets: ["story_theft"] },
  { type: "trigger", x: 23, y: 80, w: 9, h: 1, run: "story_oak_bird", once: "story_oak_bird", if: ["story_theft", "!voice:bass"] },
  { type: "story_scene", at: "door:oak", run: "story_bass", silent: true, when: ["voice:bass", "!story_bass"], sets: ["story_bass"] },
]);
