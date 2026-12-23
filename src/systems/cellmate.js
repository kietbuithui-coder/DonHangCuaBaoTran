// The person sharing your cell: needs, autonomous behaviour, memory and dealings with you.
// Pure simulation; functions take the Game so they share its state, events and saved dice.
import { PERSONALITIES } from '../data/cellmates.js';
import { ITEMS, isConsumable, isFood } from '../data/items.js';
import { TIME } from '../data/config.js';
import { BEDROLL, OBJECTS, walkable, liftStand } from '../data/room.js';
import { createRng } from '../core/rng.js';
import { addItem, removeAt, canAdd } from './inventory.js';
import { createBody, tickBody, regenStamina } from './survival.js';
import { consume } from './food.js';
import { createCharacter } from './character.js';
import { startFight } from './combat.js';
import { findPath } from './pathfinding.js';
import { inCell } from './floorgen.js';
import { escort, follow } from './companion.js';

export const POCKET = 5;
export const DEMAND_SECONDS = 9;
export const DRINK_FROM_DRIP = 10; // drip hours one drink uses up
const IDLE_SPOTS = [{ x: 1150, y: 800 }, { x: 1000, y: 700 }, { x: 620, y: 780 }, { x: 900, y: 560 }, { x: 1190, y: 540 }];

export function createCellmate(seed, generation = 0, day = 1) {
  const rng = createRng(seed, 'cellmate', generation);
  const character = createCharacter(`${seed}:mate${generation}`);
  const type = rng.pick(Object.keys(PERSONALITIES));
  const traits = {};
  for (const [k, v] of Object.entries(PERSONALITIES[type])) {
    if (typeof v === 'number') traits[k] = Math.max(0, Math.min(1, v + (rng() - 0.5) * 0.24));
  }
  const body = createBody();
  body.hunger = rng.int(40, 70);
  body.thirst = rng.int(45, 70);
  const pocket = rng.chance(0.6) ? [{ id: rng.pick(['biscuit', 'jerky', 'apple', 'can']), fresh: 0.8 }] : [];
  return {
    generation, character, type, traits, body, pocket, arrivedDay: day,
    weapon: traits.aggression > 0.7 && rng.chance(0.5) ? { id: 'stick', dur: 8 } : null, yieldFor: 0,
    voicePitch: 0.9 + rng() * 0.2,
    trust: Math.round((traits.kindness - traits.aggression) * 15),
    memory: [], // { type, day }
    x: BEDROLL.x, y: BEDROLL.y, face: 'down', moving: false, path: [],
    task: null, // { type, t, ... }
    state: 'idle', // idle | asleep | collapsed | dead
    pact: false, met: false, talkedDay: 0, fightDay: 0, demandDay: 0, demand: 0, offer: null,
    think: 2, sleepThink: 0, wait: 0, cage: { mine: 0, yours: 0, total: 0, active: false }, goneDay: 0, stoleDay: 0,
  };
}

export const alive = (m) => !!m && m.state !== 'dead';
export const attitude = (m) => (m.trust <= -30 ? 'hostile' : m.trust >= 35 ? 'friendly' : 'neutral');

export function remember(game, type, delta) {
  const m = game.state.mate;
  m.memory.push({ type, day: game.state.clock.day });
  if (m.memory.length > 40) m.memory.shift();
  m.trust = Math.max(-100, Math.min(100, m.trust + delta));
}

export function say(game, key) {
  if (!inCell(game.state)) return; // you are not there to hear it
  const m = game.state.mate;
  game.emit('say', { key, type: m.type, n: Math.floor(game.roll() * 100) });
}

// How much one unit is worth to someone in this condition.
export function worth(id, body) {
  const def = ITEMS[id];
  if (def.kind === 'medicine') return body.sick > 0 ? 60 : 25;
  if (def.kind === 'weapon') return 30 * def.damage;
  if (['container', 'scrap', 'tool'].includes(def.kind)) return 4;
  if (def.kind === 'cloth') return body.injuries.bleed > 0 ? 60 : 10;
  const hungerNeed = 0.4 + (100 - body.hunger) / 100;
  const thirstNeed = 0.4 + (100 - body.thirst) / 100;
  return Math.max(1, def.hunger * hungerNeed + def.thirst * thirstNeed - def.risk * 10);
}

const bestIndex = (list, score) => list.reduce((best, item, i) => (item && (best < 0 || score(item) > score(list[best])) ? i : best), -1);

export function mateGain(game, id, fresh, dur) {
  const m = game.state.mate;
  if (ITEMS[id].kind === 'weapon' && !m.weapon) {
    m.weapon = { id, dur: dur ?? ITEMS[id].durability };
    return true;
  }
  if (m.pocket.length >= POCKET) return false;
  m.pocket.push({ id, fresh: fresh ?? (ITEMS[id].spoilHours ? 1 : null) });
  return true;
}

// Eat, drink or take medicine from their own pocket when they need it.
function useOwn(game) {
  const m = game.state.mate;
  const want = (it) => {
    const d = ITEMS[it.id];
    if (d.kind === 'medicine') return m.body.sick > 0;
    if (d.kind === 'water') return m.body.thirst < 65;
    if (d.kind === 'food') return (m.body.hunger < 65 || (d.thirst > 5 && m.body.thirst < 40)) && (it.fresh !== 0 || m.body.hunger < 12);
    return false;
  };
  const i = bestIndex(m.pocket.map((it) => (want(it) ? it : null)), (it) => worth(it.id, m.body) - (ITEMS[it.id].cooksInto ? 20 : 0));
  if (i < 0) return false;
  let [unit] = m.pocket.splice(i, 1);
  // They use the coil too: raw things and dirty water are cooked first.
  const cooked = ITEMS[unit.id].cooksInto;
  if (cooked && unit.fresh !== 0) unit = { id: cooked, fresh: ITEMS[cooked].spoilHours ? 0.8 : null };
  consume(m.body, unit, () => game.roll());
  m.task = { type: ITEMS[unit.id].kind === 'water' ? 'drink' : 'eat', t: 1.8, item: unit.id };
  return true;
}

function walkTo(m, point, then) {
  m.path = findPath(m, point);
  m.task = { type: 'walk', then };
}

function move(m, seconds) {
  m.moving = false;
  const next = m.path[0];
  if (!next) return true;
  const dx = next.x - m.x;
  const dy = next.y - m.y;
  const d = Math.hypot(dx, dy);
  const step = (m.body.hunger < 20 ? 100 : 170) * seconds;
  if (d <= step) {
    m.x = next.x;
    m.y = next.y;
    m.path.shift();
  } else {
    m.x += (dx / d) * step;
    m.y += (dy / d) * step;
  }
  m.moving = d > 1;
  if (Math.abs(dx) > Math.abs(dy)) m.face = dx > 0 ? 'right' : 'left';
  else if (d > 1) m.face = dy > 0 ? 'down' : 'up';
  return !m.path.length;
}

// --- The cage ----------------------------------------------------------------

function cageQuota(m, total) {
  if (m.pact) return Math.floor(total / 2);
  const need = (200 - m.body.hunger - m.body.thirst) / 200;
  return Math.max(1, Math.min(total, Math.round(total * (0.15 + m.traits.greed * 0.4 + need * 0.2 - m.traits.kindness * 0.12))));
}

export function cageArrived(game) {
  const m = game.state.mate;
  if (!alive(m)) return;
  const total = game.state.lift.cargo.filter(Boolean).length;
  m.cage = { mine: 0, yours: 0, total, active: true };
  m.wait = 1.5 + m.traits.fear * 3 + m.traits.kindness * 4 - m.traits.greed * 1.5;
  if (m.state === 'asleep') m.state = 'idle';
}

export function cageLeft(game) {
  const m = game.state.mate;
  if (!alive(m) || !m.cage.active) return;
  m.cage.active = false;
  const { mine, yours, total } = m.cage;
  if (m.pact) {
    if (yours > Math.ceil(total / 2) && mine < Math.floor(total / 2)) {
      m.pact = false;
      remember(game, 'brokePact', -30);
      say(game, 'pactBroken');
    } else if (yours > 0) remember(game, 'keptPact', 4);
  } else if (mine === 0 && yours >= 2 && yours >= total * 0.7 && m.body.hunger < 45) {
    remember(game, 'hoarded', -10);
    say(game, 'hostile');
  } else if (total - mine - yours >= 2 && yours > 0 && m.body.hunger < 50) {
    remember(game, 'leftSome', 3);
  }
}

export function youTookFromCage(game) {
  const m = game.state.mate;
  if (alive(m)) m.cage.yours += 1;
}

function pickFromCage(game) {
  const m = game.state.mate;
  const { lift } = game.state;
  if (lift.phase !== 'docked' || m.cage.mine >= cageQuota(m, m.cage.total) || m.pocket.length >= POCKET) return false;
  // Go around you rather than through you: items right where you stand are passed over.
  const p = game.state.player;
  const blocked = (i) => inCell(game.state) && p.y < 520 && Math.abs(liftStand(i).x - p.x) < 70;
  const slot = bestIndex(lift.cargo.map((c, i) => (c && c.id !== 'bottle' && !blocked(i) ? c : null)), (c) => worth(c.id, m.body) * (c.fresh === 0 ? 0.1 : 1));
  if (slot < 0) return false;
  const stand = liftStand(slot);
  walkTo(m, { x: stand.x, y: stand.y + 14 }, { type: 'grab', t: 0.9, slot });
  return true;
}

// --- Autonomy ----------------------------------------------------------------

const desperate = (m) => m.body.hunger < 18 || m.body.thirst < 15;

function decide(game) {
  const s = game.state;
  const m = s.mate;
  const rng = () => game.roll();
  if (m.cage.active && s.lift.phase === 'docked' && m.wait <= 0 && pickFromCage(game)) return;
  if (useOwn(game)) return;
  if (m.body.thirst < 30 && s.drip >= DRINK_FROM_DRIP) return walkTo(m, { x: OBJECTS.basin.stand.x, y: OBJECTS.basin.stand.y + 8 }, { type: 'sip', t: 2.2 });

  const day = s.clock.day;
  const p = s.player;
  const here = inCell(s);
  const near = here && Math.hypot(p.x - m.x, p.y - m.y) < 130;
  // A kind cellmate shares when you are about to drop.
  if (here && m.traits.kindness > 0.6 && m.trust >= 0 && m.body.hunger > 25 && (s.body.hunger < 15 || s.body.thirst < 15) && m.pocket.length) {
    const need = s.body.thirst < 15 ? 'thirst' : 'hunger';
    const i = bestIndex(m.pocket.map((it) => (ITEMS[it.id][need] > 0 ? it : null)), (it) => ITEMS[it.id][need]);
    if (i >= 0 && canAdd(s.inventory, m.pocket[i].id, m.pocket[i].fresh)) {
      return walkTo(m, { x: p.x + (m.x < p.x ? -70 : 70), y: p.y }, { type: 'share', t: 0.5, index: i });
    }
  }
  // Hunger overrides manners: an aggressive or desperate cellmate asks with menace.
  const hasFood = s.inventory.some((it) => it && isConsumable(it.id) && it.id !== 'medicine');
  if (here && !m.pact && hasFood && m.demandDay < day && !s.sleeping && (m.body.hunger < 30 || m.body.thirst < 25) &&
      (desperate(m) || (m.traits.aggression > 0.55 && m.trust < 20))) {
    return walkTo(m, { x: p.x + (m.x < p.x ? -80 : 80), y: p.y }, { type: 'demand', t: 0.1 });
  }
  if (near && rng() < 0.08) {
    say(game, m.body.hunger < 20 ? 'starving' : m.body.thirst < 20 ? 'thirsty' : attitude(m) === 'neutral' ? 'idle' : attitude(m));
  }
  const spot = IDLE_SPOTS[Math.floor(rng() * IDLE_SPOTS.length)];
  if (rng() < 0.35) walkTo(m, spot, null);
}

function finishTask(game, task) {
  const s = game.state;
  const m = s.mate;
  if (task.type === 'grab') {
    const item = s.lift.cargo[task.slot];
    if (s.lift.phase === 'docked' && item && mateGain(game, item.id, item.fresh)) {
      s.lift.cargo[task.slot] = null;
      m.cage.mine += 1;
      game.emit('mateGrab', item.id);
      if (m.traits.greed > 0.65 && m.cage.mine === 1) say(game, 'cageGreed');
    }
    m.wait = 1.2 + (1 - m.traits.greed) * 2;
  } else if (task.type === 'sip') {
    if (s.drip >= DRINK_FROM_DRIP) {
      s.drip -= DRINK_FROM_DRIP;
      m.body.thirst = Math.min(100, m.body.thirst + ITEMS.water.thirst);
    }
  } else if (task.type === 'share') {
    const it = m.pocket[task.index];
    if (it && addItem(s.inventory, it.id, it.fresh)) {
      m.pocket.splice(task.index, 1);
      say(game, 'share');
      game.emit('found', [it.id]);
    }
  } else if (task.type === 'demand') {
    if (inCell(s) && Math.hypot(s.player.x - m.x, s.player.y - m.y) < 190 && !s.sleeping) {
      m.demand = DEMAND_SECONDS;
      m.demandDay = s.clock.day;
      say(game, 'demand');
    }
  }
}

// You said no, or let the demand hang.
export function refuseDemand(game) {
  const m = game.state.mate;
  if (!alive(m) || m.demand <= 0) return;
  m.demand = 0;
  remember(game, 'refused', -8);
  if (m.traits.aggression > 0.55 && m.trust < 0 && m.fightDay < game.state.clock.day) {
    m.fightDay = game.state.clock.day;
    say(game, 'shove');
    startFight(game, 'mate');
  } else say(game, 'hostile');
}

// While you sleep, a hungry and disloyal cellmate helps themselves, once a night.
function nightTheft(game) {
  const s = game.state;
  const m = s.mate;
  if (m.stoleDay === s.clock.day || m.body.hunger >= 45 || m.pocket.length >= POCKET) return;
  const willing = desperate(m) || (!m.pact && (m.trust < 0 || (m.traits.greed > 0.6 && m.trust < 25)));
  if (!willing) return;
  const i = s.inventory.findIndex((it) => it && isFood(it.id));
  if (i < 0) return;
  m.stoleDay = s.clock.day;
  const unit = removeAt(s.inventory, i);
  mateGain(game, unit.id, unit.fresh);
  s.missing.push(unit.id); // you find out when you wake
}

function replaceIfGone(game) {
  const s = game.state;
  const m = s.mate;
  if (s.sleeping && s.clock.hour < TIME.dayStartHour) return;
  if (!m.goneDay) m.goneDay = s.clock.day;
  if (s.clock.day < m.goneDay + 2 || s.clock.hour < TIME.dayStartHour) return;
  s.mates = Math.max(s.mates, m.generation) + 1;
  s.mate = createCellmate(s.seed, s.mates, s.clock.day);
  // Word travels through the shaft.
  if (s.kills) s.mate.trust = Math.max(-100, s.mate.trust - 20 * s.kills);
  game.emit('newcomer');
}

export function tickCellmate(game, seconds, hours) {
  const s = game.state;
  const m = s.mate;
  if (!m) return;
  if (m.state === 'dead') return replaceIfGone(game);

  tickBody(m.body, hours, { asleep: m.state === 'asleep' || m.state === 'collapsed' });
  for (const it of m.pocket) if (it.fresh !== null) it.fresh = Math.max(0, it.fresh - hours / ITEMS[it.id].spoilHours);
  m.moving = false;
  // Same lungs as yours: slower to recover while fighting or guarding.
  regenStamina(m.body, s.fight ? seconds * (s.fight.them.block > 0 ? 0.2 : 0.6) : seconds, false);

  if (m.body.health <= 0) {
    m.state = 'dead';
    m.task = null;
    m.pact = false;
    m.demand = 0;
    m.offer = null;
    game.emit('mateDied');
    return;
  }
  if (s.fight && !s.fight.npc) return; // combat.js drives them while fighting
  if (m.state === 'yield') {
    m.yieldFor -= seconds;
    if (m.yieldFor <= 0 || s.sleeping) m.state = 'idle';
    return;
  }
  if (m.state === 'collapsed') {
    if (useOwn(game) || (m.body.health > 30 && m.body.hunger > 12 && m.body.thirst > 12)) m.state = 'idle';
    return;
  }
  if (m.body.health < 20 || m.body.hunger <= 1 || m.body.thirst <= 1) {
    if (!useOwn(game)) {
      m.state = 'collapsed';
      s.companion = false; // dragged home
      m.task = null;
      m.demand = 0;
      game.emit('mateCollapsed');
    }
    return;
  }

  const night = s.clock.hour >= 23 || s.clock.hour < 6.5;
  if (s.sleeping) {
    // You cannot watch them now: they eat, drink and maybe take from you.
    m.sleepThink -= hours;
    if (m.sleepThink > 0) return;
    m.sleepThink = 1;
    m.task = null;
    m.path = [];
    m.state = night ? 'asleep' : 'idle';
    useOwn(game);
    if (m.body.thirst < 30 && s.drip >= DRINK_FROM_DRIP) finishTask(game, { type: 'sip' });
    if (inCell(s)) nightTheft(game);
    return;
  }

  // Out with you, they have no cell chores.
  if (escort(s)) return follow(game, seconds);

  if (m.demand > 0) {
    m.demand -= seconds;
    if (m.demand <= 0) {
      m.demand = 0.001;
      refuseDemand(game);
    }
    return;
  }
  if (m.state === 'asleep') {
    if (night && s.lift.phase === 'away') return;
    m.state = 'idle';
  } else if (night && s.lift.phase === 'away' && !m.task) {
    if (Math.hypot(m.x - BEDROLL.x, m.y - BEDROLL.y) < 8) m.state = 'asleep';
    else walkTo(m, BEDROLL, null);
    return;
  }

  // Keep out of the player's body instead of walking through it.
  const gap = Math.hypot(m.x - s.player.x, (m.y - s.player.y) * 1.6);
  if (inCell(s) && gap < 56 && gap > 0.1) {
    const nx = m.x + ((m.x - s.player.x) / gap) * 120 * seconds;
    const ny = m.y + ((m.y - s.player.y) / gap) * 120 * seconds;
    if (walkable(nx, ny)) [m.x, m.y] = [nx, ny];
  }

  m.wait -= seconds;
  if (m.task?.type === 'walk') {
    if (move(m, seconds)) {
      const then = m.task.then;
      m.task = then;
      if (then?.type === 'grab' || then?.type === 'sip') m.face = 'up';
      else if (then) m.face = s.player.x < m.x ? 'left' : 'right';
    }
    return;
  }
  if (m.task) {
    m.task.t -= seconds;
    if (m.task.t <= 0) {
      const task = m.task;
      m.task = null;
      finishTask(game, task);
    }
    return;
  }
  m.think -= seconds;
  if (m.think <= 0 || (m.cage.active && s.lift.phase === 'docked' && m.wait <= 0)) {
    m.think = 2.5;
    decide(game);
  }
}
