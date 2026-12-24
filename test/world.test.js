// The guard, the things that turn up, what you think, and how little there is to find.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game } from '../src/systems/game.js';
import { createSaveStore } from '../src/core/save.js';
import { addItem, createInventory } from '../src/systems/inventory.js';
import { countOf } from '../src/systems/schemes.js';
import { roomOf, floorPlan, actionsOf, allowedArea, isAllowed, AREAS, eventOn } from '../src/systems/floorgen.js';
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
  const needs = { bag: 'wire', leak: 'bottle', hand: 'bread', smoke: 'cloth', string: 'bread' };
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

test('under his eye from close by, prisoners let you be and a fight between them breaks up', async () => {
  const { lawNear, LAW_REACH } = await import('../src/systems/warden.js');
  const { peopleOn } = await import('../src/systems/factions.js');
  const { game, s } = setup();
  game.goRoom('corridor');
  const p = peopleOn(s).find((o) => o.room === 'corridor');
  p.demand = 5;
  p.paidDay = s.clock.day;
  run(game, 0.2);
  Object.assign(s.player, { x: p.x - 140, y: p.y });
  Object.assign(s.warden, { x: p.x - 180, y: p.y });
  guard(s, true);
  assert.ok(lawNear(s, p));
  const left = p.demand;
  run(game, 2);
  assert.equal(p.demand, left, 'the demand waits');
  guard(s, false);
  run(game, 1);
  assert.ok(p.demand < left, 'and goes on when his back is turned');
  Object.assign(s.warden, { x: p.x - LAW_REACH - 50, y: p.y });
  guard(s, true);
  assert.equal(lawNear(s, p), false);
});

test('he walks round furniture instead of standing behind it', () => {
  const { game, s } = setup();
  game.goRoom('common');
  run(game, 0.2);
  const room = roomOf(s);
  const block = room.obstacles[0];
  assert.ok(block);
  const y = Math.min(840, Math.max(480, (block.y1 + block.y2) / 2));
  const [a, b] = [block.x1 - 30, block.x2 + 30];
  Object.assign(s.warden, { x: a, y, path: [] });
  Object.assign(s.player, { x: Math.min(1400, b + 220), y });
  guard(s, true);
  for (let i = 0; i < 100; i++) {
    game.update(0.05);
    assert.ok(walkable(s.warden.x, s.warden.y, room), `inside furniture at ${s.warden.x},${s.warden.y}`);
  }
  assert.ok(Math.hypot(s.warden.x - s.player.x, s.warden.y - s.player.y) < 170);
});

const { incidentToday, incidentHere, incidentActions, INCIDENTS, PIPE_DAYS } = await import('../src/systems/incidents.js');

// A day on which the wanted thing is lying about, with you standing in that room.
function findDay(id) {
  const t = setup();
  t.s.elder.stage = 'over'; // he would take the spot
  for (let day = 2; day < 400; day++) {
    t.s.clock.day = day;
    const it = incidentToday(t.s);
    if (it?.id !== id || (it.room === 'corridor' && eventOn(t.s) === 'riot')) continue;
    t.game.goRoom(it.room);
    run(t.game, 0.2);
    for (const p of Object.values(t.s.people[t.s.floor]?.list ?? [])) p.state = 'gone';
    Object.assign(t.s.player, roomOf(t.s).objects.incident.stand);
    t.s.inspected = day;
    return t;
  }
  assert.fail(`never ${id}`);
}
const does = (t, action, looking = false) => {
  guard(t.s, looking);
  assert.ok(incidentActions(t.s).includes(action), action);
  t.game.interact('incident', action);
  for (let i = 0; i < 80; i++) t.game.update(0.05);
};

test('every find outside can be reached, has its choices named, and is gone once dealt with', () => {
  const needs = { starved: 'bread', candles: 'bread', burst: 'cloth' };
  for (const id of INCIDENTS) {
    const t = findDay(id);
    assert.ok(walkable(t.s.player.x, t.s.player.y, roomOf(t.s)), id);
    if (needs[id]) give(t.game, needs[id]);
    for (const a of incidentActions(t.s)) for (const lang of ['vi', 'en']) assert.ok(STRINGS[lang].action[a], `${lang} ${a}`);
    does(t, incidentActions(t.s)[0]);
    assert.equal(incidentHere(t.s), null, id);
    assert.deepEqual(actionsOf(t.s, 'incident'), [], id);
  }
});

test('a fed stranger leaves something inside your door the next day', () => {
  const t = findDay('starved');
  give(t.game, 'bread');
  does(t, 'feed');
  t.game.goRoom('cell');
  run(t.game, 0.2);
  assert.equal(t.s.ground[`${t.s.floor}:cell`]?.length ?? 0, 0, 'not today');
  t.s.clock.day += 1;
  run(t.game, 0.2);
  assert.deepEqual(t.s.ground[`${t.s.floor}:cell`].map((g) => g.id), ['wire', 'medicine']);
  assert.equal(t.s.owed.length, 0);
});

test('grabbing from the crate in front of him hurts; with his back turned it pays', () => {
  const seen = findDay('crate');
  does(seen, 'loot', true);
  assert.ok(seen.s.body.health < 90 && seen.s.suspicion > 0);
  assert.equal(countOf(seen.s, 'can'), 0);
  const unseen = findDay('crate');
  does(unseen, 'loot');
  assert.equal(countOf(unseen.s, 'can'), 1);
});

test('handing his keys back buys longer cigarettes, for that day only', () => {
  const t = findDay('keys');
  const share = () => {
    let n = 0;
    for (let i = 0; i < 180; i++) n += smoking({ ...t.s, time: i / 10 });
    return n;
  };
  const before = share();
  does(t, 'returnKeys');
  assert.ok(share() > before);
  t.s.clock.day += 1;
  assert.equal(share(), before);
});

test('a bound pipe fills yours twice as fast for a few days, and a chalk mark leads to a hoard', () => {
  const t = findDay('burst');
  give(t.game, 'cloth');
  does(t, 'wrapPipe');
  assert.equal(t.s.pipeUntil, t.s.clock.day + PIPE_DAYS);
  t.s.drip = 0;
  t.game.passTime(1, false);
  assert.ok(Math.abs(t.s.drip - 2) < 0.01, String(t.s.drip));

  const c = findDay('chalk');
  does(c, 'followMark');
  c.game.goRoom(c.s.trail.room);
  Object.assign(c.s.player, roomOf(c.s).objects.incident.stand);
  does(c, 'liftTile');
  assert.equal(c.s.trail, null);
  assert.equal(countOf(c.s, 'jerky'), 1);
});

test('on every floor and many seeds, each room that can hold a find has a walkable spot for it', async () => {
  const { floorPlan, AREAS } = await import('../src/systems/floorgen.js');
  for (const size of ['small', 'medium', 'large']) {
    for (let n = 0; n < 40; n++) {
      for (let floor = 1; floor <= 6; floor++) {
        const rooms = floorPlan(`find-${n}`, floor, size);
        for (const id of ['corridor', ...AREAS].filter((r) => rooms[r])) {
          const o = rooms[id].objects.incident;
          assert.ok(o, `${size} ${n} ${floor} ${id}`);
          assert.ok(walkable(o.stand.x, o.stand.y, rooms[id]), `blocked: ${size} ${n} ${floor} ${id}`);
        }
      }
    }
  }
});

test('a version 14 save gains the new fields', async () => {
  const { createSaveStore, SAVE_VERSION } = await import('../src/core/save.js');
  const { hashSeed } = await import('../src/core/rng.js');
  const { game } = setup();
  const old = structuredClone(game.state);
  old.action = null;
  for (const k of ['handled', 'owed', 'trail', 'favor', 'pipeUntil', 'elder']) delete old[k];
  const m = new Map();
  const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  const store = createSaveStore(storage);
  store.saveRun(game.state);
  const [key] = m.keys();
  const body = JSON.stringify(old);
  m.set(key, JSON.stringify({ v: 14, sum: hashSeed(body), body }));
  const next = store.loadRun();
  assert.deepEqual(next.owed, []);
  assert.equal(next.elder.stage, 'tally');
  assert.ok(SAVE_VERSION > 14);
});

test('in a riot the corridor burns: the fire bites, and water gets you what is behind it', () => {
  const t = setup();
  t.s.elder.stage = 'over';
  t.s.clock.day = 2;
  while (eventOn(t.s) !== 'riot') t.s.clock.day += 1;
  t.game.goRoom('corridor');
  for (const p of t.s.people[t.s.floor]?.list ?? []) p.state = 'gone';
  Object.assign(t.s.player, { x: 1330, y: 800 });
  const before = t.s.body.health;
  run(t.game, 0.1);
  assert.ok(t.s.body.health < before);
  assert.equal(incidentHere(t.s), 'barricade');
  Object.assign(t.s.player, roomOf(t.s).objects.incident.stand);
  give(t.game, 'water');
  does(t, 'douse');
  assert.equal(countOf(t.s, 'ration'), 1);
  assert.equal(countOf(t.s, 'bottle'), 1);
  assert.equal(incidentHere(t.s), null);
});

test('crowded by him, a prisoner edges away', () => {
  const { game, s } = setup();
  game.goRoom('corridor');
  run(game, 0.2);
  const p = s.people[s.floor].list.find((o) => o.room === 'corridor');
  Object.assign(p, { x: 800, y: 660, state: 'idle', demand: 0 });
  Object.assign(s.player, { x: 700, y: 760 });
  Object.assign(s.warden, { x: 720, y: 660, path: [] });
  guard(s, true);
  run(game, 0.5);
  assert.ok(Math.hypot(p.x - s.warden.x, p.y - s.warden.y) > 90);
});
