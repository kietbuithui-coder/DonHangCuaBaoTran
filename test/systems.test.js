import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { createSaveStore } from '../src/core/save.js';
import { ITEMS } from '../src/data/items.js';
import { TIERS } from '../src/data/floors.js';
import { STRINGS } from '../src/data/strings.js';
import { OBJECTS, liftStand, walkable, SPAWN, liftSlotPos } from '../src/data/room.js';
import { INVENTORY, TIME } from '../src/data/config.js';
import { createInventory, addItem, removeAt, totalWeight, spoil } from '../src/systems/inventory.js';
import { createBody, tickBody, moveFactor, staminaCap } from '../src/systems/survival.js';
import { consume } from '../src/systems/food.js';
import { rollCargo, LIFT_SLOTS } from '../src/systems/supply.js';
import { findPath } from '../src/systems/pathfinding.js';
import { createRun, Game } from '../src/systems/game.js';
import { HAS_ART } from '../src/render/items.js';

const run = (game, seconds, input) => {
  for (let t = 0; t < seconds; t += 0.05) game.update(0.05, input);
};

test('every item has art and a name in every language', () => {
  for (const id of Object.keys(ITEMS)) {
    assert.ok(HAS_ART(id), `art: ${id}`);
    for (const lang of Object.keys(STRINGS)) assert.ok(STRINGS[lang].item[id], `${lang}: ${id}`);
  }
  for (const tier of TIERS) for (const id of [...Object.keys(tier.table), ...tier.guaranteed]) assert.ok(ITEMS[id], id);
});

test('a seed reproduces the run; different seeds differ', () => {
  assert.deepEqual(createRun({ seed: 'abc' }), createRun({ seed: 'abc' }));
  assert.notDeepEqual(createRun({ seed: 'abc' }), createRun({ seed: 'abd' }));
  assert.deepEqual(rollCargo('s', 40, 3), rollCargo('s', 40, 3));
});

test('lower floors receive less food and staler food', () => {
  const average = (floor) => {
    let count = 0;
    let fresh = 0;
    let spoilable = 0;
    for (let seed = 0; seed < 300; seed++) {
      for (const item of rollCargo(seed, floor, 2)) {
        if (!item) continue;
        count++;
        if (item.fresh !== null) {
          fresh += item.fresh;
          spoilable++;
        }
      }
    }
    return { count: count / 300, fresh: fresh / spoilable };
  };
  const [top, mid, low, abyss] = [5, 40, 70, 95].map(average);
  assert.ok(top.count > mid.count && mid.count > low.count && low.count > abyss.count, 'counts');
  assert.ok(top.fresh > mid.fresh && mid.fresh > low.fresh && low.fresh > abyss.fresh, 'freshness');
  assert.ok(rollCargo(1, 5, 2).length === LIFT_SLOTS);
});

test('inventory respects stacks, slots and weight', () => {
  const inv = createInventory();
  for (let i = 0; i < INVENTORY.maxStack + 1; i++) assert.ok(addItem(inv, 'apple'));
  assert.equal(inv[0].qty, INVENTORY.maxStack);
  assert.equal(inv[1].qty, 1);
  while (addItem(inv, 'water'));
  assert.ok(totalWeight(inv) <= INVENTORY.maxWeight);
  removeAt(inv, 1);
  assert.equal(inv[1], null);
  spoil(inv, 1000);
  assert.equal(inv[0].fresh, 0);
});

test('hunger and thirst weaken, then kill', () => {
  const b = createBody();
  b.hunger = 5;
  b.thirst = 5;
  assert.ok(moveFactor(b) < 0.75);
  assert.ok(staminaCap(b) < 50);
  for (const [field, cause] of [['thirst', 'thirst'], ['hunger', 'starve']]) {
    const body = { ...createBody(), hunger: 100, thirst: 100, [field]: 0 };
    let hours = 0;
    while (body.health > 0 && hours < 500) {
      body.hunger = field === 'hunger' ? 0 : 100;
      body.thirst = field === 'thirst' ? 0 : 100;
      body.awake = 0;
      tickBody(body, 1);
      hours++;
    }
    assert.equal(body.health, 0);
    assert.equal(body.lastHarm, cause);
  }
});

test('dangerous food can cause sickness and medicine cures it', () => {
  const b = createBody();
  assert.ok(consume(b, { id: 'bread', fresh: 0 }, () => 0).sickened);
  assert.ok(b.sick > 0);
  assert.ok(consume(b, { id: 'medicine', fresh: null }, () => 0).cured);
  assert.equal(b.sick, 0);
  assert.equal(consume(b, { id: 'water', fresh: null }, () => 0).sickened, false);
});

test('every interaction point and cage slot is reachable', () => {
  const targets = [...Object.values(OBJECTS).map((o) => o.stand), ...Array.from({ length: LIFT_SLOTS }, (_, i) => liftStand(i))];
  for (const target of targets) {
    assert.ok(walkable(target.x, target.y), `stand ${JSON.stringify(target)}`);
    const path = findPath(SPAWN, target);
    const end = path.at(-1);
    assert.ok(Math.hypot(end.x - target.x, end.y - target.y) < 1, `path ${JSON.stringify(target)}`);
    for (const p of path) assert.ok(walkable(p.x, p.y));
  }
  assert.equal(liftSlotPos(11).x < 975, true);
});

test('keyboard movement cannot pass through walls or furniture', () => {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1]]) {
    const game = new Game(createRun({ seed: 1 }));
    for (let i = 0; i < 200; i++) {
      game.update(0.05, { dx, dy });
      assert.ok(walkable(game.state.player.x, game.state.player.y));
    }
  }
});

test('the cage arrives at noon, items can be taken, then it leaves with the rest', () => {
  const game = new Game(createRun({ seed: 'lift', floor: 30 }));
  run(game, TIME.secondsPerHour * 1 + TIME.liftTravelSeconds + 0.3);
  assert.equal(game.state.lift.phase, 'docked');
  const slot = game.state.lift.cargo.findIndex(Boolean);
  const { id } = game.state.lift.cargo[slot];
  game.interact('lift', slot);
  run(game, 6);
  assert.equal(game.state.lift.cargo[slot], null);
  assert.ok(game.state.inventory.some((s) => s?.id === id));
  run(game, TIME.liftDockSeconds + 6);
  assert.equal(game.state.lift.phase, 'away');
  assert.equal(game.state.lift.cargo.length, 0);
});

test('drip water can be collected, boiled and drunk, returning the bottle', () => {
  const game = new Game(createRun({ seed: 'water' }));
  const has = (id) => game.state.inventory.findIndex((s) => s?.id === id);
  game.interact('basin', 'fill');
  run(game, 8);
  assert.ok(has('dirtyWater') >= 0);
  game.interact('stove', 'cook');
  run(game, 12);
  assert.ok(has('water') >= 0);
  const before = game.state.body.thirst;
  game.useSlot(has('water'));
  run(game, 3);
  assert.ok(game.state.body.thirst > before + 25);
  assert.ok(has('bottle') >= 0);
});

test('stashes are finite and keep what does not fit', () => {
  const game = new Game(createRun({ seed: 'stash' }));
  game.interact('locker', 'search');
  run(game, 8);
  assert.equal(game.state.stashes.locker.length, 0);
  const count = () => game.state.inventory.reduce((n, s) => n + (s?.qty ?? 0), 0);
  const after = count();
  game.interact('locker', 'search');
  run(game, 4);
  assert.equal(count(), after);
});

test('sleeping passes time and the bell wakes the sleeper', () => {
  const game = new Game(createRun({ seed: 'sleep' }));
  game.state.clock = { day: 2, hour: 7 };
  game.state.lift.servedDay = 1;
  game.state.lift.warnedDay = 1;
  game.interact('bed', 'sleep');
  run(game, 20);
  assert.equal(game.state.sleeping, null);
  assert.equal(game.state.clock.day, 2);
  assert.ok(game.state.clock.hour >= 10.9 && game.state.clock.hour < 12.5, String(game.state.clock.hour));
});

test('doing nothing ends in death', () => {
  const game = new Game(createRun({ seed: 'idle' }));
  let death = null;
  game.on((type, data) => type === 'death' && (death = data));
  for (let i = 0; i < 40000 && !death; i++) game.update(0.1);
  assert.equal(death.cause, 'thirst');
  assert.ok(death.days >= 3 && death.days <= 7, String(death.days));
});

test('save/load restores the run exactly and falls back to the backup', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const store = createSaveStore(storage);
  const game = new Game(createRun({ seed: 'save' }));
  run(game, 20);
  store.saveRun(game.state);
  assert.deepEqual(store.loadRun(), JSON.parse(JSON.stringify(game.state)));
  const first = store.loadRun();
  run(game, 5);
  store.saveRun(game.state);
  data.set('horong.run', data.get('horong.run').slice(0, 40)); // corrupt the newest
  assert.deepEqual(store.loadRun(), first);
  store.clearRun();
  assert.equal(store.loadRun(), null);
});

test('reloading cannot reroll a sickness outcome', () => {
  const a = new Game(createRun({ seed: 'roll' }));
  const first = a.roll();
  const b = new Game(JSON.parse(JSON.stringify(createRun({ seed: 'roll' }))));
  assert.equal(b.roll(), first);
  assert.notEqual(b.roll(), first);
});
