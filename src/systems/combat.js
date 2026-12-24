// Real-time fights between you and your cellmate. Headless: the renderer reads
// state.fight, input arrives as fightMove() calls and a held `block` flag.
import { MOVES, DODGE, PERFECT_BLOCK, COUNTER_WINDOW, ESCAPE, FISTS } from '../data/combat.js';
import { ITEMS, isFood } from '../data/items.js';
import { roomOf } from './floorgen.js';
import { speak, adjustRep, personById, holderOf } from './factions.js';
import { rankOf } from './membership.js';
import { beaten } from './jobs.js';
import { friendOf } from './ties.js';
import { waypoint } from './pathfinding.js';
import { walkable } from '../data/room.js';
import { equippedWeapon, addItem, removeAt, canAdd } from './inventory.js';
import { weakness, moveFactor } from './survival.js';
import { alive, remember, say, mateGain, POCKET } from './cellmate.js';

const fighter = () => ({ move: null, t: 0, hit: false, cd: 0, dodge: 0, dodgeCd: 0, block: 0, stagger: 0, counter: 0, flash: 0 });

export const inFight = (s) => !!s.fight;

// Whoever is on the other side: a faction member, or else your cellmate.
export const foe = (s) => (s.fight?.npc ? personById(s, s.fight.npc) : s.mate);

// Their line, whichever kind of person they are.
const line = (game, who, mateKey, npcKey) => (who.faction ? speak(game, who, npcKey) : say(game, mateKey));

export function startFight(game, by, person = null) {
  const s = game.state;
  const m = person ?? s.mate;
  if (s.fight || !alive(m) || m.state === 'collapsed') return;
  const surprised = m.state === 'asleep';
  s.fight = { npc: person?.id ?? null, by, you: fighter(), them: fighter(), far: 0, time: 0, surprised };
  // The attacker's blow is telegraphed; give the other side a beat to react.
  s.fight.them.cd = by === 'mate' ? 0.8 : surprised ? 1.4 : 0.5;
  m.state = 'idle';
  m.task = null;
  m.path = [];
  m.demand = 0;
  m.offer = null;
  if (by === 'player') {
    if (person) adjustRep(s, person.faction, -25);
    else {
      m.pact = false;
      remember(game, 'attacked', -35);
    }
  }
  s.sleeping = null;
  s.action = null;
  game.cancelPath();
  game.emit('fightStart', by);
}

export function endFight(game, how) {
  // (also used when you get out of the room)
  if (!game.state.fight) return;
  const s = game.state;
  for (const id of [s.fight.side, s.fight.npc]) if (id) sendHome(s, personById(s, id));
  s.fight = null;
  game.emit('fightEnd', how);
}

const strength = (body, person) => person.build * person.height * (1 - weakness(body) * 0.4) * (body.injuries.arm > 0 ? 0.7 : 1);

const weaponOf = (s, who) => (who === 'you' ? equippedWeapon(s.inventory) : foe(s).weapon);
const bodyOf = (s, who) => (who === 'you' ? s.body : foe(s).body);
const posOf = (s, who) => (who === 'you' ? s.player : foe(s));
export const distance = (s) => Math.hypot(s.player.x - foe(s).x, (s.player.y - foe(s).y) * 1.4);

function slide(p, dx, dy, room) {
  // Move as far as the room allows; returns how much of the push was blocked.
  let done = 0;
  const steps = 10;
  for (let i = 0; i < steps; i++) {
    if (!walkable(p.x + dx / steps, p.y + dy / steps, room)) break;
    p.x += dx / steps;
    p.y += dy / steps;
    done++;
  }
  return 1 - done / steps;
}

function begin(game, who, move) {
  const s = game.state;
  const f = s.fight[who];
  const body = bodyOf(s, who);
  if (f.move || f.stagger > 0 || f.dodge > 0 || f.cd > 0) return false;
  const cost = MOVES[move].stamina;
  if (body.stamina < cost) {
    if (who === 'you') game.emit('message', 'tired');
    return false;
  }
  body.stamina -= cost;
  f.move = move;
  f.t = 0;
  f.hit = false;
  game.emit('swing', move);
  return true;
}

export function dodge(game, who, dx, dy) {
  const s = game.state;
  const f = s.fight[who];
  const body = bodyOf(s, who);
  if (f.dodgeCd > 0 || f.stagger > 0 || body.stamina < DODGE.stamina || body.injuries.leg > 0) return false;
  const me = posOf(s, who);
  const other = posOf(s, who === 'you' ? 'them' : 'you');
  if (!dx && !dy) {
    dx = me.x - other.x;
    dy = me.y - other.y;
  }
  const len = Math.hypot(dx, dy) || 1;
  body.stamina -= DODGE.stamina;
  f.move = null;
  f.dodge = DODGE.time;
  f.dodgeCd = DODGE.cooldown;
  // Cornered? Roll along the wall instead.
  if (slide(me, (dx / len) * DODGE.distance, (dy / len) * DODGE.distance, roomOf(s)) > 0.5) slide(me, (-dy / len) * DODGE.distance, (dx / len) * DODGE.distance, roomOf(s));
  game.emit('dodge');
  return true;
}

function wear(game, who) {
  const s = game.state;
  const w = weaponOf(s, who);
  if (!w) return;
  if (--w.dur > 0) return;
  if (who === 'you') s.inventory[s.inventory.indexOf(w)] = null;
  else foe(s).weapon = null;
  game.emit('broke', w.id);
}

function injure(game, body, weapon, move) {
  const def = weapon ? ITEMS[weapon.id] : FISTS;
  const heavy = move === 'heavy';
  if (def.bleed && game.roll() < def.bleed * (heavy ? 1.4 : 0.7)) body.injuries.bleed = 8;
  if (game.roll() < def.limb * (heavy ? 1.2 : 0.35)) {
    const where = ['arm', 'leg', 'head'][Math.floor(game.roll() * 3)];
    body.injuries[where] = Math.max(body.injuries[where], heavy ? 30 : 16);
  }
}

function land(game, who) {
  const s = game.state;
  const fight = s.fight;
  if (who === 'you' && fight.side && away(s, sideOf(s)) < away(s, foe(s))) swap(s);
  const other = who === 'you' ? 'them' : 'you';
  const att = fight[who];
  const def = fight[other];
  const move = att.move;
  const spec = MOVES[move];
  const a = posOf(s, who);
  const d = posOf(s, other);
  if (distance(s) > spec.reach || def.dodge > 0) return game.emit('miss');

  const body = bodyOf(s, other);
  const weapon = move === 'shove' ? null : weaponOf(s, who);
  const person = who === 'you' ? s.character : foe(s).character;
  let damage = spec.damage * (weapon ? ITEMS[weapon.id].damage : 1) * strength(bodyOf(s, who), person);
  if (att.counter > 0) {
    damage *= 1.6;
    att.counter = 0;
    game.emit('counter', who);
  }
  if (fight.surprised && who === 'you') {
    damage *= 2;
    fight.surprised = false;
  }

  const blocking = def.block > 0 && move !== 'shove';
  if (blocking) {
    if (def.block <= PERFECT_BLOCK) {
      def.counter = COUNTER_WINDOW;
      att.stagger = 0.6;
      att.move = null;
      def.cd = 0;
      return game.emit('parry', other);
    }
    // Heavy blows break a guard.
    damage *= move === 'heavy' ? 0.6 : 0.2;
    body.stamina = Math.max(0, body.stamina - (move === 'heavy' ? 30 : 10));
    game.emit('blocked', other);
  } else game.emit('hit', other);

  body.health = Math.max(0, body.health - damage);
  body.lastHarm = 'violence';
  def.flash = 0.25;
  if (!blocking || move === 'heavy') {
    def.stagger = move === 'heavy' ? 0.55 : move === 'shove' ? 0.7 : 0.22;
    def.move = null;
    if (other === 'you') s.action = null; // a blow interrupts whatever you were doing
  }
  if (spec.push) {
    const len = Math.hypot(d.x - a.x, d.y - a.y) || 1;
    const stopped = slide(d, ((d.x - a.x) / len) * spec.push, ((d.y - a.y) / len) * spec.push, roomOf(s));
    // Slammed into a wall or the furniture: use the room.
    if (stopped > 0.3) {
      body.health = Math.max(0, body.health - 9 * stopped);
      def.stagger = 1;
      game.emit('slam', other);
    }
  }
  if (move !== 'shove') {
    if (!blocking) injure(game, body, weapon, move);
    wear(game, who);
  }
}

// --- Outcomes ------------------------------------------------------------------

export function takeFromYou(game, count, m = foe(game.state)) {
  const s = game.state;
  for (let n = 0; n < count; n++) {
    const i = s.inventory.findIndex((it) => it && isFood(it.id));
    if (i < 0 || m.pocket.length >= POCKET) return;
    const unit = removeAt(s.inventory, i);
    if (m.faction) m.pocket.push({ id: unit.id, fresh: unit.fresh });
    else mateGain(game, unit.id, unit.fresh);
    game.emit('stolen', unit.id);
  }
}

// You are beaten down. Only a blade in the hands of real hatred finishes the job.
function knockOut(game) {
  const s = game.state;
  const m = foe(s);
  const hate = m.faction ? s.factions[m.faction].rep : m.trust;
  const lethal = m.weapon?.id === 'shiv' && m.traits.aggression > 0.8 && hate <= -70;
  endFight(game, 'knockedOut');
  if (lethal) return;
  s.body.health = Math.max(6, s.body.health);
  takeFromYou(game, 2, m);
  if (m.faction) m.paidDay = s.clock.day; // they took their due
  else m.demandDay = s.clock.day;
  game.startAction('faint', 5, () => {});
}

// The first is down; the second is still coming.
function nextOne(game) {
  const s = game.state;
  if (!s.fight.side) return false;
  swap(s);
  s.fight.side = null;
  s.fight.flank = null;
  return true;
}

function yieldFoe(game) {
  const m = foe(game.state);
  beaten(game.state, m);
  if (!nextOne(game)) endFight(game, 'yielded');
  m.state = 'yield';
  m.task = null;
  m.path = [];
  m.yieldFor = 20;
  line(game, m, 'yield', 'yield');
}

function checkOutcome(game) {
  const s = game.state;
  const m = foe(s);
  if (m.body.health <= 0) {
    if (m.faction) {
      beaten(s, m);
      m.state = 'dead';
      adjustRep(s, m.faction, -40);
      s.kills += 1;
    }
    if (!nextOne(game)) endFight(game, 'killed');
    return;
  }
  if (s.body.health <= 14) return knockOut(game);
  // The frightened give up early, the violent fight nearly to the end.
  // On your own people's floor, nobody wants to hurt one of their bosses for long.
  const feared = m.faction && rankOf(s) === 2 && holderOf(s) === s.member ? 15 : 0;
  if (m.body.health < 18 + feared + m.traits.fear * 40 - m.traits.aggression * 10) return yieldFoe(game);
}

// --- Player input --------------------------------------------------------------

export function fightMove(game, move, dir = { dx: 0, dy: 0 }) {
  const s = game.state;
  if (!s.fight || s.dead) return;
  if (move === 'dodge') return void dodge(game, 'you', dir.dx, dir.dy);
  s.action = null;
  begin(game, 'you', move);
}

// --- A second one ---------------------------------------------------------------
// Start on one of them and another of theirs comes running. You face one at a time: whoever is
// nearer when you swing is the one you are fighting; the other keeps hitting from the side.

export const BACKUP_SECONDS = 3;
const sideOf = (s) => (s.fight?.side ? personById(s, s.fight.side) : null);
const away = (s, m) => Math.hypot(s.player.x - m.x, (s.player.y - m.y) * 1.4);

function callBackup(game) {
  const s = game.state;
  const fight = s.fight;
  if (fight.called || !fight.npc || fight.time < BACKUP_SECONDS) return;
  fight.called = true;
  const first = foe(s);
  if (first.role === 'raider') return;
  // Their friend comes first, whatever colours either wears; failing that, another of theirs.
  const fit = (p) => p && p.id !== first.id && p.role !== 'raider' && p.state === 'idle' && !p.brawl && !p.barter && p.body.health > 30;
  const close = friendOf(s, first);
  const friend = fit(close) ? close : s.people[s.floor]?.list.find((p) => p.faction === first.faction && fit(p));
  if (!friend) return;
  friend.home ??= { room: friend.room, x: friend.x, y: friend.y };
  // In through the door furthest from you.
  const room = roomOf(s);
  const spots = [[300, 500], [1300, 500], [800, 480], [800, 830]].filter(([x, y]) => walkable(x, y, room));
  const [x, y] = spots.sort((a, b) => away(s, { x: b[0], y: b[1] }) - away(s, { x: a[0], y: a[1] }))[0] ?? [first.x, first.y];
  Object.assign(friend, { room: s.room, x, y, demand: 0, offer: null });
  fight.side = friend.id;
  fight.flank = { ...fighter(), cd: 1.2 };
  game.emit('backup', friend.id);
}

// The one at your side becomes the one in front of you, and the other way round.
function swap(s) {
  const fight = s.fight;
  [fight.npc, fight.side] = [fight.side, fight.npc];
  [fight.them, fight.flank] = [fight.flank, fight.them];
}

function sendHome(s, p) {
  if (!p?.home || p.state === 'dead') return;
  Object.assign(p, p.home, { moving: false });
  delete p.home;
}

function tickSide(game, seconds) {
  const s = game.state;
  const m = sideOf(s);
  if (!m) return;
  const f = s.fight.flank;
  for (const k of ['cd', 'dodge', 'dodgeCd', 'stagger', 'counter', 'flash']) f[k] = Math.max(0, f[k] - seconds);
  m.moving = false;
  m.face = Math.abs(s.player.x - m.x) > Math.abs(s.player.y - m.y) ? (s.player.x > m.x ? 'right' : 'left') : s.player.y > m.y ? 'down' : 'up';
  if (f.stagger > 0) {
    f.move = null;
    return;
  }
  if (!f.move) {
    // He comes at you from the other side of the first.
    const first = foe(s);
    const side = first.x > s.player.x ? -1 : 1;
    const to = { x: s.player.x + side * 100, y: s.player.y };
    // If that side is a wall or a pillar, straight at you will do.
    const aim = waypoint(m, walkable(to.x, to.y, roomOf(s)) ? to : s.player, roomOf(s)) ?? s.player;
    const d = Math.hypot(aim.x - m.x, aim.y - m.y);
    if (Math.hypot(to.x - m.x, to.y - m.y) > 8 && d > 1) {
      const step = Math.min(d, 125 * moveFactor(m.body) * seconds);
      if (slide(m, ((aim.x - m.x) / d) * step, ((aim.y - m.y) / d) * step, roomOf(s)) > 0.9) slide(m, 0, step, roomOf(s));
      m.moving = true;
    }
    if (away(s, m) <= MOVES.light.reach && f.cd <= 0) Object.assign(f, { move: 'light', t: 0, hit: false });
    return;
  }
  const spec = MOVES[f.move];
  f.t += seconds;
  if (!f.hit && f.t >= spec.windup * 1.3) {
    f.hit = true;
    strikeFromSide(game, m);
  }
  if (f.t >= spec.windup * 1.3 + spec.recover) {
    f.move = null;
    f.cd = 1.1 + (1 - m.traits.aggression);
  }
}

function strikeFromSide(game, m) {
  const s = game.state;
  const you = s.fight.you;
  if (away(s, m) > MOVES.light.reach || you.dodge > 0) return game.emit('miss');
  const weapon = m.weapon;
  let damage = MOVES.light.damage * (weapon ? ITEMS[weapon.id].damage : 1) * strength(m.body, m.character);
  if (you.block > 0) {
    damage *= 0.2;
    game.emit('blocked', 'you');
  } else {
    game.emit('hit', 'you');
    injure(game, s.body, weapon, 'light');
    s.action = null;
  }
  s.body.health = Math.max(0, s.body.health - damage);
  s.body.lastHarm = 'violence';
  you.flash = 0.25;
  if (s.body.health <= 14) knockOut(game);
}

// --- Cellmate AI ---------------------------------------------------------------

function think(game, seconds) {
  const s = game.state;
  const m = foe(s);
  const me = s.fight.them;
  const you = s.fight.you;
  if (me.stagger > 0 || me.dodge > 0 || me.move) return;
  const d = distance(s);
  const rng = () => game.roll();

  // React to a wind-up: guard or slip away, better the calmer they are.
  if (you.move && you.t < MOVES[you.move].windup && d < 150 && me.block <= 0 && me.cd <= 0.4) {
    const read = seconds * (you.move === 'heavy' ? 3.2 : 1.5) * (1 - m.traits.aggression * 0.5);
    if (rng() < read) {
      if (rng() < 0.35 && dodge(game, 'them', 0, 0)) return;
      me.guard = 0.6;
    }
  }
  if (me.guard > 0) return;

  const timid = m.traits.fear > 0.65 && m.traits.aggression < 0.45;
  const winded = m.body.stamina < 15;
  const reach = MOVES.light.reach - 14;
  const speed = (timid && s.fight.by === 'player' ? 150 : 135) * moveFactor(m.body) * seconds;
  let dir = 0;
  // The timid and the winded keep their distance; the rest close in.
  if (winded || (timid && me.cd > 0.2)) dir = d < 240 ? -1 : 0;
  else if (d > reach) dir = 1;
  if (dir) {
    // Coming at you they go round what is in the way; backing off they just give ground.
    const aim = (dir > 0 && waypoint(m, s.player, roomOf(s))) || s.player;
    const dx = (aim.x - m.x) * dir;
    const dy = (aim.y - m.y) * dir;
    const len = Math.hypot(dx, dy) || 1;
    if (slide(m, (dx / len) * speed, (dy / len) * speed, roomOf(s)) > 0.9) slide(m, (-dy / len) * speed, (dx / len) * speed, roomOf(s));
    m.moving = true;
  }
  if (!winded && d <= MOVES.light.reach && me.cd <= 0) {
    const roll = rng();
    const move = you.block > 0.3 && roll < 0.5 ? 'heavy' : roll < 0.14 ? 'shove' : roll < 0.14 + m.traits.aggression * 0.3 ? 'heavy' : 'light';
    begin(game, 'them', move) || begin(game, 'them', 'light');
  }
}

export function tickFight(game, seconds, input) {
  const s = game.state;
  const fight = s.fight;
  const m = foe(s);
  if (!fight) return;
  if (!alive(m) || m.body.health <= 0) return endFight(game, 'killed');
  fight.time += seconds;
  m.moving = false;
  const p = s.player;
  p.face = Math.abs(m.x - p.x) > Math.abs(m.y - p.y) ? (m.x > p.x ? 'right' : 'left') : m.y > p.y ? 'down' : 'up';
  m.face = Math.abs(p.x - m.x) > Math.abs(p.y - m.y) ? (p.x > m.x ? 'right' : 'left') : p.y > m.y ? 'down' : 'up';

  // Guards: yours is the held key, theirs a short commitment.
  const guardYou = !!input.block && !fight.you.move && fight.you.stagger <= 0 && s.body.stamina > 0;
  fight.you.block = guardYou ? fight.you.block + seconds : 0;
  fight.them.guard = Math.max(0, (fight.them.guard || 0) - seconds);
  fight.them.block = fight.them.guard > 0 && !fight.them.move ? fight.them.block + seconds : 0;

  callBackup(game);
  think(game, seconds);
  tickSide(game, seconds);
  if (!s.fight) return;
  // Two bodies, not one: keep an arm's length so both can be read.
  const gap = m.x - p.x;
  if (Math.abs(gap) < 82 && Math.abs(m.y - p.y) < 40) {
    const push = Math.min(82 - Math.abs(gap), 240 * seconds) * (gap < 0 ? -1 : 1);
    if (slide(m, push, 0, roomOf(s)) > 0.5) slide(p, -push, 0, roomOf(s));
  }
  for (const who of ['you', 'them']) {
    if (!s.fight) return;
    const f = fight[who];
    for (const k of ['cd', 'dodge', 'dodgeCd', 'stagger', 'counter', 'flash']) f[k] = Math.max(0, f[k] - seconds);
    if (!f.move) continue;
    const spec = MOVES[f.move];
    const slow = 1 + weakness(bodyOf(s, who)) * 0.5 + (bodyOf(s, who).injuries.arm > 0 ? 0.25 : 0);
    f.t += seconds / slow;
    if (!f.hit && f.t >= spec.windup) {
      f.hit = true;
      land(game, who);
      checkOutcome(game);
    }
    if (f.move && f.t >= spec.windup + spec.recover) {
      f.move = null;
      // The other side needs openings, so they pause between blows.
      f.cd = who === 'them' ? 0.55 + (1 - m.traits.aggression) * 0.9 : 0;
    }
  }
  if (!s.fight) return;
  fight.far = distance(s) > ESCAPE.distance ? fight.far + seconds : 0;
  if (fight.far >= ESCAPE.seconds) {
    if (!m.faction) remember(game, 'fled', 0);
    endFight(game, 'escaped');
    line(game, m, 'hostile', 'hostile');
  }
}

// --- Words instead of blows -----------------------------------------------------

export const PARLEY = {
  // Ask to stop. The hurt, the fearful and those who do not hate you listen.
  truce(game) {
    const s = game.state;
    const m = foe(s);
    const trust = m.faction ? s.factions[m.faction].rep : m.trust;
    const want = (100 - m.body.health) / 100 + m.traits.fear * 0.6 + trust / 120 + s.fight.time / 40 - m.traits.aggression * 0.6 + (s.fight.by === 'mate' && m.body.hunger < 30 ? -0.4 : 0);
    if (want + game.roll() * 0.4 > 0.55) {
      endFight(game, 'truce');
      line(game, m, 'truceYes', 'paid');
    } else line(game, m, 'truceNo', 'refused');
  },

  // Buy peace with food.
  appease(game) {
    const s = game.state;
    const m = foe(s);
    const i = s.inventory.findIndex((it) => it && isFood(it.id) && it.fresh !== 0 && it.id !== 'laced');
    if (i < 0) return game.emit('message', 'nothingToGive');
    const unit = removeAt(s.inventory, i);
    if (m.faction) {
      m.pocket.push({ id: unit.id, fresh: unit.fresh });
      m.paidDay = s.clock.day;
      adjustRep(s, m.faction, 10);
    } else {
      mateGain(game, unit.id, unit.fresh);
      remember(game, 'appeased', 12);
    }
    game.emit('gave', unit.id);
    endFight(game, 'appeased');
    line(game, m, 'thanks', 'thanks');
  },

  // Give up: they help themselves, nobody gets hurt further.
  surrender(game) {
    const s = game.state;
    const m = foe(s);
    endFight(game, 'surrendered');
    takeFromYou(game, 2, m);
    if (m.faction) {
      m.paidDay = s.clock.day;
      adjustRep(s, m.faction, 8);
    } else {
      m.demandDay = s.clock.day;
      remember(game, 'youYielded', 8);
    }
    line(game, m, 'gloat', 'paid');
  },
};

// What you do with someone who has put their hands up.
export const MERCY = {
  spare(game) {
    const m = game.state.mate;
    m.state = 'idle';
    remember(game, 'spared', 18);
    say(game, 'spared');
  },
  strip(game) {
    const s = game.state;
    const m = s.mate;
    const got = [];
    if (m.weapon && canAdd(s.inventory, m.weapon.id)) {
      addItem(s.inventory, m.weapon.id, null, m.weapon.dur);
      got.push(m.weapon.id);
      m.weapon = null;
    }
    for (let i = 0; i < m.pocket.length; ) {
      const it = m.pocket[i];
      if (addItem(s.inventory, it.id, it.fresh)) got.push(...m.pocket.splice(i, 1).map((x) => x.id));
      else i++;
    }
    m.state = 'idle';
    remember(game, 'stripped', -25);
    if (got.length) game.emit('found', got);
    say(game, 'hostile');
  },
};
