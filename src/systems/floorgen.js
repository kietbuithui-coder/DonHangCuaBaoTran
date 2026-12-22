// Seeded floor layout: cell -> corridor -> rooms. The layout is never stored; it is rebuilt
// from (seed, floor, size). Only what you change (loot taken, locks forced) goes in the save.
import { createRng } from '../core/rng.js';
import { PROPS, ROOM_TYPES, VARIANTS, WALL_X, FLOOR_SPOTS, DOORS_OPEN } from '../data/rooms.js';
import { CELL_ROOM } from '../data/room.js';
import { PUZZLE_KINDS } from './puzzle.js';

export const depthOf = (floor, size = 100) => Math.max(1, Math.min(100, Math.ceil((floor * 100) / size)));
export const doorsOpen = (clock) => clock.hour >= DOORS_OPEN.from && clock.hour < DOORS_OPEN.to;

const wallDoor = (slot, to, extra = {}) => ({
  kind: 'door', to, actions: ['enter'], face: 'up',
  stand: { x: WALL_X[slot], y: 470 }, hit: { x: WALL_X[slot] - 68, y: 165, w: 136, h: 265 }, ...extra,
});

function addProps(room, rng) {
  const def = ROOM_TYPES[room.type];
  let n = 0;
  const taken = new Set(Object.values(room.objects).map((o) => o.stand.y === 470 && o.stand.x));
  const freeWall = WALL_X.filter((x) => !taken.has(x));
  for (const kind of def.wall) {
    if (!freeWall.length) break;
    const x = freeWall.splice(rng.int(0, freeWall.length - 1), 1)[0];
    const p = PROPS[kind];
    const low = kind === 'sink' ? 440 : kind === 'medcab' ? 340 : 436;
    room.objects[`p${n++}`] = { kind, actions: [p.action], face: 'up', stand: { x, y: 470 }, hit: { x: x - p.w / 2, y: low - p.h, w: p.w, h: p.h } };
  }
  const spots = [...FLOOR_SPOTS];
  for (const kind of def.floor) {
    const at = spots.splice(rng.int(0, spots.length - 1), 1)[0];
    const p = PROPS[kind];
    room.objects[`p${n++}`] = {
      kind, actions: [p.action], at, face: at.side > 0 ? 'left' : 'right',
      stand: { x: at.x + at.side * (p.w / 2 + 34), y: at.y },
      hit: { x: at.x - p.w / 2, y: at.y - p.h, w: p.w, h: p.h + 14 },
    };
    if (kind !== 'hatch') room.obstacles.push({ x1: at.x - p.w / 2, y1: at.y - 46, x2: at.x + p.w / 2, y2: at.y + 22 });
  }
}

export function generateFloor(seed, floor, size = 100) {
  const rng = createRng(seed, 'plan', floor, size);
  const depth = depthOf(floor, size);
  const rooms = {};
  const make = (id, type) => {
    // The deeper, the more often something is wrong with a room.
    const bad = type !== 'corridor' && type !== 'secret' && rng.chance(0.2 + depth / 250);
    const variant = type === 'secret' ? 'cache' : bad ? rng.pick(VARIANTS.slice(0, 4)) : type !== 'corridor' && rng.chance(0.1) ? 'cache' : null;
    return (rooms[id] = { id, type, variant, obstacles: [], objects: {} });
  };

  const pool = ['storage', 'washroom', 'medical', 'workshop'];
  const take = () => pool.splice(rng.int(0, pool.length - 1), 1)[0];
  const near = [take(), take()];
  const far = take();

  const corridor = make('corridor', 'corridor');
  const common = make('common', 'common');
  corridor.objects.door0 = wallDoor(0, 'cell', { cellDoor: true });
  const order = [...near, 'common'];
  order.sort(() => rng() - 0.5);
  order.forEach((id, i) => (corridor.objects[`door${i + 1}`] = wallDoor(i + 1, id)));

  common.objects.door0 = wallDoor(0, 'corridor');
  common.objects.door1 = wallDoor(1, far);
  common.objects.door2 = wallDoor(2, 'technical', { locked: true });

  for (const [type, parent] of [[near[0], 'corridor'], [near[1], 'corridor'], [far, 'common'], ['technical', 'common']]) {
    make(type, type).objects.door0 = wallDoor(type === 'technical' ? 0 : 3, parent);
  }

  // Somewhere there is a grate, and behind it someone's forgotten hoard.
  const host = rooms[rng.pick([near[0], near[1], far].filter((t) => t !== 'washroom'))];
  host.objects.door1 = wallDoor(1, 'secret', { locked: true, grate: true });
  make('secret', 'secret').objects.door0 = wallDoor(3, host.id);

  for (const room of Object.values(rooms)) addProps(room, rng);

  // The rooms worth having sit behind coded locks. Its own stream, so layouts stay as they were.
  const locks = createRng(seed, 'locks', floor, size);
  const kinds = [...PUZZLE_KINDS];
  kinds.sort(() => locks() - 0.5);
  const vault = locks.pick(near);
  [['common', 'technical'], ['common', far], ['corridor', vault]].forEach(([from, to], i) => {
    const door = Object.values(rooms[from].objects).find((o) => o.to === to);
    Object.assign(door, { locked: true, puzzle: kinds[i] });
    if (to !== 'technical') rooms[to].vault = true; // and hold more
  });
  // A scrap of paper lies wherever it took effort to get in.
  for (const room of Object.values(rooms)) {
    if (!room.vault && room.id !== 'secret') continue;
    room.objects.note = { kind: 'note', actions: ['study'], face: 'left', stand: { x: 545, y: 532 }, hit: { x: 440, y: 490, w: 76, h: 52 } };
  }
  return rooms;
}

const cache = new Map();
export function floorPlan(seed, floor, size) {
  const key = `${seed}|${floor}|${size}`;
  if (!cache.has(key)) {
    if (cache.size > 8) cache.clear();
    cache.set(key, generateFloor(seed, floor, size));
  }
  return cache.get(key);
}

export const roomOf = (s) => (!s.room || s.room === 'cell' ? CELL_ROOM : floorPlan(s.seed, s.floor, s.size)[s.room]);
export const inCell = (s) => !s.room || s.room === 'cell';
export const objectKey = (s, id) => `${s.floor}:${s.room}:${id}`;
export const isLocked = (s, id) => {
  const o = roomOf(s).objects[id];
  if (!o) return false;
  if (o.cellDoor) return !doorsOpen(s.clock);
  return !!o.locked && !s.opened[objectKey(s, id)];
};
export const actionsOf = (s, id) => {
  const o = roomOf(s).objects[id];
  if (o.kind === 'door') return isLocked(s, id) ? [o.puzzle ? 'unlock' : 'pry'] : ['enter'];
  // The last ladder and the last hatch lead somewhere else.
  if (o.kind === 'ladder' && s.floor <= 1) return ['exit'];
  if (o.kind === 'hatch' && s.floor >= s.size) return ['delve'];
  return o.actions;
};

// What is inside a container. Rolled the same way every time until it is first opened.
export function lootOf(s, id) {
  const key = objectKey(s, id);
  if (s.loot[key]) return s.loot[key];
  const room = roomOf(s);
  const def = PROPS[room.objects[id].kind];
  const rng = createRng(s.seed, 'loot', s.floor, s.room, id);
  const depth = depthOf(s.floor, s.size);
  let n = rng.int(...def.loot);
  if (room.variant === 'cache') n += 2;
  if (room.vault) n += 1;
  if (room.variant === 'ransacked') n -= 1;
  if (depth > 55 && rng.chance(depth > 85 ? 0.5 : 0.25)) n -= 1;
  return Array.from({ length: Math.max(0, n) }, () => rng.weighted(def.table));
}
