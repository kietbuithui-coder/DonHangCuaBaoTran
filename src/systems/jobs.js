// Errands: someone on a floor wants something brought to them, and pays for it. No DOM here.
import { createRng } from '../core/rng.js';
import { addItem, removeAt } from './inventory.js';
import { adjustRep, speak, standing } from './factions.js';
import { deed } from './membership.js';

// [wanted, how many, reward]. Things that can be found or made, paid for with things that are hard to get.
export const ERRANDS = [
  ['wire', 3, ['ration', 'medicine']],
  ['cloth', 2, ['jerky', 'jerky']],
  ['water', 2, ['can', 'biscuit']],
  ['bottle', 2, ['water', 'biscuit']],
  ['medicine', 1, ['can', 'ration']],
  ['trap', 1, ['can', 'can', 'medicine']],
  ['pick', 1, ['ration', 'ration']],
  ['tin', 2, ['cloth', 'biscuit']],
];
export const JOB_DAYS = 3;

// Two other kinds of work: a sealed bundle for someone else on the floor, or someone to be taught a lesson.
export const CARRY_PAY = ['can', 'biscuit'];
export const PUNISH_PAY = ['ration', 'medicine', 'can'];
const KINDS = { fetch: 3, carry: 1, punish: 1 };
const others = (s, p) => (s.people[s.floor]?.list ?? []).filter((o) => o.id !== p.id && o.role !== 'raider' && o.state === 'idle');
export const jobTarget = (s) => (s.job?.target ? s.people[s.job.floor]?.list.find((p) => p.id === s.job.target) : null);
export const isTarget = (s, p) => !!s.job && s.job.target === p.id && s.job.floor === s.floor;
export const beaten = (s, p) => {
  if (s.job?.type === 'punish' && isTarget(s, p)) s.job.done = true;
};

// Spoiled things do not count.
const usable = (it, id) => it?.id === id && it.fresh !== 0;
export const carried = (s, id) => s.inventory.reduce((n, it) => n + (usable(it, id) ? it.qty : 0), 0);

export const canAsk = (s, p) => !s.job && p.role !== 'raider' && p.jobDay !== s.clock.day && standing(s, p.faction) !== 'hostile';
export const isClient = (s, p) => !!s.job && s.job.person === p.id && s.job.floor === s.floor && s.job.faction === p.faction;
export function canDeliver(s, p) {
  if (s.job?.type === 'carry') return isTarget(s, p) && carried(s, 'parcel') > 0;
  if (s.job?.type === 'punish') return isClient(s, p) && !!s.job.done;
  return isClient(s, p) && carried(s, s.job.want) >= s.job.qty;
}

export function askJob(game, p) {
  const s = game.state;
  const [want, qty, reward] = createRng(s.seed, 'job', p.id, p.faction, s.clock.day).pick(ERRANDS);
  const kind = createRng(s.seed, 'jobKind', p.id, p.faction, s.clock.day);
  let type = kind.weighted(KINDS);
  // A lesson is never ordered against their own.
  const pool = others(s, p).filter((o) => type !== 'punish' || o.faction !== p.faction);
  if (type !== 'fetch' && !pool.length) type = 'fetch';
  if (type === 'fetch') p.ask = { type, want, qty, reward };
  else p.ask = { type, target: kind.pick(pool).id, reward: type === 'carry' ? CARRY_PAY : PUNISH_PAY };
  speak(game, p, 'job');
}

export function takeJob(game, p) {
  const s = game.state;
  if (!p.ask || s.job) return;
  if (p.ask.type === 'carry' && !addItem(s.inventory, 'parcel')) return game.emit('message', 'full');
  s.job = { ...p.ask, person: p.id, faction: p.faction, floor: s.floor, due: s.clock.day + JOB_DAYS };
  p.ask = null;
  p.jobDay = s.clock.day;
  game.emit('message', 'jobTaken');
}

export function passJob(game, p) {
  p.ask = null;
  p.jobDay = game.state.clock.day;
}

export function deliver(game, p) {
  const s = game.state;
  if (!canDeliver(s, p)) return;
  const { type, want, qty, reward, faction } = s.job;
  if (type === 'carry') removeAt(s.inventory, s.inventory.findIndex((it) => usable(it, 'parcel')));
  else for (let left = qty ?? 0; left > 0; left--) removeAt(s.inventory, s.inventory.findIndex((it) => usable(it, want)));
  // What does not fit in the bag is left at your feet.
  for (const id of reward) {
    if (addItem(s.inventory, id)) continue;
    (s.ground[`${s.floor}:${s.room}`] ??= []).push({ id, qty: 1, fresh: null, x: s.player.x, y: Math.min(860, s.player.y + 30) });
  }
  s.job = null;
  p.jobDay = s.clock.day;
  // The client's people are the ones who remember it.
  adjustRep(s, faction, 12);
  speak(game, p, 'jobDone');
  game.emit('found', reward);
  deed(game, faction);
}

// Once a day: a dead client cancels the errand, a late one is held against you.
export function jobNewDay(game) {
  const s = game.state;
  if (!s.job) return;
  const client = s.people[s.job.floor]?.list.find((p) => p.id === s.job.person);
  const target = jobTarget(s);
  const lost = s.job.type === 'carry' && (!target || target.state === 'dead' || target.state === 'gone');
  if (lost || !client || client.faction !== s.job.faction || client.state === 'dead' || client.state === 'gone') {
    s.job = null;
    return game.emit('message', 'jobGone');
  }
  if (s.clock.day <= s.job.due) return;
  adjustRep(s, s.job.faction, -10);
  s.job = null;
  game.emit('message', 'jobFailed');
}
