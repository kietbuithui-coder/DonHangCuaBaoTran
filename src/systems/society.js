// The prison does not wait for you: rivals fight in front of you, rank in a faction
// is earned, and people visit cells whose owners are out. No DOM here.
import { createRng } from '../core/rng.js';
import { isFood } from '../data/items.js';
import { walkable, unstick } from '../data/room.js';
import { roomOf, inCell, eventOn } from './floorgen.js';
import { alive } from './cellmate.js';
import { addItem, removeAt, canAdd, equippedWeapon } from './inventory.js';
import { startFight } from './combat.js';
import { lawNear } from './warden.js';
import { RIVAL, rankOf, deed, betray } from './membership.js';
import { peopleOn, peopleHere, personById, createPerson, holderOf, standing, adjustRep, speak } from './factions.js';

export const BRAWL_SECONDS = 9;
const BRAWL_CHANCE = { riot: 0.45, tension: 0.3, truce: 0, blackout: 0.15 };
const ALLY_EVERY = 2;

// --- Two of them going at it ------------------------------------------------------

// Stepping into a room can walk you into one. At most one per room per day.
export function maybeBrawl(game, chance = BRAWL_CHANCE[eventOn(game.state)] ?? 0.12) {
  const s = game.state;
  const key = `${s.floor}:${s.room}`;
  if (inCell(s) || s.fight || s.clock.day < 2 || s.brawls[key] === s.clock.day) return false;
  const host = peopleHere(s).find((p) => p.state === 'idle' && p.role !== 'raider' && standing(s, p.faction) !== 'hostile');
  if (!host || !createRng(s.seed, 'brawl', key, s.clock.day).chance(chance)) return false;
  const room = roomOf(s);
  const spot = [[95, 0], [-95, 0], [0, 80], [0, -80]].map(([dx, dy]) => ({ x: host.x + dx, y: host.y + dy })).find((o) => walkable(o.x, o.y, room));
  if (!spot) return false;
  const rival = RIVAL[host.faction] === host.faction ? 'free' : RIVAL[host.faction];
  const list = peopleOn(s);
  // An id of its own, so nothing remembered about an earlier stranger sticks to this one.
  const raider = { ...createPerson(s, rival, 'raider', s.room, list.length), ...spot, id: `${s.floor}:r:${s.room}:${s.clock.day}` };
  list.push(raider);
  s.brawls[key] = s.clock.day;
  Object.assign(host, { demand: 0, offer: null, ask: null, brawl: { with: raider.id, t: BRAWL_SECONDS } });
  raider.brawl = { with: host.id, t: BRAWL_SECONDS };
  host.face = spot.x < host.x ? 'left' : 'right';
  raider.face = spot.x < host.x ? 'right' : 'left';
  speak(game, raider, 'brawl');
  return true;
}

// --- Two of them trading ----------------------------------------------------------

export const BARTER_SECONDS = 14;
const BARTER_CHANCE = 0.22;

// Or you walk in on a deal. Each holds up what they are offering, until it changes hands.
export function maybeBarter(game, chance = BARTER_CHANCE) {
  const s = game.state;
  const key = `deal:${s.floor}:${s.room}`;
  if (inCell(s) || s.fight || s.clock.day < 2 || s.brawls[key] === s.clock.day || eventOn(s) === 'riot') return false;
  const host = peopleHere(s).find((p) => p.state === 'idle' && p.role !== 'raider' && !p.brawl && !p.ask && !p.offer && !p.demand && p.pocket.length);
  if (!host || !createRng(s.seed, 'barter', key, s.clock.day).chance(chance)) return false;
  const room = roomOf(s);
  const spot = [[105, 0], [-105, 0], [0, 90], [0, -90]].map(([dx, dy]) => ({ x: host.x + dx, y: host.y + dy })).find((o) => walkable(o.x, o.y, room));
  if (!spot) return false;
  const list = peopleOn(s);
  const other = RIVAL[host.faction] === 'free' ? host.faction : 'free';
  const visitor = { ...createPerson(s, other, 'raider', s.room, list.length), ...spot, id: `${s.floor}:d:${s.room}:${s.clock.day}` };
  if (!visitor.pocket.length) visitor.pocket.push({ id: 'biscuit', fresh: 1 });
  list.push(visitor);
  s.brawls[key] = s.clock.day;
  host.barter = { with: visitor.id, t: BARTER_SECONDS };
  visitor.barter = { with: host.id, t: BARTER_SECONDS };
  host.face = spot.x < host.x ? 'left' : 'right';
  visitor.face = spot.x < host.x ? 'right' : 'left';
  return true;
}

const endBarter = (s, p) => {
  const other = personById(s, p.barter.with);
  for (const q of [p, other]) {
    if (!q?.barter) continue;
    delete q.barter;
    if (q.role === 'raider') q.state = q.state === 'idle' ? 'gone' : q.state;
  }
};

function barterTick(game, p, seconds) {
  const s = game.state;
  const other = personById(s, p.barter.with);
  // Anything that gets in the way ends it, with nothing changing hands.
  if (!other?.barter || p.state !== 'idle' || other.state !== 'idle' || s.fight?.npc === p.id || s.fight?.npc === other.id) return endBarter(s, p);
  if (p.role === 'raider') return; // the host keeps the clock
  if ((p.barter.t -= seconds) > 0) return;
  const mine = p.pocket.shift();
  const theirs = other.pocket.shift();
  if (mine) other.pocket.push(mine);
  if (theirs) p.pocket.push(theirs);
  game.emit('scuffle');
  endBarter(s, p);
}

// Put food on the table and what the visitor was holding comes to you instead.
export function cutIn(game, p) {
  const s = game.state;
  const visitor = p.role === 'raider' ? p : p.barter && personById(s, p.barter.with);
  if (!visitor?.barter || s.fight) return;
  const at = s.inventory.findIndex((i) => i && isFood(i.id) && i.id !== 'laced' && i.fresh !== 0);
  if (at < 0) return game.emit('message', 'nothingToGive');
  const prize = visitor.pocket.shift();
  const unit = removeAt(s.inventory, at);
  visitor.pocket.push({ id: unit.id, fresh: unit.fresh });
  game.emit('gave', unit.id);
  if (prize) {
    if (!addItem(s.inventory, prize.id, prize.fresh)) lay(s, prize, s.player);
    game.emit('found', [prize.id]);
  }
  adjustRep(s, visitor.faction, 3);
  endBarter(s, visitor);
}

// Left to themselves, the stronger side usually wins.
function settle(game, host, other) {
  const s = game.state;
  const rng = createRng(s.seed, 'brawl-end', host.id, s.clock.day);
  const weight = (p) => s.factions[p.faction].power * (p.weapon ? 1.4 : 1) * (p.body.health / 100);
  const [winner, loser] = rng() * (weight(host) + weight(other)) < weight(host) ? [host, other] : [other, host];
  delete host.brawl;
  delete other.brawl;
  loser.body.health = 30;
  loser.state = rng.chance(0.2) ? 'dead' : 'yield';
  loser.yieldFor = 30;
  // What falls out of their pockets is anybody's.
  const lying = (s.ground[`${s.floor}:${s.room}`] ??= []);
  for (const it of loser.pocket.splice(0, 2)) lying.push({ ...it, qty: 1, x: loser.x, y: Math.min(860, loser.y + 34) });
  const power = (id, d) => (s.factions[id].power = Math.max(1, Math.min(6, s.factions[id].power + d)));
  power(winner.faction, 1);
  power(loser.faction, -1);
  speak(game, winner, 'won');
}

// Take their side: the fight becomes yours, with them at your shoulder.
export function back(game, p) {
  const s = game.state;
  const other = p.brawl && personById(s, p.brawl.with);
  if (!other) return;
  delete p.brawl;
  delete other.brawl;
  adjustRep(s, p.faction, 12);
  betray(game, other.faction);
  p.backing = { against: other.id, t: ALLY_EVERY };
  startFight(game, 'player', other);
}

function ally(game, p, seconds) {
  const s = game.state;
  const foe = personById(s, p.backing.against);
  if (foe && s.fight?.npc === foe.id) {
    if ((p.backing.t -= seconds) > 0 || Math.hypot(foe.x - p.x, foe.y - p.y) > 200) return;
    p.backing.t = ALLY_EVERY;
    foe.body.health = Math.max(8, foe.body.health - 4); // the finishing is yours
    game.emit('allyHit');
    return;
  }
  delete p.backing;
  if (!foe || (foe.state !== 'yield' && foe.state !== 'dead') || p.state !== 'idle') return;
  adjustRep(s, p.faction, 10);
  const i = p.pocket.findIndex((it) => canAdd(s.inventory, it.id, it.fresh));
  if (i >= 0) {
    const [it] = p.pocket.splice(i, 1);
    addItem(s.inventory, it.id, it.fresh);
    game.emit('found', [it.id]);
  }
  speak(game, p, 'backed');
  deed(game, p.faction);
}

export function tickSociety(game, seconds) {
  const s = game.state;
  for (const p of peopleHere(s)) {
    // Knocked down or worse, a thief lets go of what they took.
    if (p.loot && (p.state === 'yield' || p.state === 'dead')) {
      for (const it of p.pocket.splice(0)) lay(s, it, p);
      p.loot = false;
    }
    if (p.barter) barterTick(game, p, seconds);
    else if (p.brawl) {
      const other = personById(s, p.brawl.with);
      // Somebody else got involved: the quarrel is off.
      if (!other || other.state !== 'idle' || p.state !== 'idle' || s.fight?.npc === p.id || s.fight?.npc === other.id) {
        delete p.brawl;
        continue;
      }
      if (p.role === 'raider') continue; // the host keeps the clock
      // Two seconds under his eye and they spring apart.
      p.brawl.seen = lawNear(s, p) ? (p.brawl.seen ?? 0) + seconds : 0;
      if (p.brawl.seen >= 2) {
        delete p.brawl;
        delete other.brawl;
        other.state = 'gone';
        game.emit('warden', 'enough');
        continue;
      }
      const beat = Math.floor(p.brawl.t / 1.2);
      p.brawl.t -= seconds;
      other.brawl.t = p.brawl.t;
      if (Math.floor(p.brawl.t / 1.2) !== beat) game.emit('scuffle');
      if (p.brawl.t <= 0) settle(game, p, other);
    } else if (p.backing) ally(game, p, seconds);
    // A beaten intruder slinks off once able to stand.
    else if (p.role === 'raider' && p.beaten && p.state === 'idle') p.state = 'gone';
    if (p.role === 'raider' && p.state === 'yield') p.beaten = true;
  }
}

// Strangers do not stay the night, unless you are still fighting one.
export function clearRaiders(s) {
  fence(s);
  for (const entry of Object.values(s.people)) entry.list = entry.list.filter((p) => p.role !== 'raider' || s.fight?.npc === p.id);
}

// --- Visitors to your cell --------------------------------------------------------

export const THIEF_CHANCE = { hostile: 0.12, neutral: 0.02, friendly: 0 };

export const LINGER = 0.65;
const hourOf = (s) => s.clock.day * 24 + Math.floor(s.clock.hour);
// It ends up with their trader, who may sell it back to you.
const sellOn = (s, { id, fresh }) => peopleOn(s).find((p) => p.role === 'trader')?.pocket.push({ id, fresh });

// You did not stop them: whatever they still carry changes hands.
export function fence(s) {
  if (s.lurk) sellOn(s, s.lurk.loot);
  s.lurk = null;
  for (const p of s.people[s.floor]?.list ?? []) {
    if (!p.loot || s.fight?.npc === p.id) continue;
    for (const it of p.pocket.splice(0)) sellOn(s, it);
    p.loot = false;
    p.state = 'gone';
  }
}

// Coming back towards your cell you meet them, your property still in their hand.
export function meetThief(game) {
  const s = game.state;
  if (!s.lurk || s.lurk.floor !== s.floor || hourOf(s) > s.lurk.until) return;
  const list = peopleOn(s);
  const door = Object.values(roomOf(s).objects).find((o) => o.cellDoor)?.stand ?? s.player;
  const thief = {
    ...createPerson(s, s.lurk.faction, 'raider', 'corridor', list.length),
    id: `${s.floor}:t:${s.lurk.until}:${list.length}`, x: door.x + 150, y: door.y + 70, pocket: [s.lurk.loot], loot: true,
  };
  unstick(thief, roomOf(s));
  list.push(thief);
  s.lurk = null;
}

// Ask for it back. The timid and anyone facing a blade hand it over; the rest do not.
export function reclaim(game, p) {
  const s = game.state;
  if (!p.loot || s.fight) return;
  if (p.traits.fear <= 0.5 && !equippedWeapon(s.inventory)) return startFight(game, 'mate', p);
  speak(game, p, 'afraid');
  const got = [];
  for (const it of p.pocket.splice(0)) {
    if (!addItem(s.inventory, it.id, it.fresh)) lay(s, it, p);
    got.push(it.id);
  }
  p.loot = false;
  p.state = 'gone';
  game.emit('found', got);
}

const lay = (s, it, at) => (s.ground[`${s.floor}:${s.room}`] ??= []).push({ ...it, qty: 1, x: at.x, y: Math.min(860, at.y + 24) });

// Once an hour while you are out. A trusted cellmate at home, or rank among the holders, keeps them off.
export function thieves(game, chance = null) {
  const s = game.state;
  if (inCell(s) || s.clock.day < 2) return;
  const holder = holderOf(s);
  if (s.member === holder && rankOf(s) >= 1) return;
  if (!s.companion && alive(s.mate) && s.mate.state === 'idle' && s.mate.trust >= 50) return;
  const rng = createRng(s.seed, 'thief', s.floor, s.clock.day, Math.floor(s.clock.hour));
  if (!rng.chance(chance ?? THIEF_CHANCE[standing(s, holder)])) return;
  const full = s.chest.map((it, i) => i).filter((i) => s.chest[i] && s.chest[i].id !== 'trap');
  if (!full.length) return;
  const takeOne = (i) => {
    const { id, fresh, dur } = s.chest[i];
    if (--s.chest[i].qty <= 0) s.chest[i] = null;
    return { id, fresh, dur };
  };
  const trap = s.chest.findIndex((it) => it?.id === 'trap');
  if (trap >= 0) {
    takeOne(trap);
    s.raid = { faction: holder, caught: true };
    return;
  }
  const food = full.filter((i) => isFood(s.chest[i].id) && s.chest[i].fresh !== 0);
  const it = takeOne(rng.pick(food.length ? food : full));
  // Usually they are still on the corridor with it; otherwise it goes straight to their trader.
  fence(s);
  if (rng.chance(LINGER)) s.lurk = { faction: holder, floor: s.floor, until: hourOf(s) + 2, loot: it };
  else sellOn(s, it);
  s.raided.push(it.id);
  s.raid = { faction: holder, caught: false };
}
