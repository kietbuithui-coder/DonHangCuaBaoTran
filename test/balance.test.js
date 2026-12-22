// A simple bot plays whole runs through the real Game API (walking, grabbing, cooking,
// sleeping) to prove that scarcity is survivable with sensible play and lethal without.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, isFood } from '../src/data/items.js';
import { canAdd } from '../src/systems/inventory.js';
import { createRun, Game, DRIP_HOURS } from '../src/systems/game.js';

const value = (id) => ({ water: 60, dirtyWater: 45, medicine: 40, bottle: 5 })[id] ?? ITEMS[id].hunger ?? 0;

function act(game) {
  const s = game.state;
  if (s.fight) return game.social('surrender');
  if (game.busy || game.pending) return;
  const find = (pred) => s.inventory.findIndex((i) => i && pred(i));
  const count = (id) => s.inventory.reduce((n, i) => n + (i?.id === id ? i.qty : 0), 0);
  const wanted = (id) => {
    if (id === 'water' || id === 'dirtyWater') return count('water') + count('dirtyWater') < 3;
    if (id === 'bottle') return count('bottle') < 1;
    if (id === 'medicine') return count('medicine') < 1;
    return s.inventory.reduce((n, i) => n + (i && isFood(i.id) ? i.qty : 0), 0) < 6;
  };
  const medicine = find((i) => i.id === 'medicine');
  if (s.body.sick > 0 && medicine >= 0) return game.useSlot(medicine);
  if (s.body.thirst < 60) {
    let w = find((i) => i.id === 'water');
    if (w < 0 && s.body.thirst < 20) w = find((i) => i.id === 'dirtyWater');
    if (w >= 0) return game.useSlot(w);
  }
  if (s.body.hunger < 70) {
    const meal = find((i) => isFood(i.id) && !ITEMS[i.id].cooksInto && i.fresh !== 0);
    if (meal >= 0) return game.useSlot(meal);
    if (s.body.hunger < 15) {
      const any = find((i) => isFood(i.id));
      if (any >= 0 && find((i) => isFood(i.id) && ITEMS[i.id].cooksInto && i.fresh > 0) < 0) return game.useSlot(any);
    }
  }
  const spoiled = find((i) => i.fresh === 0);
  if (spoiled >= 0 && s.body.hunger > 15) return game.dropSlot(spoiled);
  // The bot never fights or crafts: weapons and scrap would only fill the bag.
  const junk = find((i) => ['weapon', 'scrap', 'cloth'].includes(ITEMS[i.id].kind));
  if (junk >= 0) return game.dropSlot(junk);
  if (s.lift.phase === 'docked') {
    const best = s.lift.cargo
      .map((item, slot) => ({ item, slot }))
      .filter((c) => c.item && wanted(c.item.id) && canAdd(s.inventory, c.item.id, c.item.fresh))
      .sort((a, b) => value(b.item.id) - value(a.item.id))[0];
    if (best) return game.interact('lift', best.slot);
  }
  if (find((i) => ITEMS[i.id].cooksInto && i.fresh !== 0) >= 0) return game.interact('stove', 'cook');
  if (count('bottle') && s.drip >= DRIP_HOURS && count('water') < 3) return game.interact('basin', 'fill');
  for (const stash of ['locker', 'crate', 'vent']) {
    if (s.stashes[stash].some((id) => ITEMS[id].kind !== 'weapon') && (stash !== 'vent' || s.body.stamina > 40) && s.inventory.filter((i) => !i).length > 1) return game.interact(stash, 'search');
  }
  if (s.lift.phase === 'away' && (s.clock.hour >= 22 || s.clock.hour < 5)) return game.interact('bed', 'sleep');
}

function play(seed, floor, days, difficulty = 'standard') {
  const game = new Game(createRun({ seed, floor, difficulty }));
  for (let i = 0; i < 200000 && !game.state.dead && game.state.clock.day <= days; i++) {
    act(game);
    game.update(0.1);
  }
  return game.state.dead ? game.state.dead.days : days;
}

const results = (floor, days, difficulty) => Array.from({ length: 12 }, (_, i) => play(`bot${i}`, floor, days, difficulty));
const survivors = (list, days) => list.filter((d) => d >= days).length;

for (const [floor, days, min] of [[10, 30, 11], [40, 30, 11], [70, 20, 10], [95, 10, 7]]) {
  test(`sensible play on floor ${floor} usually lasts ${days} days`, (t) => {
    const list = results(floor, days);
    t.diagnostic(`floor ${floor}: ${list.join(', ')}`);
    assert.ok(survivors(list, days) >= min, list.join(','));
  });
}

test('the abyss cannot be outlasted forever', (t) => {
  const list = results(99, 60);
  t.diagnostic(`floor 99: ${list.join(', ')}`);
  assert.ok(survivors(list, 60) <= 6, list.join(','));
});
