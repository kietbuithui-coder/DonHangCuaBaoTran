// Errands: someone on a floor wants something brought to them, and pays for it. No DOM here.
import { createRng } from '../core/rng.js';
import { addItem, removeAt } from './inventory.js';
import { adjustRep, speak, standing } from './factions.js';
import { deed } from './membership.js';
import { enemyOf } from './ties.js';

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
export const MAX_JOBS = 3;
// One errand per person, and no two about the same one.
const others = (s, p) => (s.people[s.floor]?.list ?? []).filter((o) => o.id !== p.id && o.role !== 'raider' && o.state === 'idle' && !isTarget(s, o));
export const jobTarget = (s, job) => (job?.target ? s.people[job.floor]?.list.find((p) => p.id === job.target) : null);
export const isTarget = (s, p) => s.jobs.some((j) => j.target === p.id && j.floor === s.floor);
export const beaten = (s, p) => {
  p.hurt = true; // their friend and their enemy both hear of it
  for (const j of s.jobs) if (j.type === 'punish' && j.target === p.id && j.floor === s.floor) j.done = true;
};

// Spoiled things do not count.
const usable = (it, id) => it?.id === id && it.fresh !== 0;
export const carried = (s, id) => s.inventory.reduce((n, it) => n + (usable(it, id) ? it.qty : 0), 0);

const hasJob = (s, p) => s.jobs.some((j) => j.person === p.id && j.floor === s.floor && j.faction === p.faction);
export const canAsk = (s, p) => s.jobs.length < MAX_JOBS && !hasJob(s, p) && p.role !== 'raider' && p.jobDay !== s.clock.day && standing(s, p.faction) !== 'hostile';
export function ready(s, p, job) {
  if (job.floor !== s.floor) return false;
  if (job.type === 'carry') return job.target === p.id && carried(s, 'parcel') > 0;
  if (job.person !== p.id || job.faction !== p.faction) return false;
  if (job.type === 'punish') return !!job.done;
  return carried(s, job.want) >= job.qty;
}
export const dueHere = (s, p) => s.jobs.find((j) => ready(s, p, j));
export const canDeliver = (s, p) => !!dueHere(s, p);

export function askJob(game, p) {
  const s = game.state;
  const [want, qty, reward] = createRng(s.seed, 'job', p.id, p.faction, s.clock.day).pick(ERRANDS);
  const kind = createRng(s.seed, 'jobKind', p.id, p.faction, s.clock.day);
  let type = kind.weighted(KINDS);
  // A lesson is never ordered against their own.
  const pool = others(s, p).filter((o) => type !== 'punish' || o.faction !== p.faction);
  if (type !== 'fetch' && !pool.length) type = 'fetch';
  if (type === 'fetch') p.ask = { type, want, qty, reward };
  // A grudge of their own comes before any stranger.
  else p.ask = { type, target: (type === 'punish' && pool.find((o) => o.id === enemyOf(s, p)?.id) || kind.pick(pool)).id, reward: type === 'carry' ? CARRY_PAY : PUNISH_PAY };
  speak(game, p, 'job');
}

export function takeJob(game, p) {
  const s = game.state;
  if (!p.ask || s.jobs.length >= MAX_JOBS) return;
  if (p.ask.type === 'carry' && !addItem(s.inventory, 'parcel')) return game.emit('message', 'full');
  s.jobs.push({ ...p.ask, person: p.id, faction: p.faction, floor: s.floor, due: s.clock.day + JOB_DAYS });
  p.ask = null;
  p.jobDay = s.clock.day;
  game.emit('message', 'jobTaken');
}

export function passJob(game, p) {
  p.ask = null;
  p.jobDay = game.state.clock.day;
}

const take = (s, id) => removeAt(s.inventory, s.inventory.findIndex((it) => usable(it, id)));

export function deliver(game, p) {
  const s = game.state;
  const job = dueHere(s, p);
  if (!job) return;
  const { type, want, qty, reward, faction } = job;
  if (type === 'carry') take(s, 'parcel');
  else for (let left = qty ?? 0; left > 0; left--) take(s, want);
  // What does not fit in the bag is left at your feet.
  for (const id of reward) {
    if (addItem(s.inventory, id)) continue;
    (s.ground[`${s.floor}:${s.room}`] ??= []).push({ id, qty: 1, fresh: null, x: s.player.x, y: Math.min(860, s.player.y + 30) });
  }
  s.jobs.splice(s.jobs.indexOf(job), 1);
  p.jobDay = s.clock.day;
  // The client's people are the ones who remember it.
  adjustRep(s, faction, 12);
  speak(game, p, 'jobDone');
  game.emit('found', reward);
  deed(game, faction);
}

const gone = (p) => !p || p.state === 'dead' || p.state === 'gone';

// Once a day: a dead client cancels the errand, a late one is held against you.
export function jobNewDay(game) {
  const s = game.state;
  s.jobs = s.jobs.filter((job) => {
    const client = s.people[job.floor]?.list.find((p) => p.id === job.person);
    if (gone(client) || client.faction !== job.faction || (job.type === 'carry' && gone(jobTarget(s, job)))) {
      game.emit('message', 'jobGone');
      return false;
    }
    if (s.clock.day <= job.due) return true;
    adjustRep(s, job.faction, -10);
    game.emit('message', 'jobFailed');
    return false;
  });
}
