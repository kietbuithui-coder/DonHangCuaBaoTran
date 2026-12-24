import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, createRun } from '../src/systems/game.js';
import { askJob, takeJob, deliver, canDeliver, jobTarget, beaten, carried, canAsk } from '../src/systems/jobs.js';
import { peopleOn } from '../src/systems/factions.js';

// A day on which this person asks for the wanted kind of work.
function offered(type) {
  const game = new Game(createRun({ seed: 'work', floor: 30 }));
  const s = game.state;
  s.inventory.fill(null);
  const people = peopleOn(s);
  for (let day = 1; day < 300; day++) {
    s.clock.day = day;
    for (const p of people) {
      askJob(game, p);
      if (p.ask.type === type) return { game, s, p };
      p.ask = null;
    }
  }
  assert.fail(`never asked: ${type}`);
}

test('a bundle is taken on, carried to the other person and paid for', () => {
  const { game, s, p } = offered('carry');
  takeJob(game, p);
  assert.equal(carried(s, 'parcel'), 1);
  const to = jobTarget(s, s.jobs[0]);
  assert.notEqual(to.id, p.id);
  assert.equal(canDeliver(s, p), false, 'not back to the sender');
  assert.ok(canDeliver(s, to));
  deliver(game, to);
  assert.equal(carried(s, 'parcel'), 0);
  assert.equal(s.jobs.length, 0);
  assert.ok(carried(s, 'can') >= 1);
});

test('a lesson pays only once the other one has gone down, and never against their own', () => {
  const { game, s, p } = offered('punish');
  takeJob(game, p);
  const to = jobTarget(s, s.jobs[0]);
  assert.notEqual(to.faction, p.faction);
  assert.equal(canDeliver(s, p), false);
  beaten(s, to);
  assert.ok(canDeliver(s, p));
  deliver(game, p);
  assert.equal(s.jobs.length, 0);
});

test('several errands are held at once, three at most, one per person', () => {
  const { game, s, p } = offered('fetch');
  takeJob(game, p);
  assert.equal(canAsk(s, p), false);
  const other = peopleOn(s).find((q) => q !== p);
  s.clock.day += 1;
  assert.ok(canAsk(s, other));
  askJob(game, other);
  takeJob(game, other);
  assert.equal(s.jobs.length, 2);
  s.jobs.push({ ...s.jobs[0], person: 'x' });
  assert.equal(canAsk(s, peopleOn(s)[2]), false);
});
