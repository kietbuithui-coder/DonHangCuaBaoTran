import { endingsAt } from '../src/systems/story.js';
import { addRecord } from '../src/systems/records.js';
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
import { actionsOf, cellJammed, roomOf } from '../src/systems/floorgen.js';
import { pinOrder, countOf, hidesHere, nextInspection, bribePrice, inspectorAt, lockState, inspectionChoices, encounterChoices } from '../src/systems/schemes.js';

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
  assert.ok(caught >= 2 && caught <= 9, String(caught));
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
  assert.equal(s.chest.filter(Boolean).length, 7, 'the chest is not searched until he gets there');
  run(game, 10);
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
      give(game, 'water', 'biscuit', 'bottle', 'medicine', 'wire', 'cloth');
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
  for (const k of ['picked', 'pins', 'traps', 'hides', 'wireDay', 'suspicion', 'inspected', 'inspection', 'encounter', 'encounterDay', 'endless', 'thread', 'inspector', 'inspectionT']) delete data[k];
  data.clock.day = 7;
  const map = new Map();
  const storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
  const store = createSaveStore(storage);
  store.saveRun(data);
  const raw = JSON.parse(map.get('horong.run'));
  map.set('horong.run', JSON.stringify({ ...raw, v: 8 }));
  // and everything added after it
  const loaded = store.loadRun();
  assert.deepEqual([loaded.inspected, loaded.encounterDay, loaded.inspection], [7, 7, false]);
});

test('a trap falls apart after three rats', () => {
  const game = setup();
  const s = game.state;
  give(game, 'trap');
  at(game, 'ratrun');
  game.interact('ratrun', 'setTrap');
  run(game, 1);
  let caught = 0;
  for (let n = 0; n < 30 && s.traps[s.floor].length; n++) {
    s.clock.day += 1;
    s.inspected = s.clock.day;
    game.interact('ratrun', 'checkTrap');
    run(game, 4);
    caught += countOf(s, 'ratMeat');
    s.inventory.fill(null);
  }
  assert.equal(caught, 3);
  assert.equal(s.traps[s.floor].length, 0);
});

test('the inspector walks in, asks more each time and remembers defiance', () => {
  const game = setup();
  const s = game.state;
  Object.assign(s.clock, { day: 3, hour: 10 });
  run(game, 1);
  assert.ok(s.inspection && s.inspectionT > 0.9 && inspectorAt(s).moving);
  run(game, 9);
  assert.equal(inspectorAt(s).moving, false);
  s.inspector.bribes = 1;
  assert.equal(bribePrice(s), 2);
  give(game, 'biscuit');
  assert.ok(!inspectionChoices(s).includes('bribe'));
  give(game, 'biscuit');
  assert.ok(game.resolveInspection('bribe'));
  assert.equal(countOf(s, 'biscuit'), 0);
  assert.equal(bribePrice(s), 3);
  s.inspection = true;
  game.resolveInspection('resist');
  assert.equal(s.inspector.defied, 1);
});

test('the last prisoner\'s story ends with a better pick', () => {
  const game = setup();
  const s = game.state;
  give(game, 'cloth');
  for (const [id, choice] of [['thread1', 'scrape'], ['thread2', 'stitch'], ['thread3', 'lift']]) {
    s.encounter = id;
    s.body.stamina = 100;
    assert.ok(game.resolveEncounter(choice), id);
  }
  assert.equal(s.thread, 3);
  assert.equal(countOf(s, 'masterpick'), 1);
  s.clock.hour = 14;
  assert.equal(lockState(s, 'door').pick, 20);
  assert.equal(game.pushPin('door', pinOrder(s, 'door')[0]), 'set');
});

test('an endless run moves you every week, deeper over time, and has no way out', () => {
  const game = new Game(createRun({ seed: 'inf', endless: true, floor: 10 }));
  const s = game.state;
  s.mate.body.health = 100;
  give(game, 'shiv');
  s.chest[0] = { id: 'can', qty: 1, fresh: 1 };
  const floors = [s.floor];
  const name = s.mate.character.name;
  for (let week = 1; week <= 7; week++) {
    Object.assign(s.clock, { day: week * 7, hour: 23.99 });
    Object.assign(s.body, { health: 100, hunger: 90, thirst: 90 });
    s.inspected = 999;
    s.sleeping = null;
    run(game, 1);
    assert.equal(s.moveDay, week * 7 + 8);
    assert.equal(s.room, 'cell');
    assert.notEqual(s.floor, floors.at(-1));
    floors.push(s.floor);
  }
  assert.ok(floors.at(-1) > 75, floors.join());
  assert.ok(countOf(s, 'shiv') === 1, 'what you carry goes with you');
  assert.equal(s.mate.character.name, name);
  Object.assign(s, { floor: s.size, room: 'technical' });
  const hatch = Object.entries(roomOf(s).objects).find(([, o]) => o.kind === 'hatch')[0];
  assert.deepEqual(actionsOf(s, hatch), []);
});

test('every happening has text for every choice and outcome in both languages', () => {
  for (const [id, choices] of Object.entries(ENCOUNTERS)) {
    for (const lang of ['vi', 'en']) {
      const text = ENCOUNTER_TEXT[lang];
      assert.ok(text[id].title && text[id].text, `${lang} ${id}`);
      for (const [choice, { outcomes }] of Object.entries(choices)) {
        assert.ok(text[id][choice], `${lang} ${id} ${choice}`);
        for (const [, key] of outcomes) assert.ok(text.result[key], `${lang} ${key}`);
      }
    }
  }
});

test('records keep the five longest runs', () => {
  let list;
  for (const days of [3, 9, 1, 12, 7, 5]) list = addRecord(list, { days });
  assert.deepEqual(list.map((r) => r.days), [12, 9, 7, 5, 3]);
});

test('after the search the inspector walks the cell and then leaves', () => {
  const game = new Game(createRun({ seed: 'sweep', floor: 30 }));
  const s = game.state;
  s.mate.state = 'collapsed';
  s.inspection = true;
  assert.ok(game.resolveInspection('comply'));
  let rummaged = 0;
  game.on((type) => type === 'rummage' && rummaged++);
  for (let i = 0; i < 100; i++) game.update(0.1);
  assert.equal(s.sweep, null);
  assert.equal(rummaged, 4);
});

test('ingredients cook into a meal on the stove, and spoiled food is no ingredient', () => {
  const game = setup();
  const s = game.state;
  give(game, 'potato', 'meat', 'water');
  s.room = 'corridor';
  assert.equal(game.craft('stew'), false, 'no stove out there');
  s.room = 'cell';
  s.inventory.find((i) => i?.id === 'meat').fresh = 0;
  assert.equal(game.craft('stew'), false);
  s.inventory.find((i) => i?.id === 'meat').fresh = 1;
  assert.ok(game.craft('stew'));
  assert.equal(countOf(s, 'stew'), 1);
  assert.equal(countOf(s, 'bottle'), 1, 'the water bottle comes back');
});

test('a hot meal buys two searches; the mouldy loaf fells the inspector, even off the floor', () => {
  const game = setup();
  const s = game.state;
  give(game, 'stew');
  s.inspection = true;
  assert.ok(inspectionChoices(s).includes('meal'));
  assert.equal(game.resolveInspection('meal').outcome, 'fed');
  assert.ok(s.inspected > s.clock.day && !s.sweep);

  s.inspected = 0;
  s.inspection = true;
  s.ground[`${s.floor}:cell`] = [{ id: 'laced', qty: 1, fresh: 1, x: 800, y: 700 }];
  s.chest[0] = { id: 'saw', qty: 1, fresh: null };
  game.resolveInspection('comply');
  run(game, 3);
  assert.equal(s.sweep, null);
  assert.equal(s.chest[0].id, 'saw', 'he left before reaching it');
  assert.ok(s.inspected >= s.clock.day + 6);
});

test('three days of sawing cut the chain: no more cage, angry factions, new ways out', () => {
  const game = setup();
  const s = game.state;
  assert.deepEqual(actionsOf(s, 'chain'), ['examine']);
  give(game, 'saw');
  const council = s.factions.council.rep;
  for (let day = 2; day <= 4; day++) {
    Object.assign(s.clock, { day, hour: 8 });
    Object.assign(s.lift, { phase: 'away', servedDay: day });
    s.body.stamina = 100;
    at(game, 'chain');
    game.interact('chain', 'saw');
    run(game, 6);
    game.interact('chain', 'saw');
    run(game, 1);
  }
  assert.equal(s.chain.broken, 4);
  assert.equal(countOf(s, 'saw'), 0);
  assert.ok(s.factions.council.rep < council && s.factions.cult.rep > 0);
  Object.assign(s.clock, { day: 6, hour: 11.9 });
  run(game, 20);
  assert.equal(s.lift.phase, 'away', 'nothing comes');

  assert.ok(endingsAt(s, 'shaft').every((e) => !e.open));
  give(game, 'rope');
  s.factions.cult.rep = s.factions.free.rep = 50;
  assert.deepEqual(endingsAt(s, 'shaft').map((e) => e.open), [true, true, false]);
  s.clock.day = 11;
  at(game, 'chain');
  assert.equal(game.chooseEnding('shaft', 'keeper'), true);
  assert.equal(s.ended.id, 'keeper');
});

test('a wedge holds the cage until the day turns', () => {
  const game = setup();
  const s = game.state;
  give(game, 'wedge');
  Object.assign(s.clock, { day: 2, hour: 12.05 });
  s.lift.phase = 'docked';
  at(game, 'chain');
  game.interact('chain', 'wedge');
  run(game, 90);
  assert.equal(s.lift.phase, 'docked');
});
