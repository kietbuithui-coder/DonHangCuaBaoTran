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

// Nothing stands between these two spots.
export function clear(a, b, room) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3);
  for (let i = 1; i <= n; i++) if (!walkable(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, room)) return false;
  return true;
}

const WIDE = 14; // plotted this far off the corners, so no step clips one
const CORNERS = 40; // how far along the route is worth looking for a shortcut

// Where to head next to reach `to`: straight there if nothing is in the way, else the furthest
// point of the way round that can be seen. Kept on the walker until reached. Null if there is none.
export function waypoint(p, to, room) {
  if (clear(p, to, room)) {
    delete p.via;
    return to;
  }
  const v = p.via;
  if (v && Math.hypot(v.x - p.x, v.y - p.y) > 6 && Math.hypot(v.to.x - to.x, v.to.y - to.y) < 40 && clear(p, v, room)) return v;
  const wide = { ...room, obstacles: room.obstacles.map((o) => ({ x1: o.x1 - WIDE, y1: o.y1 - WIDE, x2: o.x2 + WIDE, y2: o.y2 + WIDE })) };
  const path = findPath(p, to, wide).slice(0, CORNERS);
  for (let i = path.length - 1; i >= 0; i--) {
    if (Math.hypot(path[i].x - p.x, path[i].y - p.y) <= 6 || !clear(p, path[i], room)) continue;
    p.via = { x: path[i].x, y: path[i].y, to: { x: to.x, y: to.y } };
    return p.via;
  }
  delete p.via;
  return null;
}
