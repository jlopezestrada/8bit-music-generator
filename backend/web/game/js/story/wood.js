// What the people of Whisperwood say: shy hedgehogs and mice with mushroom hats, and some others.

import { addTalks } from "./talks.js";
import { addQuests } from "./quests.js";

const Y0 = 52; // where the region starts on the map of the world

/** The time of the story, from the latest to the first. */
const TIMES = ["won", "turn", "voices:3", "voice:drums", "voice:bass"];

/**
 * A conversation of somebody who just lives here. lines has a list for each time: its name in
 * TIMES, or "quiet". A time without one uses the one before. Each talk says the next of the list; one
 * of them is a text, or a list of texts.
 */
function chat(who, lines) {
  return function* (c, npc) {
    const from = TIMES.findIndex((time) => c.is(time));
    const time = from < 0 ? "quiet" : TIMES.slice(from).find((one) => lines[one]) ?? "quiet";
    if (npc.toldTime !== time) npc.told = 0;
    npc.toldTime = time;
    const list = lines[time];
    const line = list[npc.told++ % list.length];
    const mood = ["quiet", "turn"].includes(time) ? "calm" : "happy";
    for (const text of [line].flat()) yield* c.say(who, text, { mood });
  };
}

addTalks({
  // On the way

  *wood_welcome(c) {
    yield* c.say("tick", "Whisperwood. Even my ticking sounds rude in here.");
    yield* c.say("tick", "Leave the small mushrooms by the road alone. They are {y}asleep{/}, and they sneeze.");
  },

  *wood_first_sight(c) {
    yield* c.say("tick", "Chip. {y}Look up.{/}", { mood: "surprised" });
    yield* c.pan(27, Y0 + 31, 60);
    c.sound("rumble");
    yield* c.pan(27, Y0 + 14, 130);
    yield* c.shake(24, 1);
    yield* c.say("tick", "That is not a hill. That is a {y}tree{/}.");
    yield* c.say("tick", "The {y}Hollow Oak{/}. Its roots are the bass strings of the whole land.");
    yield* c.say("tick", "And something down there has its paws on them.");
    yield* c.panBack(60);
  },

  *wood_oak_after(c) {
    c.sound("rumble", { volume: 0.4 });
    yield* c.shake(30, 1);
    yield* c.say("The oak hums. The ground hums back.");
    yield* c.say("tick", "Do you feel that in your feet? The {y}bass{/}. I missed it more than I will ever admit.", { mood: "happy" });
    yield* c.say("tick", "Hush Hollow must have felt it too. And the guards of the city!");
  },

  *wood_rain_hint(c) {
    yield* c.say("tick", "A crystal, out on the water. Now who has something round that flies and comes back?");
  },

  *wood_lost_again(c) {
    yield* c.say("tick", "Wait. I know that mushroom. We were {y}just here{/}.");
  },

  *wood_lost_hint(c) {
    yield* c.say("tick", "Chip! They all {y}lean{/} the same way. Let's go where the mushrooms go!");
  },

  // The shore, the fence and the road

  wood_dew: chat("wood_dew", {
    quiet: [
      "Old Reed says fish do not bite when it is quiet. I am checking. He is right.",
      ["A frog went {y}behind{/} the waterfall. It had a hat.", "It walked along the stones under the cliff. I am too small to go. Are you?"],
    ],
    "voice:bass": ["One bit! It was the bass that woke it. Then it looked at me, and we were both shocked.", "The stones under the cliff go all the way to the {y}waterfall{/}. I have counted."],
    "voices:3": ["I caught a boot. It hums. I put it back, it looked happy."],
    turn: ["It is dark all day now. The fish think it is bedtime. So does my mum."],
    won: ["I caught one! I called it Encore and let it go. It came back. That is how it got its name."],
  }),

  *wood_latch(c, npc) {
    if (c.is("gate_west")) return yield* chat("wood_latch", { quiet: ["Open! I have guarded a shut gate for so long. What do I do now? Wave?"], turn: ["Everybody walks faster since it is dark. I tell them where the roots are."], won: ["I wave. I have become very good at it."] })(c, npc);
    yield* chat("wood_latch", {
      quiet: [
        ["The road to {y}Cadence{/}. The gate is bolted from the city's side.", "I guard our side. Of a gate that we cannot open. It is a calm job."],
        "The lever is on the other side. If you ever come from there, be so kind.",
      ],
      "voice:bass": ["Hear that hum? The hinges like it. Now if somebody pulled the lever {y}over there{/}..."],
    })(c, npc);
  },

  wood_nap: chat("wood_nap", {
    quiet: [["When I cannot sleep, I count people jumping over a fence.", "You are number two. It has been a slow night."], "Zzz... two... Oh. Were you leaving? Then it is one again."],
    "voice:bass": ["Boom, boom, boom. Who can sleep with that? It is {y}wonderful{/}."],
    "voices:3": ["I dance now. In my sleep. It saves time."],
    turn: ["Night all day long. I should love it. I do not. It is somebody else's night."],
    won: ["I slept! Then I woke up, and it was {y}morning{/}! What a good idea, morning."],
  }),

  wood_nomad: chat("nomad", {
    quiet: [["Down there is the canyon. Over there are the dunes, and my soup.", "You need a long string, to pull yourself to the {y}post{/}. I fell. It was educational."]],
    won: ["I decided to like frogs. It saves me the jump."],
  }),

  wood_shy: chat("wood_shy", {
    quiet: ["I am not here.", "If you saw me, it was a bush. Bushes are often my size.", "...You may say hello. But to the bush, please."],
    "voice:bass": ["You may see me today. For a minute. ...That was the minute.", "I hummed yesterday! Somebody heard it! It was awful! I might do it again."],
    turn: ["In the dark it is much easier to be nobody. I thought I would like it more."],
    won: ["My name is Hazel. There. Now you know. Please be careful with it."],
  }),

  wood_quill: chat("wood_quill", {
    quiet: [["I bring the mail. There is no mail. So I bring people the news that there is no mail.", "They take it well."], "West of here the path gets lost. They say the {y}mushrooms{/} never do."],
    "voice:bass": ["A letter! From the mire! It is damp and it croaks, but it is a letter!", "They say the harbour in {y}Tidewater{/} is stuck between two waves."],
    "voice:drums": ["A witch with a huge hat lives in the mire. She sent back our birthday card. Corrected."],
    turn: ["I carry a lamp now. Letters should not arrive with bruises."],
    won: ["Sacks and sacks! Everybody writes at once! Mostly they write: listen!"],
  }),

  wood_purl: chat("wood_purl", {
    quiet: ["I knit ear warmers. It is so quiet that my ears get cold.", "Knit one, purl... was it purl? I used to do it to the {y}beat{/}. Now it is all knots."],
    "voice:bass": ["Knit, purl, knit, purl! The bass does the purls!", "I made ear warmers for the {y}Hollow Oak{/}. I cannot find its ears."],
    "voices:3": ["This scarf has the bass, the drums and the harmony in it. Please wear it {y}loudly{/}."],
    turn: ["I am knitting a sun. It is only wool, but one has to start somewhere."],
    won: ["The wool sun hangs in the tea house. Nobody needs it now. It still has to stay, they say."],
  }),

  wood_umber: chat("wood_umber", {
    quiet: ["Tea? It has been brewing since the festival. You will need a knife.", "My guests came for one cup, and have been asleep ever since. Best evening I ever had."],
    "voice:bass": ["The cups dance on the table! Hold yours. It is a runner.", "In {y}Cadence{/} they pay you for tea. With notes! Here they pay with stories. I prefer it."],
    turn: ["Tea is free while it is dark. It was free before, but now I say it."],
    won: ["Somebody asked for a second cup. After forty years! I had to sit down."],
  }),

  wood_lichen: chat("wood_lichen", {
    quiet: [["(whispers) I help {y}Thistle{/}. She talks. I label.", "She is up north, by the sleeping choir. She has been there for days."], "(whispers) The chart on the wall says that they lean towards {y}what they love{/}. Even in fog."],
    "voice:bass": ["(a little louder) The samples are swaying. I have labelled them: swaying."],
    "voices:3": ["(quite loud) SORRY. I did not know that I HAD this voice."],
    won: ["I gave a speech. To mushrooms. They stood."],
  }),

  *wood_nana(c, npc) {
    if (c.state.life < c.state.maxLife) {
      yield* c.say("wood_nana", "You look like a sock after a storm. Sit. {y}Soup.{/}", { mood: "happy" });
      c.sound("heart");
      c.player.heal(99);
      yield* c.say("It is mushroom soup. In this village it is wiser not to ask who.");
      return;
    }
    yield* chat("wood_nana", {
      quiet: ["My husband sits by the bell and sleeps. For sixty years I have told people that he is {y}thinking{/}.", "Come back when something hurts. I have soup."],
      "voice:bass": ["He is awake! He talks the whole day now. I had forgotten that part."],
      turn: ["I put a lamp in the window. Somebody always comes home late."],
      won: ["We danced. He stepped on my feet. All as it should be."],
    })(c, npc);
  },

  *wood_guest(c) {
    if (c.is("voice:bass")) yield* c.say("villager_c", "I had a dream that I was a teapot. Then I woke up, and it was {y}my turn to pour{/}.", { mood: "happy" });
    else yield* c.say("villager_c", "Zzz... two lumps... zzz...");
  },

  // The elder

  *wood_morel(c, npc) {
    if (!c.is("wood_met_morel")) {
      yield* c.say("wood_morel", "The last festival? I was there. The Maestro raised his baton, and the last note...");
      yield* c.emote(npc, "ellipsis", 60);
      yield* c.say("wood_morel", "...Hm? Did it {y}end{/} yet, that note? I can still hear it. Very high. It never came down.");
      yield* c.say("wood_morel", "The bass went first. Our oak used to hum all night. Now it only creaks.");
      yield* c.say("wood_morel", "If you want to ask it why: west, through the {y}Murmur{/}. Watch the mushrooms, child.");
      c.flag("wood_met_morel");
      return;
    }
    yield* chat("wood_morel", {
      quiet: ["The oak is west, through the {y}Murmur{/}. If you get lost: where do the mushrooms {y}lean{/}?", "Zzz... encore... zzz..."],
      "voice:bass": [
        "My feet are warm! That is the {y}bass{/}! I have not been this awake since I was ninety.",
        ["He had a child with him at the festival, that Maestro. Small and white, like first snow.", "He held her hand very tightly. I thought: how nice. Now I think: how {y}tightly{/}."],
      ],
      turn: ["So he took the light as well. Tired people turn off lamps. It does not make them sleep.", "Do not be angry with him. Be {y}louder{/} than him. That is different."],
      won: ["It ended, and then it began again. I should have known. All the good ones do.", "I stayed awake for the whole thing. Nearly."],
    })(c, npc);
  },

  // Lost in the mist

  *wood_button(c) {
    if (!c.is("wood_met_button")) {
      yield* c.say("wood_button", "You! You are big! Well. {y}Medium.{/}", { mood: "calm" });
      yield* c.say("wood_button", "My sister {y}Truffle{/} went into the Murmur, to see where the mist lives. She is not back.");
      yield* c.say("wood_button", "I would go myself, but then we would both be gone, and who would worry?");
      yield* c.say("wood_button", "She {y}hums{/} when she is scared. Do not follow the mushrooms. Follow the notes!");
      c.flag("wood_met_button");
      return;
    }
    yield* c.say("wood_button", "The Murmur is {y}west{/} of the bell. Where notes float out of the mist, go in there!");
    yield* c.say("wood_button", "I have counted to a hundred nine times. Or to nine a hundred times. I lost count.");
  },

  *wood_truffle_lost(c, npc) {
    if (!c.is("wood_seen_truffle")) {
      yield* c.say("wood_truffle", "Hello. I am {y}not lost{/}. I know exactly where I am. I am here.");
      yield* c.say("wood_truffle", "I only do not know where everything else is.");
      yield* c.say("wood_truffle", "This is where the mist lives. It is very polite. But it does not know any games.");
      c.flag("wood_seen_truffle");
    }
    const answer = yield* c.ask("wood_truffle", "Will you walk me home? I will hold your tail.", ["Hold on tight", "In a moment"]);
    if (answer !== 0) return yield* c.say("wood_truffle", "All right. I will be here. Obviously.");
    yield* c.hop(npc, 2);
    c.flag("wood_met_button");
    c.flag("wood_truffle");
    yield* c.travel("world", "door:wood_cousins");
    c.face("wood_button", "right");
    c.face("wood_truffle", "left");
    yield 20;
    yield* c.emote("wood_button", "exclaim");
    yield* c.hop("wood_button", 3);
    yield* c.say("wood_button", "TRUFFLE! I counted to a thousand! I do not even {y}know{/} all those numbers!", { mood: "happy" });
    yield* c.say("wood_truffle", "I found a pool. And a cricket. And a squirrel with a very long tail.", { mood: "happy" });
    yield* c.say("wood_button", "Here, squirrel. It is our best thing. It has the whole forest on it, and it goes round.", { mood: "happy" });
    yield* c.give("record:whisperwood");
  },

  *wood_cousins(c, npc) {
    const { who } = npc;
    if (c.is("item:letter") && !c.is("wood_honey")) {
      yield* c.say("wood_truffle", "Is that a letter? From cousin {y}Poppy{/}? Read it! Read it with a voice!", { mood: "happy" });
      yield* c.say("Dear cousins. I am a hero now. So far I have saved a hat. Come and visit.");
      yield* c.say("Bring honey. Love, Poppy. PS: The honey is important.");
      c.take("letter");
      yield* c.say("wood_button", "We have one jar! But the way is long, and we are short. You take it!", { mood: "happy" });
      yield* c.give("honey");
      c.flag("wood_honey");
      yield* c.say("wood_truffle", "Do not eat it. Somebody in the {y}mire{/} is mad about honey. Mushrooms for honey, they say!");
      return;
    }
    yield* chat(who, who === "wood_button" ? {
      quiet: ["She is not allowed to go into the mist any more. Without me.", "We are cousins of {y}Poppy{/} in Prelude. On the umbrella side of the family."],
      "voice:bass": ["The floor tickles! Is that the bass? Tell it to go on!"],
      turn: ["Truffle is not scared of the dark. I hold her hand anyway. For her."],
      won: ["When I am big, I will be medium. Like you!"],
    } : {
      quiet: ["The pool is still there, if you want to be alone. Go where it {y}hums{/}: south, north, south.", "The cricket in there sings flat. Do not tell it."],
      "voice:bass": ["I taught the mist a game. It is hide and seek. It is very good at it."],
      turn: ["The mist came to visit. It does not like the dark either."],
      won: ["Button hums now too. When he is {y}not{/} scared. It is much better."],
    })(c, npc);
  },

  // The choir of mushrooms

  *wood_thistle(c, npc) {
    if (c.is("wood_choir")) {
      return yield* chat("wood_thistle", {
        quiet: [["They sing all day now. The small one is always a bit sharp. I would not change it.", "You know, mushrooms lean towards what they love. In the {y}Murmur{/} they lean to the oak."]],
        "voice:bass": ["Do you hear the big blue one? It has waited for the bass, to have somebody to talk to."],
        turn: ["Mushrooms do not mind the dark. They hum to the flowers now, so that those hold on."],
        won: ["I have found a new kind! It grows only where people laugh. I named it after your tail."],
      })(c, npc);
    }
    if (!c.is("wood_met_thistle")) {
      yield* c.say("wood_thistle", "Shh! They are... Oh, what does it matter. They do not wake up anyway.");
      yield* c.say("wood_thistle", "I am {y}Thistle{/}. I study mushrooms. These five sang every evening, until the Quiet came.");
      yield* c.say("wood_thistle", "They start to mumble when I hum. But I need somebody to {y}tap{/} them, in the right order.");
      c.flag("wood_met_thistle");
    }
    const answer = yield* c.ask("wood_thistle", "Shall we try to wake them?", ["Let's sing", "Not now"]);
    if (answer !== 0) return yield* c.say("wood_thistle", "They are patient. They are mushrooms.");
    yield* c.say("wood_thistle", "{y}Listen first{/}. Then tap the same ones with {attack}, in the same order.");
    c.find("wood_choir")?.start();
  },

  *wood_choir_done(c, choir) {
    yield 40;
    for (const singer of choir.singers) {
      singer.sing();
      yield 9;
    }
    yield 20;
    for (const singer of choir.singers) singer.sing(0.6);
    c.world.flash(8);
    yield 40;
    const npc = c.find("wood_thistle");
    if (npc) yield* c.hop(npc, 2);
    yield* c.say("wood_thistle", "They are awake! All {y}five{/}! Even the little one, and nobody ever wakes the little one!", { mood: "happy" });
    yield* c.say("wood_thistle", "This grew below the big one. I think it is a thank you. Do not ask me how it got there.", { mood: "happy" });
    yield* c.give("heart_piece");
  },

  // The rhythm of the axe

  *wood_chopin(c, npc) {
    const chop = c.find("wood_chop");
    if (c.is("wood_timber")) {
      return yield* chat("wood_chopin", {
        quiet: ["Tock! Tock! Tock! Sorry, I cannot talk. I might lose it again.", "The tree is a {y}bridge{/} now. I planned that. Write down that I planned that."],
        "voice:bass": ["Boom, tock! Boom, tock! We are a {y}duet{/} now, the oak and me!"],
        turn: ["I chop for the lamps in the village. In the dark a warm window is worth a song."],
        won: ["I planted a tree where the old one stood. It is this big. I sing it the bass part."],
      })(c, npc);
    }
    if (!c.is("wood_met_chopin")) {
      yield* c.say("wood_chopin", "One, and... no. Two, and... {y}no{/}.", { mood: "sad" });
      yield* c.say("wood_chopin", "I am {y}Chopin{/}. I chop. In time! But since it is quiet, I have lost the beat.");
      yield* c.say("wood_chopin", "My grandpa said: any fool can hit a log. The art is to hit it {y}again{/}.");
      c.flag("wood_met_chopin");
    }
    const answer = yield* c.ask("wood_chopin", "Would you split some logs, nice and even? Then I could hear it.", ["Give me a log", "Later"]);
    if (answer !== 0) return yield* c.say("wood_chopin", "The logs will not run away. I checked.");
    yield* c.say("wood_chopin", `Hit when the two dots {y}meet{/}. ${chop?.need === 8 || !chop ? "Eight" : chop.need === 6 ? "Six" : "Four"} in a row. My ears are ready.`);
    chop?.start();
  },

  *wood_chop_done(c) {
    const { world } = c;
    yield 20;
    yield* c.hop("wood_chopin", 3);
    yield* c.say("wood_chopin", "Tock! Tock! Tock! {y}There it is!{/} That is MY rhythm! I would know it anywhere!", { mood: "happy" });
    yield* c.say("wood_chopin", "Stand back, little one. That old tree on the shore has been waiting for this.", { mood: "happy" });
    yield* c.pan(53, Y0 + 11, 60);
    for (let i = 0; i < 3; i++) {
      c.sound("break");
      yield* c.shake(6, 1);
      yield 24;
    }
    yield* c.say("wood_chopin", "TIIIIM-{y}BER!{/}", { mood: "happy" });
    world.removeProp("wood_timber");
    const falling = c.spawn("wood_timber", 55, Y0 + 12, { h: 16 });
    c.sound("rumble");
    yield 100;
    c.flag("wood_timber");
    falling.remove();
    c.spawn("decor", 54, Y0 + 12, { sprite: "wood_timber_down", solid: false, layer: "floor", dy: 2 });
    yield 50;
    yield* c.say("wood_chopin", "Hm. On the lake. Well! Now the {y}island{/} has a bridge. I meant to do that.", { mood: "happy" });
    yield* c.panBack(50);
    yield* c.say("wood_chopin", "There is a chest over there. Grandpa put it where nobody can reach it. Hello, nobody!", { mood: "happy" });
  },

  // The hunter of sounds

  *wood_hark(c, npc) {
    if (c.is("wood_jars")) {
      return yield* chat("wood_hark", {
        quiet: ["I hunt with my ears only now. You sit, you wait, and you let it {y}go{/}. It is much harder."],
        "voice:bass": ["Best sound today: the oak, clearing its throat. You had to be there. We were."],
        turn: [["In the dark you hear better. I heard him yesterday, far away. The Maestro.", "He {y}hums{/}, when he thinks that nobody is near."]],
        won: ["I opened all my jars. What a noise! What a morning!"],
      })(c, npc);
    }
    const found = [1, 2, 3].filter((n) => c.is(`wood_jar_${n}`)).length;
    if (!c.is("wood_met_hark")) {
      yield* c.say("wood_hark", "Shh. I am hunting. Not animals. {y}Sounds.{/} I keep them in jars.");
      yield* c.say("wood_hark", "Then the Quiet came. The jars jumped off the shelf, and {y}three{/} of them rolled away.");
      yield* c.say("wood_hark", "One to the {y}fallen trees{/} in the south, one to the {y}lumberjack{/}, one down to the {y}webs{/}.");
      yield* c.say("wood_hark", "If you find them, open them. A sound should not be shut in for so long. I know that now.");
      c.flag("wood_met_hark");
      if (!found) return;
    }
    if (found < 3) {
      yield* c.say("wood_hark", found === 0 ? "Fallen trees, lumberjack, webs. They glitter, if you look for a moment." : found === 1 ? "I heard one of them go! Two are still out there." : "One more! I hear it. It is very close, and very {y}lonely{/}.");
      return;
    }
    yield* c.say("wood_hark", "So you opened the third one too. I caught that by mistake, on the night of the festival.");
    yield* c.say("wood_hark", "It is not an evil sound, you know. It sounds like somebody who does not want to {y}let go{/}.");
    yield* c.say("wood_hark", "Take this. It was for new jars. I will not need new jars.", { mood: "happy" });
    yield* c.give("notes:50");
    c.flag("wood_jars");
  },

  *wood_jar(c, jar) {
    const { n } = jar.props;
    yield* c.say("The lid turns. Something has been waiting in there.");
    if (n === 1) {
      c.sound("laugh");
      yield 30;
      yield* c.say("A child laughs, and somebody falls into a pond. Then both of them laugh.");
    } else if (n === 2) {
      c.sound("cut");
      yield 16;
      c.sound("sleep");
      yield 40;
      yield* c.say("Rain on a tin roof, and somebody who snores {y}in time{/} with it.");
    } else {
      c.sound("chime");
      yield* c.shake(40, 1);
      yield* c.say("One long, high note. It does not end. It is the {y}last note of the festival{/}.");
      yield* c.say("tick", "Close it. Chip, please, close it.", { mood: "sad" });
    }
    c.world.burst(jar.x, jar.y - 8, { count: 14, colours: "pq7B", up: 1.4, life: 50 });
    const found = [1, 2, 3].filter((one) => c.is(`wood_jar_${one}`)).length;
    c.world.showBanner(`${found} / 3`);
    if (found === 3 && c.is("wood_met_hark")) yield* c.say("tick", "That was the last jar. {y}Hark{/} will want to hear about this. Or not.");
  },

  // The owl of stone

  *wood_owl(c, npc) {
    if (c.is("wood_owl")) {
      const lines = { quiet: ["HOO. I have no more eyes to give away. I need the other one."], turn: ["HOO. It is dark. I am made for this, and still I do not care for it."], won: ["HOO. I knew the ending. I did not want to spoil it."] };
      return yield* chat("wood_owl", lines)(c, npc);
    }
    npc.pose("talk");
    if (!c.is("wood_met_owl")) {
      yield* c.say("wood_owl", "HOO. A visitor. The last one was a snail. We had nothing to say to each other.");
      yield* c.say("wood_owl", "Answer {y}three riddles{/}, and I give you an eye. Do not worry. It is a spare one.");
      c.flag("wood_met_owl");
    }
    npc.pose(null);
    if ((yield* c.ask("wood_owl", "Shall we begin?", ["Ask me", "HOO?"])) !== 0) return yield* c.say("wood_owl", "HOO. Exactly.");
    const riddles = [
      ["I have a neck, but no head. I have four strings, and nobody ever ties them.", ["A goose", "A fiddle", "A shoe"], 1],
      ["The more there is of me, the less you hear. Say my name, and I am gone.", ["Silence", "Honey", "Snow"], 0],
      ["I come to my end, and there I begin. The sadder I end, the more you ask for me again.", ["A wall", "A Monday", "A song"], 2],
    ];
    for (const [i, [text, answers, right]] of riddles.entries()) {
      npc.pose("talk");
      const answer = yield* c.ask("wood_owl", text, answers);
      npc.pose(null);
      if (answer !== right) {
        c.sound("miss");
        yield* c.say("wood_owl", "HOO. No. Go away and think. I have time. I am a stone.");
        return;
      }
      c.sound("good");
      yield* c.say("wood_owl", ["HOO. Yes. That was the easy one.", "HOO. Yes. There is a lot of it about.", "HOO. {y}Yes.{/} Remember that one. You will need it more than the eye."][i], { mood: "happy" });
    }
    yield* c.give("charm_eye");
    c.flag("wood_owl");
  },

  // The shop

  *wood_shop(c) {
    if (!c.is("voice:bass")) yield* c.say("wood_chanterelle", c.is("wood_met_shop") ? "Oh! A customer. Again! Let me find my {y}awake{/} face." : "Hm? A customer? I have been asleep on my feet since the festival. Come in, come in.");
    c.flag("wood_met_shop");
    yield* c.scene("shop", {
      who: "wood_chanterelle", title: "Chanterelle's",
      items: [
        { item: "potion_red", price: 40, stock: 3, flag: "wood_shop_tonic", text: "Red, and it tastes red. I make it from things that did not run away." },
        { item: "notes:5", price: 3, stock: 1, flag: "wood_shop_deal", text: "Five notes, for three notes. I am good with mushrooms, dear, not with numbers." },
        { item: "drums:10", price: 25, when: "tool:drum", text: "Small drums. Please test them outside. Far outside." },
        { item: "potion_red", price: 30, stock: 2, flag: "wood_shop_tonic2", when: "voice:bass", text: "A new batch! The bass shakes it for me. So it is cheaper." },
      ],
      lines: {
        hello: "Everything here grew by itself. I only put prices on it.",
        poor: "Ah, dear. That is more than your pockets say.",
        thanks: ["Keep it out of the sun. Keep yourself in it.", "A fine choice. It chose you, too.", "Thank you, dear! Mind the step. It is a mushroom."],
        bye: "Walk softly!",
      },
    });
  },
});

addQuests({
  wood_truffle: {
    name: "Lost in the mist", region: "wood", start: "wood_met_button", done: "wood_truffle", at: { x: 45, y: Y0 + 33 },
    steps: [
      ["wood_met_button", "Truffle is lost in the Murmur, west of the village. She hums: follow the notes!"],
      ["wood_seen_truffle", "Truffle sits at the quiet pool, and would like to go home."],
      ["wood_truffle", "Truffle and Button are together again, in Hush Hollow."],
    ],
  },
  wood_choir: {
    name: "The five sleepers", region: "wood", start: "wood_met_thistle", done: "wood_choir", at: { x: 73, y: Y0 + 18 },
    steps: [
      ["wood_met_thistle", "Wake the mushroom choir for Thistle: listen to the tune, and tap it in the same order."],
      ["wood_choir", "All five are awake, even the little one."],
    ],
  },
  wood_chopin: {
    name: "The rhythm of the axe", region: "wood", start: "wood_met_chopin", done: "wood_timber", at: { x: 62, y: Y0 + 10 },
    steps: [
      ["wood_met_chopin", "Chopin has lost the beat. Split logs on his stump: hit when the two dots meet."],
      ["wood_timber", "Chopin chops again. His tree lies over Mirror Mere, and the island can be reached."],
    ],
  },
  wood_jars: {
    name: "Three jars of sound", region: "wood", start: "wood_met_hark", done: "wood_jars", at: { x: 16, y: Y0 + 37 },
    steps: [
      ["wood_met_hark", "Open Hark's three jars: at the fallen trees, at the lumberjack's, and near the webs."],
      [["wood_jar_1", "wood_jar_2", "wood_jar_3"], "All the jars are open. Hark waits in his camp, west of the avenue."],
      ["wood_jars", "Hark lets the sounds go now."],
    ],
  },
  wood_owl: {
    name: "The spare eye", region: "wood", start: "wood_met_owl", done: "wood_owl", at: { x: 8, y: Y0 + 5 },
    steps: [
      ["wood_met_owl", "The stone owl on its rock gives an eye to whoever answers three riddles."],
      ["wood_owl", "The owl keeps its other eye."],
    ],
  },
});
