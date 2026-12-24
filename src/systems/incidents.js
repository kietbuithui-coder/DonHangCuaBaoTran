// What you come across outside the cell. One a day at most, shown and never explained, and most of
// them are still with you days later. No DOM here.
import { createRng } from '../core/rng.js';
import { ITEMS, isFood } from '../data/items.js';
import { eventOn, allowedArea, floorPlan } from './floorgen.js';
import { addItem, removeAt } from './inventory.js';
import { giveOrDrop } from './chain.js';
import { watched, escorted } from './warden.js';
import { adjustRep, peopleHere, holderOf } from './factions.js';
import { startFight } from './combat.js';
import { elderToday, ELDER_ACTIONS } from './elder.js';

export const INCIDENTS = ['crate', 'starved', 'keys', 'candles', 'burst', 'chalk'];
const CHANCE = 0.8;
export const PIPE_DAYS = 3;

const today = (s) => `${s.floor}:${s.clock.day}`;

// The same all day, wherever you look from. Null on a quiet day.
export function incidentToday(s) {
  if (s.clock.day < 2) return null;
  const rng = createRng(s.seed, 'incident', s.floor, s.clock.day);
  if (!rng.chance(CHANCE)) return null;
  return { id: rng.pick(INCIDENTS), room: rng.pick(['corridor', allowedArea(s)]) };
}

// What is lying in the room you are in, if anything. A trail you are following comes first.
export function incidentHere(s) {
  if (s.trail?.floor === s.floor && s.trail.room === s.room) return 'loose';
  const old = elderToday(s);
  if (old?.room === s.room) return `elder_${old.stage}`;
  // A riot leaves the corridor's furniture burning, with something behind it.
  if (s.room === 'corridor' && s.handled !== today(s) && eventOn(s) === 'riot') return 'barricade';
  // On a riot day the room you are let into has been turned over.
  if (eventOn(s) === 'riot' && s.room === allowedArea(s) && s.stormed !== today(s)) return 'hoard';
  const it = incidentToday(s);
  return it && it.room === s.room && s.handled !== today(s) ? it.id : null;
}

export function incidentActions(s) {
  const here = incidentHere(s);
  if (here?.startsWith('elder_')) return ELDER_ACTIONS[here.slice(6)];
  switch (here) {
    case 'crate': return ['loot'];
    case 'starved': return ['feed'];
    // Handing them back only makes sense with their owner standing there.
    case 'keys': return escorted(s) ? ['returnKeys', 'keepKeys'] : ['keepKeys'];
    case 'candles': return ['leaveFood', 'takeOffering'];
    case 'burst': return ['wrapPipe', 'catchSpray'];
    case 'chalk': return ['followMark'];
    case 'loose': return ['liftTile'];
    case 'barricade': return ['douse', 'snatch'];
    case 'hoard': return ['plunder', 'handOut'];
    default: return [];
  }
}

const find = (s, test) => s.inventory.findIndex((i) => i && test(i));
const food = (i) => isFood(i.id) && i.id !== 'laced' && i.fresh !== 0;
const finish = (s) => (s.handled = today(s));
const get = (game, ids) => {
  for (const id of ids) giveOrDrop(game.state, id);
  game.emit('found', ids);
};
// Spend one of something, or say what is missing.
const pay = (game, test, lack) => {
  const at = find(game.state, test);
  if (at < 0) {
    game.emit('message', lack);
    return null;
  }
  return removeAt(game.state.inventory, at);
};

function act(game, id, anim, seconds, fn) {
  game.startAction(anim, seconds, () => {
    if (incidentHere(game.state) === id) fn(game.state);
  });
}

export const HANDLE = {
  // All of it, and whoever is in the room takes it badly; or some for you and the rest for them.
  plunder: (game) => act(game, 'hoard', 'grab', 2.2, (s) => {
    s.stormed = today(s);
    get(game, ['can', 'can', 'ration', 'cloth', 'wire']);
    const there = peopleHere(s).filter((p) => p.state === 'idle');
    for (const faction of new Set(there.map((p) => p.faction))) adjustRep(s, faction, -15);
    if (there.length && !s.fight) startFight(game, 'mate', there[0]);
  }),
  handOut: (game) => act(game, 'hoard', 'grab', 3, (s) => {
    s.stormed = today(s);
    get(game, ['biscuit']);
    // Word gets round: the holders of the floor hear of it even if nobody is in the room.
    for (const faction of new Set([holderOf(s), ...peopleHere(s).map((p) => p.faction)])) adjustRep(s, faction, 8);
  }),
  // Put it out and take your time, or put your hands in.
  douse: (game) => act(game, 'barricade', 'fill', 2, (s) => {
    if (!pay(game, (i) => i.id === 'water' || i.id === 'dirtyWater', 'noWater')) return;
    finish(s);
    addItem(s.inventory, 'bottle');
    get(game, ['ration', 'cloth', 'stick']);
  }),
  snatch: (game) => act(game, 'barricade', 'grab', 1.2, (s) => {
    finish(s);
    s.body.health = Math.max(1, s.body.health - 14);
    s.body.lastHarm = 'fire';
    game.emit('burn', 'fire');
    get(game, ['ration']);
  }),
  // A guard's crate, burst open. Under his eyes it costs you.
  loot: (game) => act(game, 'crate', 'grab', 1.4, (s) => {
    finish(s);
    if (!watched(s)) return get(game, ['can', 'biscuit']);
    s.body.health = Math.max(1, s.body.health - 12);
    s.body.lastHarm = 'violence';
    s.suspicion = Math.min(1, s.suspicion + 0.2);
    game.emit('warden', 'thief');
    game.emit('slam', 'you');
  }),
  // He does not forget: tomorrow something is waiting inside your door.
  feed: (game) => act(game, 'starved', 'grab', 1, (s) => {
    const unit = pay(game, food, 'nothingToGive');
    if (!unit) return;
    finish(s);
    game.emit('gave', unit.id);
    s.owed.push({ day: s.clock.day + 1, items: ['wire', 'medicine'] });
  }),
  returnKeys: (game) => act(game, 'keys', 'grab', 0.8, (s) => {
    if (!escorted(s)) return;
    finish(s);
    s.favor = s.clock.day; // he looks away for longer until tomorrow
    game.emit('warden', 'thanks');
  }),
  keepKeys: (game) => act(game, 'keys', 'grab', 0.8, (s) => {
    finish(s);
    s.suspicion = Math.min(1, s.suspicion + (watched(s) ? 0.45 : 0.2));
    get(game, ['pick']);
  }),
  leaveFood: (game) => act(game, 'candles', 'grab', 1, (s) => {
    const unit = pay(game, food, 'nothingToGive');
    if (!unit) return;
    finish(s);
    game.emit('gave', unit.id);
    adjustRep(s, 'cult', 14);
  }),
  takeOffering: (game) => act(game, 'candles', 'grab', 1, (s) => {
    finish(s);
    adjustRep(s, 'cult', -18);
    get(game, ['bread', 'water']);
  }),
  // Bound up, the pressure comes back to your own pipe for a few days.
  wrapPipe: (game) => act(game, 'burst', 'pry', 2.5, (s) => {
    if (!pay(game, (i) => i.id === 'cloth', 'noCloth')) return;
    finish(s);
    s.pipeUntil = s.clock.day + PIPE_DAYS;
  }),
  catchSpray: (game) => act(game, 'burst', 'fill', 2, (s) => {
    if (!pay(game, (i) => i.id === 'bottle', 'noBottle')) return;
    finish(s);
    get(game, ['water']);
  }),
  // The mark points at a room you were not sent to today.
  followMark: (game) => act(game, 'chalk', 'search', 1.5, (s) => {
    finish(s);
    const rooms = floorPlan(s.seed, s.floor, s.size);
    const others = ['common', 'storage', 'washroom', 'medical', 'workshop'].filter((id) => rooms[id] && id !== s.room);
    s.trail = { floor: s.floor, room: createRng(s.seed, 'trail', s.floor, s.clock.day).pick(others) };
    game.emit('trail');
  }),
  liftTile: (game) => act(game, 'loose', 'pry', 2, (s) => {
    s.trail = null;
    get(game, ['jerky', 'medicine', 'wire']);
  }),
};

// Debts are paid when you are home to see it: on the floor, just inside the door.
export function tickIncidents(game) {
  const s = game.state;
  if (s.room !== 'cell') return;
  const due = s.owed.findIndex((o) => o.day <= s.clock.day);
  if (due < 0) return;
  const [{ items }] = s.owed.splice(due, 1);
  const lying = (s.ground[`${s.floor}:cell`] ??= []);
  items.forEach((id, i) => lying.push({ id, qty: 1, fresh: ITEMS[id].spoilHours ? 1 : null, dur: ITEMS[id].durability, x: 1220 + i * 56, y: 500 }));
  game.emit('delivered');
}
