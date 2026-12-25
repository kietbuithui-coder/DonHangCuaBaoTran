import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, createRun } from '../src/systems/game.js';
import { eventOn, allowedArea } from '../src/systems/floorgen.js';
import { incidentHere, incidentActions } from '../src/systems/incidents.js';
import { thieves, LINGER } from '../src/systems/society.js';
import { personActions, peopleOn, peopleHere } from '../src/systems/factions.js';
import { addItem } from '../src/systems/inventory.js';

const run = (game, seconds) => { for (let t = 0; t < seconds; t += 0.05) game.update(0.05); };

function riot() {
  for (let n = 0; n < 40; n++) {
    const game = new Game(createRun({ seed: `riot${n}`, floor: 30 }));
    const s = game.state;
    for (let day = 2; day < 60; day++) {
      s.clock.day = day;
      if (eventOn(s) !== 'riot') continue;
      s.clock.hour = 14;
      s.room = allowedArea(s);
      if (incidentHere(s)?.startsWith('elder_')) continue;
      return { game, s };
    }
  }
  assert.fail('no riot');
}

test('a riot leaves a heap in the room you are let into, gone through once', () => {
  const { game, s } = riot();
  assert.equal(incidentHere(s), 'hoard');
  assert.deepEqual(incidentActions(s), ['plunder', 'handOut']);
  s.inventory.fill(null);
  game.interact('incident', 'handOut');
  run(game, 14);
  assert.notEqual(incidentHere(s), 'hoard');
  assert.ok(s.inventory.some((it) => it?.id === 'biscuit'));
});

function robbed() {
  for (let n = 0; n < 80; n++) {
    const game = new Game(createRun({ seed: `thief${n}`, floor: 30 }));
    const s = game.state;
    s.clock.day = 3;
    s.clock.hour = 14;
    s.mate.state = 'dead';
    s.room = 'common';
    s.chest.fill(null);
    addItem(s.chest, 'can');
    thieves(game, 1);
    if (s.lurk) return { game, s };
  }
  assert.fail(`never lingered (${LINGER})`);
}

test('a thief is met on the way home, and can be made to give it back', () => {
  const { game, s } = robbed();
  game.goRoom('corridor');
  const thief = peopleHere(s).find((p) => p.loot);
  assert.ok(thief);
  assert.deepEqual(personActions(s, thief), ['reclaim', 'attack']);
  thief.traits.fear = 0.9;
  s.inventory.fill(null);
  Object.assign(s.player, { x: thief.x + 60, y: thief.y });
  game.deal(thief.id, 'reclaim');
  assert.ok(s.inventory.some((it) => it?.id === 'can'));
  assert.equal(thief.state, 'gone');
});

test('a bold one fights for it, and going home leaves it with their trader', () => {
  const { game, s } = robbed();
  game.goRoom('corridor');
  const thief = peopleHere(s).find((p) => p.loot);
  thief.traits.fear = 0.1;
  s.inventory.fill(null);
  Object.assign(s.player, { x: thief.x + 60, y: thief.y });
  game.deal(thief.id, 'reclaim');
  assert.equal(s.fight?.npc, thief.id);
  s.fight = null;
  const trader = peopleOn(s).find((p) => p.role === 'trader');
  const had = trader.pocket.filter((i) => i.id === 'can').length;
  game.goRoom('cell');
  assert.equal(trader.pocket.filter((i) => i.id === 'can').length, had + 1);
  assert.equal(thief.state, 'gone');
});

test('two thieves in the same hour are two different people', () => {
  const { game, s } = robbed();
  game.goRoom('corridor');
  const first = peopleHere(s).find((p) => p.loot);
  game.goRoom('cell');
  s.lurk = { faction: first.faction, floor: s.floor, until: s.clock.day * 24 + 16, loot: { id: 'can', fresh: null } };
  game.goRoom('common');
  game.goRoom('corridor');
  const second = peopleHere(s).find((p) => p.loot);
  assert.notEqual(second.id, first.id);
  assert.deepEqual(personActions(s, second), ['reclaim', 'attack']);
});
