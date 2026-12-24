import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game, groundHere } from '../src/systems/game.js';
import { createSaveStore } from '../src/core/save.js';
import { hashSeed } from '../src/core/rng.js';
import { walkable, OBJECTS } from '../src/data/room.js';
import { totalWeight } from '../src/systems/inventory.js';
import { INVENTORY } from '../src/data/config.js';

const run = (game, seconds) => {
  for (let t = 0; t < seconds; t += 1 / 60) game.update(1 / 60);
};
function setup() {
  const game = new Game(createRun({ seed: 'box', floor: 30 }));
  const s = game.state;
  s.mate.state = 'collapsed';
  s.inventory[1] = { id: 'bread', qty: 3, fresh: 1 };
  return { game, s };
}
const openChest = (game) => {
  game.interact('chest', 'stash');
  run(game, 6);
  assert.ok(game.atChest());
};

test('dropped things lie where you put them and can be picked up again', () => {
  const { game, s } = setup();
  game.dropSlot(1);
  assert.equal(s.inventory[1].qty, 2);
  assert.equal(groundHere(s).length, 1);
  game.dropSlot(1, { x: s.player.x - 100, y: s.player.y }, true);
  assert.equal(s.inventory[1], null);
  assert.equal(groundHere(s)[1].qty, 2);
  assert.equal(groundHere(s)[1].x, s.player.x - 100);
  game.pickUp(1);
  run(game, 4);
  game.pickUp(0);
  run(game, 4);
  assert.equal(groundHere(s).length, 0);
  assert.equal(s.inventory.filter((i) => i?.id === 'bread').reduce((n, i) => n + i.qty, 0), 3);
});

test('a throw out of reach or into furniture lands at your feet, on open floor', () => {
  const { game, s } = setup();
  for (const point of [{ x: 1500, y: 470 }, { x: 520, y: 640 }, { x: -50, y: 0 }]) {
    game.dropSlot(1, point);
    const at = groundHere(s).at(-1);
    assert.ok(walkable(at.x, at.y));
    assert.ok(Math.hypot(at.x - s.player.x, at.y - s.player.y) < 130);
  }
});

test('a cluttered floor forgets old things and never refuses a drop', () => {
  const { game, s } = setup();
  for (let i = 0; i < 60; i++) {
    s.inventory[1] = { id: 'bottle', qty: 1, fresh: null };
    game.dropSlot(1);
    assert.equal(s.inventory[1], null);
  }
  assert.equal(groundHere(s).length, 40);
});

test('food left on the floor still goes off', () => {
  const { game, s } = setup();
  game.dropSlot(1);
  game.passTime(30, false);
  assert.ok(groundHere(s)[0].fresh < 1);
});

test('the chest stores stacks and weapons, only while you stand at it', () => {
  const { game, s } = setup();
  game.moveItem(['bag', 1], ['chest']);
  assert.equal(s.chest.filter(Boolean).length, 0);
  openChest(game);
  s.inventory[2] = { id: 'pipe', qty: 1, fresh: null, dur: 9, equipped: true };
  game.moveItem(['bag', 1], ['chest']);
  game.moveItem(['bag', 2], ['chest', 5]);
  assert.equal(s.chest[0].qty, 3);
  assert.deepEqual(s.chest[5], { id: 'pipe', qty: 1, fresh: null, dur: 9 });
  game.moveItem(['chest', 5], ['chest', 2]);
  game.moveItem(['chest', 2], ['bag']);
  assert.ok(s.inventory.some((i) => i?.id === 'pipe' && i.dur === 9));
});

test('the bag never takes more than you can carry, even by swapping', () => {
  const { game, s } = setup();
  openChest(game);
  s.inventory.fill(null);
  s.inventory[0] = { id: 'cloth', qty: 1, fresh: null };
  s.chest[0] = { id: 'pipe', qty: 1, fresh: null, dur: 9 };
  s.inventory[1] = { id: 'water', qty: 4, fresh: null };
  s.inventory[2] = { id: 'water', qty: 3, fresh: null };
  const before = totalWeight(s.inventory);
  assert.ok(before <= INVENTORY.maxWeight);
  game.moveItem(['bag', 0], ['chest', 0]);
  game.moveItem(['chest', 0], ['bag', 4]);
  assert.ok(totalWeight(s.inventory) <= INVENTORY.maxWeight);
});

test('each cell has its own chest, and the save keeps it', () => {
  const { game, s } = setup();
  openChest(game);
  game.moveItem(['bag', 1], ['chest']);
  game.changeFloor(31);
  assert.equal(s.chest.filter(Boolean).length, 0);
  game.changeFloor(30);
  assert.equal(s.chest[0].id, 'bread');
  const { stand } = OBJECTS.chest;
  assert.ok(walkable(stand.x, stand.y));
});

test('a Phase 5 save gains a chest, the floor and locks', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const old = createRun({ seed: 'v5', floor: 30 });
  for (const k of ['chest', 'ground', 'puzzles']) delete old[k];
  const body = JSON.stringify(old);
  data.set('horong.run', JSON.stringify({ v: 5, sum: hashSeed(body), body }));
  const loaded = createSaveStore(storage).loadRun();
  assert.equal(loaded.chest.length, INVENTORY.chestSlots);
  run(new Game(loaded), 1);
});

test('a version 11 save from an earlier build gets the fields added since', () => {
  const data = createRun({ seed: 'old' });
  for (const k of ['spilled', 'member', 'doleDay', 'companion', 'sweep', 'chain', 'porter']) delete data[k];
  data.job = { want: 'wire' };
  const body = JSON.stringify(data);
  const memory = new Map([['horong.run', JSON.stringify({ v: 11, sum: hashSeed(body), body })]]);
  const store = createSaveStore({ getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) });
  const s = store.loadRun();
  assert.equal(s.chain.broken, 0);
  assert.deepEqual(s.porter, []);
  assert.deepEqual(s.jobs, [{ want: 'wire' }], 'what was there is kept');
});
