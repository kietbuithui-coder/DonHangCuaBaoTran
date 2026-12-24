import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, createRun } from '../src/systems/game.js';
import { actionsOf } from '../src/systems/floorgen.js';
import { maybeBarter, BARTER_SECONDS } from '../src/systems/society.js';
import { begin, HAPPENING_SECONDS } from '../src/systems/happenings.js';
import { peopleHere, personActions } from '../src/systems/factions.js';
import { addItem } from '../src/systems/inventory.js';
import { CELL_ROOM } from '../src/data/room.js';

const run = (game, seconds) => { for (let t = 0; t < seconds; t += 0.05) game.update(0.05); };

function deal() {
  const game = new Game(createRun({ seed: 'deal', floor: 30 }));
  const s = game.state;
  Object.assign(s.clock, { day: 3, hour: 14 });
  s.room = 'common';
  s.inventory.fill(null);
  const host = peopleHere(s)[0];
  Object.assign(host, { pocket: [{ id: 'jerky', fresh: 1 }], demand: 0, offer: null, ask: null });
  assert.ok(maybeBarter(game, 1));
  const visitor = peopleHere(s).find((p) => p !== host && p.barter);
  Object.assign(s.player, { x: 420, y: 790 });
  return { game, s, host, visitor };
}

test('two prisoners swap what they are holding, and the visitor leaves', () => {
  const { game, s, host, visitor } = deal();
  const [mine, theirs] = [host.pocket[0].id, visitor.pocket[0].id];
  assert.deepEqual(personActions(s, visitor), ['cutIn', 'attack']);
  run(game, BARTER_SECONDS + 1);
  assert.ok(visitor.pocket.some((i) => i.id === mine));
  assert.ok(host.pocket.some((i) => i.id === theirs));
  assert.equal(visitor.state, 'gone');
  assert.equal(host.barter, undefined);
});

test('food on the table gets you their side of the deal', () => {
  const { game, s, visitor } = deal();
  addItem(s.inventory, 'bread');
  const prize = visitor.pocket[0].id;
  Object.assign(s.player, { x: visitor.x + 60, y: visitor.y });
  game.deal(visitor.id, 'cutIn');
  assert.ok(s.inventory.some((i) => i?.id === prize));
  assert.equal(visitor.state, 'gone');
});

test('smoke left alone makes you ill; a string fed comes back two days later', () => {
  const game = new Game(createRun({ seed: 'deal', floor: 30 }));
  const s = game.state;
  begin(game, 'smoke');
  run(game, HAPPENING_SECONDS + 1);
  assert.ok(s.body.sick > 0);
  s.inventory.fill(null);
  addItem(s.inventory, 'bread');
  begin(game, 'string');
  Object.assign(s.player, CELL_ROOM.objects.string.stand);
  game.interact('string', 'tie');
  run(game, 4);
  assert.equal(s.owed.at(-1).day, s.clock.day + 2);
});

test('asking about something that is not in this room gives nothing to do', () => {
  const game = new Game(createRun({ seed: 'deal', floor: 30 }));
  game.state.room = 'common';
  assert.deepEqual(actionsOf(game.state, 'smoke'), []);
});
