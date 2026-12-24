# Roadmap and status

## Done and tested (Phase 0–6)
One 2.5D cell, animated character, collision, click/keyboard/touch movement, interactions, hunger/thirst/health/stamina,
food, water, spoilage, cooking, sickness and medicine, weight-limited bag, day cycle, sleep, supply cage with per-tier
tables, permadeath, seeded runs, save/load, settings (vi/en), synthesised audio.

Phase 2: one generated cellmate (six personalities), needs, cage competition, sharing, barter, split-halves promise,
demands, shoves, night theft, collapse, rescue, death and replacement, memory and trust, saved with migration from Phase 1.

Phase 3: real-time fights (light, heavy, guard and parry, dodge, shove into walls), fists/slat/pipe/shiv with durability,
crafting a shiv, bleeding and limb/head injuries, bandages, knock-out, yield, truce, appeasing, surrender, escape,
killing and its reputation. Saved with migration from Phase 2.

Phase 4: seeded floor layouts (corridor, mess hall, storage, washroom, infirmary, workshop, service shaft, hidden cache),
dark / flooded / bad-air / stripped / stocked variants, containers with finite loot, forced locks, door hours,
climbing between floors with remembered state, prison sizes 30/50/75/100. Saved with migration from Phase 3.

Phase 5 (basic version): five factions, turf that changes hands, a trader, guard and wanderer per floor, reputation, tolls,
barter priced by need, depth and taste, gifts, cage skimming, fights with faction members. Saved with migration from Phase 4.

Also: drag and drop between bag, floor and chest; a storage chest per cell; puzzle locks on the shaft and two rooms.
Saved with migration from Phase 5.

Phase 6 (basic version): ten story scraps, an exit on floor 1 and a way into the bottom, seven endings, journal, endings
remembered across runs. Saved with migration.

Expansion (see EXPANSION_PROMPT.md): back gallery with generator, guard post, archive, dormitory and kitchen; card/fuse/power
chain; a fourth puzzle; steam and shock traps; daily floor events; map; people who pace and react; fleeing fights.
Saved with migration.

## Next
- **Phase 7 (basic, done):** endless mode, polish.
- Since then (basic): errands, faction membership, a cellmate who comes out with you, riot days, fifteen happenings,
  a board of best runs, a visible cell search, a random-play crash test.
- **Phase 8, a living prison (basic, done):** rivals brawl and you can back a side, three ranks inside a faction,
  thieves who visit cells left unattended.
- **Phase 9, watched (basic, done):** half as much to find; one permitted area a day with a guard walking behind you;
  prison rules on the cell wall; no goal line, help screen or hints, only an occasional thought; the text events are
  gone, replaced by things that appear in the cell.
- **Phase 9, second pass:** the guard walks round furniture; prisoners near him hold their demands, turn away and stop
  brawling; six finds outside the cell (broken crate, starving prisoner, dropped keys, candles, burst pipe, chalk mark),
  several with consequences on later days.
- **Phase 10:** the old man (four meetings told by scenes, ending in the rope); two-against-one fights; carry and
  punish errands; four built-in room shapes; the card and the marks lock swap places on about half the floors; riot
  fires that burn and a burning barricade; prisoners edge away from the guard.
- **Phase 11:** a drawing for every ending; up to three errands at once; on a riot day the room you are let into holds
  an overturned hoard (take it all and pay for it, or share it out); most thieves are met on the way home, holding what
  they took; `tools/floor-food.mjs` measures what one floor's containers hold.
- **Phase 12:** four more things that turn up in a cell (smoke, a string through the ceiling, knocking, a shaft of
  light); prisoners trading with each other, which you can cut into; people put weapons out of sight beside the guard.
- **Phase 13:** one friendship and one grudge on every floor (they say so, the friend joins your fight, errands against
  the enemy, and each reacts to the other being beaten); in endless mode the last tenant's things lie on the floor after
  a move and a tally on the wall counts the moves.
- **Checked after Phase 13:** 250 random runs (about 375,000 steps) with forced happenings, brawls, deals and thefts.
  Found and fixed: two thieves in the same hour shared an id; three errand notes covered the buttons on phones.
- Still needs people, not code: balance, sound, real phones, Safari/Firefox.

## Known gaps
- Rat traps are the only food source to make; once three are running the bottom is survivable, and no human has judged whether that is too easy or too harsh.
- Nine things that can appear in a cell, plus a loose brick with three stages; at most one a day, so they still repeat on long runs.
- The guard only takes weapons, ends fights and stops you at doors. People react to him by standing still or backing off; nobody hides.
- Finds outside the cell use one spot per room and can sit behind people walking past.
- With no hints, crafting, traps and the chain have to be discovered; nobody new has tried that yet.
- Loot was halved by a single figure (`LOOT_LEFT`); it has not been balanced by play.
- Endless mode has no events of its own; the record board lives only in this browser.
- Faction people walk in straight lines inside one room (they stop short of traps rather than path round them); only one of them can chase you, one room at a time.
- The card/fuse/power chain is the same shape on every floor; only the places and puzzles differ.
- A thief is seen only if you come back through the corridor within two hours; otherwise you only find what is gone. NPCs fight and trade with each other; friendships and grudges are fixed by the seed and never change.
- Puzzle difficulty has only been checked by tests (solvable, one answer), not by human players.
- Rooms share one outer footprint; the shape inside is one of five. People and opponents go round blocks; an opponent backing away from you can still end up against one.
- Riots change the corridor and the one room you are let into; no floor has a special event room of its own.
- Brawls only happen while you walk in, one per room per day.
- The economy is barter only and has not been balanced. A toll can be dodged only by paying, refusing or fighting.
- The scraps of paper are a drawing with a line of text; only the old man's story is told in scenes, and no ending depends on him beyond the rope. A test player finishes the climb, the descent and all ten endings, but it is kept fed and left alone:
  nobody has judged a full run for fairness.
- Bot balance tests only play inside the cell; climbing is not balance-tested. `tools/floor-food.mjs` opens every
  container on 200 floors per depth: about 8 days of food on floors 5–50, 5.6 on floor 75, 1.2 on floor 95, and only
  about 3 days of water anywhere (taps, cage and trade not counted). That is one-time loot only: the cage and the cell pipe are what a run lives on (see test/balance.test.js),
  so the numbers were left as they are. Nobody has judged by play whether that is right.
- Meta progression stores only run count, endings seen and the five longest runs.
- At most two against you, and only if that faction has a second person on the floor. The one at your side only jabs, and a well-timed guard does not counter them.
- Fleeing a cellmate means keeping your distance inside the cell.
- Fight tuning comes from simulated players only; it has not been felt by a human.
- No NPC-to-NPC relationships. No personal goals or deception in dialogue.
- Voices are synthesised murmurs, not voice acting.
- Not verified on real devices: audio mix, touch feel, Safari/Firefox.
