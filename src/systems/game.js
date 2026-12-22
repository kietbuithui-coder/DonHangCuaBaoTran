// Headless game simulation. No DOM, canvas or audio here: the presentation layer
// reads `state` and listens to events; input arrives as plain intents.
import { TIME, DIFFICULTY, SURVIVAL } from '../data/config.js';
import { ITEMS, isConsumable } from '../data/items.js';
import { PRISON_DEPTH, tierForFloor } from '../data/floors.js';
import { OBJECTS, SPAWN, walkable, liftStand } from '../data/room.js';
import { createRng } from '../core/rng.js';
import { createInventory, addItem, removeAt, canAdd, spoil, equip, equippedWeapon } from './inventory.js';
import { createBody, tickBody, regenStamina, moveFactor, actionFactor } from './survival.js';
import { consume } from './food.js';
import { createLift, tickLift, hoursUntilLift } from './supply.js';
import { createCharacter } from './character.js';
import { findPath } from './pathfinding.js';
import { createCellmate, tickCellmate, cageArrived, cageLeft, youTookFromCage, alive } from './cellmate.js';
import { SOCIAL, socialActions, rifle } from './social.js';
import { tickFight, fightMove, startFight } from './combat.js';

const WALK_SPEED = 215;
const RUN_SPEED = 340;
export const DRIP_HOURS = 10;

function rollStashes(seed, floor) {
  const rng = createRng(seed, 'stash');
  const deep = tierForFloor(floor).id;
  const scarce = deep === 'lower' || deep === 'abyss';
  return {
    locker: ['bottle', 'biscuit', ...(rng.chance(0.5) ? ['water'] : ['bread'])],
    crate: [rng.pick(['can', 'jerky']), 'potato', 'stick', ...(scarce ? ['can'] : [])],
    vent: ['medicine', rng.pick(['ration', 'can', 'jerky']), 'pipe'],
  };
}

export function createRun({ seed, floor, difficulty = 'standard' } = {}) {
  seed = String(seed ?? Math.floor(Math.random() * 1e9));
  const rng = createRng(seed, 'floor');
  floor = Math.max(1, Math.min(PRISON_DEPTH, Math.round(floor || rng.int(18, 68))));
  const inventory = createInventory();
  addItem(inventory, 'bottle');
  return {
    seed, floor, difficulty,
    clock: { day: 1, hour: TIME.runStartHour },
    body: createBody(),
    inventory,
    lift: createLift(),
    player: { x: SPAWN.x, y: SPAWN.y, face: 'down', moving: false, running: false },
    character: createCharacter(seed),
    stashes: rollStashes(seed, floor),
    drip: DRIP_HOURS, // start with one bottle's worth collected
    rolls: 0, // consumption/faint rolls so far, so reloading cannot reroll outcomes
    hintIndex: 0,
    mate: createCellmate(seed),
    missing: [], // taken from your bag while you slept
    fight: null,
    kills: 0,
    sheetTorn: false,
    action: null,
    sleeping: null,
    dead: null,
  };
}

export class Game {
  constructor(state) {
    this.state = state;
    this.listeners = [];
    this.path = [];
    this.pending = null;
  }

  on(fn) {
    this.listeners.push(fn);
  }

  emit(type, data) {
    for (const fn of this.listeners) fn(type, data);
  }

  roll() {
    return createRng(this.state.seed, 'roll', this.state.rolls++)();
  }

  get busy() {
    const s = this.state;
    return !!(s.dead || s.action || s.sleeping || s.fight);
  }

  // Walk to a point and optionally do something on arrival.
  goTo(point, then = null) {
    if (this.busy) return;
    this.path = findPath(this.state.player, point);
    this.pending = then;
  }

  // Click-to-move while fighting: ordinary walking, with nothing waiting at the end.
  goToInFight(point) {
    if (this.state.fight && !this.state.dead) this.path = findPath(this.state.player, point);
  }

  interact(target, action) {
    if (target === 'lift') return this.takeFromLift(action);
    const obj = OBJECTS[target];
    if (!obj || !obj.actions.includes(action)) return;
    this.goTo(obj.stand, () => {
      this.state.player.face = obj.face;
      this[`do_${action}`](target);
    });
  }

  takeFromLift(slot) {
    const { lift } = this.state;
    if (lift.phase !== 'docked' || !lift.cargo[slot]) return;
    this.goTo(liftStand(slot), () => {
      this.state.player.face = 'up';
      const item = lift.cargo[slot];
      if (lift.phase !== 'docked' || !item) return;
      if (!canAdd(this.state.inventory, item.id, item.fresh)) return this.emit('message', 'full');
      this.startAction('grab', 0.55, () => {
        if (lift.phase !== 'docked' || lift.cargo[slot] !== item) return this.emit('message', 'spoiledGone');
        if (!addItem(this.state.inventory, item.id, item.fresh)) return this.emit('message', 'full');
        lift.cargo[slot] = null;
        youTookFromCage(this);
        this.emit('pickup', item.id);
      });
    });
  }

  // Walk up to the cellmate, then talk, give, barter... `selected` is the bag slot in hand.
  social(action, selected = null) {
    const m = this.state.mate;
    if (!socialActions(this.state).includes(action)) return;
    // Parleying happens mid-fight, from wherever you stand.
    if (this.state.fight) return this.state.action || this.state.dead ? undefined : SOCIAL[action](this, selected);
    if (this.busy) return;
    const run = () => {
      if (!socialActions(this.state).includes(action)) return;
      this.state.player.face = this.state.mate.x < this.state.player.x ? 'left' : 'right';
      if (m.state === 'idle') {
        m.face = this.state.player.x < m.x ? 'left' : 'right';
        m.path = [];
        m.task = { type: 'attend', t: 2.5 };
      }
      SOCIAL[action](this, selected);
    };
    const p = this.state.player;
    if (m.demand > 0 || Math.hypot(p.x - m.x, p.y - m.y) < 130) {
      this.cancelPath();
      return run();
    }
    // Stop them so they are still there when you arrive.
    if (m.state === 'idle' && m.demand <= 0 && !m.cage.active) m.task = { type: 'attend', t: 4 };
    m.path = [];
    this.goTo(this.besideMate(), run);
  }

  besideMate() {
    const m = this.state.mate;
    const side = this.state.player.x < m.x ? -85 : 85;
    const options = [{ x: m.x + side, y: m.y }, { x: m.x - side, y: m.y }, { x: m.x, y: m.y + 60 }, { x: m.x, y: m.y - 60 }];
    return options.find((p) => walkable(p.x, p.y)) ?? options[0];
  }

  fightMove(move, dir) {
    fightMove(this, move, dir);
  }

  // Tear the blanket into strips: once.
  do_tear() {
    const s = this.state;
    if (s.sheetTorn) return this.emit('message', 'empty');
    if (!canAdd(s.inventory, 'cloth')) return this.emit('message', 'full');
    this.startAction('search', 2, () => {
      const got = [];
      for (let i = 0; i < 3; i++) if (addItem(s.inventory, 'cloth')) got.push('cloth');
      s.sheetTorn = got.length > 0;
      if (got.length) this.emit('found', got.slice(0, 1));
    });
  }

  equipSlot(index) {
    if (this.state.dead) return;
    equip(this.state.inventory, index);
    this.emit('equip');
  }

  bandage(index) {
    const s = this.state;
    if (this.busy && !s.fight) return;
    if (s.inventory[index]?.id !== 'cloth' || s.action) return;
    if (!s.body.injuries.bleed) return this.emit('message', 'notBleeding');
    this.startAction('cook', 2.2, () => {
      const at = s.inventory.findIndex((i) => i?.id === 'cloth');
      if (at < 0) return;
      removeAt(s.inventory, at);
      s.body.injuries.bleed = 0;
      this.emit('message', 'bandaged');
    });
  }

  // A can lid wrapped in cloth makes a shiv.
  craftShiv() {
    const s = this.state;
    const has = (id) => s.inventory.findIndex((i) => i?.id === id);
    if (this.busy || has('tin') < 0 || has('cloth') < 0) return;
    this.startAction('cook', 3, () => {
      if (has('tin') < 0 || has('cloth') < 0) return;
      const parts = [removeAt(s.inventory, has('tin')), removeAt(s.inventory, has('cloth'))];
      if (!addItem(s.inventory, 'shiv')) {
        for (const p of parts) addItem(s.inventory, p.id);
        return this.emit('message', 'full');
      }
      this.emit('pickup', 'shiv');
    });
  }

  do_rifle() {
    if (!this.state.mate?.pocket.length) return this.emit('message', 'empty');
    this.startAction('search', 1.6, () => rifle(this));
  }

  startAction(type, seconds, done, extra = {}) {
    const duration = seconds * actionFactor(this.state.body);
    this.state.action = { type, t: 0, duration, ...extra };
    this.actionDone = done;
    this.emit('actionStart', type);
  }

  spend(stamina) {
    const { body } = this.state;
    if (body.stamina < stamina) {
      this.emit('message', 'tired');
      return false;
    }
    body.stamina -= stamina;
    return true;
  }

  do_search(target) {
    const stash = this.state.stashes[target];
    if (!stash.length) return this.emit('message', 'empty');
    if (!this.spend(target === 'vent' ? 30 : 10)) return;
    this.startAction(target === 'vent' ? 'pry' : 'search', target === 'vent' ? 3.5 : 1.8, () => {
      const found = [];
      // What does not fit stays hidden for later.
      for (let i = 0; i < stash.length; ) {
        if (addItem(this.state.inventory, stash[i])) found.push(...stash.splice(i, 1));
        else i++;
      }
      if (found.length) this.emit('found', found);
      if (stash.length) this.emit('message', 'full');
    });
  }

  do_fill() {
    const s = this.state;
    const slot = s.inventory.findIndex((i) => i?.id === 'bottle');
    if (slot < 0) return this.emit('message', 'noBottle');
    if (s.drip < DRIP_HOURS) return this.emit('message', 'noWater');
    this.startAction('fill', 2.2, () => {
      const at = s.inventory.findIndex((i) => i?.id === 'bottle');
      if (at < 0) return;
      removeAt(s.inventory, at);
      if (!addItem(s.inventory, 'dirtyWater')) {
        addItem(s.inventory, 'bottle');
        return this.emit('message', 'full');
      }
      s.drip -= DRIP_HOURS;
      this.emit('pickup', 'dirtyWater');
    });
  }

  do_cook() {
    const s = this.state;
    const isCookable = (i) => i && ITEMS[i.id].cooksInto && i.fresh !== 0;
    const slot = s.inventory.findIndex(isCookable);
    if (slot < 0) return this.emit('message', 'noCook');
    const { id } = s.inventory[slot];
    if (!this.spend(5)) return;
    this.startAction('cook', 4, () => {
      const at = s.inventory.findIndex((i) => isCookable(i) && i.id === id);
      if (at < 0) return;
      const taken = removeAt(s.inventory, at);
      const out = ITEMS[taken.id].cooksInto;
      // Cooked food gets a fresh clock scaled by how good the ingredient was.
      const fresh = ITEMS[out].spoilHours ? Math.min(1, taken.fresh * 0.4 + 0.6) : null;
      if (!addItem(s.inventory, out, fresh)) {
        addItem(s.inventory, taken.id, taken.fresh);
        return this.emit('message', 'full');
      }
      this.emit('pickup', out);
    }, { item: id });
  }

  do_read() {
    const s = this.state;
    this.emit('hint', s.hintIndex);
    s.hintIndex = (s.hintIndex + 1) % Math.min(7, 2 + s.clock.day);
  }

  do_listen() {
    const s = this.state;
    this.startAction('listen', 1.4, () => this.emit('listen', { line: Math.floor(this.roll() * 5), hours: hoursUntilLift(s.lift, s.clock) }));
  }

  do_nap() {
    this.startSleep(3, false);
  }

  do_sleep() {
    const { hour } = this.state.clock;
    const until = (TIME.dayStartHour - hour + 24) % 24 || 24;
    this.startSleep(until, true);
  }

  startSleep(hours, long) {
    if (this.state.lift.phase !== 'away') return this.emit('message', 'liftHere');
    if (this.state.body.injuries.bleed > 0) return this.emit('message', 'bleeding');
    this.state.sleeping = { left: long ? Math.max(hours, 4) : hours };
    this.emit('sleep');
  }

  wake() {
    if (!this.state.sleeping) return;
    this.state.sleeping = null;
    this.emit('wake');
    for (const id of this.state.missing.splice(0)) this.emit('stolen', id);
  }

  useSlot(index) {
    const s = this.state;
    const slot = s.inventory[index];
    // You can gulp something mid-fight, but a blow will knock it from your mouth.
    if ((this.busy && !(s.fight && !s.action && !s.dead)) || !slot || !isConsumable(slot.id)) return;
    this.path = [];
    this.pending = null;
    s.player.face = 'down'; // turn to camera so eating is visible
    const { id } = slot;
    const type = ITEMS[id].kind === 'water' ? 'drink' : 'eat';
    this.startAction(type, type === 'drink' ? 1.2 : 1.8, () => {
      const at = s.inventory[index]?.id === id ? index : s.inventory.findIndex((i) => i?.id === id);
      if (at < 0) return;
      const unit = removeAt(s.inventory, at);
      const result = consume(s.body, unit, () => this.roll());
      if (ITEMS[unit.id].leaves) addItem(s.inventory, ITEMS[unit.id].leaves);
      if (result.sickened) this.emit('message', 'sick');
      if (result.cured) this.emit('message', 'cured');
      this.emit('consumed', unit.id);
    }, { item: id });
  }

  dropSlot(index) {
    if (this.state.dead) return;
    if (removeAt(this.state.inventory, index)) this.emit('drop');
  }

  cancelPath() {
    this.path = [];
    this.pending = null;
  }

  // Advance game-time effects shared by waking and sleeping.
  passTime(hours, asleep) {
    const s = this.state;
    s.clock.hour += hours;
    while (s.clock.hour >= 24) {
      s.clock.hour -= 24;
      s.clock.day += 1;
      this.emit('newDay', s.clock.day);
    }
    tickBody(s.body, hours, { asleep, drain: DIFFICULTY[s.difficulty].drain });
    spoil(s.inventory, hours);
    s.drip = Math.min(DRIP_HOURS * 2, s.drip + hours);
    if (s.body.health <= 0 && !s.dead) {
      s.dead = { cause: s.body.lastHarm || 'exhaust', days: s.clock.day };
      s.fight = null;
      s.action = null;
      s.sleeping = null;
      this.cancelPath();

      this.emit('death', s.dead);
    }
  }

  // input: { dx, dy, run } from any control scheme.
  update(seconds, input = { dx: 0, dy: 0, run: false }) {
    const s = this.state;
    if (s.dead) return;
    const hours = seconds / TIME.secondsPerHour;
    const ctx = { seed: s.seed, floor: s.floor, difficulty: s.difficulty, occupants: alive(s.mate) ? 2 : 1 };
    const emit = (t, d) => {
      if ((t === 'bell' || t === 'liftArriving') && s.sleeping) this.wake();
      this.emit(t, d);
      if (t === 'liftDocked') cageArrived(this);
      if (t === 'liftLeaving') cageLeft(this);
    };

    if (s.sleeping) {
      // Sleep fast-forwards in small steps so the bell can still wake you.
      let budget = seconds * 2.2; // game hours per real second
      while (budget > 0 && s.sleeping && !s.dead) {
        const step = Math.min(0.1, budget, s.sleeping.left);
        budget -= step;
        s.sleeping.left -= step;
        this.passTime(step, true);
        tickCellmate(this, 0, step);
        tickLift(s.lift, 0, s.clock, ctx, emit);
        regenStamina(s.body, step * TIME.secondsPerHour, false);
        if (s.sleeping && s.sleeping.left <= 1e-6) this.wake();
      }
      s.player.moving = false;
      return;
    }

    const wasAlive = alive(s.mate);
    this.passTime(hours, false);
    if (s.dead) return;
    tickLift(s.lift, seconds, s.clock, ctx, emit);
    tickCellmate(this, seconds, hours);
    tickFight(this, seconds, input);
    // A death in a fight is on your hands.
    if (wasAlive && s.mate.body.health <= 0 && s.mate.body.lastHarm === 'violence') {
      if (s.mate.state !== 'dead') {
        s.mate.state = 'dead';
        this.emit('mateDied');
      }
      s.kills += 1;
    }
    if (s.body.health <= 0) return this.passTime(0, false);

    const p = s.player;
    p.moving = false;
    if (s.action) {
      s.action.t += seconds;
      if (s.action.t >= s.action.duration) {
        s.action = null;
        const done = this.actionDone;
        this.actionDone = null;
        done?.();
      }
    } else if (!s.fight || (s.fight.you.stagger <= 0 && s.fight.you.dodge <= 0 && !s.fight.you.move)) {
      this.move(seconds, input);
    }
    // Fighting and guarding leave less room to catch your breath.
    if (!p.moving || !p.running) regenStamina(s.body, s.fight ? seconds * (s.fight.you.block > 0 ? 0.2 : 0.6) : seconds, p.moving);

    const need = Math.min(s.body.hunger, s.body.thirst);
    if (need < SURVIVAL.criticalThreshold && !s.action && this.roll() < hours * 0.12) {
      this.cancelPath();
      this.emit('message', 'faint');
      this.startAction('faint', 4, () => {});
    }
  }

  move(seconds, input) {
    const s = this.state;
    const p = s.player;
    let { dx, dy } = input;
    let distanceLimit = Infinity;
    if (dx || dy) {
      this.cancelPath();
    } else if (this.path.length) {
      const next = this.path[0];
      dx = next.x - p.x;
      dy = next.y - p.y;
      distanceLimit = Math.hypot(dx, dy);
      if (distanceLimit < 1) {
        this.path.shift();
        if (!this.path.length) this.finishPath();
        return;
      }
    } else {
      if (this.pending) this.finishPath();
      return;
    }
    const len = Math.hypot(dx, dy);
    p.running = !!input.run && s.body.stamina > 1;
    const speed = (p.running ? RUN_SPEED : WALK_SPEED) * moveFactor(s.body) * (s.fight?.you.block > 0 ? 0.4 : 1);
    const dist = Math.min(speed * seconds, distanceLimit);
    const nx = p.x + (dx / len) * dist;
    const ny = p.y + (dy / len) * dist * 0.8;
    const before = { x: p.x, y: p.y };
    if (walkable(nx, ny)) {
      p.x = nx;
      p.y = ny;
    } else if (walkable(nx, p.y)) {
      p.x = nx;
    } else if (walkable(p.x, ny)) {
      p.y = ny;
    }
    p.moving = Math.hypot(p.x - before.x, p.y - before.y) > 0.05;
    if (s.fight) {
      // keep your eyes on them (combat sets the facing)
    } else if (Math.abs(dx) > Math.abs(dy) * 1.1) p.face = dx > 0 ? 'right' : 'left';
    else p.face = dy > 0 ? 'down' : 'up';
    if (p.running && p.moving) s.body.stamina = Math.max(0, s.body.stamina - 14 * seconds);
  }

  finishPath() {
    const then = this.pending;
    this.pending = null;
    this.path = [];
    then?.();
  }
}
