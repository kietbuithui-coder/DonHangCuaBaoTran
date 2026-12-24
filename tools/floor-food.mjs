// How long does one floor's loot keep a person going? Opens every container on many floors and adds it up.
// The cage, traps, trade and errands are not counted. Run: node tools/floor-food.mjs
import { createRun } from '../src/systems/game.js';
import { floorPlan, lootOf } from '../src/systems/floorgen.js';
import { ITEMS } from '../src/data/items.js';
import { SURVIVAL } from '../src/data/config.js';

const perDay = { hunger: SURVIVAL.hungerDrain * 24, thirst: SURVIVAL.thirstDrain * 24 };
const SEEDS = 200;
for (const floor of [5, 25, 50, 75, 95]) {
  let hunger = 0;
  let thirst = 0;
  for (let n = 0; n < SEEDS; n++) {
    const s = createRun({ seed: `food${n}`, floor, size: 100 });
    for (const [room, def] of Object.entries(floorPlan(s.seed, floor, s.size))) {
      s.room = room;
      for (const [id, o] of Object.entries(def.objects)) {
        if (!['search', 'fill'].includes(o.actions[0])) continue;
        for (const item of lootOf(s, id)) {
          hunger += ITEMS[item].hunger ?? 0;
          thirst += ITEMS[item].thirst ?? 0;
        }
      }
    }
  }
  console.log(`floor ${floor}: food for ${(hunger / SEEDS / perDay.hunger).toFixed(1)} days, water for ${(thirst / SEEDS / perDay.thirst).toFixed(1)} days`);
}
