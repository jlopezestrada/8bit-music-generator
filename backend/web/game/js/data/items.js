// Everything that the player can receive. What each kind does is in world/progress.js.

/**
 * name and text are shown when it is received and in the menu. icon is a sprite.
 * kind says what it does: tool, gear, key, voice, melody, charm... The kind "thing" only
 * goes into the bag, for quests and trades.
 */
export const ITEMS = {
  notes: { kind: "notes", name: "Notes", text: "Money that rings.", icon: "pickup_note5" },
  drums: { kind: "drums", name: "Small drums", text: "For the Boom Drum.", icon: "pickup_drum" },
  life: { kind: "life", name: "Heart", text: "It fills a heart.", icon: "pickup_heart" },

  fork: { kind: "fork", level: 1, name: "Tuning Fork", text: "It rings when everything else is quiet. Press {attack} to swing it.", icon: "icon_fork" },
  fork2: { kind: "fork", level: 2, name: "Silver Fork", text: "A purer tone, and a harder hit.", icon: "icon_fork2" },
  fork3: { kind: "fork", level: 3, name: "Golden Fork", text: "The first tuning fork ever made. Nothing is out of tune near it.", icon: "icon_fork3" },

  cymbal: { kind: "tool", name: "Cymbal", text: "It flies out and comes back. Press {tool} to throw it at far switches and things.", icon: "icon_cymbal" },
  drum: { kind: "tool", name: "Boom Drum", text: "It beats three times and then... boom! It opens cracked walls and rocks.", icon: "icon_drum" },
  lamp: { kind: "tool", name: "Glow Lamp", text: "It lights the dark while you carry it. Press {tool} to throw a spark.", icon: "icon_lamp" },
  hook: { kind: "tool", name: "Harp Hook", text: "A string that pulls you to posts and chests, over any hole.", icon: "icon_hook" },
  chime: { kind: "tool", name: "Frost Chime", text: "Its cold ring freezes enemies, water and even lava for a while.", icon: "icon_chime" },
  mirror: { kind: "tool", name: "Echo Mirror", text: "It leaves an echo of you. Use it again to change places.", icon: "icon_mirror" },
  horn: { kind: "tool", name: "Sun Horn", text: "A blast of sunlight. It melts what the Quiet has frozen.", icon: "icon_horn" },

  flippers: { kind: "gear", name: "Otter Flippers", text: "Now you can swim in deep water.", icon: "icon_flippers" },
  gloves: { kind: "gear", name: "Sforzando Gloves", text: "Now you can lift heavy rocks.", icon: "icon_gloves" },
  scarf1: { kind: "scarf", level: 1, name: "Wool Scarf", text: "Thick and warm. Hits hurt less.", icon: "icon_scarf1" },
  scarf2: { kind: "scarf", level: 2, name: "Scarf of Embers", text: "It never burns, and hits hurt much less.", icon: "icon_scarf2" },

  key: { kind: "key", name: "Small key", text: "It opens one locked door of this place.", icon: "icon_key" },
  bosskey: { kind: "bosskey", name: "Clef key", text: "It opens the door of the guardian.", icon: "icon_bosskey" },
  map: { kind: "map", name: "Map", text: "It shows the rooms of this place.", icon: "icon_map" },
  compass: { kind: "compass", name: "Compass", text: "It shows chests and the guardian on the map.", icon: "icon_compass" },

  heart_piece: { kind: "piece", name: "Heart piece", text: "Four of them make a new heart.", icon: "icon_heart_piece" },
  heart_full: { kind: "heart", name: "Heart", text: "You have one more heart!", icon: "icon_heart_full" },
  charm_slot: { kind: "slot", name: "Charm thread", text: "You can wear one more charm.", icon: "icon_gem" },
  drum_bag: { kind: "bag", name: "Bigger drum bag", text: "You can carry 10 more small drums.", icon: "icon_note_bag" },
  record: { kind: "record", name: "Record", text: "A new song for the jukebox.", icon: "icon_record" },

  voice_bass: { kind: "voice", voice: "bass", name: "Voice of the Bass", text: "Deep and slow. The ground hums again.", icon: "voice_bass" },
  voice_drums: { kind: "voice", voice: "drums", name: "Voice of the Drums", text: "The heart of every song beats again.", icon: "voice_drums" },
  voice_harmony: { kind: "voice", voice: "harmony", name: "Voice of the Harmony", text: "No melody has to be alone any more.", icon: "voice_harmony" },
  voice_pads: { kind: "voice", voice: "pads", name: "Voice of the Choir", text: "The air itself sings again.", icon: "voice_pads" },
  voice_echo: { kind: "voice", voice: "echo", name: "Voice of the Echo", text: "What you give comes back to you.", icon: "voice_echo" },
  voice_lead: { kind: "voice", voice: "lead", name: "Voice of the Lead", text: "The melody has found its true voice.", icon: "voice_lead" },

  melody_home: { kind: "melody", melody: "home", name: "Homecoming", text: "It takes you to any bell that you have rung.", icon: "icon_page" },
  melody_rain: { kind: "melody", melody: "rain", name: "Rain Song", text: "The sky listens to it. Sprouts love it, fires do not.", icon: "icon_page" },
  melody_dusk: { kind: "melody", melody: "dusk", name: "Dusk and Dawn", text: "It turns day into night, and night into day.", icon: "icon_page" },
  melody_sleep: { kind: "melody", melody: "sleep", name: "Lullaby", text: "Whoever hears it falls asleep.", icon: "icon_page" },

  potion_red: { kind: "thing", name: "Red tonic", text: "It fills 5 hearts. It is used by itself when you have none left.", icon: "icon_potion_red" },
  letter: { kind: "thing", name: "Letter", text: "It is for somebody else.", icon: "icon_letter" },
  cricket: { kind: "thing", name: "Cricket", text: "One of the lost singers of the cricket choir.", icon: "icon_cricket" },
  page: { kind: "thing", name: "Torn page", text: "A page of the Grand Song. Someone tore it out with care.", icon: "icon_page" },
  coal: { kind: "thing", name: "Sun coal", text: "Warm, and it hums.", icon: "icon_coal" },
  fish: { kind: "thing", name: "Fish", text: "It looks at you as if you owed it money.", icon: "icon_fish" },
  honey: { kind: "thing", name: "Honey", text: "Sweet, and a little bit sticky.", icon: "icon_honey" },
  shell: { kind: "thing", name: "Singing shell", text: "Hold it to your ear and it holds a note.", icon: "icon_shell" },
  sprocket: { kind: "thing", name: "Sprocket", text: "It has lost its machine.", icon: "icon_sprocket" },
  mushroom: { kind: "thing", name: "Hum cap", text: "A mushroom that hums when nobody looks.", icon: "icon_mushroom" },
  pearl: { kind: "thing", name: "Moon pearl", text: "It glows a little.", icon: "icon_pearl" },
  feather: { kind: "thing", name: "Black feather", text: "Someone was in a hurry.", icon: "icon_feather" },
  ticket: { kind: "thing", name: "Opera ticket", text: "Row 1, seat 1. The show never started.", icon: "icon_ticket" },
};

/** Small powers. The effects are where they act, for example in entity/player.js. */
export const CHARMS = {
  heart: { name: "Steady Heart", text: "With one heart or less, life comes back slowly.", icon: "charm_a" },
  note: { name: "Perfect Pitch", text: "It is easier to hit in time with the music.", icon: "charm_b" },
  sword: { name: "Long Tine", text: "The fork reaches further.", icon: "charm_c" },
  shield: { name: "Felt Cloak", text: "After a hit you are safe for longer.", icon: "charm_d" },
  boot: { name: "Allegro Boots", text: "You walk faster.", icon: "charm_e" },
  eye: { name: "Owl Eye", text: "Weak walls shine a little, and crickets sing louder.", icon: "charm_f" },
  coin: { name: "Busker's Cap", text: "You find more notes.", icon: "charm_g" },
  star: { name: "Opening Act", text: "With all your hearts full, the fork throws its tone.", icon: "charm_h" },
  moon: { name: "Nocturne", text: "You see further in the dark, and hit harder at night.", icon: "charm_i" },
  sun: { name: "Encore", text: "Once in each place, you stand up again after losing.", icon: "charm_j" },
  flame: { name: "Con Fuoco", text: "The spin leaves fire behind it.", icon: "charm_k" },
  drop: { name: "Wet Reed", text: "You swim and wade fast.", icon: "charm_l" },
  leaf: { name: "Green Thumb", text: "Grass and bushes hide more hearts.", icon: "charm_m" },
  bolt: { name: "Crescendo", text: "Each hit in time makes the next one stronger.", icon: "charm_n" },
  skull: { name: "Double Forte", text: "You hit twice as hard. So does everybody else.", icon: "charm_o" },
  spiral: { name: "Magnet", text: "Notes and hearts come to you.", icon: "charm_p" },
};
for (const [id, charm] of Object.entries(CHARMS)) ITEMS[`charm_${id}`] = { kind: "charm", charm: id, ...charm };
