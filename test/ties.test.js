import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, createRun } from '../src/systems/game.js';
import { peopleOn } from '../src/systems/factions.js';
import { tiesOn, friendOf, enemyOf } from '../src/systems/ties.js';
import { hearTies } from '../src/systems/reactions.js';
import { beaten } from '../src/systems/jobs.js';

function floor(seed = 'ties') {
  const game = new Game(createRun({ seed, floor: 30 }));
  const s = game.state;
  s.clock.day = 3;
  const people = peopleOn(s);
  const by = (id) => people.find((p) => p.id === id);
  return { game, s, people, by };
}

test('every floor has one friendship and one grudge, the same each time', () => {
  for (let n = 0; n < 30; n++) {
    const { s } = floor(`t${n}`);
    const ties = tiesOn(s);
    assert.deepEqual(ties, tiesOn(s));
    assert.equal(new Set(ties.friends).size, 2);
    assert.equal(ties.enemies.filter((id) => ties.friends.includes(id)).length, 1);
  }
});

test('beating someone turns their friend against you and pleases their enemy, once each', () => {
  const { game, s, by } = floor();
  const [a, b] = tiesOn(s).friends.map(by);
  assert.equal(friendOf(s, a), b);
  b.traits.aggression = 0;
  beaten(s, a);
  s.room = b.room;
  const before = s.factions[b.faction].rep;
  assert.ok(hearTies(game, b));
  assert.equal(s.factions[b.faction].rep, before - 8);
  assert.equal(hearTies(game, b), false);

  const [c, d] = tiesOn(s).enemies.map(by);
  assert.equal(enemyOf(s, c), d);
  const f = floor();
  const [x, y] = tiesOn(f.s).enemies.map(f.by);
  y.pocket = [{ id: 'jerky', fresh: 1 }];
  beaten(f.s, x);
  f.s.room = y.room;
  assert.ok(hearTies(f.game, y));
  assert.ok(f.s.ground[`${f.s.floor}:${y.room}`].some((g) => g.id === 'jerky' && g.offered));
});

test('when the gas moves you on, the last tenant has left things on the floor', () => {
  const game = new Game(createRun({ seed: 'ties', floor: 10, endless: true }));
  const s = game.state;
  s.clock.day = s.moveDay;
  game.relocate();
  assert.ok((s.ground[`${s.floor}:cell`] ?? []).length >= 2);
});
