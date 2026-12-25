import { incidentActions } from './incidents.js';
import { chainActions } from './chain.js';
// Seeded floor layout: cell -> corridor -> rooms. The layout is never stored; it is rebuilt
// from (seed, floor, size). Only what you change (loot taken, locks forced) goes in the save.
import { createRng } from '../core/rng.js';
import { PROPS, ROOM_TYPES, VARIANTS, WALL_X, FLOOR_SPOTS, DOORS_OPEN, HAZARD_SPOTS, HAZARDS } from '../data/rooms.js';
import { CELL_ROOM, walkable } from '../data/room.js';
import { findPath } from './pathfinding.js';
import { famine } from '../data/floors.js';
import { isFood } from '../data/items.js';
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

// Things built into the floor that change how a room is walked: [x1, y1, x2, y2].
export const SHAPES = {
  open: [],
  pillars: [[560, 590, 630, 640], [970, 590, 1040, 640]],
  divider: [[776, 462, 824, 650]],
  counter: [[640, 600, 960, 640]],
  stub: [[1120, 462, 1160, 640], [440, 700, 620, 735]],
};
const SPOT = { x1: 440, y1: 680, x2: 680, y2: 790 }; // kept clear for whatever turns up
const hits = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;

// Every object in the room can still be walked to from the way in.
export function reachable(room) {
  const stands = Object.values(room.objects).map((o) => o.stand);
  return stands.every((to) => {
    if (!walkable(to.x, to.y, room)) return false;
    const path = findPath(room.objects.door0.stand, to, room);
    const last = path[path.length - 2] ?? path[0];
    return !!last && Math.hypot(last.x - to.x, last.y - to.y) < 40;
  });
}

// Its own stream, so doors, furniture and loot stay where they were.
function shape(room, rng) {
  const id = rng.pick(Object.keys(SHAPES));
  room.shape = 'open';
  const blocks = SHAPES[id].map(([x1, y1, x2, y2]) => ({ x1, y1, x2, y2, shape: id }));
  const clear = (b) => !hits(b, SPOT) && !room.obstacles.some((o) => hits(b, o))
    && !room.hazards.some((h) => hits(b, { x1: h.x - 50, y1: h.y - 30, x2: h.x + 50, y2: h.y + 30 }))
    && !Object.values(room.objects).some((o) => hits(b, { x1: o.stand.x - 40, y1: o.stand.y - 30, x2: o.stand.x + 40, y2: o.stand.y + 30 }));
  const fits = blocks.filter(clear);
  if (!fits.length) return;
  room.obstacles.push(...fits);
  if (reachable(room)) room.shape = id;
  else room.obstacles.splice(-fits.length);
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

  // Beyond a near room runs a back gallery: the power, the guard post and what the power keeps shut.
  // The deeper the floor, the further the gallery goes.
  const level = depth > 66 ? 3 : depth > 33 ? 2 : 1;
  const link = (from, slot, to, extra) => {
    rooms[from].objects[`door${slot}`] = wallDoor(slot, to, extra);
  };
  const vaultAt = createRng(seed, 'locks', floor, size).pick(near);
  const gate = near.find((t) => t !== vaultAt);
  make('gallery', 'gallery').objects.door0 = wallDoor(0, gate);
  // In the leftmost slot of the near room; that room's own door back is at the right.
  rooms[gate].objects.door2 = wallDoor(0, 'gallery');
  const branch = (parent, slot, id, extra) => {
    make(id, id).objects.door0 = wallDoor(3, parent);
    link(parent, slot, id, extra);
  };
  // On about half the floors it is the other way round: a card for the generator, marks for the guard post.
  const swapped = createRng(seed, 'chain', floor, size).chance(0.5);
  branch('gallery', 1, 'generator', swapped ? { locked: true, card: true } : { locked: true, puzzle: 'order' });
  branch('gallery', 2, 'guardpost', swapped ? { locked: true, puzzle: 'order' } : { locked: true, card: true });
  branch('gallery', 3, 'archive', { power: true });
  if (level >= 2) branch('guardpost', 1, 'dormitory');
  if (level >= 3) branch('dormitory', 1, 'kitchen');

  for (const room of Object.values(rooms)) addProps(room, rng);

  // A patch of open floor where the day may leave something (systems/incidents.js).
  for (const id of ['corridor', 'common', ...near, far]) {
    rooms[id].objects.incident = { kind: 'incident', actions: [], face: 'left', stand: { x: 650, y: 760 }, hit: { x: 500, y: 680, w: 120, h: 100 } };
  }

  // The guard's card is hidden somewhere you can already reach; the fuse sits in the guard post.
  const spots = ['common', ...near, far].flatMap((id) => Object.values(rooms[id].objects).filter((o) => o.actions[0] === 'search'));
  createRng(seed, 'card', floor, size).pick(spots).holds = 'card';
  Object.values(rooms.guardpost.objects).find((o) => o.kind === 'cabinet').holds = 'fuse';

  for (const room of Object.values(rooms)) room.hazards = [];
  const traps = createRng(seed, 'traps', floor, size);
  const trap = (id, type, at) => rooms[id]?.hazards.push({ type, ...HAZARD_SPOTS[at], offset: traps() * HAZARDS[type].period });
  trap('generator', 'steam', 0);
  trap('gallery', 'shock', 1);
  if (level >= 2) trap('gallery', 'steam', 0);
  if (level >= 3) {
    trap('dormitory', 'steam', 1);
    trap('kitchen', 'steam', 2);
    trap('gallery', 'shock', 2);
  }

  // The rooms worth having sit behind coded locks. Its own stream, so layouts stay as they were.
  const locks = createRng(seed, 'locks', floor, size);
  const kinds = PUZZLE_KINDS.filter((k) => k !== 'order');
  kinds.sort(() => locks() - 0.5);
  const vault = locks.pick(near);
  [['common', 'technical'], ['common', far], ['corridor', vault]].forEach(([from, to], i) => {
    const door = Object.values(rooms[from].objects).find((o) => o.to === to);
    Object.assign(door, { locked: true, puzzle: kinds[i] });
    if (to !== 'technical') rooms[to].vault = true; // and hold more
  });
  rooms.archive.vault = true;
  // A scrap of paper lies wherever it took effort to get in.
  for (const room of Object.values(rooms)) {
    if (!room.vault && room.id !== 'secret') continue;
    room.objects.note = { kind: 'note', actions: ['study'], face: 'left', stand: { x: 545, y: 532 }, hit: { x: 440, y: 490, w: 76, h: 52 } };
  }
  for (const room of Object.values(rooms)) if (room.id !== 'corridor' && room.id !== 'secret') shape(room, createRng(seed, 'shape', floor, size, room.id));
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

// The one area of the day, the same for everyone on the floor. Posted on the wall and lit over the door.
export const AREAS = ['common', 'storage', 'washroom', 'medical', 'workshop'];
export const allowedArea = (s) => {
  const rooms = floorPlan(s.seed, s.floor, s.size);
  return createRng(s.seed, 'area', s.floor, s.clock.day).pick(AREAS.filter((id) => rooms[id]));
};

// The corridor, today's area and whatever rooms you must cross to get there.
export function isAllowed(s, room) {
  if (room === 'cell' || room === 'corridor') return true;
  const rooms = floorPlan(s.seed, s.floor, s.size);
  for (let at = allowedArea(s); rooms[at]; at = rooms[at].objects.door0.to) if (at === room) return true;
  return false;
}

export const roomOf = (s) => (!s.room || s.room === 'cell' ? CELL_ROOM : floorPlan(s.seed, s.floor, s.size)[s.room]);
export const inCell = (s) => !s.room || s.room === 'cell';
export const objectKey = (s, id) => `${s.floor}:${s.room}:${id}`;
export const isLocked = (s, id) => {
  const o = roomOf(s).objects[id];
  if (!o) return false;
  if (o.cellDoor) return !doorsOpen(s.clock);
  if (o.power) return !s.power[s.floor];
  return !!o.locked && !s.opened[objectKey(s, id)];
};
// Deep down the bolts have rusted shut: the schedule frees them, but you still have to pick them.
export const JAM_DEPTH = 40;
export const GRATE_DEPTH = 65;
export const cellJammed = (s) => depthOf(s.floor, s.size) > JAM_DEPTH && s.picked?.[s.floor] !== s.clock.day;
export const ladderBarred = (s, id) => depthOf(s.floor, s.size) > GRATE_DEPTH && !s.opened[objectKey(s, id)];

export const actionsOf = (s, id) => {
  const o = roomOf(s).objects[id];
  if (!o) return []; // asked about something from the room you have just left
  if (o.when) return s.happening?.id === o.when ? o.actions : [];
  if (inCell(s) && id === 'chain') return chainActions(s);
  if (inCell(s) && id === 'door' && cellJammed(s)) return ['picklock'];
  if (o.kind === 'incident') return incidentActions(s);
  if (o.kind === 'ladder' && ladderBarred(s, id)) return ['picklock'];
  if (o.kind === 'door') return isLocked(s, id) ? [o.puzzle ? 'unlock' : o.card ? 'swipe' : o.power ? 'check' : 'pry'] : ['enter'];
  // The last ladder and the last hatch lead somewhere else.
  // An endless run has no way out: there is only the next floor.
  if (o.kind === 'ladder' && s.floor <= 1) return s.endless ? [] : ['exit'];
  if (o.kind === 'hatch' && s.floor >= s.size) return s.endless ? [] : ['delve'];
  return o.actions;
};

export const LOOT_LEFT = 0.5;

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
  const found = Array.from({ length: Math.max(0, n) }, () => rng.weighted(def.table));
  // Others have been through before you: about half of it is already gone.
  const left = createRng(s.seed, 'picked', s.floor, s.room, id);
  const kept = found.filter((_, i) => (i === 0 && def.action === 'fill') || left.chance(LOOT_LEFT));
  found.splice(0, found.length, ...kept);
  const lack = famine(depth);
  return lack ? found.filter((id) => !isFood(id) || !rng.chance(0.85 * lack)) : found;
}

// What is going on on this floor today. The first day is always quiet.
export function eventOn(s) {
  if (s.clock.day < 2) return null;
  const rng = createRng(s.seed, 'event', s.floor, s.clock.day);
  return rng.chance(0.45) ? rng.pick(['blackout', 'tension', 'truce', 'riot']) : null;
}
export const isDark = (s) => !inCell(s) && (roomOf(s).variant === 'dark' || eventOn(s) === 'blackout');

// A trap's state this instant: null (quiet), 'warn' or 'burst'.
export function hazardState(s, h) {
  if (h.type === 'shock' && !s.power[s.floor]) return null;
  const { period, warn, burst } = HAZARDS[h.type];
  const at = (s.time + h.offset) % period;
  return at < warn ? 'warn' : at < warn + burst ? 'burst' : null;
}
