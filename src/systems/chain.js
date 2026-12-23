// The chain the whole prison eats from. Saw it through, or wedge it; both are noticed. No DOM here.
import { addItem, removeAt } from './inventory.js';
import { adjustRep } from './factions.js';
import { ITEMS } from '../data/items.js';

export const CUTS = 3;
export const WAIT_DAYS = 7; // after the break, long enough to be the last one feeding
export const CLIMB_STAMINA = 60;

export const createChain = () => ({ cuts: 0, day: 0, broken: 0, wedged: 0 });
const has = (s, id) => s.inventory.some((i) => i?.id === id);
const spend = (s, id) => removeAt(s.inventory, s.inventory.findIndex((i) => i?.id === id));
const everyone = (s, deltas) => Object.entries(deltas).forEach(([id, d]) => adjustRep(s, id, d));
const noise = (s, amount) => (s.suspicion = Math.min(1, s.suspicion + amount));

export function chainActions(s) {
  const { broken } = s.chain;
  return [
    'examine',
    !broken && has(s, 'saw') && 'saw',
    !broken && has(s, 'wedge') && s.lift.phase === 'docked' && s.chain.wedged !== s.clock.day && 'wedge',
    broken && 'shaft',
  ].filter(Boolean);
}

export function examine(game) {
  const { chain } = game.state;
  game.emit('message', chain.broken ? 'chainBroken' : chain.cuts ? `chainCut${chain.cuts}` : 'chainOld');
}

// One cut a day: the teeth need reworking, and the noise needs to be forgotten.
export function saw(game) {
  const s = game.state;
  if (s.chain.day === s.clock.day) return game.emit('message', 'chainTired');
  if (s.lift.phase !== 'away') return game.emit('message', 'chainBusy');
  if (!game.spend(40)) return;
  game.startAction('pry', 4, () => {
    s.chain.cuts += 1;
    s.chain.day = s.clock.day;
    noise(s, 0.25);
    if (s.chain.cuts < CUTS) return game.emit('message', `chainCut${s.chain.cuts}`);
    spend(s, 'saw');
    snap(game);
  });
}

// No more cage, for anyone. Some call it murder, some call it the first free day.
function snap(game) {
  const s = game.state;
  s.chain.broken = s.clock.day;
  Object.assign(s.lift, { phase: 'away', t: 0, cargo: [] });
  everyone(s, { cult: 45, free: 15, council: -45, gatherers: -25, protectors: -10 });
  game.emit('chainBroke');
}

export function wedge(game) {
  const s = game.state;
  if (s.lift.phase !== 'docked' || !has(s, 'wedge')) return;
  spend(s, 'wedge');
  s.chain.wedged = s.clock.day;
  noise(s, 0.3);
  everyone(s, { council: -10, gatherers: -10, protectors: -10, cult: -5, free: -5 });
  game.emit('message', 'wedged');
}

// What a full bag cannot take stays on the floor.
export function giveOrDrop(s, id) {
  if (addItem(s.inventory, id)) return;
  (s.ground[`${s.floor}:${s.room}`] ??= []).push({ id, qty: 1, fresh: ITEMS[id].spoilHours ? 1 : null, x: s.player.x, y: Math.min(860, s.player.y + 30) });
}
