import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, createRun } from '../src/systems/game.js';
import { elderToday, ELDER_ACTIONS, ELDER_PATIENCE } from '../src/systems/elder.js';
import { actionsOf, roomOf } from '../src/systems/floorgen.js';
import { incidentHere } from '../src/systems/incidents.js';
import { addItem } from '../src/systems/inventory.js';
const countOf = (s, id) => s.inventory.reduce((n, i) => n + (i?.id === id ? i.qty : 0), 0);
import { STRINGS } from '../src/data/strings.js';

function meet(game) {
  const s = game.state;
  s.clock.day = Math.max(s.clock.day, s.elder.next);
  s.clock.hour = 14;
  game.goRoom(elderToday(s).room);
  for (const p of s.people[s.floor]?.list ?? []) p.state = 'gone';
  s.body.health = s.body.hunger = s.body.thirst = 90;
  Object.assign(s.player, roomOf(s).objects.incident.stand);
}
const act = (game, a) => {
  assert.equal(incidentHere(game.state), `elder_${game.state.elder.stage}`);
  assert.deepEqual(actionsOf(game.state, 'incident'), [a]);
  game.interact('incident', a);
  for (let i = 0; i < 60; i++) game.update(0.05);
};
const fresh = () => {
  const game = new Game(createRun({ seed: 'old', floor: 40 }));
  game.state.inventory.fill(null);
  game.state.mate.state = 'collapsed';
  return game;
};

test('four meetings, days apart, end with rope and more of the story', () => {
  const game = fresh();
  const s = game.state;
  assert.equal(elderToday({ ...s, clock: { day: 1 } }), null);
  addItem(s.inventory, 'bread', 1);
  meet(game);
  act(game, 'shareFood');
  assert.equal(s.elder.stage, 'hurt');
  assert.equal(elderToday(s), null, 'not the same day');
  addItem(s.inventory, 'cloth');
  meet(game);
  act(game, 'tend');
  meet(game);
  act(game, 'accept_rope');
  assert.equal(countOf(s, 'rope'), 1);
  meet(game);
  act(game, 'keepsake');
  assert.equal(s.elder.stage, 'over');
  assert.equal(s.notes.length, 3);
});

test('left beaten, he is gone and only his mat remains', () => {
  const game = fresh();
  const s = game.state;
  s.elder = { stage: 'hurt', next: 3, since: 3 };
  s.clock.day = 3 + ELDER_PATIENCE;
  s.clock.hour = 23;
  s.clock.minute = 59;
  game.passTime(24, false);
  assert.equal(s.elder.stage, 'gone');
  assert.ok(s.elder.lost);
});

test('every one of his actions is named in both languages', () => {
  for (const a of Object.values(ELDER_ACTIONS).flat()) for (const lang of ['vi', 'en']) assert.ok(STRINGS[lang].action[a], `${lang} ${a}`);
});
