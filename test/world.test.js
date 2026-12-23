// The guard, the things that turn up, what you think, and how little there is to find.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game } from '../src/systems/game.js';
import { createSaveStore } from '../src/core/save.js';
import { addItem, createInventory } from '../src/systems/inventory.js';
import { countOf } from '../src/systems/schemes.js';
import { roomOf, floorPlan, actionsOf, allowedArea, isAllowed, AREAS } from '../src/systems/floorgen.js';
import { smoking, UNSEEN_SECONDS, BRAWL_SECONDS } from '../src/systems/warden.js';
import { HAPPENINGS, BRICK, begin, HAPPENING_SECONDS } from '../src/systems/happenings.js';
import { nextThought, THOUGHT_KEYS, GAP_SECONDS } from '../src/systems/thoughts.js';
import { CELL_ROOM, walkable } from '../src/data/room.js';
import { STRINGS } from '../src/data/strings.js';

function setup(seed = 'world', floor = 30) {
  const game = new Game(createRun({ seed, floor }));
  const s = game.state;
  const events = [];
  game.on((type, data) => events.push({ type, data }));
  s.inventory.splice(0, 8, ...createInventory());
  s.mate.state = 'collapsed';
  Object.assign(s.body, { health: 100, hunger: 90, thirst: 90, stamina: 100 });
  s.clock.hour = 14;
  return { game, s, events };
}
const run = (game, seconds) => {
  for (let t = 0; t < seconds; t += 0.05) game.update(0.05);
};
// Put the clock where the guard is facing you (or not) for the next few seconds.
const guard = (s, looking) => {
  while (smoking(s) === looking || smoking({ ...s, time: s.time + 4 }) === looking) s.time += 0.5;
};
const give = (game, ...ids) => ids.forEach((id) => assert.ok(addItem(game.state.inventory, id), id));
const door = (s, to) => Object.entries(roomOf(s).objects).find(([, o]) => o.to === to)[0];
const forbidden = (s) => AREAS.find((r) => floorPlan(s.seed, s.floor, s.size)[r] && !isAllowed(s, r));

test('one area a day: every step on the way to it is permitted', () => {
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    const { s } = setup(`a${i}`, 1 + i);
    const area = allowedArea(s);
    seen.add(area);
    const rooms = floorPlan(s.seed, s.floor, s.size);
    for (let at = area; at !== 'corridor'; ) {
      const parent = rooms[at].objects.door0.to;
      assert.ok(isAllowed(s, at), `${at} on the way to ${area}`);
      at = parent;
    }
    assert.ok(forbidden(s));
  }
  assert.equal(seen.size, AREAS.length, 'every kind of area has its day somewhere');
});

test('a guard follows you outside and will not let you past, unless his back is turned', () => {
  const { game, s, events } = setup();
  game.goRoom('corridor');
  run(game, 0.2);
  assert.equal(s.warden.room, 'corridor');
  Object.assign(s.player, { x: 300, y: 700 });
  Object.assign(s.warden, { x: 1100, y: 700 });
  guard(s, true);
  run(game, 4);
  assert.ok(Math.abs(s.warden.x - s.player.x) < 200, 'he walks after you');
  assert.ok(walkable(s.warden.x, s.warden.y, roomOf(s)));
  game.goRoom('common');
  run(game, 0.2);
  assert.equal(s.warden.room, 'common');
  const bad = forbidden(s) === 'common' ? null : Object.values(roomOf(s).objects).find((o) => o.kind === 'door' && !isAllowed(s, o.to));
  s.opened[`${s.floor}:common:${door(s, bad.to)}`] = true;
  Object.assign(s.player, bad.stand);
  guard(s, true);
  game.interact(door(s, bad.to), 'enter');
  run(game, 0.3);
  assert.equal(s.room, 'common');
  assert.ok(events.some((e) => e.type === 'warden' && e.data === 'stop'));
  const health = s.body.health;
  game.interact(door(s, bad.to), 'enter');
  run(game, 0.3);
  assert.ok(s.body.health < health, 'the second time he uses the pipe');
  guard(s, false);
  game.interact(door(s, bad.to), 'enter');
  run(game, 0.3);
  assert.equal(s.room, bad.to);
});

test('gone too long and you are dragged home without your tools', () => {
  const { game, s, events } = setup();
  s.room = forbidden(s);
  give(game, 'wire', 'bread');
  run(game, UNSEEN_SECONDS - 2);
  assert.notEqual(s.room, 'cell');
  run(game, 4);
  assert.equal(s.room, 'cell');
  assert.equal(countOf(s, 'wire'), 0);
  assert.equal(countOf(s, 'bread'), 1);
  assert.ok(events.some((e) => e.type === 'warden' && e.data === 'caught'));
});

test('he takes a drawn weapon and ends a fight', () => {
  const { game, s, events } = setup();
  game.goRoom('corridor');
  s.inventory[0] = { id: 'shiv', qty: 1, fresh: null, dur: 8, equipped: true };
  guard(s, true);
  run(game, 3.5);
  assert.equal(countOf(s, 'shiv'), 0);
  s.fight = { npc: null, by: 'you', you: {}, them: {}, far: 0, time: BRAWL_SECONDS + 1 };
  s.mate = null;
  guard(s, true);
  game.update(0.001);
  assert.ok(events.some((e) => e.type === 'warden' && e.data === 'enough') || s.fight === null);
});

test('every happening is something you can see and go to, and it does not wait for ever', () => {
  const needs = { bag: 'wire', leak: 'bottle', hand: 'bread' };
  for (const id of [...HAPPENINGS, 'brick']) {
    const { game, s } = setup();
    assert.ok(CELL_ROOM.objects[id], id);
    assert.deepEqual(actionsOf(s, id), []);
    if (needs[id]) give(game, needs[id]);
    begin(game, id);
    const [action] = actionsOf(s, id);
    Object.assign(s.player, CELL_ROOM.objects[id].stand);
    game.interact(id, action);
    run(game, 4);
    assert.equal(s.happening, null, id);
  }
  const { game, s } = setup();
  begin(game, 'parcel');
  run(game, HAPPENING_SECONDS + 1);
  assert.equal(s.happening, null);
});

test('the loose brick gives more each of the three times', () => {
  const { game, s } = setup();
  for (let i = 0; i < BRICK.length; i++) {
    begin(game, 'brick');
    s.body.stamina = 100;
    Object.assign(s.player, CELL_ROOM.objects.brick.stand);
    game.interact('brick', 'takeBrick');
    run(game, 4);
  }
  assert.equal(s.thread, 3);
  assert.equal(countOf(s, 'masterpick'), 1);
});

test('things turn up over the days, not all the time', () => {
  const { game, s } = setup();
  let seen = 0;
  for (let day = 2; day < 40; day++) {
    Object.assign(s.clock, { day, hour: 20.5 });
    s.inspected = day;
    game.update(0.05);
    if (s.happening) seen++;
    s.happening = null;
  }
  assert.ok(seen > 8 && seen < 32, String(seen));
});

test('thoughts come seldom, never repeat soon, and exist in both languages', () => {
  for (const lang of ['vi', 'en']) for (const key of THOUGHT_KEYS) assert.ok(STRINGS[lang].thoughts[key], `${lang} ${key}`);
  const { s } = setup();
  Object.assign(s.body, { thirst: 10, hunger: 10 });
  const memory = {};
  const heard = [];
  for (let now = 0; now < 400; now += 1) {
    const key = nextThought(s, memory, now);
    if (key) heard.push([now, key]);
  }
  assert.equal(new Set(heard.map(([, k]) => k)).size, heard.length);
  assert.ok(heard.length <= 400 / GAP_SECONDS + 1);
  for (let i = 1; i < heard.length; i++) assert.ok(heard[i][0] - heard[i - 1][0] >= GAP_SECONDS);
});

test('the sheet on the wall can be read, and a version 13 save loses its text events', () => {
  const { game, s, events } = setup();
  Object.assign(s.player, CELL_ROOM.objects.rules.stand);
  game.interact('rules', 'read');
  run(game, 0.3);
  assert.ok(s.rulesRead);
  assert.ok(events.some((e) => e.type === 'rules'));
  const map = new Map();
  const store = createSaveStore({ getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) });
  Object.assign(s, { encounter: 'knock', encounterDay: 1, hintIndex: 2 });
  for (const k of ['happening', 'happeningDay', 'warden', 'unseen', 'rulesRead']) delete s[k];
  store.saveRun(s);
  map.set('horong.run', JSON.stringify({ ...JSON.parse(map.get('horong.run')), v: 13 }));
  const loaded = store.loadRun();
  assert.equal(loaded.encounter, undefined);
  assert.deepEqual([loaded.happening, loaded.warden, loaded.unseen, loaded.rulesRead], [null, null, 0, false]);
});

test('every source file parses, menus and screen code included', async () => {
  const { readdirSync } = await import('node:fs');
  const { execFileSync } = await import('node:child_process');
  for (const f of readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.js'))) execFileSync(process.execPath, ['--check', `src/${f}`]);
});
