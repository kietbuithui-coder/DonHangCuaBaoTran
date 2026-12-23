// The man with the pipe. Outside your cell you may stand in one area a day, and he walks behind you.
// Now and then he turns away for a smoke, and that is the only way to anywhere else. No DOM here.
import { createRng } from '../core/rng.js';
import { walkable } from '../data/room.js';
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

export const smoking = (s) => (s.time + createRng(s.seed, 'smoke', s.floor).int(0, 17)) % (WATCH_SECONDS + SMOKE_SECONDS) >= WATCH_SECONDS;
export const escorted = (s) => !inCell(s) && s.warden?.room === s.room;
export const watched = (s) => escorted(s) && !smoking(s);

const say = (game, key) => game.emit('warden', key);

function join(s) {
  const room = roomOf(s);
  const spot = [[-KEEP, 30], [KEEP, 30], [0, 90], [-KEEP, -40], [KEEP, -40]]
    .map(([dx, dy]) => ({ x: s.player.x + dx, y: s.player.y + dy })).find((o) => walkable(o.x, o.y, room)) ?? { x: s.player.x, y: s.player.y };
  s.warden = { room: s.room, ...spot, face: 'left', moving: false, armed: 0, stops: s.warden?.stops ?? 0 };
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
  if (d > KEEP) {
    const step = Math.min(d - KEEP, SPEED * seconds);
    const x = w.x + (dx / d) * step;
    const y = w.y + (dy / d) * step;
    const room = roomOf(s);
    if (walkable(x, y, room)) Object.assign(w, { x, y, moving: true });
    else if (walkable(x, w.y, room)) Object.assign(w, { x, moving: true });
    else if (walkable(w.x, y, room)) Object.assign(w, { y, moving: true });
  }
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
