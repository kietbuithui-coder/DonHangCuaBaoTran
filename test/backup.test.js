import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, createRun } from '../src/systems/game.js';
import { startFight, endFight, BACKUP_SECONDS } from '../src/systems/combat.js';
import { peopleOn, personById } from '../src/systems/factions.js';
import { smoking } from '../src/systems/warden.js';

function scene() {
  const game = new Game(createRun({ seed: 'two', floor: 30 }));
  const s = game.state;
  s.mate.state = 'collapsed';
  s.clock.hour = 14;
  s.inventory.fill(null);
  game.goRoom('corridor');
  const [trader, guard] = peopleOn(s);
  Object.assign(s.body, { health: 100, hunger: 90, thirst: 90, stamina: 100 });
  return { game, s, trader, guard };
}
// The warden is kept looking away: this is between prisoners.
const run = (game, seconds, each) => {
  for (let t = 0; t < seconds; t += 0.05) {
    while (!smoking(game.state) || !smoking({ ...game.state, time: game.state.time + 1 })) game.state.time += 0.5;
    each?.();
    game.update(0.05);
  }
};

test('start on one and another of theirs comes running, and goes home after', () => {
  const { game, s, trader, guard } = scene();
  const home = { room: trader.room, x: trader.x, y: trader.y };
  Object.assign(s.player, { x: guard.x - 100, y: guard.y });
  startFight(game, 'player', guard);
  run(game, BACKUP_SECONDS + 0.2, () => (s.body.health = 100));
  assert.equal(s.fight.side, trader.id);
  assert.equal(trader.room, 'corridor');
  const before = s.body.health;
  let hit = false;
  game.on((type, who) => (hit ||= type === 'hit' && who === 'you'));
  run(game, 8, () => (s.body.health = 100));
  assert.ok(hit && before);
  endFight(game, 'escaped');
  assert.equal(s.fight, null);
  assert.deepEqual({ room: trader.room, x: trader.x, y: trader.y }, home);
});

test('swinging turns to whoever is nearer, and one falling leaves the other standing', () => {
  const { game, s, trader, guard } = scene();
  Object.assign(s.player, { x: guard.x - 100, y: guard.y });
  startFight(game, 'player', guard);
  run(game, BACKUP_SECONDS + 0.2, () => (s.body.health = 100));
  Object.assign(trader, { x: s.player.x + 60, y: s.player.y });
  Object.assign(guard, { x: s.player.x + 500, y: s.player.y });
  trader.body.health = 1;
  s.fight.flank.block = s.fight.flank.guard = s.fight.flank.dodge = 0;
  Object.assign(s.fight.you, { move: null, stagger: 0, cd: 0, flash: 0 });
  game.fightMove('light');
  run(game, 1, () => (s.body.health = 100));
  assert.ok(s.fight, 'still fighting');
  assert.equal(s.fight.npc, guard.id);
  assert.equal(s.fight.side, null);
  assert.ok(['dead', 'yield'].includes(personById(s, trader.id).state), trader.state);
});
