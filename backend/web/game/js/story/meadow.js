// The people of Prelude Meadows, and what they want.

import { addTalks } from "./talks.js";
import { addQuests } from "./quests.js";

/** Where a tile of the region is on the map of the world. */
const at = (x, y) => ({ x: 80 + x, y: 96 + y });

/**
 * A villager without a quest. Each stage is [condition, line, line...], and the first one whose
 * condition is true counts, so the latest part of the story goes first. A line is a text or a list
 * of boxes, and each talk says the next one.
 */
function chat(who, ...stages) {
  return function* (c, npc) {
    const [, ...lines] = stages.find(([when]) => c.is(when));
    const line = lines[npc.told++ % lines.length];
    for (const text of [line].flat()) yield* c.say(who, text);
  };
}

/** Whether all of some conditions are true. */
const all = (c, ...names) => names.every((name) => c.is(name));

const CLAPPERS = ["clapper_do", "clapper_mi", "clapper_sol"];

const RUMOURS = [
  ["!ring_open", "Red, red, gold and blue. Toadstools sing for those who do. That is all I know."],
  ["!cricket:2", "The Silver Fall is hollow. My cousin sat behind it for a year. Nice and damp."],
  ["!sprout:world:140,148", "There is a chest on an island, and a sprout that dreams of being a bridge. Bring rain."],
  ["!cricket:3", "A cricket sings in the cliff over the burrow. The stone in front of it is cracked."],
  ["!cricket:1", "Something chirps in the tall grass by the north-west pond. It owes me money."],
  [null, "The geese at the gate dream of being swans. Do not tell them that I told you."],
  [null, "In the west dunes there is a fence. It has a lever. Guess on which side."],
];

addTalks({
  // The square

  *meadow_basso(c) {
    if (c.is("won")) {
      yield* c.say("basso", "Every note is back, and my speech is finally finished. It is one word long.", { mood: "happy" });
      return yield* c.say("basso", "THANKS! There. I practised it all week.", { mood: "happy" });
    }
    if (c.is("turn")) return yield* c.say("basso", "The sun is stuck at supper time. I have had nine suppers. Something must be done!", { mood: "sad" });
    if (c.is("voice:bass")) {
      if (!c.is("basso_paid")) {
        yield* c.say("basso", "Hrrrm! HRRRM! Do you hear that? My voice! It goes all the way down again!", { mood: "happy" });
        yield* c.hop("basso", 2);
        yield* c.say("basso", "In the name of Prelude, and of my throat: thank you, Chip.", { mood: "happy" });
        c.flag("basso_paid");
        yield* c.give("notes:50");
        yield* c.say("basso", "I sent word to the capital. The geese will let you through the north gate now.");
        return yield* c.say("tick", "The hill beside the north road is humming too. Let's have a look!");
      }
      return yield* c.say("basso", "Low notes are the floor that high notes dance on. I say that at every party.", { mood: "happy" });
    }
    if (!c.is("met_basso")) {
      c.flag("met_basso");
      yield* c.say("basso", "Chiptail? You... you are moving! And you make a sound! I had a speech about this.", { mood: "sad" });
      yield* c.say("basso", "A whole village, and not one low note left in it. I can only croak in the middle.", { mood: "sad" });
      yield* c.say("basso", "Follow the {y}north road{/}, then west into {y}Whisperwood{/}. The deep notes went that way.");
      return;
    }
    yield* c.say("basso", "North road, then {y}west{/}. Look for the largest oak you have ever seen.");
  },

  meadow_duck: chat("villager_b",
    ["won", "I danced so long that my feet flattened. Look! Completely flat!"],
    ["turn", "Dusk is nice for one evening. It has been eleven.", "I heard geese marching at night. Big ones. With spears."],
    ["voices:3", "Three Voices! I can do the whole chorus and half of the clapping!"],
    ["voice:drums", "Boom, tock, boom, tock! My knees did that. My knees!"],
    ["voice:bass", "I feel it in my beak! Hum, hum, hum. Oh, I had missed my own beak.", "Do stay for a dance. Well, for a wobble."],
    [null, "... Oh. Somebody said something. I had forgotten how that goes.", "I was at the festival. The last note never ended. Then it was only... quiet."]),

  meadow_dog: chat("villager_d",
    ["won", "Woof! Sorry. I have been waiting for months to say that properly."],
    ["voice:drums", "Now I wag in time! Watch! And... watch! And... watch!"],
    ["voice:bass", "My tail moved this morning. By itself! I nearly bit it."],
    [null, "Zzz... Hm? I would wag my tail for you, but it has nothing to wag to.", "Careful on the north road. The mumbles hop there. Two hits, and they feel better."]),

  meadow_cat: chat("villager_c",
    ["won", "I always knew it would end well. I said so. Quietly."],
    ["turn", "I see well in the dark. What walks on the roads now sees better.", "They say the desert opens soon. Sand in my fur? No, thank you."],
    ["voice:bass", "A little deep for my taste. But I purr again, so I will allow it.", "The bridge to the coast is up. There is a crystal on the far side. How rude."],
    [null, "I am not asleep. I am disappointed, with my eyes shut.", "If you find a cymbal, throw it at things. That is what I would do."]),

  meadow_mouse: chat("villager_a",
    ["voice:bass", "The well hums back when I hum into it! We have started a choir.", "My neighbour has nine children. The bass woke all of them. At four."],
    [null, "I dropped a word into the well. It fell and fell, and it never said splash.", "Something small and golden rolled by the well last week. It sounded like nothing. Odd."]),

  meadow_market: chat("villager_c",
    ["won", "Free apples for heroes! Two for heroes with large tails."],
    ["voice:bass", "Apples! Plums! Everything sings again but the melons. The melons never did.", "The best honey comes from Whisperwood. Ours is on strike, ask the beekeeper."],
    [null, "I used to shout: APPLES! Now I only point at them.", "East of here is a river. The bridge is up, and its crystal is on the wrong bank."]),

  meadow_picker: chat("villager_d",
    ["turn", "Apples need sun. I sing to them now. They are not impressed."],
    ["voice:bass", "When the bass hums, they fall by themselves. I only have to stand below. Ow."],
    [null, "Shh. The hushbees dive at anything that makes a noise. You make a lot of noise.", "They come down in a straight line. Step aside, and then tap them."]),

  meadow_pond: chat("villager_b",
    ["voice:drums", "The ducks swim in formation now. The small one keeps getting solos."],
    ["voice:bass", "I counted the ducks: three. I counted them again: still three. A good day."],
    [null, "Something chirps on that little island. I cannot swim. Yes, I know what I am.", "Captain Brine at the coast has flippers. Imagine that: feet for people without feet."]),

  // The north gate

  meadow_guard_a: chat("guard",
    ["won", "The capital plays all night. The guard has orders to dance. I follow orders."],
    ["turn", "Nobody marches better than a goose. But those things outside the wall march at night."],
    ["voice:bass", "Halt! Who goes... oh, it is you. Go ahead. Orders from a very loud frog.", "Straight on for Cadence. You cannot miss it. It is the one with the towers."],
    [null, ["Halt! The capital is closed. Nobody goes in until somebody hums.", "You hum? A bit thin. Bring us something deeper. Something with a floor in it."],
      "My feet are asleep. My feet are the only ones allowed to."]),

  meadow_guard_b: chat("guard",
    ["voice:bass", "I would like to say that I opened the gate. I only leaned on it.", "Honk. Pardon. It has been weeks. HONK! Ah, that is good."],
    [null, "What he said.", "I have a honk stuck in my throat since the festival."]),

  *meadow_hill_hums(c) {
    yield* c.pan(130, 104, 70);
    yield 40;
    yield* c.panBack(50);
    yield* c.say("tick", "Did you feel that? The stone on that hill is humming! Let's go up.");
  },

  // Granny Viola and her three clappers

  *meadow_viola(c) {
    if (c.is("won")) return yield* c.say("viola", "You rang the whole world, dear. I never had an apprentice who was louder.", { mood: "happy" });
    if (!c.is("viola_paid")) {
      if (all(c, ...CLAPPERS)) {
        yield* c.say("viola", "Do, Mi and Sol! All three of them! Oh, come here, you.", { mood: "happy" });
        yield* c.say("viola", "They belong to the little bells that I ring for a birth, a wedding and a good soup.");
        c.flag("viola_paid");
        yield* c.give("charm_heart");
        yield* c.say("viola", "My mother wore it in every storm. Put it on in the {menu} menu, under your charms.");
        return;
      }
      if (!c.is("clappers_asked")) {
        yield* c.say("viola", "There you are. Do you have the fork? Hold it straight. It rings best when you mean it.", { mood: "happy" });
        yield* c.say("viola", "The deep notes went west, to {y}Whisperwood{/}. That is your road, when you are ready.");
        const answer = yield* c.ask("viola", "But could you find something for an old badger first?", ["What did you lose?", "I must go"]);
        if (answer === 1) return yield* c.say("viola", "Then go, dear, and eat something green.");
        c.flag("clappers_asked");
        yield* c.say("viola", "Three small bell clappers. The night it went quiet, they just... let go, and rolled off.");
        yield* c.say("viola", "One went to the {y}well{/}. One likes {y}hens{/}. And one always wanted to live on a {y}hill{/}.");
        return;
      }
      const left = CLAPPERS.filter((name) => !c.is(name));
      yield* c.say("viola", left.length === 3 ? "By the well, with the hens, and on the hill. They sparkle, if you look." : "I can hear the pocket jingle already!");
      if (left[0] === "clapper_do") return yield* c.say("viola", "The hens by the barn sit on anything round. Do ask them politely.");
      if (left[0] === "clapper_mi") return yield* c.say("viola", "Mi was the proud one. Look beside the old stone on the hill, by the north road.");
      return yield* c.say("viola", "Sol must be near the well in the square. It was always thirsty.");
    }
    if (c.is("turn")) return yield* c.say("viola", "He took the light, but he left the lamps. Fermata was always polite.", { mood: "sad" });
    if (c.is("voices:3")) return yield* c.say("viola", "Half of the Grand Song. I sat on the roof to hear it. Do not tell anybody.", { mood: "happy" });
    if (c.is("voice:bass")) return yield* c.say("viola", "The floor hums under my slippers. You did that, dear.", { mood: "happy" });
    yield* c.say("viola", "West, to Whisperwood. When in doubt, hit in time with the music. It hurts more.");
  },

  *meadow_clapper(c) {
    const count = CLAPPERS.filter((name) => c.is(name)).length;
    c.sound("note5");
    c.player.holdUp("meadow_clapper");
    yield 30;
    yield* c.say(`{y}A small bell clapper{/}\n${["", "It is warm, and it goes ting when nobody looks.", "It says ting to the other one.", "All three of them! Granny Viola will be happy."][count]}`);
    c.player.holdUp(null);
    if (!c.is("clappers_asked") && count === 1) yield* c.say("tick", "That is from one of Granny Viola's bells. She will want it back.");
  },

  // Poppy, who will be a hero

  *meadow_poppy(c) {
    if (c.is("won")) return yield* c.say("poppy", "We did it! Mostly you. But I did the spoon part.", { mood: "happy" });
    if (c.is("poppy_trained")) {
      if (c.is("turn")) return yield* c.say("poppy", "I am not afraid of the dark. The dark is afraid of the spoon.", { mood: "angry" });
      if (c.is("item:letter")) return yield* c.say("poppy", "My cousins {y}Truffle{/} and {y}Button{/} live in Whisperwood. They smell of honey!");
      return yield* c.say("poppy", "I follow you, but secretly. You have not noticed, right?", { mood: "happy" });
    }
    const lesson = c.state.flags.poppy_lesson ?? 0;
    if (!lesson) {
      yield* c.say("poppy", "Stop! Is that a REAL tuning fork? Are you a hero? I am a hero too! Look: spoon.", { mood: "happy" });
      const answer = yield* c.ask("poppy", "Heroes must do my hero school. There are three lessons!", ["Teach me!", "Later"]);
      if (answer === 1) return yield* c.say("poppy", "Heroes always say later. I will wait here. Heroically.", { mood: "sad" });
      c.flag("poppy_lesson", 1);
      return yield* c.say("poppy", "Lesson one: hit a straw villain three times. They are used to it.");
    }
    if (lesson === 1) return yield* c.say("poppy", "Three hits with {attack}! Imagine that the straw stole your lunch.");
    if (lesson === 2) return yield* c.say("poppy", "Stand between them. Hold {attack} until the fork shines, and let go!");
    return yield* c.say("poppy", "Listen to the music, and hit just when it goes tock!");
  },

  /** What Poppy says after each lesson. The straw dummies call it. */
  *meadow_lesson(c) {
    const lesson = c.state.flags.poppy_lesson;
    yield* c.hop("poppy", 1);
    if (lesson === 2) {
      yield* c.say("poppy", "Yes! Lesson two: the SPIN. Stand between them. Hold {attack}, wait, and let go!", { mood: "happy" });
      return;
    }
    if (lesson === 3) {
      yield* c.say("poppy", "Two at once! WOW! I get dizzy when I do that.", { mood: "happy" });
      yield* c.say("poppy", "Lesson three: hit in time. When you hit on the beat, it goes TING and hurts double.");
      return;
    }
    yield* c.say("poppy", "TING! That was it! You are a hero now. It is official, I have a stamp.", { mood: "happy" });
    yield* c.say("poppy", "Heroes deliver things. This letter is for my cousins in {y}Whisperwood{/}. Do not lick it.");
    c.flag("poppy_trained");
    yield* c.give("letter");
    yield* c.give("notes:20");
    yield* c.say("tick", "A letter that sticks to everything. I am sure that it leads somewhere.");
  },

  // Children

  meadow_kid_a: chat("kid_a",
    ["won", "Again! Again! Do it again! But without the scary part."],
    ["voice:bass", ["We made a rhyme! {y}Red, red, gold and blue{/}, the ring will open up for you!", "It is about the toadstools near the wood. They ring when you hit them."], "Push me! Higher! Higher! ... Too high!"],
    [null, ["We had a rhyme for skipping. {y}Red, red, gold and blue{/}... I forgot the tune.", "It was about the ring of toadstools, out by the wood."], "The swing does not swing. It just hangs there and looks at me."]),

  meadow_kid_b: chat("kid_b",
    ["voice:bass", "I found a note in the sand! It was mine, I buried it. I found it anyway!"],
    [null, "I dig for my voice. I think that I lost it here.", "There is money in this sand. I am too tired to have it. You take it."]),

  meadow_fan: chat("kid_b",
    ["won", "I bet everything on the green beetle! Everything is one button."],
    ["voice:bass", "Go, Greenie! He is not racing now. I just like to be ready.", "Fast beetles know when to rest. Slow beetles know it too, but always."],
    [null, "I bet on the slow one. He looks the way I feel."]),

  meadow_farm_kid: chat("kid_b",
    ["scarecrow_done", "The scarecrow winked at me. It did! With the button!"],
    ["voice:bass", "Mum says that I may go to the races if I eat my turnip. I will never see the races."],
    [null, "If nobody hears me, is it still a tantrum?"]),

  meadow_mayor_kid: chat("kid_a",
    ["voice:bass", "Papa's organ goes BRRROOOM again. All the birds left. All of them."],
    [null, "Zzz... I was the triangle in the festival. I had one note. I never got to it."]),

  // Farms

  *meadow_farmer(c) {
    if (c.is("won")) return yield* c.say("villager_e", "Best turnips in years. I think it was the finale. Turnips love a big finish.", { mood: "happy" });
    if (c.is("scarecrow_done")) return yield* c.say("villager_e", c.is("turn") ? "At dusk it almost looks alive. I took its crown away, to be safe." : "Not one crow! It has a new way of standing. Very straight. Almost royal.", { mood: "happy" });
    if (c.is("scarecrow_found")) {
      yield* c.say("villager_e", "My scarecrow! With a... is that a crown? Who did this to you, old friend?");
      yield* c.say("tick", "The muffles made it their king. It had a court, and flowers, and everything.");
      yield* c.say("villager_e", "Hm. Well. It is back to work, Your Majesty.", { mood: "happy" });
      c.find("meadow_pole")?.remove();
      c.world.fx("poof", (100.5) * 16, 125.8 * 16);
      c.flag("scarecrow_done");
      c.world.reveal("meadow_scarecrow");
      for (const crow of c.world.all("meadow_animal")) if (crow.props.gone) crow.leaving = true;
      c.sound("bird");
      yield 50;
      yield* c.give("charm_leaf");
      return yield* c.say("villager_e", "My grandmother's. Grass is generous to those who wear it.");
    }
    if (!c.is("scarecrow_asked")) {
      yield* c.say("villager_e", "Look at that. A pole, and five fat crows. My scarecrow walked off in the night.");
      yield* c.say("villager_e", "I found tracks behind the {y}duck pond{/}. Small round feet, and a lot of them. Muffled ones.");
      const answer = yield* c.ask("villager_e", "I would go myself, but I can hardly keep my eyes open. Could you...?", ["I will find it", "Not now"]);
      if (answer === 0) {
        c.flag("scarecrow_asked");
        yield* c.say("villager_e", "Over the bridge in the pond, and then south-east. Be nice to it. It is shy.");
      }
      return;
    }
    yield* c.say("villager_e", "Over the pond, and south-east into the wild corner. It wears a blue coat. My best one.");
  },

  *meadow_king(c, king) {
    if (c.world.foes.some((foe) => foe.distance(king) < 110)) {
      return yield* c.say("tick", "The muffles do not want us near their king! Calm them first. Go round their fronts.");
    }
    yield* c.say("A scarecrow with a golden crown. It looks down on you, kindly.");
    if (!c.is("scarecrow_asked")) yield* c.say("tick", "Somebody in the fields must be missing this one.");
    const answer = yield* c.ask("tick", "Shall we take it with us?", ["Come along, Your Majesty", "Leave it on its throne"]);
    if (answer === 1) return;
    c.flag("scarecrow_found");
    king.remove();
    c.world.fx("poof", king.x, king.bottom);
    c.sound("lift");
    yield 30;
    yield* c.say("You carry the king over your shoulder. He weighs as much as a hat.");
  },

  meadow_farmer_wife: chat("villager_e",
    ["won", "Sit down and eat. Heroes are always too thin. It is the running."],
    ["scarecrow_done", "He talks to the scarecrow now. At last somebody who listens to him."],
    ["voice:bass", "The butter comes out smooth again! You need a low hum for butter.", "The windmill turns in time, and the miller went dancing. No flour until Thursday."],
    [null, "The milk went quiet. I did not know that milk had a sound until it stopped.", "My husband lost his scarecrow. I told him to look where it is wild, behind the pond."]),

  *meadow_sheep(c, sheep) {
    if (c.is("voice:drums")) return yield* c.say("villager_g", "I sleep so well now! The drums count for me. I only have to be there.", { mood: "happy" });
    const count = c.state.flags.sheep_count ?? 0;
    if (c.is("sheep_paid")) return yield* c.say("villager_g", "Zzz... thirty-one squirrels... thirty-two squirrels...");
    c.flag("sheep_count", count + 1);
    if (count === 0) {
      yield* c.say("villager_g", "To fall asleep I count people who walk by. But nobody walks by any more. So...");
      return yield* c.say("villager_g", "One! You were one. Could you walk by again? You need not jump over anything.");
    }
    if (count < 4) return yield* c.say("villager_g", ["", "Two. The same squirrel, but it counts. I make the rules.", "Three... You have a very countable tail.", "Four... mmh... it works... once more..."][count]);
    yield* c.say("villager_g", "Five... fi... zzz...");
    c.flag("sheep_paid");
    sheep.world.fx("zzz", sheep.x + 5, sheep.top - 14, { rise: 0.15, life: 60 });
    yield 50;
    yield* c.say("Something rolls out of the wool. She had been lying on it all the time.");
    yield* c.give("notes:20");
  },

  *meadow_beekeeper(c) {
    if (c.is("won")) return yield* c.say("villager_f", "The bees do the Grand Song now, in four parts. The queen conducts.", { mood: "happy" });
    if (c.is("bees_hum")) {
      if (!c.is("bees_paid")) {
        yield* c.say("villager_f", "Hear that? All four hives, from the cellar to the attic! They remember!", { mood: "happy" });
        c.flag("bees_paid");
        c.flag("bees_asked");
        yield* c.give("heart_piece");
        return yield* c.say("villager_f", "It was in the comb. I do not ask the bees where they get things.");
      }
      return yield* c.say("villager_f", "Hum along if you like. They are kind to beginners.", { mood: "happy" });
    }
    if (!c.is("bees_asked")) {
      c.flag("bees_asked");
      yield* c.say("villager_f", "My bees forgot their hum. They sit in front of the door and look at their feet.");
      yield* c.say("villager_f", "Each hive has its own note. If somebody gave them the notes, one after the other...");
      return yield* c.say("villager_f", "They always began with the deepest hive, and climbed up. {y}The larger, the deeper!{/}");
    }
    yield* c.say("villager_f", "Four hives. Tap them from the {y}largest{/} to the {y}smallest{/}, with something that rings.");
  },

  *meadow_bees_hum(c) {
    yield 40;
    c.sound("good");
    yield* c.say("tick", "They hum! In tune! Well, nearly. The small ones are a bit sharp.");
    if (!c.is("bees_paid")) yield* c.say("tick", "Let's tell the hedgehog with the hat. The one who is crying into it.");
  },

  *meadow_ring_opens(c) {
    yield 30;
    yield* c.shake(20, 1);
    c.world.reveal("ring_chest");
    c.world.fx("poof", 87.5 * 16, 112.8 * 16);
    yield 30;
    yield* c.say("tick", "Red, red, gold and blue! A chest, out of nowhere! I take back all I said about toadstools.");
  },

  *meadow_tortoise(c) {
    if (!c.is("voice:bass")) {
      if (!c.is("met_tortoise")) {
        c.flag("met_tortoise");
        yield* c.say("villager_h", "Lovely tune, isn't it? I put this record on for the festival.", { mood: "happy" });
        yield* c.say("villager_h", "It has a long, soft part in the middle. Very modern. I am sure it will pick up soon.");
        return yield* c.say("tick", "Should we tell them? ... No. Look at that face. We cannot tell them.");
      }
      return yield* c.say("villager_h", "Shh. I think that the good part is coming.");
    }
    if (!c.is("tortoise_told")) {
      yield* c.say("villager_h", "THERE it is! The bass comes in! What a long introduction!", { mood: "happy" });
      yield* c.say("villager_h", "I have now heard all of it, so you may have the record. It is a slow one.");
      c.flag("tortoise_told");
      yield* c.give("record:village");
      return;
    }
    if (c.is("turn")) return yield* c.say("villager_h", "Is it evening already? How time flies.");
    yield* c.say("villager_h", "What quiet? I did not notice any quiet. Was it on the other side?");
  },

  // Indoors

  meadow_clerk: chat("villager_a",
    ["won", "The mayor wants a statue of you. The mayor wants it to look like the mayor."],
    ["voice:bass", "He practises his speech in the bath now. We all know it. It has a splash in it."],
    [null, "The mayor stands in the square and waits for his voice. I file his silences.", "Form 7: Report of a missing Voice. Please fill it in quietly."]),

  *meadow_fiddle(c) {
    const goods = [
      { item: "life", price: 5, text: "A heart. Fresh. Do not ask whose." },
      { item: "potion_red", price: 40, text: "Red tonic! It tastes of cherries and of second chances." },
      { item: "notes:5", price: 6, stock: 1, flag: "bought_notes", text: "Five notes for six notes. You pay for the wrapping." },
      { item: "drums:5", price: 15, when: "tool:drum", text: "Small drums. Light the end, and then be somewhere else." },
    ];
    if (!c.is("met_fiddle")) {
      c.flag("met_fiddle");
      yield* c.say("fiddle", "Welcome, welcome! Everything must go! It has nowhere to go, but it must!", { mood: "happy" });
      yield* c.say("fiddle", "I sell anything. Last week I sold the Quiet to a tourist. One jar. He was happy with it.");
    }
    const text = c.is("won") ? "For you, everything is half price! The prices are twice as high, but still!"
      : c.is("turn") ? "Lamps, tonics, warm words. Evening is good for business. Bad for everything else."
        : c.is("voice:bass") ? "Hear that floor hum? I sell more when the floor hums."
          : "Slow days. You are the third customer this month, and the first who is awake.";
    const answer = yield* c.ask("fiddle", text, ["What do you have?", "A rumour, for 5 notes", "Goodbye"]);
    if (answer === 0) return yield* c.scene("shop", { title: "Fiddle's odds and ends", who: "fiddle", items: goods });
    if (answer === 2) return;
    if (!c.pay(5)) return yield* c.say("fiddle", "Rumours cost money. I heard that somewhere. That one was free.");
    const open = RUMOURS.filter(([when]) => c.is(when));
    const told = c.state.flags.rumours ?? 0;
    c.flag("rumours", told + 1);
    c.sound("note5");
    yield* c.say("fiddle", open[told % open.length][1]);
  },

  meadow_customer: chat("villager_c",
    ["voice:bass", "I came for a button. I leave with a boat. How does he do it?"],
    [null, "I have been in this queue since the festival. I am the queue.", "Drink a tonic before a guardian, not after. After is too late. Ask my uncle."]),

  meadow_uncle: chat("villager_f",
    ["won", "She wants a real fork now. I bought her a second spoon."],
    ["poppy_trained", "Did you do all three lessons? I failed the second one. I am still dizzy."],
    ["voice:bass", "Poppy ran out the moment the floor hummed. She said that it was her cue."],
    [null, "I found Poppy in a cabbage field, shouting at a snail. She has not changed.", "Her hero school is south of here, by the swings. Do bring the spoon back."]),

  meadow_mother: chat("villager_a",
    ["won", "They all play the same song now! At different speeds. But the same song!"],
    ["voice:bass", "Eight out in the fields, and one in the piano. Please do not play low C."],
    [null, "Shh. All nine asleep at once. I should be happy. I miss the noise.", "They snore in three four time. It is all the music I have left."]),

  *meadow_nomad(c, npc) {
    if (c.is("gate_dune")) return yield* c.say("nomad", "So the fence is open. My feet are glad. My sandwiches are not, they are long gone.");
    if (!c.is("met_nomad")) {
      c.flag("met_nomad");
      yield* c.say("nomad", "Come, sit by the fire. I followed the wind out of the dunes, and the fence shut behind me.");
      return yield* c.say("nomad", "The sand there sings at night. Far below, something repeats every word you say.");
    }
    const lines = [
      "To reach the dunes you must fly over a canyon, or know somebody with a very long string.",
      "Upstairs? Purple things that drift about like a yawn. I sleep down here.",
      c.is("turn") ? "The dusk is not the desert's work. Our nights are honest. They end." : "Is it always this green here? It hurts a little.",
    ];
    yield* c.say("nomad", lines[npc.told++ % lines.length]);
  },
});

addQuests({
  meadow_clappers: {
    name: "Ting", region: "meadow", start: "clappers_asked", done: "viola_paid",
    steps: [
      [null, "Granny Viola lost three bell clappers: by the well, with the hens, and on the hill.", at(12, 37)],
      ["clapper_do", "The hens gave one back. The others are by the well and on the hill.", at(46, 7)],
      [["clapper_do", "clapper_mi"], "Only one is missing. It rolled to the well in the square.", at(31, 36)],
      [["clapper_do", "clapper_sol"], "Only one is missing. It wanted to live on a hill, by the north road.", at(46, 7)],
      [["clapper_mi", "clapper_sol"], "Only one is missing. The hens by the barn sit on anything round.", at(12, 37)],
      [CLAPPERS, "You have all three clappers. Bring them to Granny Viola.", at(29, 41)],
      ["viola_paid", "The small bells of Prelude can ring again."],
    ],
  },
  meadow_hero: {
    name: "Poppy's hero school", region: "meadow", start: "poppy_lesson", done: "poppy_trained",
    steps: [
      [null, "Finish the three lessons with the straw villains, south of the square.", at(35, 50)],
      ["poppy_trained", "You are a hero, with a stamp. The letter is for somebody in Whisperwood."],
    ],
  },
  meadow_scarecrow: {
    name: "The king of straw", region: "meadow", start: "scarecrow_asked", done: "scarecrow_done",
    steps: [
      [null, "The farmer's scarecrow is gone. Tracks lead over the duck pond, to the south-east.", at(62, 58)],
      ["scarecrow_found", "Bring the king of the muffles back to his field.", at(13, 28)],
      ["scarecrow_done", "The scarecrow is back at work, and the crows are not."],
    ],
  },
  meadow_bees: {
    name: "The hum of the bees", region: "meadow", start: "bees_asked", done: "bees_paid",
    steps: [
      [null, "Tap the four hives with the fork, from the largest to the smallest.", at(58, 20)],
      ["bees_hum", "The bees hum again. Tell the beekeeper.", at(57, 15)],
      ["bees_paid", "Four hives, four notes, one happy hedgehog."],
    ],
  },
});
