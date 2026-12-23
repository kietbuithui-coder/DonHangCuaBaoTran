// A cellmate who trusts you will come out with you: they help in fights and nobody tries a toll on two. No DOM here.
import { walkable } from '../data/room.js';
import { equippedWeapon } from './inventory.js';
import { alive, say } from './cellmate.js';
import { inCell, roomOf } from './floorgen.js';
import { foe } from './combat.js';
import { ITEMS } from '../data/items.js';

export const TRUST_TO_FOLLOW = 25;
const SPEED = 190;
const BLOW_EVERY = 2;

export const canInvite = (s) => !s.companion && alive(s.mate) && s.mate.state === 'idle' && s.mate.body.health >= 40 && (s.mate.pact || s.mate.trust >= TRUST_TO_FOLLOW);
// Out of the cell and on their feet beside you.
export const escort = (s) => (s.companion && !inCell(s) && alive(s.mate) && s.mate.state === 'idle' ? s.mate : null);

export function invite(game) {
  if (!canInvite(game.state)) return;
  game.state.companion = true;
  say(game, 'comeAlong');
}

export function stayHere(game) {
  game.state.companion = false;
  say(game, 'stayHome');
}

// Bring them through a door with you.
export function arrive(s) {
  if (!escort(s)) return;
  const room = roomOf(s);
  const { x, y } = s.player;
  const spot = [[-70, 0], [70, 0], [0, 50], [-70, 50], [70, 50]].map(([dx, dy]) => ({ x: x + dx, y: y + dy })).find((p) => walkable(p.x, p.y, room));
  Object.assign(s.mate, spot ?? { x, y }, { path: [], task: null });
}

export function follow(game, seconds) {
  const s = game.state;
  const m = s.mate;
  // Badly hurt or close to lockup, they make their own way back.
  if (!s.fight && (m.body.health < 35 || s.clock.hour >= 21.5)) {
    s.companion = false;
    return game.emit('message', 'wentHome');
  }
  const fighting = !!s.fight?.npc;
  const target = fighting ? foe(s) : s.player;
  // In a fight they come round the far side, a step nearer the front, so all three can be seen.
  const spot = fighting ? { x: target.x + (s.player.x < target.x ? 75 : -75), y: target.y + 45 } : target;
  const dx = spot.x - m.x;
  const dy = spot.y - m.y;
  const d = Math.hypot(dx, dy);
  const look = target.x - m.x;
  if (Math.abs(look) > 4) m.face = look > 0 ? 'right' : 'left';
  if (d > (fighting ? 15 : 110)) {
    const step = Math.min(d, SPEED * seconds);
    const x = m.x + (dx / d) * step;
    const y = m.y + (dy / d) * step;
    // Stuck on furniture, they catch up round the back of it.
    if (walkable(x, y, roomOf(s))) [m.x, m.y] = [x, y];
    else if (d > 260) arrive(s);
    m.moving = true;
  }
  if (!fighting) return;
  s.companionBlow = (s.companionBlow ?? 0) - seconds;
  if (s.companionBlow > 0 || Math.hypot(look, target.y - m.y) > 130) return;
  s.companionBlow = BLOW_EVERY;
  const weapon = m.weapon ?? null;
  // They never finish anyone off: that is left to you.
  target.body.health = Math.max(8, target.body.health - 4 * (weapon ? ITEMS[weapon.id].damage : 1));
  game.emit('allyHit', equippedWeapon(s.inventory) ? 'armed' : 'bare');
}
