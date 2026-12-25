// People noticing what you do. Headless; lines are keys the presentation turns into speech.
import { ITEMS, isFood } from '../data/items.js';
import { createRng } from '../core/rng.js';
import { walkable } from '../data/room.js';
import { roomOf, inCell, eventOn } from './floorgen.js';
import { alive, mateGain } from './cellmate.js';
import { peopleOn, peopleHere, speak, adjustRep, standing } from './factions.js';
import { startFight, endFight, foe } from './combat.js';
import { waypoint } from './pathfinding.js';
import { equippedWeapon } from './inventory.js';
import { lawNear } from './warden.js';

const WALK = 70;
export const WEAPON_PATIENCE = 6;

export const temper = (s, p) => p.traits.aggression + (s.chain?.broken ? 0.2 : 0) + ({ tension: 0.25, riot: 0.4 }[eventOn(s)] ?? 0);
const calm = (s) => eventOn(s) === 'truce';import { friendOf, enemyOf } from './ties.js';

const near = (s, p, d) => Math.hypot(s.player.x - p.x, s.player.y - p.y) < d;
const awake = (p) => p.state === 'idle';

const provoke = (game, p) => {
  if (!game.state.fight && !calm(game.state) && !lawNear(game.state, p)) startFight(game, 'mate', p);
};

// Helping yourself in front of someone: a word the first time, then trouble.
export function witness(game) {
  const s = game.state;
  const p = peopleHere(s).find(awake);
  if (!p || s.fight || standing(s, p.faction) === 'friendly') return;
  p.thefts = (p.thefts ?? 0) + 1;
  if (p.thefts === 1) {
    adjustRep(s, p.faction, -4);
    return speak(game, p, 'caught');
  }
  adjustRep(s, p.faction, -12);
  speak(game, p, 'thief');
  if (temper(s, p) > 0.4) provoke(game, p);
}

// You put their friend, or their enemy, on the floor. Each of them says so once.
export function hearTies(game, p) {
  const s = game.state;
  const friend = friendOf(s, p);
  if (friend?.hurt && !p.sawFriend) {
    p.sawFriend = true;
    adjustRep(s, p.faction, -8);
    speak(game, p, 'friendHurt', friend);
    if (temper(s, p) > 0.6) provoke(game, p);
    return true;
  }
  const enemy = enemyOf(s, p);
  // Not when they are about to pay you for that very job.
  if (!enemy?.hurt || p.sawEnemy || s.jobs.some((j) => j.type === 'punish' && j.person === p.id && j.floor === s.floor)) return false;
  p.sawEnemy = true;
  adjustRep(s, p.faction, 5);
  speak(game, p, 'enemyHurt', enemy);
  const it = p.pocket.pop();
  if (it) (s.ground[`${s.floor}:${s.room}`] ??= []).push({ ...it, qty: 1, offered: true, x: p.x, y: Math.min(860, p.y + 30) });
  return true;
}

// What they have heard about you, the first time they see you after it.
export function hearNews(game, p) {
  const s = game.state;
  if (s.kills <= (p.heard ?? 0)) return false;
  p.heard = s.kills;
  if (p.traits.fear > 0.55) {
    speak(game, p, 'afraid');
    const it = p.pocket.pop();
    if (it) (s.ground[`${s.floor}:${s.room}`] ??= []).push({ ...it, qty: 1, offered: true, x: p.x, y: Math.min(860, p.y + 30) });
  } else if (temper(s, p) > 0.55) {
    speak(game, p, 'avenge');
    provoke(game, p);
  } else speak(game, p, 'heard');
  return true;
}

function walkTo(p, goal, seconds, room) {
  if (Math.hypot(goal.x - p.x, goal.y - p.y) < 6) return true;
  const next = waypoint(p, goal, room);
  if (!next) return null; // no way there
  const dx = next.x - p.x;
  const dy = next.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const step = Math.min(d, WALK * seconds);
  const x = p.x + (dx / d) * step;
  const y = p.y + (dy / d) * step;
  if (!walkable(x, y, room)) return null;
  Object.assign(p, { x, y, moving: true, face: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up' });
  return false;
}

// People know where the floor bites and walk round it, unless they are already standing in it.
export function safeRoom(room, p) {
  if (!room.hazards?.length || room.hazards.some((h) => Math.abs(p.x - h.x) < 70 && Math.abs(p.y - h.y) < 40)) return room;
  return { ...room, obstacles: [...room.obstacles, ...room.hazards.map((h) => ({ x1: h.x - 70, x2: h.x + 70, y1: h.y - 40, y2: h.y + 40 }))] };
}

const facePlayer = (s, p) => {
  if (Math.abs(s.player.x - p.x) > 30) p.face = s.player.x < p.x ? 'left' : 'right';
  else p.face = s.player.y < p.y ? 'up' : 'down';
};

// Food left lying is too much for a hungry person: it buys goodwill, and even a way past.
function pickAtFloor(game, p, seconds) {
  const s = game.state;
  const lying = s.ground[`${s.floor}:${s.room}`] ?? [];
  if (p.body.hunger >= 80) return false;
  const food = lying.find((g) => !g.offered && isFood(g.id) && g.fresh !== 0);
  if (!food) return false;
  const got = walkTo(p, food, seconds, safeRoom(roomOf(s), p));
  if (got === null) return false;
  if (got || Math.hypot(food.x - p.x, food.y - p.y) < 24) {
    if (--food.qty <= 0) lying.splice(lying.indexOf(food), 1);
    p.pocket.push({ id: food.id, fresh: food.fresh });
    p.body.hunger = Math.min(100, p.body.hunger + ITEMS[food.id].hunger);
    adjustRep(s, p.faction, 3);
    if (p.demand > 0) Object.assign(p, { demand: 0, paidDay: s.clock.day });
    speak(game, p, 'grateful');
    game.emit('taken', food.id);
  }
  return true;
}

// One person, one frame, outside a fight.
export function behave(game, p, seconds) {
  const s = game.state;
  p.moving = false;
  if (!awake(p)) return facePlayer(s, p);
  const mood = standing(s, p.faction);

  if (mood !== 'hostile' && s.body.injuries.bleed > 0 && (p.faction === 'protectors' || p.traits.kindness > 0.8) && p.healDay !== s.clock.day && near(s, p, 170)) {
    p.healDay = s.clock.day;
    s.body.injuries.bleed = 0;
    speak(game, p, 'heal');
    game.emit('message', 'bandaged');
  }

  // Bare steel makes people nervous.
  const armed = !!equippedWeapon(s.inventory);
  if (p.wary > 0) {
    facePlayer(s, p);
    if (!armed) p.wary = 0;
    else if ((p.wary -= seconds) <= 0) {
      adjustRep(s, p.faction, -5);
      if (temper(s, p) > 0.6) provoke(game, p);
    }
    return;
  }
  if (armed && mood !== 'friendly' && !calm(s) && p.warnedDay !== s.clock.day && near(s, p, 200)) {
    p.warnedDay = s.clock.day;
    p.wary = WEAPON_PATIENCE;
    return speak(game, p, 'weapon');
  }

  if (pickAtFloor(game, p, seconds)) return;
  if (p.demand > 0 || p.offer || near(s, p, 170)) return facePlayer(s, p);

  // Otherwise they pace the room.
  if (p.rest > 0) {
    p.rest -= seconds;
    return;
  }
  if (!p.goal) {
    const rng = createRng(s.seed, 'walk', p.id, (p.steps = (p.steps ?? 0) + 1));
    const goal = { x: rng.int(420, 1180), y: rng.int(540, 780) };
    if (walkable(goal.x, goal.y, safeRoom(roomOf(s), p))) p.goal = goal;
    else p.rest = 0.5;
    return;
  }
  if (walkTo(p, p.goal, seconds, safeRoom(roomOf(s), p)) !== false) {
    p.goal = null;
    p.rest = 2 + (p.steps % 4);
  }
}

// Getting out of the room ends the fight; a hot-headed one comes after you.
export function flee(game) {
  const s = game.state;
  const p = foe(s);
  if (temper(s, p) > 0.5) p.chase = 2.5;
  endFight(game, 'escaped');
}

export function chasers(game, seconds) {
  const s = game.state;
  if (inCell(s)) return;
  for (const p of peopleOn(s)) {
    if (!(p.chase > 0)) continue;
    p.chase -= seconds;
    if (p.chase > 0 || !awake(p) || s.fight) continue;
    const door = { x: s.player.x, y: s.player.y };
    Object.assign(p, { room: s.room, x: Math.max(420, Math.min(1180, door.x + (door.x > 800 ? -150 : 150))), y: 560 });
    speak(game, p, 'chase');
    startFight(game, 'mate', p);
  }
}

// Once an hour a hungry cellmate looks about: the floor first, your chest if they do not trust you.
export function forage(game) {
  const s = game.state;
  const m = s.mate;
  if (!alive(m) || m.state !== 'idle' || s.fight || m.body.hunger >= 45) return;
  const edible = (g) => g && isFood(g.id) && g.fresh !== 0;
  const lying = s.ground[`${s.floor}:cell`] ?? [];
  let source = lying;
  let at = lying.findIndex(edible);
  if (at < 0 && m.trust < 20 && !inCell(s) && !s.companion) {
    source = s.chest;
    at = s.chest.findIndex(edible);
  }
  if (at < 0) return;
  const { id, fresh } = source[at];
  if (--source[at].qty <= 0) {
    if (source === lying) lying.splice(at, 1);
    else source[at] = null;
  }
  mateGain(game, id, fresh);
  if (source === s.chest) s.raided.push(id);
}
