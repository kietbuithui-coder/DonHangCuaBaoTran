import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, createRun } from '../src/systems/game.js';
import { askJob, takeJob, deliver, canDeliver, jobTarget, beaten, carried } from '../src/systems/jobs.js';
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
  const to = jobTarget(s);
  assert.notEqual(to.id, p.id);
  assert.equal(canDeliver(s, p), false, 'not back to the sender');
  assert.ok(canDeliver(s, to));
  deliver(game, to);
  assert.equal(carried(s, 'parcel'), 0);
  assert.equal(s.job, null);
  assert.ok(carried(s, 'can') >= 1);
});

test('a lesson pays only once the other one has gone down, and never against their own', () => {
  const { game, s, p } = offered('punish');
  takeJob(game, p);
  const to = jobTarget(s);
  assert.notEqual(to.faction, p.faction);
  assert.equal(canDeliver(s, p), false);
  beaten(s, to);
  assert.ok(canDeliver(s, p));
  deliver(game, p);
  assert.equal(s.job, null);
});
