// Factions hold floors, their people stand in the rooms, and they remember how you treat them.
import { FACTIONS, FACTION_IDS } from '../data/factions.js';
import { ITEMS, isConsumable, isFood } from '../data/items.js';
import { createRng } from '../core/rng.js';
import { famine } from '../data/floors.js';
import { walkable } from '../data/room.js';
import { createBody, regenStamina } from './survival.js';
import { createCharacter } from './character.js';
import { PERSONALITIES } from '../data/cellmates.js';
import { addItem, removeAt, canAdd } from './inventory.js';
import { worth } from './cellmate.js';
import { floorPlan, depthOf, inCell, eventOn } from './floorgen.js';
import { startFight, PARLEY } from './combat.js';
import { canJoin, canDole, join, dole, betray, memberNewDay } from './membership.js';
import { escort } from './companion.js';
import { lawNear } from './warden.js';
import { behave, chasers, hearNews, hearTies } from './reactions.js';
import { friendOf, enemyOf } from './ties.js';
import { back, maybeBrawl, tickSociety, clearRaiders, reclaim, maybeBarter, cutIn } from './society.js';
import { askJob, takeJob, passJob, deliver, canAsk, canDeliver, jobNewDay } from './jobs.js';

export const TOLL_SECONDS = 10;
const clamp = (v) => Math.max(-100, Math.min(100, v));

export const createFactions = () => Object.fromEntries(FACTION_IDS.map((id) => [id, { rep: 0, power: FACTIONS[id].power }]));

const pickHolder = (s, rng) => rng.weighted(Object.fromEntries(FACTION_IDS.map((id) => [id, s.factions[id].power])));

export function holderOf(s, floor = s.floor) {
  s.turf[floor] ??= pickHolder(s, createRng(s.seed, 'turf', floor));
  return s.turf[floor];
}

export const adjustRep = (s, faction, delta) => (s.factions[faction].rep = clamp(s.factions[faction].rep + delta));
export const standing = (s, faction) => (s.factions[faction].rep <= -30 ? 'hostile' : s.factions[faction].rep >= 30 ? 'friendly' : 'neutral');

// What the holders of this floor take from the cage before you see it.
export const skimOf = (s) => (standing(s, holderOf(s)) === 'friendly' ? 0 : FACTIONS[holderOf(s)].skim);

function stock(s, faction, key) {
  const rng = createRng(s.seed, 'stock', key);
  const lack = famine(depthOf(s.floor, s.size));
  const goods = Array.from({ length: rng.int(2, 4) }, () => {
    const id = rng.weighted(FACTIONS[faction].goods);
    return { id, fresh: ITEMS[id].spoilHours ? 0.5 + rng() * 0.5 : null };
  });
  // With the chain cut, traders have little left to eat.
  const want = s.chain?.broken ? Math.max(lack, 0.8) : lack;
  return want ? goods.filter((g) => !isFood(g.id) || !rng.chance(0.7 * want)) : goods;
}

export function createPerson(s, faction, role, room, n) {
  const key = `${s.floor}:${faction}:${role}`;
  const rng = createRng(s.seed, 'person', key);
  const character = createCharacter(`${s.seed}:${key}`);
  character.voiceType = Object.keys(PERSONALITIES)[Math.floor(rng() * Object.keys(PERSONALITIES).length)];
  character.shirt = FACTIONS[faction].color; // colours tell you who they belong to
  const base = FACTIONS[faction].aggression;
  const traits = {
    aggression: Math.max(0, Math.min(1, base + (rng() - 0.5) * 0.3 + (role === 'guard' ? 0.1 : 0))),
    fear: 0.2 + rng() * 0.6, honesty: 0.2 + rng() * 0.7, greed: rng(), kindness: rng(),
  };
  const body = createBody();
  body.hunger = rng.int(45, 75);
  body.thirst = rng.int(45, 75);
  const spots = [[640, 590], [960, 600], [800, 540], [700, 720], [900, 730], [800, 660]];
  const shape = floorPlan(s.seed, s.floor, s.size)[room];
  const free = spots.filter(([x, y]) => walkable(x, y, shape));
  const [x, y] = free[(n + rng.int(0, free.length - 1)) % free.length];
  return {
    id: `${s.floor}:${n}`, faction, role, room, x, y, face: 'down', moving: false, character, traits, body,
    voicePitch: 0.85 + rng() * 0.3,
    weapon: role === 'guard' && rng.chance(0.7) ? { id: rng.chance(0.3) ? 'pipe' : 'stick', dur: 12 } : null,
    pocket: stock(s, faction, `${key}:${s.clock.day}`), stocked: s.clock.day,
    state: 'idle', yieldFor: 0, demand: 0, offer: null, met: false, paidDay: 0, giftDay: 0,
  };
}

// Everyone on this floor. Rebuilt when the floor changes hands.
export function peopleOn(s) {
  const holder = holderOf(s);
  let entry = s.people[s.floor];
  if (!entry || entry.holder !== holder) {
    const rng = createRng(s.seed, 'people', s.floor, holder);
    const plan = floorPlan(s.seed, s.floor, s.size);
    const sides = Object.keys(plan).filter((id) => ['storage', 'washroom', 'medical', 'workshop'].includes(id));
    const others = FACTION_IDS.filter((id) => id !== holder);
    entry = s.people[s.floor] = {
      holder,
      list: [
        createPerson(s, holder, 'trader', 'common', 0),
        createPerson(s, holder, 'guard', 'corridor', 1),
        createPerson(s, rng.chance(0.5) ? 'free' : rng.pick(others), 'wanderer', rng.pick(sides), 2),
      ],
    };
  }
  return entry.list;
}

export const peopleHere = (s) => (inCell(s) ? [] : peopleOn(s).filter((p) => p.room === s.room && p.state !== 'gone'));
export const personById = (s, id) => s.people[s.floor]?.list.find((p) => p.id === id);

export function speak(game, person, key, about = null) {
  const who = about && { name: about.character.name, room: about.home?.room ?? about.room };
  game.emit('say', { key, npc: person.id, faction: person.faction, n: Math.floor(game.roll() * 100), who });
}

// Value of one unit in their hands: need, scarcity at this depth, and what the faction craves.
export function valueFor(s, person, id) {
  const kind = ITEMS[id].kind;
  const scarcity = kind === 'food' || kind === 'water' ? 1 + depthOf(s.floor, s.size) / 100 : 1;
  return worth(id, person.body) * scarcity * (FACTIONS[person.faction].taste[kind] ?? 1);
}

export function personActions(s, p) {
  if (s.fight) return s.fight.npc === p.id ? ['truce', 'appease', 'surrender'] : [];
  if (p.state === 'dead') return p.pocket.length || p.weapon ? ['strip'] : [];
  if (p.state === 'yield') return ['spare', 'strip', 'attack'];
  if (p.brawl) return ['back'];
  if (p.barter) return ['cutIn', 'attack'];
  if (p.loot) return ['reclaim', 'attack'];
  if (p.demand > 0) return ['pay', 'refuse', 'attack'];
  if (p.offer) return ['accept', 'decline'];
  if (p.ask) return ['takeJob', 'passJob'];
  return ['talk', 'trade', 'give', ...(canDeliver(s, p) ? ['deliver'] : []), ...(canAsk(s, p) ? ['askJob'] : []), ...(canJoin(s, p) ? ['join'] : []), ...(canDole(s, p) ? ['dole'] : []), 'attack'];
}

// Your selected food or water, otherwise the least valuable food you carry.
function offering(s, person, selected) {
  if (selected !== null && s.inventory[selected] && isConsumable(s.inventory[selected].id)) return selected;
  let best = -1;
  s.inventory.forEach((it, i) => {
    if (!it || !isFood(it.id) || it.fresh === 0 || it.id === 'laced') return; // never by accident
    if (best < 0 || valueFor(s, person, it.id) < valueFor(s, person, s.inventory[best].id)) best = i;
  });
  return best;
}

function hand(game, person, selected) {
  const s = game.state;
  const i = offering(s, person, selected);
  if (i < 0) {
    game.emit('message', 'nothingToGive');
    return null;
  }
  const unit = removeAt(s.inventory, i);
  person.pocket.push({ id: unit.id, fresh: unit.fresh });
  game.emit('gave', unit.id);
  return unit;
}

function takeAll(game, person) {
  const s = game.state;
  const got = [];
  if (person.weapon && canAdd(s.inventory, person.weapon.id)) {
    addItem(s.inventory, person.weapon.id, null, person.weapon.dur);
    got.push(person.weapon.id);
    person.weapon = null;
  }
  for (let i = 0; i < person.pocket.length; ) {
    const it = person.pocket[i];
    if (addItem(s.inventory, it.id, it.fresh)) got.push(...person.pocket.splice(i, 1).map((x) => x.id));
    else i++;
  }
  if (got.length) game.emit('found', got);
  else game.emit('message', 'full');
}

export function refuseToll(game, p) {
  p.demand = 0;
  adjustRep(game.state, p.faction, -10);
  speak(game, p, 'refused');
  if (p.traits.aggression > 0.5) startFight(game, 'mate', p);
}

// Whoever eats the mouldy loaf folds up, and can be searched.
function sicken(game, p) {
  p.demand = 0;
  p.body.health = Math.max(5, p.body.health - 40);
  p.state = 'yield';
  p.yieldFor = 9999;
  adjustRep(game.state, p.faction, -8);
  speak(game, p, 'poisoned');
}

export const DEALINGS = {
  talk(game, p) {
    const s = game.state;
    const hostile = standing(s, p.faction) === 'hostile';
    // Every other word from someone who knows you is about somebody else.
    p.talks = (p.talks ?? 0) + 1;
    const [key, about] = p.talks % 4 === 2 && friendOf(s, p) ? ['aboutFriend', friendOf(s, p)] : p.talks % 4 === 0 && enemyOf(s, p) ? ['aboutEnemy', enemyOf(s, p)] : [null, null];
    if (key && !hostile && about.state !== 'dead' && about.state !== 'gone') speak(game, p, key, about);
    else speak(game, p, !p.met ? 'meet' : hostile ? 'hostile' : 'idle');
    p.met = true;
  },

  give(game, p, selected) {
    const s = game.state;
    const unit = hand(game, p, selected);
    if (!unit) return;
    if (unit.id === 'laced') return sicken(game, p);
    if (unit.fresh === 0) {
      adjustRep(s, p.faction, -8);
      return speak(game, p, 'hostile');
    }
    adjustRep(s, p.faction, Math.max(2, Math.round(valueFor(s, p, unit.id) / 3)));
    speak(game, p, 'thanks');
  },

  pay(game, p, selected) {
    const s = game.state;
    const unit = hand(game, p, selected);
    if (!unit) return;
    if (unit.id === 'laced') return sicken(game, p);
    p.demand = 0;
    p.paidDay = s.clock.day;
    adjustRep(s, p.faction, 3);
    speak(game, p, 'paid');
  },

  refuse: (game, p) => refuseToll(game, p),

  trade(game, p, selected) {
    const s = game.state;
    if (selected === null || !s.inventory[selected]) return game.emit('message', 'chooseFirst');
    if (standing(s, p.faction) === 'hostile') return speak(game, p, 'hostile');
    const mine = s.inventory[selected];
    // Friends get a fairer rate.
    const rate = 0.85 + s.factions[p.faction].rep / 300;
    const budget = valueFor(s, p, mine.id) * (mine.fresh === 0 ? 0.1 : rate);
    const options = p.pocket
      .map((it, index) => ({ it, index, value: valueFor(s, p, it.id) }))
      .filter((o) => o.it.id !== mine.id && o.value <= budget)
      .sort((a, b) => b.value - a.value);
    if (!options.length) return speak(game, p, 'noDeal');
    p.offer = { give: mine.id, take: options[0].it.id, index: options[0].index, fresh: options[0].it.fresh };
    speak(game, p, 'offer');
  },

  accept(game, p) {
    const s = game.state;
    const offer = p.offer;
    p.offer = null;
    const theirs = p.pocket[offer.index];
    const at = s.inventory.findIndex((it) => it?.id === offer.give);
    if (!theirs || theirs.id !== offer.take || at < 0) return speak(game, p, 'noDeal');
    const mine = removeAt(s.inventory, at);
    if (!addItem(s.inventory, theirs.id, theirs.fresh)) {
      addItem(s.inventory, mine.id, mine.fresh);
      return game.emit('message', 'full');
    }
    p.pocket.splice(offer.index, 1);
    p.pocket.push({ id: mine.id, fresh: mine.fresh });
    adjustRep(s, p.faction, 2);
    speak(game, p, 'deal');
    game.emit('pickup', theirs.id);
  },

  decline(game, p) {
    p.offer = null;
  },

  askJob, takeJob, passJob, deliver, join, dole, back, reclaim, cutIn,

  attack(game, p) {
    betray(game, p.faction);
    startFight(game, 'player', p);
  },

  spare(game, p) {
    p.state = 'idle';
    adjustRep(game.state, p.faction, 8);
    speak(game, p, 'thanks');
  },

  strip(game, p) {
    if (p.state !== 'dead') {
      p.state = 'gone';
      adjustRep(game.state, p.faction, -20);
    }
    takeAll(game, p);
  },

  truce: (game) => PARLEY.truce(game),
  appease: (game) => PARLEY.appease(game),
  surrender: (game) => PARLEY.surrender(game),
};

// Called on stepping into a room: tolls, grudges and small kindnesses.
// In a riot things get dropped and nobody comes back for them: one find per room per day.
function spill(game) {
  const s = game.state;
  const key = `${s.floor}:${s.room}`;
  if (inCell(s) || eventOn(s) !== 'riot' || s.spilled[key] === s.clock.day) return;
  s.spilled[key] = s.clock.day;
  const rng = createRng(s.seed, 'spill', key, s.clock.day);
  const lying = (s.ground[key] ??= []);
  for (let i = rng.int(1, 2); i > 0; i--) {
    const id = rng.pick(['cloth', 'wire', 'tin', 'bottle', 'bread', 'medicine', 'stick']);
    lying.push({ id, qty: 1, fresh: ITEMS[id].spoilHours ? 0.5 : null, dur: ITEMS[id].durability, x: rng.int(520, 1080), y: rng.int(620, 760) });
  }
}

export function greet(game) {
  const s = game.state;
  spill(game);
  if (!maybeBrawl(game)) maybeBarter(game);
  for (const p of peopleHere(s)) {
    if (p.state !== 'idle' || p.brawl || p.barter) continue;
    const mood = standing(s, p.faction);
    p.offer = null;
    p.ask = null;
    const truce = eventOn(s) === 'truce';
    const riot = eventOn(s) === 'riot'; // nobody is collecting tolls today
    if (!truce && hearTies(game, p)) {
      if (s.fight) return;
      continue;
    }
    if (!truce && hearNews(game, p)) {
      if (s.fight) return;
      continue;
    }
    if (!truce && mood === 'hostile' && p.traits.aggression > 0.4) {
      speak(game, p, 'hostile');
      return startFight(game, 'mate', p);
    }
    if (!truce && !riot && !escort(s) && p.role === 'guard' && FACTIONS[p.faction].toll && mood !== 'friendly' && p.paidDay < s.clock.day) {
      p.demand = TOLL_SECONDS;
      speak(game, p, 'demand');
    } else if (mood === 'friendly' && p.giftDay < s.clock.day) {
      const i = p.pocket.findIndex((it) => canAdd(s.inventory, it.id, it.fresh));
      if (i < 0) continue;
      p.giftDay = s.clock.day;
      const [it] = p.pocket.splice(i, 1);
      addItem(s.inventory, it.id, it.fresh);
      speak(game, p, 'gift');
      game.emit('found', [it.id]);
    }
  }
}

// Every frame: stamina, pending demands, facing you.
export function tickPeople(game, seconds) {
  const s = game.state;
  chasers(game, seconds);
  tickSociety(game, seconds);
  for (const p of peopleHere(s)) {
    if (p.state === 'dead') continue;
    const fighting = s.fight?.npc === p.id || s.fight?.side === p.id;
    regenStamina(p.body, fighting ? seconds * 0.5 : seconds, false);
    if (p.state === 'yield' && !fighting) {
      p.yieldFor -= seconds;
      if (p.yieldFor <= 0) p.state = 'idle';
    }
    if (fighting || p.brawl || p.barter || p.backing) continue;
    // With him watching from close by, they turn their backs and find the wall interesting.
    if (p.state === 'idle' && !s.fight && lawNear(s, p)) {
      p.moving = false;
      p.wary = 0;
      p.face = 'up';
      // Right on top of them, they also edge out of his way.
      const dx = p.x - s.warden.x;
      const dy = p.y - s.warden.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 170) {
        const x = p.x + (dx / d) * 80 * seconds;
        const y = p.y + (dy / d) * 80 * seconds;
        if (walkable(x, y, floorPlan(s.seed, s.floor, s.size)[s.room])) Object.assign(p, { x, y, moving: true });
      }
      continue; // and whatever they were asking of you waits
    }
    behave(game, p, seconds);
    if (p.demand > 0 && !s.fight) {
      p.demand -= seconds;
      if (p.demand <= 0) refuseToll(game, p);
    }
  }
}

// Once a day the balance of power shifts, and floors change hands.
export function newDay(game) {
  const s = game.state;
  jobNewDay(game);
  const rng = createRng(s.seed, 'power', s.clock.day);
  for (const id of FACTION_IDS) {
    const f = s.factions[id];
    f.power = Math.max(1, Math.min(6, f.power + rng.int(-1, 1)));
    f.rep -= Math.sign(f.rep) * Math.min(Math.abs(f.rep), 2); // grudges and gratitude both fade
  }
  memberNewDay(s);
  clearRaiders(s);
  for (const [floor, entry] of Object.entries(s.people)) {
    for (const p of entry.list) {
      p.body.health = Math.min(100, p.body.health + 40);
      if (p.state !== 'dead' && p.pocket.length < 2) p.pocket.push(...stock(s, p.faction, `${floor}:${p.id}:${s.clock.day}`));
    }
  }
  const before = holderOf(s);
  // Never under your feet mid-fight: a new holder means new people.
  if (rng.chance(0.2) && !s.fight?.npc) {
    const after = pickHolder(s, rng);
    if (after !== before) {
      s.turf[s.floor] = after;
      game.emit('turf', after);
    }
  }
}
