// Small A* on a grid over the walkable floor, for click/tap-to-move.
import { walkable, WALK, WORLD } from '../data/room.js';

const CELL = 18;
const COLS = Math.ceil(WORLD.w / CELL);
const ROWS = Math.ceil((WALK.maxY - WALK.minY) / CELL) + 1;
const pos = (c, r) => ({ x: c * CELL, y: Math.min(WALK.maxY, WALK.minY + r * CELL) });
const open = (c, r, room) => c >= 0 && r >= 0 && c < COLS && r < ROWS && walkable(pos(c, r).x, pos(c, r).y, room);

function nearestCell(p, room) {
  let best = null;
  let bestD = Infinity;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const q = pos(c, r);
      const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (d < bestD && open(c, r, room)) {
        bestD = d;
        best = [c, r];
      }
    }
  }
  return best;
}

export function findPath(from, to, room) {
  const start = nearestCell(from, room);
  const goal = nearestCell(to, room);
  const key = (c, r) => r * COLS + c;
  const came = new Map();
  const cost = new Map([[key(...start), 0]]);
  const frontier = [[0, ...start]];
  while (frontier.length) {
    let bi = 0;
    for (let i = 1; i < frontier.length; i++) if (frontier[i][0] < frontier[bi][0]) bi = i;
    const [, c, r] = frontier.splice(bi, 1)[0];
    if (c === goal[0] && r === goal[1]) break;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      if (!open(nc, nr, room) || (dc && dr && (!open(c + dc, r, room) || !open(c, r + dr, room)))) continue;
      const next = cost.get(key(c, r)) + Math.hypot(dc, dr);
      const k = key(nc, nr);
      if (next >= (cost.get(k) ?? Infinity)) continue;
      cost.set(k, next);
      came.set(k, [c, r]);
      frontier.push([next + Math.hypot(nc - goal[0], nr - goal[1]), nc, nr]);
    }
  }
  const path = [];
  for (let n = goal; n; n = came.get(key(...n))) path.unshift(pos(...n));
  if (walkable(to.x, to.y, room)) path.push({ x: to.x, y: to.y });
  return path;
}
