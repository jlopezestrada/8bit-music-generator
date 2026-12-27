# Chiptail and the Great Quiet: game design

A top-down action adventure in the browser. A land has lost its music, and the player wins back its instruments one at a time. Each instrument is a real track of the songs that `backend/app` composes, so the soundtrack of the whole game grows as the player advances.

## Pillars

1. **The music is the reward.** The world starts with one thin melody. Each dungeon gives back an instrument, and every song in the game gains it for good: bass, drums, harmony, pads, echo and at last the full lead.
2. **The world dances.** Everything has a beat. Slimes hop on it, flowers nod to it, bosses attack on it. A hit on the beat is stronger ("In time!"), but nothing ever requires it.
3. **Warm and funny, with a sad heart.** The people are animals. Enemies are not killed: the Quiet leaves them, and they turn back into small happy critters that run away.
4. **Always something to find.** Each screen has a reason to look at it: a secret, a joke, a cricket that sings, a shortcut.

## The story

**Arpeggia** is a land where music keeps things alive: rivers run on bass, seeds sprout to drums. Every night the tower of the **Everchime**, in the capital, plays the Grand Song with six **Voices**, the spirits of the instruments.

**Maestro Fermata**, a tall crane, conducts it. Years ago he found **Aria**, a tiny wren born from the first note of the Grand Song, and raised her as his daughter. He has read the last page of the score: when the Grand Song reaches its final bar, Aria, who is made of it, ends too. On the night of the festival he raises his baton at the last bar and does not let it fall. The note is held for ever, and everything holds still with it. That is **the Great Quiet**. He locks the six Voices away in far places, each one guarded by a creature that the Quiet has taken.

**Chiptail** is a young red squirrel with a big tail, the apprentice of the bell keeper in the village of Prelude. Chiptail (called "Chip" by friends) sleeps through the festival inside the old bell, so the Quiet passes over them. They are the only one who can still hum. Always use "they" for Chip.

**Tick**, a bossy little metronome beetle who lives in Chip's scarf, still keeps time. Tick explains things, gives hints and complains.

The story has three acts:

- **Act 1, Whisper.** Prologue at the festival. The Quiet falls. Granny Viola gives Chip her old **Tuning Fork**, the one thing that still rings. Chip frees the Voices of the bass (Hollow Oak), the drums (Tide Organ) and the harmony (Clockwork Mill). The thief **Syncope**, a magpie, steals things from Chip and turns up at the wrong moments.
- **Turn.** With three Voices back, the capital holds a party. Fermata comes to it himself. He is not cruel, he is polite and tired. He asks Chip to stop. Then he takes the light from the sky: it is always dusk, and stronger enemies walk the roads. Aria, who has slipped out of the Opera, tells Chip to go on, but does not say what it will cost.
- **Act 2, Crescendo.** Three Voices more, with a freer order: pads (Frost Cathedral), echo (Tomb of Echoes) and the lead (Ember Forge). Syncope changes sides. Chip finds the torn pages of the score and learns what the last bar means.
- **Act 3, The last bar.** Chip enters the **Silent Opera** and faces Fermata. The Voices are silenced and come back one by one during the fight. At the end Fermata cannot bring the baton down, and Aria does it for him. The song ends. There is real silence for a moment. Then Chip hums the first notes again: a song that ends can start again. The Everchime plays from bar one, and out of its first note flies a tiny wren. *The end sign of the last page was a repeat sign.* That is also how every song of the generator works: it loops.

After the end, the player goes on in a free world with every instrument, the daylight is back, and the **Infinite Score** opens: a tower with random floors.

## The people

All are animals. Names come from music.

| Id | Who | Look |
| --- | --- | --- |
| `chip` | Chiptail, the hero | red squirrel, huge striped tail, tufted ears, teal scarf |
| `tick` | Tick, metronome beetle | tiny gold beetle with a swinging pendulum on its back |
| `viola` | Granny Viola, bell keeper, mentor | old badger, round glasses, purple shawl |
| `basso` | Mayor Basso of Prelude | large bullfrog, red waistcoat, monocle |
| `poppy` | Poppy, a child who wants to be a hero | rabbit, yellow raincoat |
| `fiddle` | Fiddle, shopkeeper who sells anything | raccoon, green apron |
| `reed` | Old Reed, a fisherman | heron with a straw hat |
| `brine` | Captain Brine of the harbour | otter, blue captain's coat |
| `morwenna` | Morwenna, witch of the mire | toad, huge purple hat |
| `cog` | Professor Cog, engineer of the mill | mole, brass goggles |
| `celesta` | Sister Celesta of the cathedral | snow hare, white and blue robe |
| `qanun` | Qanun, guide of the dunes | fennec fox, orange turban |
| `anvil` | Anvil, blacksmith of Cinder | boar, leather apron |
| `syncope` | Syncope, thief, later friend | magpie, black mask, long scarf |
| `aria` | Aria | tiny white wren that glows |
| `fermata` | Maestro Fermata | tall grey crane, long black tailcoat, white baton |

Villagers without a name use generic sprites: `villager_a` to `villager_h` (mouse, duck, cat, dog, goat, hedgehog, sheep, tortoise), `kid_a`, `kid_b`, `guard` (city goose with a helmet), `cricket`.

## The world

One map of 240 x 160 tiles without breaks between the regions. The rows of the table are how it lies: north at the top.

| West (x 0-79) | Centre (x 80-159) | East (x 160-239) |
| --- | --- | --- |
| **Frostfell** (y 0-51): snow, pines, frozen lakes. Frost Cathedral | **Windmill Highlands** (y 0-55): cliffs, grass, windmills, gusts. Clockwork Mill | **Cinder Peaks** (y 0-55): dark rock, lava, ash. Ember Forge. Village of Cinder |
| **Whisperwood** (y 52-109): deep forest, mist, mushrooms. Hollow Oak | **Cadence** (y 56-95): the capital on a lake, with the Opera and the Everchime in its middle. City with shops and quests | **Murkmire** (y 56-105): swamp, dead trees, green fog. Morwenna's hut, Murk Manor |
| **Golden Dunes** (y 110-159): desert, oasis, ruins. Tomb of Echoes | **Prelude Meadows** (y 96-159): the start. Village of Prelude, farms, flowers | **Tidewater Coast** (y 106-159): beach, harbour village, islands. Tide Organ |

### The road through it

1. **Prelude Meadows**, open from the start. The north road to Cadence is closed by the city guard until the first Voice is back.
2. **Whisperwood**, west of the meadows' north. Hollow Oak gives the **bass** and the **Cymbal**.
3. A crystal switch across a river, which only the Cymbal reaches, lowers the bridge to **Tidewater**. Tide Organ gives the **drums** and the **Boom Drum**.
4. **Murkmire**, north of the coast, behind cracked rocks. Morwenna gives the **Glow Lamp**.
5. **Cadence** opens. North of it, cracked rocks and a dark tunnel lead to the **Highlands**. Clockwork Mill gives the **harmony** and the **Harp Hook**.
6. The turn of the story, in Cadence. The sky goes dark.
7. In any order: **Frostfell**, over chasms with hook posts (Frost Cathedral: **pads**, **Frost Chime**), and the **Golden Dunes**, over a canyon with hook posts (Tomb of Echoes: **echo**, **Echo Mirror**).
8. **Cinder Peaks**: a river of lava that only the Frost Chime can cross. Ember Forge gives the **lead** and the **Sun Horn**.
9. The Sun Horn melts the black ice on the doors of the **Silent Opera**, in Cadence.

## Things to carry

The fork is on the attack button. The tools share the tool button, and the player chooses one.

| Id | Name | What it does | From |
| --- | --- | --- | --- |
| `fork` | Tuning Fork | Swings in an arc. Hold for a spin. Levels 2 (Silver) and 3 (Golden) hit harder | Granny Viola |
| `cymbal` | Cymbal | Flies out and comes back. Stuns, brings things back, hits crystal switches from far away | Hollow Oak |
| `drum` | Boom Drum | A drum that beats three times and then blasts. Breaks cracked walls and rocks. Uses drum ammo | Tide Organ |
| `lamp` | Glow Lamp | Lights dark places while carried. Used, it throws a spark that lights torches and burns webs and thorns | Morwenna |
| `hook` | Harp Hook | A string that pulls Chip to posts, chests and stone, or small enemies to Chip. Crosses gaps | Clockwork Mill |
| `chime` | Frost Chime | A cold ring that freezes enemies into blocks that can be pushed, water into ice and lava into stone for a while | Frost Cathedral |
| `mirror` | Echo Mirror | Leaves an echo of Chip that holds switches and draws enemies. Used again, Chip and the echo change places | Tomb of Echoes |
| `horn` | Sun Horn | A blast of fire in front. Lights, melts black ice, pushes back | Ember Forge |

Things that work by themselves: `flippers` (swim in deep water, quest in Tidewater), `gloves` (lift heavy rocks, quest in the Highlands), `scarf` levels (armour).

Other verbs: roll (short, cannot be hurt at its start), lift and throw pots and rocks, push blocks, read, talk.

**Melodies**, learnt at song stones and played with the arrows: **Homecoming** (go to any bell that has been rung), **Rain** (rain falls: sprouts grow and fires go out), **Dusk and Dawn** (change the time of day), **Lullaby** (enemies nearby sleep).

**Charms** give small powers. Chip starts with 1 slot and can have 4.

## Life, money and secrets

- Life is hearts, counted in halves. Chip starts with 3. Each of the six guardians gives one, and every 4 **heart pieces** give one more, of 28 in the world.
- Money is **notes** (♪): 1 (green), 5 (blue), 20 (red).
- 30 lost **crickets** hide in the world. They chirp when Chip is near. The cricket conductor in Cadence rewards them.
- **Records** unlock the songs of the game in the jukebox.
- Bell shrines save the game, heal, and are the places where Homecoming goes.

## The dungeons

Each one has a theme, a new tool in its middle that solves its second half, a guardian who shows how the tool works, small keys, a boss key, a map and a compass.

| Dungeon | Size in rooms | Idea | Mini-boss | Guardian |
| --- | --- | --- | --- | --- |
| Hollow Oak | 14 | roots, webs, mushrooms, crystal switches | Webster Senior, a spider | **Grumbole**, a giant mole who digs and strums the roots like bass strings |
| Tide Organ | 17 | water levels that rise and fall, organ pipes that blow | Clawdia, a crab | **Timpanoak**, a hermit crab who lives in a kettledrum |
| Clockwork Mill | 18 | gears, moving floors, darkness | Cogsworth's Hound, a clockwork dog | **Harmonia**, an owl of three voices that must be hit in the order of a chord |
| Frost Cathedral | 20 | sliding ice, light and bells | The Ice Organist | **Choir of the Aurora**, a moth of light with four masks that sing |
| Tomb of Echoes | 20 | mirrors, repeated steps, moving sand | The Wrapped King | **Repeato**, a sphinx who copies what Chip did some seconds before |
| Ember Forge | 20 | lava, fire, bellows, hammers on the beat | The Smelter | **Fortissimo**, a dragon whose voice is the lead of the Grand Song |
| Silent Opera | 22 | everything together, stages with sets of the other dungeons | Syncope's shadow | **Maestro Fermata**, in three movements |

Optional: **Murk Manor** (10 rooms, a haunted house), small caves in every region, and the **Infinite Score**.

## Enemies

Each region has its own. All obey the beat in some way.

- Meadows: `mumble` (slime, hops on the beat), `hushbee` (dives at Chip), `restling` (a wisp with the shape of a rest, drifts), `muffle` (wears earmuffs as a shield in front).
- Whisperwood: `thornback` (hedgehog, rolls in a straight line), `sporeling` (mushroom, sleeps and then puffs spores), `webster` (spider, drops and jumps), `owlet` (watches, then swoops).
- Tidewater: `clawdio` (crab, moves sideways), `bubbler` (fish, jumps out and shoots), `gullible` (gull, steals notes), `jelly` (gives shocks on the beat).
- Murkmire: `bogling` (hides in mud), `wisp` (circles, hurts if touched), `toadsinger` (long tongue), `boo` (ghost, shy when looked at).
- Highlands: `cogling` (clockwork mouse, follows walls), `gustling` (wind that pushes), `ramhorn` (goat, charges and stuns itself), `kitebat` (swoops).
- Frostfell: `frostling` (throws snowballs), `slidguin` (penguin, slides), `icewing` (bat that freezes), `yodeler` (yeti, shouts rings).
- Dunes: `scarab` (digs), `cactoid` (shoots needles in rings), `sandworm` (comes out below Chip), `wrapper` (mummy, slow and strong).
- Cinder: `emberling` (leaves fire), `magmole` (throws rocks from holes), `cinderbat` (fire bat), `salamander` (armoured, breathes fire).
- Cadence and the Opera: `usher` (goose knight with a spear), `bowblade` (violin bow that slashes), `metronome` (turret that shoots on the beat), `dancer` (masked, appears elsewhere on the beat), `silencer` (stops the tools for a while).

## Look

- 320 x 180 pixels, always. Tiles of 16 x 16. A strip of 20 pixels at the top for hearts, notes and the tool.
- Only the 62 colours of `gfx/palette.js`. Sprites use 3 to 6 of them, with an outline of ink (`0` or `1`) or of a very dark tone of their own colour.
- Light comes from the top left. Seen from above and slightly from the front, as in the classics: we see faces and the tops of things.
- Big heads, small bodies, clear shapes. A sprite must be recognised in black.
- Every region has its own colours: meadows bright green and yellow, woods teal and deep green with pink mushrooms, coast sand and turquoise, mire olive and purple, highlands yellow-green and white stone, frost pale blue, dunes gold and rust, cinder dark red and grey, Cadence blue roofs and cream walls, the Opera purple and gold.

## Words

Short, simple and warm English. No line of dialogue over 90 characters, no speech over 5 boxes without a choice or something happening. Jokes about music are welcome. Nobody explains what the player can already see. Texts are the keys of the translations, so write them once and do not build them from pieces.
