// Throwing in with a faction: a daily ration, and their enemies become yours. No DOM here.
import { addItem, canAdd } from './inventory.js';
import { adjustRep, speak } from './factions.js';

export const RIVAL = { gatherers: 'protectors', council: 'free', protectors: 'cult', cult: 'council', free: 'gatherers' };
export const JOIN_AT = 30;
// Each rank eats better. Rank one also keeps thieves off your cell; rank two is feared.
const DOLE = [['bread', 'water'], ['bread', 'water', 'biscuit'], ['bread', 'water', 'biscuit', 'can']];
export const RANK_AT = [0, 2, 5];
export const rankOf = (s) => (s.member ? RANK_AT.filter((n) => s.deeds >= n).length - 1 : -1);

// Something done for your own people: an errand run, a fight taken up.
export function deed(game, faction) {
  const s = game.state;
  if (s.member !== faction) return;
  const before = rankOf(s);
  s.deeds += 1;
  if (rankOf(s) > before) game.emit('message', 'promoted');
}

export const canJoin = (s, p) => !s.member && p.role === 'trader' && s.factions[p.faction].rep >= JOIN_AT;
export const canDole = (s, p) => s.member === p.faction && p.role === 'trader' && s.doleDay < s.clock.day;

export function join(game, p) {
  const s = game.state;
  if (!canJoin(s, p)) return;
  s.member = p.faction;
  s.deeds = 0;
  adjustRep(s, RIVAL[p.faction], -35);
  speak(game, p, 'joined');
  game.emit('message', 'joined');
}

export function dole(game, p) {
  const s = game.state;
  if (!canDole(s, p)) return;
  const got = DOLE[rankOf(s)].filter((id) => canAdd(s.inventory, id) && addItem(s.inventory, id));
  if (!got.length) return game.emit('message', 'full');
  s.doleDay = s.clock.day;
  speak(game, p, 'dole');
  game.emit('found', got);
}

// Raising a hand against your own gets you thrown out.
export function betray(game, faction) {
  const s = game.state;
  if (s.member !== faction) return;
  s.member = null;
  s.deeds = 0;
  adjustRep(s, faction, -50);
  game.emit('message', 'expelled');
}

// Standing does not fade below what keeps you a member.
export function memberNewDay(s) {
  if (s.member) s.factions[s.member].rep = Math.max(s.factions[s.member].rep, JOIN_AT);
}
