import { invite, escort, follow } from '../src/systems/companion.js';
import { peopleOn } from '../src/systems/factions.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game } from '../src/systems/game.js';
import { createCellmate, cageArrived, cageLeft } from '../src/systems/cellmate.js';
import { socialActions } from '../src/systems/social.js';
import { createSaveStore } from '../src/core/save.js';
import { hashSeed } from '../src/core/rng.js';
import { PERSONALITIES } from '../src/data/cellmates.js';
import { LINES } from '../src/data/dialogue.js';
import { STRINGS } from '../src/data/strings.js';

const run = (game, seconds, input) => {
  for (let t = 0; t < seconds; t += 0.05) game.update(0.05, input);
};

// A game with the neighbour standing next to the player, with chosen traits.
function setup({ traits = {}, ...mate } = {}, seed = 'mate') {
  const game = new Game(createRun({ seed, floor: 40 }));
  const m = game.state.mate;
  Object.assign(m.traits, traits);
  Object.assign(m, { x: 720, y: 660, pocket: [], think: 999, ...mate });
  const events = [];
  game.on((type, data) => events.push({ type, data }));
  return { game, m, s: game.state, events };
}
const unit = (id, fresh = 1) => ({ id, fresh });
const said = (events) => events.filter((e) => e.type === 'say').map((e) => e.data.key);

test('cellmates vary, are reproducible, and every line exists in every language', () => {
  const people = Array.from({ length: 40 }, (_, i) => createCellmate(`s${i}`));
  assert.deepEqual(createCellmate('s1'), createCellmate('s1'));
  assert.ok(new Set(people.map((p) => p.type)).size === Object.keys(PERSONALITIES).length);
  assert.ok(new Set(people.map((p) => p.character.name)).size > 30);
  for (const lang of Object.keys(STRINGS)) {
    for (const key of Object.keys(LINES.vi)) {
      assert.ok(LINES[lang][key]?.any?.length, `${lang}.${key}`);
    }
  }
  assert.equal(new Set(Object.values(PERSONALITIES).map((p) => p.voice.pitch)).size, 6);
});

test('they take from the cage by themselves, and greed takes more', () => {
  const taken = (traits) => {
    let total = 0;
    for (let i = 0; i < 6; i++) {
      const { game, s } = setup({ traits, think: 0 }, `cage${i}`);
      game.on((type) => type === 'mateGrab' && total++);
      s.player.x = 300;
      run(game, 12 + 40);
    }
    return total;
  };
  const greedy = taken({ greed: 1, kindness: 0, fear: 0 });
  const kind = taken({ greed: 0.1, kindness: 1, fear: 0.3 });
  assert.ok(greedy > kind && kind > 0, `${greedy} vs ${kind}`);
});

test('giving is remembered and builds trust; spoiled food destroys it', () => {
  const { game, m, s } = setup({ trust: 0 });
  m.body.hunger = 20;
  s.inventory[1] = { id: 'bread', qty: 1, fresh: 1 };
  game.social('give', 1);
  assert.ok(m.trust > 5);
  assert.ok(m.memory.some((e) => e.type === 'gave'));
  assert.ok(m.body.hunger > 35);
  assert.equal(s.inventory[1], null);
  const before = m.trust;
  s.inventory[1] = { id: 'bread', qty: 1, fresh: 0 };
  game.social('give', 1);
  assert.ok(m.trust < before);
});

test('they react when you go through their things', () => {
  const { game, m, events } = setup({ trust: 0, traits: { aggression: 0.9 } });
  m.pocket = [unit('can')];
  game.interact('bedroll', 'rifle');
  run(game, 8);
  assert.ok(game.state.inventory.some((i) => i?.id === 'can'));
  assert.ok(m.trust <= -30);
  assert.ok(m.memory.some((e) => e.type === 'robbed'));
  assert.ok(said(events).includes('caught'));
  assert.ok(game.state.fight, 'they fight for it');
});

test('barter swaps real items both ways', () => {
  const { game, m, s } = setup({ trust: 20, traits: { honesty: 1 } });
  m.pocket = [unit('apple')];
  s.inventory[1] = { id: 'can', qty: 1, fresh: 1 };
  game.social('trade', 1);
  assert.equal(m.offer.take, 'apple');
  assert.deepEqual(socialActions(s), ['accept', 'decline']);
  game.social('accept');
  assert.ok(s.inventory.some((i) => i?.id === 'apple'));
  assert.ok(!s.inventory.some((i) => i?.id === 'can'));
  assert.deepEqual(m.pocket.map((i) => i.id), ['can']);
});

test('a split-halves promise breaks if you take more than your half', () => {
  const { game, m, s } = setup({ trust: 40 });
  s.clock.day = 3;
  game.social('pact');
  assert.equal(m.pact, true);
  s.lift.cargo = Array(12).fill(unit('bread'));
  cageArrived(game);
  m.cage.yours = 9;
  m.cage.mine = 1;
  cageLeft(game);
  assert.equal(m.pact, false);
  assert.ok(m.memory.some((e) => e.type === 'brokePact'));
});

test('an aggressive, starving cellmate demands food and refusing starts a fight', () => {
  const { game, m, s } = setup({ trust: -10, think: 0, traits: { aggression: 1 } });
  m.body.hunger = 12;
  s.inventory[1] = { id: 'bread', qty: 1, fresh: 1 };
  run(game, 4);
  assert.ok(m.demand > 0, 'demand made');
  assert.deepEqual(socialActions(s).slice(0, 3), ['give', 'condition', 'lie']);
  game.social('refuse');
  assert.equal(s.fight?.by, 'mate');
});

test('a disloyal cellmate steals while you sleep, once, and you find out on waking', () => {
  const { game, m, s, events } = setup({ trust: -20 });
  m.body.hunger = 30;
  s.clock = { day: 2, hour: 0 };
  s.lift.servedDay = s.lift.warnedDay = 1;
  s.inventory[1] = { id: 'biscuit', qty: 4, fresh: 1 };
  game.interact('bed', 'sleep');
  run(game, 14);
  assert.equal(s.sleeping, null);
  assert.equal(events.filter((e) => e.type === 'stolen').length, 1);
  assert.equal(s.inventory[1].qty, 3);
});

test('collapse, rescue, death and a newcomer', () => {
  const saved = setup({ trust: 0 });
  saved.m.body.thirst = 0;
  run(saved.game, 0.2);
  assert.equal(saved.m.state, 'collapsed');
  saved.s.inventory[1] = { id: 'water', qty: 1, fresh: null };
  saved.game.social('give', 1);
  run(saved.game, 0.2);
  assert.equal(saved.m.state, 'idle');
  assert.ok(saved.m.trust >= 35);

  const { game, m, s } = setup();
  Object.assign(m.body, { health: 0.001, hunger: 0, thirst: 0 });
  run(game, 0.2);
  assert.equal(s.mate.state, 'dead');
  assert.deepEqual(socialActions(s), []);
  s.clock.day += 2;
  run(game, 0.2);
  assert.equal(s.mate.generation, 1);
  assert.equal(s.mate.state, 'idle');
});

test('a Phase 1 save gains a cellmate and a Phase 2 save keeps their memory', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const store = createSaveStore(storage);
  const old = createRun({ seed: 'v1', floor: 30 });
  delete old.mate;
  delete old.missing;
  const body = JSON.stringify(old);
  data.set('horong.run', JSON.stringify({ v: 1, sum: hashSeed(body), body }));
  const loaded = store.loadRun();
  assert.equal(loaded.floor, 30);
  assert.ok(loaded.mate.character.name);
  run(new Game(loaded), 2);

  loaded.mate.trust = 55;
  loaded.mate.memory.push({ type: 'saved', day: 1 });
  store.saveRun(loaded);
  assert.deepEqual(store.loadRun().mate.memory, [{ type: 'saved', day: 1 }]);
  assert.equal(store.loadRun().mate.trust, 55);
});

test('a trusting cellmate follows you out, helps in a fight and goes home hurt', () => {
  const s = createRun({ seed: 'walk', floor: 30 });
  const game = new Game(s);
  s.clock.hour = 14;
  assert.ok(!socialActions(s).includes('invite'));
  s.mate.trust = 50;
  assert.ok(socialActions(s).includes('invite'));
  invite(game);
  game.goRoom('corridor');
  assert.ok(escort(s));
  assert.ok(Math.hypot(s.mate.x - s.player.x, s.mate.y - s.player.y) < 120);
  const p = peopleOn(s).find((q) => q.room === 'corridor');
  p.demand = 0;
  s.fight = { npc: p.id };
  Object.assign(p, { x: s.mate.x + 80, y: s.mate.y });
  const before = p.body.health;
  follow(game, 0.1);
  assert.ok(p.body.health < before);
  s.fight = null;
  s.mate.body.health = 20;
  follow(game, 0.1);
  assert.equal(s.companion, false);
});
