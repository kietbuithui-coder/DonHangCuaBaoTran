import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game } from '../src/systems/game.js';
import { createSaveStore } from '../src/core/save.js';
import { addItem, createInventory } from '../src/systems/inventory.js';
import { rollCargo } from '../src/systems/supply.js';
import { isFood } from '../src/data/items.js';
import { RECIPES } from '../src/data/recipes.js';
import { ENCOUNTERS, ENCOUNTER_TEXT } from '../src/data/encounters.js';
import { OBJECTS, walkable } from '../src/data/room.js';
import { actionsOf, cellJammed } from '../src/systems/floorgen.js';
import { pinOrder, countOf, hidesHere, nextInspection, inspectionChoices, encounterChoices } from '../src/systems/schemes.js';

const run = (game, seconds) => {
  for (let t = 0; t < seconds; t += 0.05) game.update(0.05);
};
function setup(floor = 90, seed = 'sch') {
  const game = new Game(createRun({ seed, floor }));
  game.state.inventory.splice(0, 8, ...createInventory());
  return game;
}
const give = (game, ...ids) => ids.forEach((id) => assert.ok(addItem(game.state.inventory, id), id));
const at = (game, id) => Object.assign(game.state.player, OBJECTS[id].stand);

test('food all but stops near the bottom', () => {
  const food = (depth) => {
    let n = 0;
    for (let seed = 0; seed < 200; seed++) n += rollCargo(seed, depth, 5).filter((c) => c && isFood(c.id)).length;
    return n / 200;
  };
  assert.ok(food(40) > 3);
  assert.ok(food(75) < food(55) / 2);
  assert.ok(food(99) < 0.1, String(food(99)));
  assert.ok(createRun({ seed: 'x', floor: 99 }).stashes.crate.every((id) => !isFood(id)));
});

test('new cell fixtures can be reached', () => {
  for (const id of ['hideout', 'ratrun']) assert.ok(walkable(OBJECTS[id].stand.x, OBJECTS[id].stand.y), id);
});

test('recipes use up their parts, and two wires can be worked loose each day', () => {
  const game = setup();
  assert.equal(game.craft('pick'), false);
  at(game, 'bed');
  game.interact('bed', 'pull');
  run(game, 5);
  assert.equal(countOf(game.state, 'wire'), 2);
  assert.ok(game.craft('pick'));
  assert.equal(countOf(game.state, 'wire'), 0);
  assert.equal(game.state.inventory.find((i) => i?.id === 'pick').dur, 4);
  for (const r of RECIPES) {
    const g = setup();
    for (const [id, n] of Object.entries(r.needs)) for (let i = 0; i < n; i++) give(g, id);
    assert.ok(g.craft(r.gives), r.gives);
    assert.equal(countOf(g.state, r.gives), 1);
  }
});

test('deep cell bolts must be picked; a wrong pin wears the pick until it breaks', () => {
  assert.ok(!cellJammed(createRun({ seed: 'x', floor: 30 })));
  const game = setup();
  const s = game.state;
  s.clock.hour = 14;
  assert.deepEqual(actionsOf(s, 'door'), ['picklock', 'listen']);
  give(game, 'pick');
  const order = pinOrder(s, 'door');
  assert.equal(order.length, 5);
  assert.equal(game.pushPin('door', order[0]), 'set');
  assert.equal(game.pushPin('door', order[2]), 'slip');
  for (const pin of order) game.pushPin('door', pin);
  assert.ok(!cellJammed(s));
  assert.ok(actionsOf(s, 'door').includes('leave'));
  s.clock.day += 1;
  assert.ok(cellJammed(s), 'jams again the next day');
  s.clock.hour = 14;
  const next = pinOrder(s, 'door');
  const wrong = next[1];
  while (countOf(s, 'pick')) game.pushPin('door', wrong);
  assert.equal(game.pushPin('door', next[0]), null);
  s.clock.hour = 9;
  give(game, 'pick');
  assert.equal(game.pushPin('door', next[0]), null, 'the timed bolt is still on at night');
});

test('traps catch rats after some hours', () => {
  const game = setup();
  const s = game.state;
  give(game, 'trap', 'trap', 'trap');
  at(game, 'ratrun');
  for (let i = 0; i < 3; i++) {
    game.interact('ratrun', 'setTrap');
    run(game, 1);
  }
  assert.equal(s.traps[s.floor].length, 3);
  let caught = 0;
  for (let n = 0; n < 6; n++) {
    s.clock.day += 1;
    game.interact('ratrun', 'checkTrap');
    run(game, 4);
    caught += countOf(s, 'ratMeat');
    s.inventory.fill(null);
  }
  assert.ok(caught > 4 && caught < 18, String(caught));
});

test('a search takes contraband, spares what is well hidden and offers ways out', () => {
  const game = setup();
  const s = game.state;
  Object.assign(s.clock, { day: 2, hour: 23.9 });
  assert.equal(nextInspection(s), 3);
  Object.assign(s.clock, { day: 3, hour: 9.95 });
  run(game, 2);
  assert.ok(s.inspection);
  give(game, 'pick', 'wire', 'water', 'biscuit');
  assert.deepEqual(inspectionChoices(s).slice(0, 3), ['comply', 'bribe', 'pocket']);
  at(game, 'hideout');
  give(game, 'shiv');
  const shiv = s.inventory.findIndex((i) => i?.id === 'shiv');
  s.suspicion = 0;
  hidesHere(s).spots.brick[0] = s.inventory[shiv];
  s.inventory[shiv] = null;
  for (let i = 0; i < 7; i++) s.chest[i] = { id: 'can', qty: 1, fresh: 1 };
  const result = game.resolveInspection('comply');
  assert.ok(result.taken.includes('pick') && result.taken.includes('wire'));
  assert.equal(countOf(s, 'water'), 1);
  assert.equal(countOf(s, 'biscuit') + s.chest.filter(Boolean).length, 4, 'allowed food');
  assert.ok(!s.inspection);
  assert.equal(game.resolveInspection('comply'), null);
  run(game, 2);
  assert.ok(!s.inspection, 'once a day');
});

test('things can be hidden and taken back; a false bottom helps', () => {
  const game = setup();
  const s = game.state;
  give(game, 'shiv', 'panel');
  assert.equal(game.moveHidden(['bag', 0], 'brick'), false, 'too far away');
  at(game, 'hideout');
  assert.ok(game.moveHidden(['bag', 0], 'brick'));
  assert.equal(countOf(s, 'shiv'), 0);
  assert.ok(game.moveHidden(['bag', 1]));
  assert.ok(hidesHere(s).panel);
  assert.ok(game.moveHidden(['brick', 0]));
  assert.equal(s.inventory.find((i) => i?.id === 'shiv').dur, 8);
});

test('every strange happening can be answered and is written in both languages', () => {
  for (const [id, choices] of Object.entries(ENCOUNTERS)) {
    for (const [choice, def] of Object.entries(choices)) {
      for (const lang of ['vi', 'en']) {
        assert.ok(ENCOUNTER_TEXT[lang][id][choice], `${lang} ${id} ${choice}`);
        for (const [, key] of def.outcomes) assert.ok(ENCOUNTER_TEXT[lang].result[key], `${lang} ${key}`);
      }
      const game = setup();
      give(game, 'water', 'biscuit');
      game.state.encounter = id;
      assert.ok(encounterChoices(game.state).find((c) => c.id === choice).open);
      assert.ok(game.resolveEncounter(choice), `${id} ${choice}`);
      assert.equal(game.state.encounter, null);
    }
  }
});

test('strange things turn up over the days', () => {
  const game = setup(30);
  const s = game.state;
  let seen = 0;
  for (let day = 2; day < 30; day++) {
    Object.assign(s.clock, { day, hour: 20.5 });
    s.inspected = day;
    game.passTime(0.1, false);
    if (s.encounter) seen++;
    s.encounter = null;
  }
  assert.ok(seen > 5 && seen < 25, String(seen));
});

test('a version 8 save gains the new fields', () => {
  const data = createRun({ seed: 'v8', floor: 30 });
  for (const k of ['picked', 'pins', 'traps', 'hides', 'wireDay', 'suspicion', 'inspected', 'inspection', 'encounter', 'encounterDay']) delete data[k];
  data.clock.day = 7;
  const map = new Map();
  const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
  const store = createSaveStore(storage);
  store.saveRun(data);
  const raw = JSON.parse(map.get('horong.run'));
  map.set('horong.run', JSON.stringify({ ...raw, v: 8 }));
  const loaded = store.loadRun();
  assert.deepEqual([loaded.inspected, loaded.encounterDay, loaded.inspection], [7, 7, false]);
});
