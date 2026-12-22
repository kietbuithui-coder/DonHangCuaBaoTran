import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game } from '../src/systems/game.js';
import { startFight } from '../src/systems/combat.js';
import { socialActions } from '../src/systems/social.js';
import { createSaveStore } from '../src/core/save.js';
import { hashSeed } from '../src/core/rng.js';
import { walkable } from '../src/data/room.js';
import { MOVES, PERFECT_BLOCK } from '../src/data/combat.js';

const DT = 1 / 60;
const run = (game, seconds, input) => {
  for (let t = 0; t < seconds; t += DT) game.update(DT, typeof input === 'function' ? input() : input);
};

// Two people face to face, mid-fight. `passive` keeps the cellmate from acting.
function setup({ traits = {}, passive = true, by = 'player', seed = 'fight' } = {}) {
  const game = new Game(createRun({ seed, floor: 30 }));
  const s = game.state;
  const m = s.mate;
  Object.assign(m.traits, { fear: 0.3, aggression: 0.5 }, traits);
  Object.assign(m, { x: 800, y: 660, weapon: null, pocket: [], think: 999 });
  Object.assign(s.player, { x: 715, y: 660 });
  const events = [];
  game.on((type, data) => events.push({ type, data }));
  startFight(game, by);
  if (passive) s.fight.them.cd = 1e9; // never swings or guards
  return { game, s, m, events };
}
const happened = (events, type, data) => events.some((e) => e.type === type && (data === undefined || e.data === data));
const strike = (game, move) => {
  game.fightMove(move);
  run(game, MOVES[move].windup + MOVES[move].recover + 0.4);
};

test('blows cost stamina and hurt; heavy hits harder than light', () => {
  const damage = (move) => {
    const { game, m, s } = setup();
    const [health, stamina] = [m.body.health, s.body.stamina];
    game.fightMove(move);
    run(game, MOVES[move].windup + 0.05);
    assert.ok(s.body.stamina < stamina);
    return health - m.body.health;
  };
  assert.ok(damage('light') > 3);
  assert.ok(damage('heavy') > damage('light') * 1.8);
});

test('weapons hit harder, wear out and break', () => {
  const { game, m, s, events } = setup();
  s.inventory[1] = { id: 'stick', qty: 1, fresh: null, dur: 2 };
  game.equipSlot(1);
  assert.equal(s.inventory[1].equipped, true);
  const health = m.body.health;
  strike(game, 'light');
  assert.ok(health - m.body.health > 7);
  assert.equal(s.inventory[1].dur, 1);
  s.player.x = m.x - 85;
  s.body.stamina = 100;
  strike(game, 'light');
  assert.equal(s.inventory[1], null);
  assert.ok(happened(events, 'broke', 'stick'));
});

test('blocking softens a blow; a well-timed block parries it', () => {
  const taken = (blockFrom) => {
    const { game, s, events } = setup();
    s.fight.them.stagger = 0;
    s.fight.them.cd = 1e9;
    s.fight.them.move = 'light';
    const health = s.body.health;
    let t = 0;
    run(game, 0.4, () => ({ dx: 0, dy: 0, block: (t += DT) >= blockFrom }));
    return { lost: health - s.body.health, events };
  };
  const open = taken(99);
  const early = taken(-1);
  assert.ok(open.lost > early.lost * 2 || happened(early.events, 'parry', 'you'));
  const timed = taken(MOVES.light.windup - PERFECT_BLOCK / 2);
  assert.ok(timed.lost < 0.01);
  assert.ok(happened(timed.events, 'parry', 'you'));
});

test('a dodge avoids the hit, stays in the room and has a cooldown', () => {
  const { game, s, events } = setup();
  s.fight.them.stagger = 0;
  s.fight.them.cd = 1e9;
  s.fight.them.move = 'light';
  const health = s.body.health;
  run(game, 0.1);
  game.fightMove('dodge');
  const stamina = s.body.stamina;
  game.fightMove('dodge');
  assert.equal(s.body.stamina, stamina);
  run(game, 0.6);
  assert.ok(s.body.health >= health - 0.1);
  assert.ok(happened(events, 'miss'));
  assert.ok(walkable(s.player.x, s.player.y));
});

test('shoving someone into a wall hurts them', () => {
  const { game, m, s, events } = setup();
  Object.assign(m, { x: 800, y: 470 });
  Object.assign(s.player, { x: 800, y: 540 });
  strike(game, 'shove');
  assert.ok(happened(events, 'slam', 'them'));
  assert.ok(walkable(m.x, m.y));
});

test('injuries slow and weaken, bleeding drains, a bandage stops it', () => {
  const { game, m, s } = setup();
  s.body.injuries.arm = 20;
  const health = m.body.health;
  strike(game, 'light');
  const injured = health - m.body.health;
  const fresh = setup();
  const h2 = fresh.m.body.health;
  strike(fresh.game, 'light');
  assert.ok(injured < h2 - fresh.m.body.health);

  const calm = new Game(createRun({ seed: 'bleed' }));
  calm.state.body.injuries.bleed = 8;
  calm.state.inventory[1] = { id: 'cloth', qty: 1, fresh: null };
  const before = calm.state.body.health;
  run(calm, 6);
  assert.ok(calm.state.body.health < before);
  calm.bandage(1);
  run(calm, 4);
  assert.equal(calm.state.body.injuries.bleed, 0);
  assert.equal(calm.state.inventory[1], null);
});

test('a shiv can be made from a can lid and cloth torn from the blanket', () => {
  const game = new Game(createRun({ seed: 'craft' }));
  const has = (id) => game.state.inventory.findIndex((i) => i?.id === id);
  game.interact('bed', 'tear');
  run(game, 8);
  assert.ok(has('cloth') >= 0);
  game.state.inventory[5] = { id: 'can', qty: 1, fresh: 1 };
  game.useSlot(5);
  run(game, 3);
  assert.ok(has('tin') >= 0);
  game.craftShiv();
  run(game, 5);
  assert.ok(has('shiv') >= 0);
  assert.equal(has('tin'), -1);
});

test('a beaten cellmate surrenders and can be spared or stripped', () => {
  const spared = setup();
  spared.m.body.health = 27;
  spared.m.pocket = [{ id: 'bread', fresh: 1 }];
  strike(spared.game, 'light');
  assert.equal(spared.s.fight, null);
  assert.equal(spared.m.state, 'yield');
  assert.deepEqual(socialActions(spared.s), ['spare', 'strip', 'attack']);
  const trust = spared.m.trust;
  spared.game.social('spare');
  assert.ok(spared.m.trust > trust);

  const robbed = setup();
  robbed.m.body.health = 27;
  robbed.m.pocket = [{ id: 'bread', fresh: 1 }];
  robbed.m.weapon = { id: 'stick', dur: 3 };
  strike(robbed.game, 'light');
  robbed.game.social('strip');
  run(robbed.game, 1);
  const ids = robbed.s.inventory.filter(Boolean).map((i) => i.id);
  assert.ok(ids.includes('bread') && ids.includes('stick'));
  assert.equal(robbed.s.inventory.find((i) => i?.id === 'stick').dur, 3);
});

test('the player is knocked out, robbed, and survives', () => {
  const { game, s, m } = setup({ passive: false, by: 'mate', traits: { aggression: 1, fear: 0 } });
  s.body.health = 18;
  s.inventory[1] = { id: 'bread', qty: 3, fresh: 1 };
  run(game, 12);
  assert.equal(s.fight, null);
  assert.equal(s.dead, null);
  assert.ok(s.body.health >= 5);
  assert.ok(m.pocket.some((i) => i.id === 'bread'));
});

test('an idle player is attacked, and can run away or talk their way out', () => {
  const hit = setup({ passive: false, by: 'mate' });
  const health = hit.s.body.health;
  run(hit.game, 4);
  assert.ok(hit.s.body.health < health, 'the cellmate fights back');

  const runner = setup();
  Object.assign(runner.s.player, { x: 250, y: 720 });
  Object.assign(runner.m, { x: 1350, y: 720 });
  run(runner.game, 3);
  assert.equal(runner.s.fight, null);
  assert.ok(happened(runner.events, 'fightEnd', 'escaped'));

  const paid = setup();
  paid.s.inventory[1] = { id: 'bread', qty: 1, fresh: 1 };
  paid.game.social('appease');
  assert.equal(paid.s.fight, null);

  const quit = setup();
  quit.s.inventory[1] = { id: 'bread', qty: 3, fresh: 1 };
  quit.game.social('surrender');
  assert.equal(quit.s.fight, null);
  assert.equal(quit.s.inventory[1].qty, 1);

  const truce = setup({ traits: { fear: 1, aggression: 0 } });
  truce.m.body.health = 50;
  truce.game.social('truce');
  assert.equal(truce.s.fight, null);
});

test('killing is possible, has consequences, and the newcomer has heard', () => {
  const { game, s, m } = setup();
  m.body.health = 3;
  m.traits.fear = 0;
  strike(game, 'heavy');
  assert.equal(m.state, 'dead');
  assert.equal(s.kills, 1);
  assert.equal(s.fight, null);
  run(game, 1);
  assert.equal(s.kills, 1);
  s.clock.day += 2;
  run(game, 0.2);
  assert.equal(s.mate.generation, 1);
  assert.ok(s.mate.trust <= -5, String(s.mate.trust));
});

test('a Phase 2 save upgrades to Phase 3', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const old = createRun({ seed: 'v2', floor: 30 });
  for (const k of ['fight', 'kills', 'sheetTorn']) delete old[k];
  delete old.body.injuries;
  for (const k of ['weapon', 'fightDay', 'yieldFor']) delete old.mate[k];
  delete old.mate.body.injuries;
  old.mate.shoveDay = 0;
  old.mate.trust = 17;
  const body = JSON.stringify(old);
  data.set('horong.run', JSON.stringify({ v: 2, sum: hashSeed(body), body }));
  const loaded = createSaveStore(storage).loadRun();
  assert.equal(loaded.mate.trust, 17);
  assert.equal(loaded.body.injuries.bleed, 0);
  run(new Game(loaded), 3);
});

test('the cellmate catches their breath, in and out of a fight', () => {
  const { game, m } = setup();
  m.body.stamina = 0;
  run(game, 2);
  assert.ok(m.body.stamina > 5);
});

test('fighters keep an arm\'s length apart', () => {
  const { game, m, s } = setup();
  m.x = s.player.x + 10;
  run(game, 1);
  assert.ok(Math.abs(m.x - s.player.x) >= 80);
});
