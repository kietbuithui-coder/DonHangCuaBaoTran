import { smoking } from '../src/systems/warden.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game, groundHere } from '../src/systems/game.js';
import { generateFloor, actionsOf, roomOf, objectKey, eventOn, hazardState } from '../src/systems/floorgen.js';
import { peopleOn } from '../src/systems/factions.js';
import { FACTION_LINES } from '../src/data/dialogue.js';
import { walkable } from '../src/data/room.js';
import { safeRoom } from '../src/systems/reactions.js';
import { jobNewDay } from '../src/systems/jobs.js';
import { addItem } from '../src/systems/inventory.js';
import { personActions } from '../src/systems/factions.js';

const run = (game, seconds) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    // These are about the prisoners; the guard is kept looking the other way.
    while (!smoking(game.state) || !smoking({ ...game.state, time: game.state.time + 1 })) game.state.time += 0.5;
    game.update(1 / 60);
  }
};

// Rooms you can walk into with what you have, repeating until nothing new opens.
function solve(plan) {
  const have = new Set();
  const seen = new Set(['corridor']);
  for (let changed = true; changed; ) {
    changed = false;
    for (const id of [...seen]) {
      for (const o of Object.values(plan[id].objects)) {
        if (o.holds && !have.has(o.holds)) { have.add(o.holds); changed = true; }
        if (o.kind === 'breaker' && have.has('fuse') && !have.has('power')) { have.add('power'); changed = true; }
        if (o.kind !== 'door' || o.cellDoor || seen.has(o.to)) continue;
        if ((o.card && !have.has('card')) || (o.power && !have.has('power'))) continue;
        seen.add(o.to);
        changed = true;
      }
    }
  }
  return seen;
}

test('every floor can be solved, and deeper floors are bigger', () => {
  for (const [floor, count] of [[10, 11], [50, 12], [90, 13]]) {
    for (let n = 0; n < 80; n++) {
      const plan = generateFloor(`x${n}`, floor, 100);
      assert.equal(Object.keys(plan).length, count);
      assert.equal(solve(plan).size, count, `seed x${n} floor ${floor}`);
      for (const room of Object.values(plan)) {
        const doors = Object.values(room.objects).filter((o) => o.kind === 'door');
        assert.equal(new Set(doors.map((o) => o.stand.x)).size, doors.length, `${room.id}: doors overlap`);
        for (const o of Object.values(room.objects)) assert.ok(walkable(o.stand.x, o.stand.y, room), `x${n} ${room.id} ${o.kind}`);
      }
    }
  }
});

function setup(room = 'corridor', floor = 50) {
  const game = new Game(createRun({ seed: 'exp', floor }));
  const s = game.state;
  s.mate.state = 'collapsed';
  s.room = room;
  const events = [];
  game.on((type, data) => events.push({ type, data }));
  return { game, s, events };
}
const use = (game, pred, action, seconds = 8) => {
  const [id] = Object.entries(roomOf(game.state).objects).find(([, o]) => pred(o));
  Object.assign(game.state.player, roomOf(game.state).objects[id].stand);
  game.interact(id, action);
  run(game, seconds);
  return id;
};
const quiet = (s) => peopleOn(s).forEach((p) => (p.state = 'gone'));

test('card, fuse, breaker: the chain opens the archive', () => {
  const { game, s } = setup('gallery');
  quiet(s);
  use(game, (o) => o.to === 'guardpost', 'swipe');
  use(game, (o) => o.to === 'archive', 'check');
  assert.equal(Object.keys(s.opened).length, 0);
  // find the card wherever it was hidden
  const plan = generateFloor(s.seed, s.floor, s.size);
  const [room, holder] = Object.values(plan).flatMap((r) => Object.values(r.objects).map((o) => [r.id, o])).find(([, o]) => o.holds === 'card');
  s.room = room;
  use(game, (o) => o.stand.x === holder.stand.x && o.stand.y === holder.stand.y, 'search');
  assert.ok(s.keys['50:card']);
  s.room = 'gallery';
  use(game, (o) => o.to === 'guardpost', 'swipe');
  s.room = 'guardpost';
  quiet(s);
  use(game, (o) => o.holds === 'fuse', 'search');
  assert.ok(s.keys['50:fuse']);
  s.room = 'generator';
  s.player.x = 800;
  use(game, (o) => o.kind === 'breaker', 'power', 3);
  assert.equal(s.power[50], true);
  s.room = 'gallery';
  assert.deepEqual(actionsOf(s, Object.entries(roomOf(s).objects).find(([, o]) => o.to === 'archive')[0]), ['enter']);
});

test('traps burst on a rhythm, hurt once, and the live plate needs power', () => {
  const { game, s, events } = setup('gallery');
  quiet(s);
  const shock = roomOf(s).hazards.find((h) => h.type === 'shock');
  assert.equal(hazardState(s, shock), null);
  s.power[50] = true;
  Object.assign(s.player, { x: shock.x, y: shock.y });
  const before = s.body.health;
  run(game, 2.6);
  assert.equal(events.filter((e) => e.type === 'burn').length, 1);
  assert.ok(s.body.health < before);
});

test('people catch you stealing: a warning, then trouble', () => {
  const { game, s, events } = setup('common');
  const p = peopleOn(s).find((o) => o.role === 'trader');
  p.traits.aggression = 0.9;
  use(game, (o) => o.kind === 'lockers', 'search', 4);
  assert.equal(p.thefts, 1);
  assert.equal(s.fight, null);
  const table = Object.entries(roomOf(s).objects).find(([, o]) => o.kind === 'table')[0];
  s.loot[`${s.floor}:${s.room}:${table}`] = ['bread']; // something there to be caught taking
  use(game, (o) => o.kind === 'table', 'search', 8);
  assert.ok(events.some((e) => e.type === 'say' && e.data.key === 'thief'));
  assert.equal(s.fight?.npc, p.id);
});

test('a drawn weapon is noticed, and dropped food is a bribe', () => {
  const { game, s, events } = setup('common');
  const p = peopleOn(s).find((o) => o.role === 'trader');
  Object.assign(s.player, { x: p.x - 100, y: p.y });
  s.inventory[1] = { id: 'pipe', qty: 1, fresh: null, dur: 9, equipped: true };
  run(game, 1);
  assert.ok(events.some((e) => e.data?.key === 'weapon'));
  delete s.inventory[1].equipped;
  p.body.hunger = 30;
  p.demand = 16; // the way round a wall is longer
  s.inventory[2] = { id: 'bread', qty: 1, fresh: 1 };
  Object.assign(s.player, { x: 420, y: 560 });
  game.dropSlot(2);
  run(game, 12);
  assert.equal(groundHere(s).length, 0);
  assert.equal(p.demand, 0);
  assert.ok(p.pocket.some((i) => i.id === 'bread'));
});

test('news of a killing frightens the timid', () => {
  const { game, s, events } = setup('corridor');
  s.kills = 1;
  s.room = 'corridor';
  const p = peopleOn(s).find((o) => o.role === 'trader');
  p.traits.fear = 0.9;
  p.pocket = [{ id: 'biscuit', fresh: 1 }];
  game.goRoom('common');
  assert.ok(events.some((e) => e.data?.key === 'afraid'));
  assert.equal(groundHere(s).length, 1);
});

test('you can run from a fight through a door, and the hot-headed follow', () => {
  const { game, s } = setup('common');
  const p = peopleOn(s).find((o) => o.role === 'trader');
  p.traits.aggression = 0.9;
  Object.assign(s.player, { x: p.x - 100, y: p.y });
  game.deal(p.id, 'attack');
  s.fight.them.cd = 1e9;
  const [door] = Object.entries(roomOf(s).objects).find(([, o]) => o.to === 'corridor');
  assert.equal(game.flee(door), true);
  quiet({ ...s, people: {}, floor: s.floor, turf: s.turf }); // leave the guard out of it
  for (const o of peopleOn(s)) if (o !== p) o.state = 'gone';
  run(game, 4);
  assert.equal(s.room, 'corridor');
  run(game, 3);
  assert.equal(p.room, 'corridor');
  assert.equal(s.fight?.npc, p.id);
});

test('a hungry cellmate eats off the floor, and raids your chest if they distrust you', () => {
  const { game, s } = setup('cell');
  Object.assign(s.mate, { state: 'idle', trust: 0 });
  s.mate.body.hunger = 20;
  s.chest[0] = { id: 'bread', qty: 2, fresh: 1 };
  s.room = 'corridor';
  quiet(s);
  game.passTime(1.2, false);
  assert.equal(s.chest[0].qty, 1);
  assert.deepEqual(s.raided, ['bread']);
  s.mate.trust = 60;
  s.mate.body.hunger = 20;
  game.passTime(1, false);
  assert.equal(s.chest[0].qty, 1);
});

test('floor events are reproducible and the first day is quiet', () => {
  const s = createRun({ seed: 'ev', floor: 30 });
  assert.equal(eventOn(s), null);
  const seen = new Set();
  for (let day = 2; day < 80; day++) {
    s.clock.day = day;
    seen.add(eventOn(s));
    assert.equal(eventOn(s), eventOn(s));
  }
  assert.deepEqual([...seen].sort(), ['blackout', 'riot', 'tension', 'truce', null].sort());
});

test('the new reactions have lines in both languages', () => {
  for (const lang of ['vi', 'en']) for (const k of ['caught', 'thief', 'weapon', 'grateful', 'heal', 'afraid', 'avenge', 'heard', 'chase']) assert.ok(FACTION_LINES[lang].any[k]?.length);
});

test('R runs for the nearest open door, and people keep off the traps', () => {
  const { game } = setup('gallery', 90);
  const room = roomOf(game.state);
  const [h] = room.hazards;
  assert.ok(!walkable(h.x, h.y, safeRoom(room, { x: 400, y: 500 })));
  assert.equal(safeRoom(room, h), room, 'someone already on it can still step off');
  assert.equal(game.fleeNearest(), false, 'nothing to flee from');
  game.state.fight = { npc: peopleOn(game.state)[0].id };
  assert.equal(game.fleeNearest(), true);
  assert.ok(game.path.length);
});

test('an errand is offered, taken, delivered and paid, or held against you when late', () => {
  const { game, s } = setup('common', 30);
  const p = peopleOn(s).find((q) => q.room === 'common');
  Object.assign(s.player, { x: p.x + 80, y: p.y });
  game.deal(p.id, 'askJob');
  assert.deepEqual(personActions(s, p), ['takeJob', 'passJob']);
  game.deal(p.id, 'takeJob');
  assert.equal(s.jobs[0].person, p.id);
  assert.ok(!personActions(s, p).includes('deliver'));
  for (let i = 0; i < s.jobs[0].qty; i++) addItem(s.inventory, s.jobs[0].want);
  const rep = s.factions[p.faction].rep;
  const { reward } = s.jobs[0];
  game.deal(p.id, 'deliver');
  assert.equal(s.jobs.length, 0);
  assert.equal(s.factions[p.faction].rep, rep + 12);
  assert.ok(reward.every((id) => s.inventory.some((it) => it?.id === id)));
  assert.ok(!personActions(s, p).includes('askJob'), 'one errand a day from each person');

  s.clock.day += 1;
  game.deal(p.id, 'askJob');
  game.deal(p.id, 'takeJob');
  s.clock.day = s.jobs[0].due + 1;
  jobNewDay(game);
  assert.equal(s.jobs.length, 0);
});
