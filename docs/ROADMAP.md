# Roadmap and status

## Done and tested (Phase 0–4)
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

## Next
- **Phase 5:** factions and economy.
- **Phase 6:** 100-floor story and endings.
- **Phase 7:** endless mode and polish.

## Known gaps
- Rooms share one footprint; layouts differ in connections, furniture and hazards, not in shape.
- Nobody else is in the rooms yet (factions bring people in Phase 5). No riot or event rooms.
- The cellmate never leaves the cell. Reaching floor 1 or the bottom has no ending yet (Phase 6).
- Bot balance tests only play inside the cell; loot and climbing are not balance-tested.
- Meta progression stores only run count and best day count.
- No tools yet. Fights are one against one; only the slat, pipe and shiv exist.
- Fights only happen in the cell, and fleeing means keeping your distance inside it.
- Fight tuning comes from simulated players only; it has not been felt by a human.
- Only one other person at a time, so there are no NPC-to-NPC relationships yet. No personal goals or deception in dialogue.
- Voices are synthesised murmurs, not voice acting.
- Not verified on real devices: audio mix, touch feel, Safari/Firefox.
