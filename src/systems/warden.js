// The man with the pipe. Outside your cell you may stand in one area a day, and he walks behind you.
// Now and then he turns away for a smoke, and that is the only way to anywhere else. No DOM here.
import { createRng } from '../core/rng.js';
import { walkable } from '../data/room.js';
import { findPath } from './pathfinding.js';
import { inCell, roomOf, floorPlan, allowedArea, isAllowed } from './floorgen.js';
import { contraband } from './schemes.js';
import { equippedWeapon } from './inventory.js';
import { endFight } from './combat.js';

export const WATCH_SECONDS = 12;
export const SMOKE_SECONDS = 6;
export const UNSEEN_SECONDS = 90; // before he comes looking
export const BRAWL_SECONDS = 8; // how long he lets a fight run
const WEAPON_SECONDS = 2.5;
const SPEED = 165;
const KEEP = 135; // the distance he keeps

// Do him a good turn and his cigarettes last longer for the rest of the day.
export const smoking = (s) => (s.time + createRng(s.seed, 'smoke', s.floor).int(0, 17)) % (WATCH_SECONDS + SMOKE_SECONDS) >= WATCH_SECONDS - (s.favor === s.clock.day ? 4 : 0);
export const escorted = (s) => !inCell(s) && s.warden?.room === s.room;
export const watched = (s) => escorted(s) && !smoking(s);
// Close enough, and looking: nobody tries anything here.
export const LAW_REACH = 300;
export const lawNear = (s, p) => watched(s) && Math.hypot(s.warden.x - p.x, s.warden.y - p.y) < LAW_REACH;

const say = (game, key) => game.emit('warden', key);

function join(s) {
  const room = roomOf(s);
  const spot = [[-KEEP, 30], [KEEP, 30], [0, 90], [-KEEP, -40], [KEEP, -40]]
    .map(([dx, dy]) => ({ x: s.player.x + dx, y: s.player.y + dy })).find((o) => walkable(o.x, o.y, room)) ?? { x: s.player.x, y: s.player.y };
  s.warden = { room: s.room, ...spot, face: 'left', moving: false, armed: 0, path: [], think: 0, stops: s.warden?.stops ?? 0 };
}

// Asked at every door out of a room. False means he has you by the collar.
export function mayPass(game, to) {
  const s = game.state;
  if (to === 'cell' || isAllowed(s, to) || !watched(s)) return true;
  s.warden.stops += 1;
  say(game, 'stop');
  if (s.warden.stops > 1) {
    s.body.health = Math.max(1, s.body.health - 8);
    s.body.lastHarm = 'violence';
    game.emit('slam', 'you');
  }
  return false;
}

// Dragged home: what you should not be carrying goes with him.
export function caught(game) {
  const s = game.state;
  const taken = [];
  s.inventory.forEach((it, i) => {
    if (!it || !contraband(it.id)) return;
    for (let n = 0; n < it.qty; n++) taken.push(it.id);
    s.inventory[i] = null;
  });
  s.body.health = Math.max(1, s.body.health - 18);
  s.body.lastHarm = 'violence';
  s.suspicion = Math.min(1, s.suspicion + 0.25);
  s.action = null;
  endFight(game, 'escaped');
  game.goRoom('cell');
  say(game, 'caught');
  if (taken.length) game.emit('seized', taken);
}

// He goes round the furniture. The way is worked out a few times a second, not every frame.
function walk(s, w, seconds, limit) {
  w.think -= seconds;
  if (w.think <= 0 || !w.path?.length) {
    w.think = 0.4;
    w.path = findPath(w, s.player, roomOf(s)).slice(1);
  }
  let step = Math.min(limit, SPEED * seconds);
  while (step > 0.01 && w.path.length) {
    const next = w.path[0];
    const d = Math.hypot(next.x - w.x, next.y - w.y);
    if (d <= step) {
      Object.assign(w, { x: next.x, y: next.y });
      w.path.shift();
    } else Object.assign(w, { x: w.x + ((next.x - w.x) / d) * step, y: w.y + ((next.y - w.y) / d) * step });
    step -= d;
    w.moving = true;
  }
}

export function tickWarden(game, seconds) {
  const s = game.state;
  if (inCell(s)) {
    s.unseen = 0;
    s.warden = null;
    return;
  }
  const allowed = isAllowed(s, s.room);
  // He keeps to the permitted ground, and finds you again the moment you are back on it.
  if (allowed && s.warden?.room !== s.room) join(s);
  if (!allowed) {
    // Still standing where you were stopped or started: he is here too.
    if (s.warden?.room !== s.room) {
      s.unseen += seconds;
      if (s.unseen >= UNSEEN_SECONDS) caught(game);
      return;
    }
  }
  s.unseen = 0;
  const w = s.warden;
  w.moving = false;
  const dx = s.player.x - w.x;
  const dy = s.player.y - w.y;
  const d = Math.hypot(dx, dy);
  if (smoking(s)) {
    w.face = dx > 0 ? 'left' : 'right'; // his back to you
    w.armed = 0;
    return;
  }
  w.face = dx > 0 ? 'right' : 'left';
  if (d > KEEP) walk(s, w, seconds, d - KEEP);
  else w.path = [];
  if (s.fight) {
    if (s.fight.time < BRAWL_SECONDS) return;
    s.body.health = Math.max(1, s.body.health - 8);
    s.body.lastHarm = 'violence';
    endFight(game, 'escaped');
    say(game, 'enough');
    game.emit('slam', 'you');
    return;
  }
  const weapon = equippedWeapon(s.inventory);
  if (!weapon) {
    w.armed = 0;
    return;
  }
  if (!w.armed) say(game, 'weapon');
  w.armed += seconds;
  if (w.armed < WEAPON_SECONDS) return;
  s.inventory[s.inventory.indexOf(weapon)] = null;
  w.armed = 0;
  say(game, 'took');
  game.emit('seized', [weapon.id]);
}
