import { smoking } from '../src/systems/warden.js';
import { join, dole, betray, RIVAL } from '../src/systems/membership.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game } from '../src/systems/game.js';
import { peopleOn, peopleHere, personActions, holderOf, standing, skimOf } from '../src/systems/factions.js';
import { rollCargo } from '../src/systems/supply.js';
import { walkable } from '../src/data/room.js';
import { roomOf } from '../src/systems/floorgen.js';
import { FACTIONS, FACTION_IDS } from '../src/data/factions.js';
import { FACTION_LINES } from '../src/data/dialogue.js';
import { STRINGS } from '../src/data/strings.js';
import { ITEMS } from '../src/data/items.js';
import { createSaveStore } from '../src/core/save.js';
import { hashSeed } from '../src/core/rng.js';

const DT = 1 / 60;
const run = (game, seconds) => {
  for (let t = 0; t < seconds; t += DT) {
    // These are about the prisoners; the guard is kept looking the other way.
    while (!smoking(game.state) || !smoking({ ...game.state, time: game.state.time + 1 })) game.state.time += 0.5;
    game.update(DT);
  }
};

// Standing in front of the floor's guard or trader, with a chosen faction in charge.
function meet(faction, role = 'trader', { rep = 0 } = {}) {
  const game = new Game(createRun({ seed: 'fac', floor: 30 }));
  const s = game.state;
  s.turf[30] = faction;
  s.factions[faction].rep = rep;
  const p = peopleOn(s).find((o) => o.role === role);
  s.room = p.room;
  Object.assign(s.player, { x: p.x - 85, y: p.y });
  const events = [];
  game.on((type, data) => events.push({ type, data }));
  return { game, s, p, events };
}

test('every faction has goods, lines and names in both languages', () => {
  for (const id of FACTION_IDS) {
    for (const item of Object.keys(FACTIONS[id].goods)) assert.ok(ITEMS[item], item);
    for (const lang of ['vi', 'en']) {
      assert.ok(FACTION_LINES[lang][id]);
      assert.ok(STRINGS[lang].faction[id]);
    }
  }
});

test('people are reproducible, wear their colours and stand on open floor', () => {
  for (let n = 0; n < 60; n++) {
    const s = createRun({ seed: `p${n}` });
    for (const p of peopleOn(s)) {
      s.room = p.room;
      assert.ok(walkable(p.x, p.y, roomOf(s)), `p${n} ${p.room}`);
      assert.equal(p.character.shirt, FACTIONS[p.faction].color);
    }
    assert.equal(peopleOn(s)[0].faction, holderOf(s));
  }
});

test('barter swaps goods of fair value and earns a little goodwill', () => {
  const { game, s, p } = meet('council');
  p.pocket = [{ id: 'biscuit', fresh: 1 }];
  s.inventory[1] = { id: 'can', qty: 1, fresh: 1 };
  game.deal(p.id, 'trade', 1);
  assert.equal(p.offer?.take, 'biscuit');
  game.deal(p.id, 'accept');
  assert.ok(s.inventory.some((i) => i?.id === 'biscuit'));
  assert.ok(p.pocket.some((i) => i.id === 'can'));
  assert.ok(s.factions.council.rep > 0);
});

test('a guard collects a toll: paying clears it, refusing costs standing', () => {
  const paid = meet('gatherers', 'guard');
  paid.s.room = 'common';
  paid.s.inventory[1] = { id: 'bread', qty: 2, fresh: 1 };
  paid.game.goRoom('corridor');
  assert.ok(paid.p.demand > 0);
  paid.game.deal(paid.p.id, 'pay');
  run(paid.game, 8);
  assert.equal(paid.p.paidDay, 1);
  assert.equal(paid.s.inventory[1].qty, 1);
  paid.game.goRoom('common');
  paid.game.goRoom('corridor');
  assert.equal(paid.p.demand, 0);

  const not = meet('gatherers', 'guard');
  not.s.room = 'common';
  not.game.goRoom('corridor');
  not.p.traits.aggression = 0.9;
  run(not.game, 11);
  assert.ok(not.s.factions.gatherers.rep < 0);
  assert.equal(not.s.fight?.npc, not.p.id);
});

test('enemies attack on sight and friends hand you something', () => {
  const foe = meet('gatherers', 'guard', { rep: -60 });
  foe.p.traits.aggression = 0.9;
  foe.s.room = 'common';
  foe.game.goRoom('corridor');
  assert.equal(foe.s.fight?.npc, foe.p.id);

  const friend = meet('protectors', 'trader', { rep: 60 });
  friend.s.room = 'corridor';
  friend.game.goRoom('common');
  assert.ok(friend.events.some((e) => e.type === 'found'));
});

test('you can fight a faction member; yield, mercy, robbery and killing all count', () => {
  const beaten = meet('gatherers');
  const { game, s, p } = beaten;
  p.traits.fear = 1;
  p.traits.aggression = 0;
  p.body.health = 40;
  game.deal(p.id, 'attack');
  assert.equal(s.fight?.npc, p.id);
  assert.ok(s.factions.gatherers.rep <= -25);
  assert.deepEqual(personActions(s, p), ['truce', 'appease', 'surrender']);
  s.fight.them.cd = 1e9;
  game.fightMove('light');
  run(game, 1.2);
  assert.equal(p.state, 'yield');
  assert.equal(s.mate.body.health > 50, true);
  const rep = s.factions.gatherers.rep;
  game.deal(p.id, 'strip');
  run(game, 1);
  assert.equal(p.state, 'gone');
  assert.ok(s.factions.gatherers.rep < rep);
  assert.equal(peopleHere(s).includes(p), false);

  const dead = meet('cult');
  dead.p.body.health = 2;
  dead.p.traits.fear = 0;
  dead.game.deal(dead.p.id, 'attack');
  dead.s.fight.them.cd = 1e9;
  dead.game.fightMove('heavy');
  run(dead.game, 1.5);
  assert.equal(dead.p.state, 'dead');
  assert.equal(dead.s.kills, 1);
  assert.ok(dead.s.factions.cult.rep <= -60);
});

test('a faction member who beats you takes food and leaves you alive', () => {
  const { game, s, p } = meet('gatherers', 'guard');
  s.inventory[1] = { id: 'bread', qty: 3, fresh: 1 };
  s.body.health = 16;
  p.traits.aggression = 1;
  p.traits.fear = 0;
  game.deal(p.id, 'attack');
  run(game, 14);
  assert.equal(s.dead, null);
  assert.equal(s.fight, null);
  assert.ok(p.pocket.some((i) => i.id === 'bread'));
});

test('the holders skim the cage unless they like you', () => {
  const { s } = meet('gatherers');
  assert.equal(skimOf(s), 2);
  const count = (skim) => rollCargo('x', 10, 3, 'standard', 1, 10, skim).filter(Boolean).length;
  assert.equal(count(2), count(0) - 2);
  s.factions.gatherers.rep = 50;
  assert.equal(standing(s, 'gatherers'), 'friendly');
  assert.equal(skimOf(s), 0);
});

test('power shifts over the days and floors change hands', () => {
  const game = new Game(createRun({ seed: 'days', floor: 30 }));
  const s = game.state;
  const holders = new Set();
  for (let d = 0; d < 80; d++) {
    game.passTime(24, false);
    Object.assign(s.body, { health: 100, hunger: 100, thirst: 100 });
    holders.add(holderOf(s));
  }
  assert.ok(holders.size > 1);
  for (const id of FACTION_IDS) assert.ok(s.factions[id].power >= 1 && s.factions[id].power <= 6);
});

test('a Phase 4 save gains factions', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const old = createRun({ seed: 'v4', floor: 30 });
  for (const k of ['factions', 'turf', 'people']) delete old[k];
  const body = JSON.stringify(old);
  data.set('horong.run', JSON.stringify({ v: 4, sum: hashSeed(body), body }));
  const loaded = createSaveStore(storage).loadRun();
  assert.equal(Object.keys(loaded.factions).length, 5);
  run(new Game(loaded), 2);
});

test('joining gets a daily ration, costs a rival and ends if you turn on them', () => {
  const s = createRun({ seed: 'join', floor: 30 });
  const game = new Game(s);
  s.room = 'common';
  const p = peopleOn(s).find((q) => q.role === 'trader');
  assert.ok(!personActions(s, p).includes('join'));
  s.factions[p.faction].rep = 40;
  const rival = s.factions[RIVAL[p.faction]].rep;
  join(game, p);
  assert.equal(s.member, p.faction);
  assert.equal(s.factions[RIVAL[p.faction]].rep, rival - 35);
  dole(game, p);
  assert.ok(s.inventory.some((it) => it?.id === 'bread'));
  assert.ok(!personActions(s, p).includes('dole'), 'once a day');
  betray(game, p.faction);
  assert.equal(s.member, null);
});
