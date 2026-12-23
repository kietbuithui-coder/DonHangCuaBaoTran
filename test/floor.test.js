import { peopleOn } from '../src/systems/factions.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game } from '../src/systems/game.js';
import { generateFloor, roomOf, actionsOf, lootOf, depthOf, objectKey } from '../src/systems/floorgen.js';
import { findPath } from '../src/systems/pathfinding.js';
import { walkable, CELL_ROOM } from '../src/data/room.js';
import { PRISON_SIZES } from '../src/data/floors.js';
import { ITEMS } from '../src/data/items.js';
import { PROPS } from '../src/data/rooms.js';
import { smoking } from '../src/systems/warden.js';
import { createSaveStore } from '../src/core/save.js';
import { hashSeed } from '../src/core/rng.js';
import { STRINGS } from '../src/data/strings.js';

// Tests move while the guard looks away; he has tests of his own.
const slip = (s) => {
  while (!smoking(s) || !smoking({ ...s, time: s.time + 1 })) s.time += 0.5;
};
const run = (game, seconds) => {
  for (let t = 0; t < seconds; t += 1 / 30) {
    slip(game.state);
    game.update(1 / 30);
  }
};
const find = (s, pred) => Object.entries(roomOf(s).objects).find(([, o]) => pred(o))?.[0];
const act = (game, pred, action, seconds = 8) => {
  const id = find(game.state, pred);
  assert.ok(id, `nothing to ${action} in ${game.state.room}`);
  slip(game.state);
  game.interact(id, action);
  run(game, seconds);
};
// An open afternoon, alone, well fed.
function setup(seed = 'floor', options = {}) {
  const game = new Game(createRun({ seed, floor: 30, ...options }));
  const s = game.state;
  s.clock.hour = 14;
  s.lift.servedDay = 1;
  s.mate.state = 'collapsed';
  s.mate.body.health = 100;
  Object.assign(s.body, { hunger: 90, thirst: 90, health: 100 });
  return { game, s };
}
const go = (game, to) => {
  const s = game.state;
  for (const p of peopleOn(s)) Object.assign(p, { paidDay: 1e9, demand: 0 }); // tolls are covered in faction.test.js
  const id = find(s, (o) => o.to === to);
  assert.ok(id, `no door to ${to} in ${s.room} at ${s.player.x},${s.player.y} stamina ${s.body.stamina} lift ${s.lift.phase}`);
  if (actionsOf(s, id)[0] === 'pry') act(game, (o) => o.to === to, 'pry');
  if (actionsOf(s, id)[0] === 'unlock') s.opened[objectKey(s, id)] = true; // puzzles are covered in puzzle.test.js
  if (s.room !== to) act(game, (o) => o.to === to, 'enter');
  assert.equal(s.room, to);
};

test('every floor is fully connected and every object can be walked to', () => {
  for (let n = 0; n < 150; n++) {
    const plan = generateFloor(`s${n}`, 1 + (n % 100), 100);
    const seen = new Set(['corridor']);
    const queue = ['corridor'];
    while (queue.length) {
      for (const o of Object.values(plan[queue.pop()].objects)) {
        if (o.to && o.to !== 'cell' && !seen.has(o.to)) {
          assert.ok(plan[o.to], `door to missing room ${o.to}`);
          seen.add(o.to);
          queue.push(o.to);
        }
      }
    }
    assert.deepEqual([...seen].sort(), Object.keys(plan).sort());
    for (const room of Object.values(plan)) {
      // Every way in has a way back, and you arrive next to it.
      for (const o of Object.values(room.objects)) if (o.to && o.to !== 'cell') assert.ok(Object.values(plan[o.to].objects).some((b) => b.to === room.id));
      const start = Object.values(room.objects).find((o) => o.to).stand;
      for (const o of Object.values(room.objects)) {
        assert.ok(walkable(o.stand.x, o.stand.y, room), `s${n} ${room.id} ${o.kind} stand blocked`);
        const end = findPath(start, o.stand, room).at(-1);
        assert.ok(Math.hypot(end.x - o.stand.x, end.y - o.stand.y) < 1, `s${n} ${room.id} ${o.kind} unreachable`);
      }
    }
  }
});

test('layouts are reproducible and differ between floors and seeds', () => {
  const shape = (seed, floor) => JSON.stringify(generateFloor(seed, floor));
  assert.equal(shape('a', 40), shape('a', 40));
  assert.notEqual(shape('a', 40), shape('a', 41));
  assert.notEqual(shape('a', 40), shape('b', 40));
});

test('loot tables hold real items and every room, prop and message has a name', () => {
  for (const p of Object.values(PROPS)) for (const id of Object.keys(p.table ?? {})) assert.ok(ITEMS[id], id);
  for (const t of Object.values(STRINGS)) {
    for (const kind of Object.keys(PROPS)) assert.ok(t.object[kind], kind);
    for (const id of Object.keys(generateFloor('x', 9))) assert.ok(t.room[id], id);
  }
});

test('smaller prisons squeeze the same depth into fewer floors', () => {
  for (const size of PRISON_SIZES) {
    assert.equal(depthOf(size, size), 100);
    const s = createRun({ seed: 'size', size }).state ?? createRun({ seed: 'size', size });
    assert.ok(s.floor >= 1 && s.floor <= size);
    assert.equal(createRun({ seed: 'size', size, floor: 999 }).floor, size);
  }
});

test('the cell door only opens in the afternoon', () => {
  const { game, s } = setup();
  s.clock.hour = 9;
  act(game, (o) => o === CELL_ROOM.objects.door, 'leave');
  assert.equal(s.room, 'cell');
  s.clock.hour = 14;
  act(game, (o) => o === CELL_ROOM.objects.door, 'leave');
  assert.equal(s.room, 'corridor');
});

test('searching keeps its result, and what you leave behind stays', () => {
  const { game, s } = setup();
  act(game, (o) => o === CELL_ROOM.objects.door, 'leave');
  go(game, 'common');
  const id = find(s, (o) => o.kind === 'lockers');
  const inside = lootOf(s, id);
  act(game, (o) => o.kind === 'lockers', 'search');
  const left = s.loot[objectKey(s, id)];
  assert.ok(left.length <= inside.length);
  assert.equal(lootOf(s, id), left);
});

test('locked doors need a tool; forcing one wears it', () => {
  const { game, s } = setup();
  act(game, (o) => o === CELL_ROOM.objects.door, 'leave');
  s.clock.hour = 23;
  for (const p of peopleOn(s)) Object.assign(p, { paidDay: 1e9, demand: 0 });
  assert.deepEqual(actionsOf(s, find(s, (o) => o.cellDoor)), ['pry']);
  act(game, (o) => o.cellDoor, 'pry');
  assert.equal(s.room, 'corridor');
  s.inventory[5] = { id: 'pipe', qty: 1, fresh: null, dur: 24 };
  act(game, (o) => o.cellDoor, 'pry');
  assert.equal(s.room, 'cell');
  assert.equal(s.inventory[5].dur, 22);
});

test('climbing the shaft gives a new cell; the old one is remembered', () => {
  const { game, s } = setup();
  s.inventory[5] = { id: 'pipe', qty: 1, fresh: null, dur: 24 };
  const first = s.mate.character.name;
  act(game, (o) => o === CELL_ROOM.objects.door, 'leave');
  go(game, 'common');
  go(game, 'technical');
  s.stashes.locker = ['biscuit'];
  act(game, (o) => o.kind === 'hatch', 'climbDown', 14);
  assert.equal(s.floor, 31);
  assert.equal(s.room, 'technical');
  assert.equal(s.mate.generation, 1);
  assert.equal(s.stashes.locker.length, 2);
  assert.deepEqual(actionsOf(s, find(s, (o) => o.to === 'common')), ['enter']);
  s.body.stamina = 100;
  act(game, (o) => o.kind === 'ladder', 'climbUp', 14);
  assert.equal(s.floor, 30);
  assert.equal(s.mate.character.name, first);
  assert.deepEqual(s.stashes.locker, ['biscuit']);
});

test('a cellmate who trusts your deal climbs with you', () => {
  const { game, s } = setup();
  Object.assign(s.mate, { pact: true, trust: 60 });
  s.room = 'technical';
  const name = s.mate.character.name;
  game.changeFloor(31);
  assert.equal(s.mate.character.name, name);
});

test('away from the cell you cannot take from the cage, and they do', () => {
  const { game, s } = setup();
  Object.assign(s.mate, { state: 'idle' });
  s.lift.servedDay = 0;
  s.clock.hour = 11.99;
  s.room = 'corridor';
  run(game, 30);
  game.takeFromLift(s.lift.cargo.findIndex(Boolean));
  assert.equal(game.pending, null);
  assert.ok(s.mate.cage.mine > 0);
});

test('a bad-air room costs health', () => {
  const { game, s } = setup();
  for (let n = 0; ; n++) {
    s.seed = `gas${n}`;
    const bad = Object.values(generateFloor(s.seed, 30)).find((r) => r.variant === 'foul');
    if (bad) {
      s.room = bad.id;
      break;
    }
  }
  run(game, 24);
  assert.ok(s.body.health < 95);
});

test('a Phase 3 save upgrades and can leave the cell', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const old = createRun({ seed: 'v3', floor: 30 });
  for (const k of ['size', 'room', 'loot', 'opened', 'floors', 'mates']) delete old[k];
  const body = JSON.stringify(old);
  data.set('horong.run', JSON.stringify({ v: 3, sum: hashSeed(body), body }));
  const loaded = createSaveStore(storage).loadRun();
  assert.equal(loaded.room, 'cell');
  assert.equal(loaded.size, 100);
  const game = new Game(loaded);
  loaded.clock.hour = 14;
  game.interact('door', 'leave');
  run(game, 6);
  assert.equal(loaded.room, 'corridor');
});
