# Who owns what

The parts of the game are built at the same time, so this page says where each thing is, and the names that others count on. Tiles are those of the whole world map (240 x 160).

## Flags that others read

| Flag or condition | True when |
| --- | --- |
| `awake` | The prologue is over, and Chip has the fork |
| `voice:bass`, `voice:drums`, `voice:harmony`, `voice:pads`, `voice:echo`, `voice:lead` | That Voice is free. `voices:3`: at least three are |
| `turn` | After the party in Cadence: Fermata took the light. The sky is dusk, and stronger enemies walk around (`when: "turn"`) |
| `won` | Fermata has let go. The day is back |
| `boss:<id>` | A guardian or mini-boss is free: `boss:grumbole`, `boss:timpanoak`, `boss:harmonia`, `boss:aurora`, `boss:repeato`, `boss:fortissimo`, `boss:fermata` |

## Maps

| Map | What | Way in from |
| --- | --- | --- |
| `world` | The nine regions | |
| `bell_tower` | Chip's home, where the story starts (story) | `door:bell_tower` in Prelude |
| `oak`, `tide`, `mill`, `cathedral`, `tomb`, `forge`, `opera` | The dungeons | `door:<id>` in their region. The spot inside is `start` |
| `manor` | Murk Manor | `door:manor` in Murkmire |
| `highpass` | The tunnel between Cadence and the Highlands, dark, with cracked rocks (highlands) | `door:highpass_s` in Cadence, `door:highpass_n` in the Highlands. The spots inside are `south` and `north` |
| `tower` | Infinite Score, after the end | `door:tower` in Cadence |
| houses, shops and caves | In `maps/inside/<region>.js`. Their ids start with the region, such as `meadow_shop` | `door:<id>` |

## Gates between the regions

`maps/world/gates.js` has their places. The region named here builds the obstacle, inside of its own half unless it says so.

| Gate | Obstacle | Built by |
| --- | --- | --- |
| `meadow-wood` | none | |
| `meadow-city` | two guards and a barrier, `when: "!voice:bass"` | meadow |
| `meadow-coast` | a river just west of the gate. A crystal behind it, which only the Cymbal reaches from the west bank, sets `coast_bridge` and the bridge comes down | meadow |
| `coast-mire` | cracked boulders (`O`) over its whole width | coast |
| `city-mire` | thorns (`Z`), for the Glow Lamp | city |
| `city-wood` | a fence. A lever on the city's side sets `gate_west` | city |
| `meadow-dune` | a fence. A lever on the side of the dunes sets `gate_dune` | dune (the fence is on the dune's half) |
| `wood-dune` | a canyon of 5 rows of pit, y 107 to 111, x 36 to 39. Posts for the hook at (37,105) and (37,113), so that it can be crossed both ways with 7 tiles of string | wood paints y 107 to 109 and its post, dune paints y 110 and 111 and its post |
| `highland-frost` | a chasm of 5 columns of pit, x 77 to 81, y 24 to 27. Posts at (75,25) and (83,25) | frost paints x 77 to 79 and its post, highland x 80, 81 and its post |
| `highland-cinder` | a river of lava of 4 columns, x 158 to 161, y 22 to 25, for the Frost Chime. The river goes on to the north and south, so that nobody walks around it | highland paints x 158, 159, cinder x 160, 161 |
| `frost-wood` | a ledge (`L`) at y 51, only down to the south | frost |
| `cinder-mire` | a ledge (`L`) at y 55, only down to the south | cinder |

Between Cadence and the Highlands the only way is `highpass`.

After the Clockwork Mill, Professor Cog flies Chip to the party in Cadence. The turn of the story happens there, before the player can go to the frost or the dunes.

## What each place gives

Each region has its own quests, at least three, with rewards from this list. Nobody gives something of another's list.

| Place | Things |
| --- | --- |
| Prelude Meadows | 2 heart pieces, crickets 1 to 4, `melody_home` (after the first Voice), `charm_heart` (Granny Viola), `charm_leaf`, `record:village`. Trade: Poppy gives the `letter` |
| Whisperwood | 2 heart pieces, crickets 5 to 8, `charm_eye`, `melody_rain`, `record:whisperwood`. Trade: `letter` for `honey` |
| Hollow Oak | 1 heart piece, `cymbal`, `charm_sword`, `voice_bass`, `heart_full` |
| Tidewater Coast | 2 heart pieces, crickets 9 to 12, `flippers` (Captain Brine), `charm_spiral` (shop), `record:tidewater`. Trade: `mushroom` for `shell` |
| Tide Organ | 1 heart piece, `drum`, `charm_drop`, `voice_drums`, `heart_full` |
| Murkmire | 2 heart pieces, crickets 13 to 15, `lamp` (Morwenna, needs the Voice of the drums), `charm_moon`, `drum_bag`, `record:mire`. Trade: `honey` for `mushroom` |
| Murk Manor | 1 heart piece, `charm_skull`, `melody_sleep`, `record:manor` |
| Cadence | 2 heart pieces, crickets 16 to 18, `fork2` (the luthier, for 100 notes and a `pearl`), `scarf1` (the tailor, 150 notes), `charm_note`, `charm_coin`, 1 `charm_slot` (300 notes), `melody_dusk`, `record:city`. The cricket conductor: `charm_slot` for 10 crickets, `charm_star` for 20, `heart_full` for 30. Trade: `shell` for `ticket` |
| Windmill Highlands | 2 heart pieces, crickets 19 to 21, `gloves`, `record:highlands`, a `pearl`. Trade: `ticket` for `sprocket` |
| Clockwork Mill | 1 heart piece, `hook`, `charm_bolt`, `voice_harmony`, `heart_full` |
| Frostfell | 2 heart pieces, crickets 22 to 24, `charm_shield`, `record:frost`. Trade: `sprocket` for `fish` |
| Frost Cathedral | 1 heart piece, `chime`, `page`, `voice_pads`, `heart_full` |
| Golden Dunes | 2 heart pieces, crickets 25 to 27, `drum_bag`, `charm_sun`, `record:dunes`. Trade: `fish` for `feather` |
| Tomb of Echoes | 1 heart piece, `mirror`, `page`, `voice_echo`, `heart_full` |
| Cinder Peaks | 2 heart pieces, crickets 28 to 30, `scarf2`, `fork3` (Anvil, for 3 `coal`), 3 `coal` (one each in the peaks, the dunes and the frost), `record:cinder`. Trade: `feather` for `charm_boot` |
| Ember Forge | 1 heart piece, `horn`, `charm_flame`, `page`, `voice_lead`, `heart_full` |
| Silent Opera | 1 heart piece, `record:opera` |
| Minigames | 2 heart pieces: the dance floor in Cadence and the fishing of Old Reed |

## Shrines

One at each dungeon's door, and one in each village or city. Their `bell` ids are the region, or the region and the dungeon: `meadow`, `wood`, `wood_oak`, `coast`, `coast_tide`, `mire`, `city`, `city_opera`, `highland`, `highland_mill`, `frost`, `frost_cathedral`, `dune`, `dune_tomb`, `cinder`, `cinder_forge`.
