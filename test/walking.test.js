import test from 'node:test';
import assert from 'node:assert/strict';
import { waypoint } from '../src/systems/pathfinding.js';
import { floorPlan } from '../src/systems/floorgen.js';
import { walkable } from '../src/data/room.js';

// Follow the waypoints the way a person does, in small steps.
function walk(from, to, room, limit = 600) {
  const p = { ...from };
  for (let i = 0; i < limit; i++) {
    if (Math.hypot(to.x - p.x, to.y - p.y) < 8) return i;
    const next = waypoint(p, to, room);
    if (!next) return -1;
    const d = Math.hypot(next.x - p.x, next.y - p.y);
    const step = Math.min(d, 6);
    p.x += ((next.x - p.x) / d) * step;
    p.y += ((next.y - p.y) / d) * step;
    if (!walkable(p.x, p.y, room)) return -2;
  }
  return -3;
}

test('people get round every pillar, counter and wall, whichever side they start', () => {
  let tried = 0;
  for (let n = 0; n < 8; n++) {
    for (let floor = 5; floor <= 95; floor += 15) {
      for (const room of Object.values(floorPlan(`walk-${n}`, floor, 100))) {
        for (const b of room.obstacles.filter((o) => o.shape)) {
          const y = (Math.max(b.y1, 470) + b.y2) / 2;
          const [a, z] = [{ x: b.x1 - 40, y }, { x: b.x2 + 40, y }];
          if (!walkable(a.x, a.y, room) || !walkable(z.x, z.y, room)) continue;
          for (const [from, to] of [[a, z], [z, a]]) assert.ok(walk(from, to, room) >= 0, `${n} ${floor} ${room.id} ${room.shape}: ${walk(from, to, room)}`);
          tried++;
        }
      }
    }
  }
  assert.ok(tried > 20, String(tried));
});
