# Architecture

```
src/
  core/      rng (seeded streams) · save (versioned, checksummed, backup) · input (keyboard/mouse/touch -> intents)
  data/      items · floors (per-tier supply tables) · room geometry · names · strings (vi/en) · config · cellmates · dialogue · combat (tuning) · rooms (types, props, loot) · factions
  systems/   game (orchestrator) · survival · food · inventory · supply (cage) · character · pathfinding
             cellmate (needs, autonomy, memory) · social (your actions toward them)
             combat (real-time fight, injuries, parley; headless)
             floorgen (seeded floor plan, locks, loot; only changes are saved)
             reactions (patrols, witnesses, bribes, chasing, the cellmate's foraging)
             story (notes read, open endings)
             puzzle (coded locks: generated from seed, door and failures)
             schemes (crafting, lockpicking, traps, hiding, searches, strange happenings)
             factions (reputation, turf, people in the rooms, tolls, barter)
  render/    renderer (camera, depth sort, lighting) · room · props (furniture, doors, decor) · character rig · item art
  audio/     synthesised SFX, ambience and mood music
  ui/        HUD and bag · settings and death screens
```

## Rules

- `core`, `data` and `systems` never touch the DOM, so the whole game runs in Node tests.
- The game emits events (`pickup`, `bell`, `death`, ...); audio and UI react to them.
- Input becomes intents (`update({dx, dy, run})`, `interact(target, action)`, `useSlot(i)`); gameplay does not know the device.
- Randomness is derived from the run seed plus a label. Outcome rolls are counted in the save so reloading cannot reroll them.
- Adding an item: entry in `data/items.js`, art in `render/items.js`, names in `data/strings.js`, weight in `data/floors.js`. A test fails if art or names are missing.
- Changing the save shape: bump `SAVE_VERSION` and add a migration in `core/save.js`.

## Not yet split out

Personalities live in `data/cellmates.js`, spoken lines in `data/dialogue.js`. Event modules will be added in their phase; there are no placeholder files for them.
