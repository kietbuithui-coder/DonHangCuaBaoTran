import test from 'node:test';
import assert from 'node:assert/strict';
import { floorPlan, reachable, SHAPES } from '../src/systems/floorgen.js';
import { walkable } from '../src/data/room.js';
import { Game, createRun } from '../src/systems/game.js';

test('rooms come in several shapes and everything in them can still be reached', () => {
  const seen = new Set();
  const chains = new Set();
  for (const size of ['small', 'medium', 'large']) {
    for (let n = 0; n < 12; n++) {
      for (let floor = 1; floor <= 100; floor += 9) {
        const rooms = floorPlan(`shape-${n}`, floor, size);
        chains.add(rooms.gallery.objects.door1.card ? 'card-first' : 'marks-first');
        for (const room of Object.values(rooms)) {
          seen.add(room.shape ?? 'open');
          assert.ok(reachable(room), `${size} ${n} ${floor} ${room.id} ${room.shape}`);
        }
      }
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(SHAPES).sort());
  assert.equal(chains.size, 2);
});

test('a save made inside what is now a wall is set back on open floor', () => {
  const game = new Game(createRun({ seed: 'shape-1', floor: 40 }));
  const s = game.state;
  const rooms = floorPlan(s.seed, s.floor, s.size);
  const room = Object.values(rooms).find((r) => r.shape && r.shape !== 'open');
  const block = room.obstacles.find((o) => o.shape);
  s.room = room.id;
  Object.assign(s.player, { x: (block.x1 + block.x2) / 2, y: (block.y1 + block.y2) / 2 });
  new Game(s);
  assert.ok(walkable(s.player.x, s.player.y, room));
});
