// Headless game simulation. No DOM, canvas or audio here: the presentation layer
// reads `state` and listens to events; input arrives as plain intents.
import { RIOT_FIRES } from '../data/rooms.js';
import { createElder, elderNewDay, ELDER_HANDLE } from './elder.js';
import { TIME, DIFFICULTY, SURVIVAL, INVENTORY, GROUND_LIMIT } from '../data/config.js';
import { ITEMS, isConsumable } from '../data/items.js';
import { PRISON_SIZES, tierForFloor, famine } from '../data/floors.js';
import { OBJECTS, SPAWN, walkable, liftStand, unstick } from '../data/room.js';
import { ENDLESS, INSPECT } from '../data/recipes.js';
import { createRng } from '../core/rng.js';
import { createInventory, createChest, addItem, removeAt, canAdd, spoil, equip, equippedWeapon, moveStack } from './inventory.js';
import { HAZARDS } from '../data/rooms.js';
import { witness, forage, flee } from './reactions.js';
import { readNote, endingsAt } from './story.js';
import { makePuzzle, pressCell, TRIES_PER_CODE } from './puzzle.js';
import { createBody, tickBody, regenStamina, staminaCap, moveFactor, actionFactor } from './survival.js';
import { consume } from './food.js';
import { createLift, tickLift, hoursUntilLift } from './supply.js';
import { createCharacter } from './character.js';
import { findPath } from './pathfinding.js';
import { cellJammed, eventOn, isDark, hazardState, roomOf, inCell, actionsOf, isLocked, lootOf, objectKey, doorsOpen, depthOf, floorPlan, isAllowed } from './floorgen.js';
import { mayPass, tickWarden, watched } from './warden.js';
import { tickHappenings, HANDLE } from './happenings.js';
import { tickIncidents, HANDLE as FINDS } from './incidents.js';
import { createCellmate, tickCellmate, cageArrived, cageLeft, youTookFromCage, refuseDemand, alive } from './cellmate.js';
import { SOCIAL, socialActions, rifle } from './social.js';
import { tickSchemes, hidesHere, startPick, pushPin, setTrap, checkTrap, craft, moveHidden, resolveInspection, pullWire, tickSweep } from './schemes.js';
import { tickFight, fightMove } from './combat.js';
import { examine, saw, wedge, createChain, giveOrDrop } from './chain.js';
import { arrive, escort, helpSearch, carry, remark } from './companion.js';
import { thieves, fence, meetThief } from './society.js';
import { createFactions, personById, personActions, peopleHere, DEALINGS, greet, tickPeople, newDay, refuseToll, skimOf } from './factions.js';

const WALK_SPEED = 215;
const RUN_SPEED = 340;
export const DRIP_HOURS = 10;

function rollStashes(seed, floor, size, key = 'stash') {
  const rng = createRng(seed, key);
  const deep = tierForFloor(depthOf(floor, size)).id;
  const scarce = deep === 'lower' || deep === 'abyss';
  // Nobody at the bottom left anything to eat behind.
  if (famine(depthOf(floor, size)) > 0.5) return { locker: ['bottle', 'water'], crate: ['stick', 'bottle'], vent: ['medicine', 'pipe'] };
  return {
    locker: ['bottle', rng.chance(0.5) ? 'water' : 'bread'],
    crate: [...(scarce ? ['can'] : ['potato']), 'stick'],
    vent: ['medicine', ...(rng.chance(0.5) ? [rng.pick(['ration', 'can', 'jerky'])] : []), 'pipe'],
  };
}

const LEFTOVERS = ['cloth', 'wire', 'bottle', 'biscuit', 'can', 'jerky', 'tin', 'stick', 'medicine'];

export function createRun({ seed, floor, difficulty = 'standard', size = 100, endless = false } = {}) {
  seed = String(seed ?? Math.floor(Math.random() * 1e9));
  const rng = createRng(seed, 'floor');
  if (!PRISON_SIZES.includes(size)) size = 100;
  floor = Math.max(1, Math.min(size, Math.round(floor || (rng.int(18, 68) * size) / 100)));
  const inventory = createInventory();
  addItem(inventory, 'bottle');
  return {
    seed, floor, size, difficulty,
    room: 'cell',
    loot: {}, // containers you have opened, by floor:room:object
    opened: {}, // locks you have forced
    floors: {}, // cells you left behind on other floors
    mates: 0, // cellmates generated so far
    factions: createFactions(),
    turf: {}, // who holds each floor
    people: {}, // faction members, by floor
    clock: { day: 1, hour: TIME.runStartHour },
    body: createBody(),
    inventory,
    chest: createChest(), // this cell's storage
    ground: {}, // things left lying, by floor:room
    puzzles: {}, // coded locks you have tried, by floor:room:door
    time: 0, // seconds played, for anything on a rhythm
    keys: {}, // cards and fuses found, by floor:name
    fuses: {}, // floors whose breaker has its fuse
    power: {}, // floors with the lights of the back rooms on
    visited: {}, // rooms you have stood in, for the map
    burnt: null, // the last burst that caught you
    raided: [], // taken from your chest while you were out
    endless,
    moveDay: endless ? 1 + ENDLESS.days : 0, // when you next wake somewhere else
    relocate: false,
    thread: 0, // how far into the last prisoner's story you are
    threadDay: 0,
    inspector: { bribes: 0, defied: 0 }, // what he remembers of you
    inspectionT: 0,
    picked: {}, // the day a floor's cell bolt was last picked
    pins: {}, // lock pins you have set, by floor:object
    traps: {}, // rat traps set, by floor
    hides: {}, // hiding places, by floor
    wireDay: 0,
    suspicion: 0, // 0..1: how closely the searchers look
    inspected: 0, // day of the last search
    inspection: false, // someone is at the door now
    jobs: [], // errands taken on, three at most
    lurk: null, // a thief on the way out of your cell
    stormed: '', // the riot heap already gone through
    sweep: null, // the inspector going over the cell
    chain: createChain(),
    porter: [], // what your cellmate is carrying for you
    companion: false, // your cellmate is out with you
    member: null, doleDay: 0, deeds: 0, // the faction you belong to, and what you have done for it
    brawls: {}, // the day a room last saw two sides fight
    raid: null, // thieves called while you were out
    spilled: {}, // rooms already picked over in a riot
    happening: null, // something that has turned up in the cell
    happeningDay: 0,
    warden: null, // the guard walking behind you
    unseen: 0, // seconds he has been looking for you
    handled: null, // today's find outside, once dealt with
    elder: createElder(), // the old man and how far you are in with him
    owed: [], // what someone will leave inside your door
    trail: null, // a chalk mark you are following
    favor: 0, // day you did the guard a good turn
    pipeUntil: 0, // the burst pipe you bound up feeds yours until this day
    rulesRead: false,
    notes: [], // story scraps read this run
    noteSpots: {}, // which note said what
    ended: null,
    lift: createLift(),
    player: { x: SPAWN.x, y: SPAWN.y, face: 'down', moving: false, running: false },
    character: createCharacter(seed),
    stashes: rollStashes(seed, floor, size),
    drip: DRIP_HOURS, // start with one bottle's worth collected
    rolls: 0, // consumption/faint rolls so far, so reloading cannot reroll outcomes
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

const groundKey = (s) => `${s.floor}:${s.room}`;
export const groundHere = (s) => s.ground[groundKey(s)] ?? [];

export class Game {
  constructor(state) {
    this.state = state;
    this.listeners = [];
    this.path = [];
    this.pending = null;
    if (state.player) this.unstickAll();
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
    return !!(s.dead || s.ended || s.action || s.sleeping || s.fight);
  }

  // Walk to a point and optionally do something on arrival.
  goTo(point, then = null) {
    if (this.busy) return;
    this.path = findPath(this.state.player, point, roomOf(this.state));
    this.pending = then;
  }

  // Click-to-move while fighting: ordinary walking, with nothing waiting at the end.
  goToInFight(point) {
    if (this.state.fight && !this.state.dead) this.path = findPath(this.state.player, point, roomOf(this.state));
  }

  interact(target, action) {
    if (target === 'lift') return this.takeFromLift(action);
    const obj = roomOf(this.state).objects[target];
    if (!obj || !actionsOf(this.state, target).includes(action)) return;
    this.goTo(obj.stand, () => {
      if (!actionsOf(this.state, target).includes(action)) return;
      this.state.player.face = obj.face;
      this[`do_${action}`](target);
    });
  }

  takeFromLift(slot) {
    const { lift } = this.state;
    if (!inCell(this.state) || lift.phase !== 'docked' || !lift.cargo[slot]) return;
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

  // Walk up to a faction member, then deal with them.
  deal(id, action, selected = null) {
    const s = this.state;
    const p = personById(s, id);
    const allowed = () => p && p.room === s.room && personActions(s, p).includes(action);
    if (!allowed()) return;
    if (s.fight) return s.action || s.dead ? undefined : DEALINGS[action](this, p, selected);
    if (this.busy) return;
    const run = () => {
      if (!allowed()) return;
      s.player.face = p.x < s.player.x ? 'left' : 'right';
      DEALINGS[action](this, p, selected);
    };
    if (p.demand > 0 || Math.hypot(s.player.x - p.x, s.player.y - p.y) < 130) {
      this.cancelPath();
      return run();
    }
    this.goTo(this.beside(p), run);
  }

  beside(p) {
    const room = roomOf(this.state);
    const side = this.state.player.x < p.x ? -85 : 85;
    const options = [{ x: p.x + side, y: p.y }, { x: p.x - side, y: p.y }, { x: p.x, y: p.y + 60 }, { x: p.x, y: p.y - 60 }];
    return options.find((o) => walkable(o.x, o.y, room)) ?? options[0];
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
      // Catching your breath helps with one; only sleep or food helps with the other.
      this.emit('message', staminaCap(body) < stamina ? 'exhausted' : 'tired');
      return false;
    }
    body.stamina -= stamina;
    return true;
  }

  do_search(target) {
    const s = this.state;
    const own = inCell(s);
    const stash = own ? s.stashes[target] : lootOf(s, target);
    if (!own) s.loot[objectKey(s, target)] = stash; // opened, even if there is nothing in it
    const holds = own ? null : roomOf(s).objects[target].holds;
    const prize = holds && !s.keys[`${s.floor}:${holds}`] ? holds : null;
    if (!stash.length && !prize) return this.emit('message', 'empty');
    if (!this.spend(target === 'vent' ? 30 : 10)) return;
    const slow = isDark(s) ? 1.7 : 1;
    this.startAction(target === 'vent' ? 'pry' : 'search', (target === 'vent' ? 3.5 : 1.8) * slow, () => {
      const found = [];
      // What does not fit stays hidden for later.
      for (let i = 0; i < stash.length; ) {
        if (addItem(this.state.inventory, stash[i])) found.push(...stash.splice(i, 1));
        else i++;
      }
      if (!own) found.push(...helpSearch(this, target));
      if (found.length) this.emit('found', found);
      if (stash.length) carry(this, stash);
      if (stash.length) this.emit('message', 'full');
      if (prize) {
        s.keys[`${s.floor}:${prize}`] = true;
        this.emit('message', `got_${prize}`);
      }
      if (!own) witness(this);
    });
  }

  do_swipe(target) {
    const s = this.state;
    if (!s.keys[`${s.floor}:card`]) return this.emit('message', 'needCard');
    s.opened[objectKey(s, target)] = true;
    this.emit('unlocked');
  }

  do_check() {
    this.emit('message', 'needPower');
  }

  // The breaker: it wants a fuse once, then it can be thrown both ways.
  do_power() {
    const s = this.state;
    if (!s.fuses[s.floor]) {
      if (!s.keys[`${s.floor}:fuse`]) return this.emit('message', 'needFuse');
      s.fuses[s.floor] = true;
    }
    s.power[s.floor] = !s.power[s.floor];
    this.emit('message', s.power[s.floor] ? 'powerOn' : 'powerOff');
    this.emit('unlocked');
  }

  // Standing on a trap when it goes off.
  checkHazards() {
    const s = this.state;
    if (inCell(s)) return;
    const p = s.player;
    roomOf(s).hazards.forEach((h, i) => {
      if (hazardState(s, h) !== 'burst' || Math.abs(p.x - h.x) > 58 || Math.abs(p.y - h.y) > 32) return;
      const burst = `${s.floor}:${s.room}:${i}:${Math.floor((s.time + h.offset) / HAZARDS[h.type].period)}`;
      if (s.burnt === burst) return;
      s.burnt = burst;
      s.body.health = Math.max(0, s.body.health - HAZARDS[h.type].damage);
      s.body.lastHarm = h.type;
      this.emit('burn', h.type);
    });
    // What the rioters set alight bites whoever walks through it.
    if (s.room !== 'corridor' || eventOn(s) !== 'riot') return;
    if (!RIOT_FIRES.some((h) => Math.abs(p.x - h.x) <= 44 && Math.abs(p.y - h.y) <= 28)) return;
    const lick = `fire:${Math.floor(s.time / 1.2)}`;
    if (s.burnt === lick) return;
    s.burnt = lick;
    s.body.health = Math.max(0, s.body.health - 5);
    s.body.lastHarm = 'fire';
    this.emit('burn', 'fire');
  }

  // --- Leaving the cell ----------------------------------------------------------

  // Saves and dropped things from before a room had its present shape.
  unstickAll() {
    const s = this.state;
    if (inCell(s)) return;
    const room = roomOf(s);
    for (const thing of [s.player, ...(s.people[s.floor]?.list ?? []).filter((p) => p.room === s.room), ...(s.ground[`${s.floor}:${s.room}`] ?? [])]) unstick(thing, room);
  }

  goRoom(to) {
    const s = this.state;
    const from = s.room;
    s.room = to;
    if (to !== 'cell') s.visited[`${s.floor}:${to}`] = true;
    const back = Object.values(roomOf(s).objects).find((o) => o.to === from) ?? roomOf(s).objects.door;
    Object.assign(s.player, { x: back?.stand.x ?? SPAWN.x, y: (back?.stand.y ?? SPAWN.y) + 6, face: 'down', moving: false });
    if (to === 'corridor' && from !== 'cell') meetThief(this);
    else if (to === 'cell') fence(s);
    this.cancelPath();
    this.unstickAll();
    arrive(s);
    this.emit('enterRoom', to);
    if (to !== 'cell') {
      remark(this);
      greet(this);
    }
    else {
      for (const id of s.raided.splice(0)) this.emit('stolen', id);
      if (s.raid) this.emit('raid', s.raid);
      s.raid = null;
      // Home again: they empty their pockets for you.
      if (s.porter.length) {
        const got = s.porter.splice(0);
        for (const id of got) giveOrDrop(s, id);
        this.emit('found', got);
      }
    }
  }

  // Walking away from someone collecting a toll is a refusal. False if they stop you.
  walkOut() {
    if (this.state.fight?.npc) flee(this);
    for (const p of peopleHere(this.state)) {
      p.offer = null;
      if (p.demand > 0) refuseToll(this, p);
    }
    return !this.state.fight;
  }

  do_picklock(target) {
    startPick(this, target);
  }

  pushPin(target, pin) {
    return pushPin(this, target, pin);
  }

  do_hide() {
    if (this.state.sweep) return this.emit('message', 'watched');
    this.emit('hideOpen');
  }

  do_setTrap() {
    setTrap(this);
  }

  do_checkTrap() {
    checkTrap(this);
  }

  do_pull() {
    pullWire(this);
  }

  craft(gives) {
    return craft(this, gives);
  }

  hidesHere() {
    return hidesHere(this.state);
  }

  moveHidden(from, spot) {
    return moveHidden(this, from, spot);
  }

  resolveInspection(choice) {
    return resolveInspection(this, choice);
  }

  do_leave() {
    const s = this.state;
    if (!doorsOpen(s.clock) || cellJammed(s)) return this.emit('message', 'locked');
    if (alive(s.mate)) {
      // Walking out on a demand is a refusal, and they may not let you.
      if (s.mate.demand > 0) refuseDemand(this);
      s.mate.offer = null;
      if (s.fight) return;
    }
    this.goRoom('corridor');
  }

  // Make for a door while someone is swinging at you.
  flee(target) {
    const s = this.state;
    const door = roomOf(s).objects[target];
    if (!s.fight?.npc || s.dead || door?.kind !== 'door' || door.cellDoor || actionsOf(s, target)[0] !== 'enter') return false;
    this.path = findPath(s.player, door.stand, roomOf(s));
    this.pending = () => s.fight && this.do_enter(target);
    return true;
  }

  // The closest way out that is not locked.
  fleeNearest() {
    const s = this.state;
    const p = s.player;
    const doors = Object.entries(roomOf(s).objects)
      .filter(([id, o]) => o.kind === 'door' && !o.cellDoor && actionsOf(s, id)[0] === 'enter' && (!watched(s) || isAllowed(s, o.to)))
      .sort(([, a], [, b]) => Math.hypot(a.stand.x - p.x, a.stand.y - p.y) - Math.hypot(b.stand.x - p.x, b.stand.y - p.y));
    return doors.length > 0 && this.flee(doors[0][0]);
  }

  do_enter(target) {
    if (!mayPass(this, roomOf(this.state).objects[target].to) || !this.walkOut()) return;
    this.goRoom(roomOf(this.state).objects[target].to);
  }

  // Force a lock with something long and hard. Noisy, tiring, and it wears the tool.
  do_pry(target) {
    const s = this.state;
    const tool = () => equippedWeapon(s.inventory) ?? s.inventory.find((i) => i && ITEMS[i.id].kind === 'weapon');
    if (!tool()) return this.emit('message', 'needTool');
    if (!this.spend(25)) return;
    this.startAction('pry', 3, () => {
      const used = tool();
      if (!used) return;
      used.dur -= 2;
      if (used.dur <= 0) {
        s.inventory[s.inventory.indexOf(used)] = null;
        this.emit('broke', used.id);
      }
      this.emit('forced');
      if (roomOf(s).objects[target].cellDoor) return this.walkOut() && this.goRoom('cell');
      s.opened[objectKey(s, target)] = true;
    });
  }

  do_climbUp() {
    if (!mayPass(this, null)) return;
    this.climb(-1, 70);
  }

  do_climbDown() {
    if (!mayPass(this, null)) return;
    this.climb(1, 30);
  }

  climb(direction, stamina) {
    if (!this.walkOut() || !this.spend(stamina)) return;
    this.startAction('pry', 3.5, () => this.changeFloor(this.state.floor + direction));
  }

  // Leave this cell as it is and take up another.
  swapCell(floor, keepMate) {
    const s = this.state;
    s.floors[s.floor] = { chest: s.chest, stashes: s.stashes, sheetTorn: s.sheetTorn, drip: s.drip, mate: keepMate ? null : s.mate };
    const known = s.floors[floor];
    delete s.floors[floor];
    s.floor = floor;
    s.chest = known?.chest ?? createChest();
    s.stashes = known?.stashes ?? rollStashes(s.seed, floor, s.size, `stash:${floor}`);
    s.sheetTorn = known?.sheetTorn ?? false;
    s.drip = known?.drip ?? DRIP_HOURS;
    if (!keepMate) s.mate = known?.mate ?? createCellmate(s.seed, ++s.mates, s.clock.day);
    Object.assign(s.lift, { phase: 'away', t: 0, cargo: [] });
  }

  // Gas in the night: an endless run wakes you somewhere else, deeper as the weeks pass.
  relocate() {
    const s = this.state;
    s.relocate = false;
    const week = Math.floor((s.clock.day - 1) / ENDLESS.days);
    const low = Math.min(80, 5 + week * 12);
    const rng = createRng(s.seed, 'relocate', week);
    let floor = rng.int(low, Math.min(s.size, low + 30));
    if (floor === s.floor) floor = floor < s.size ? floor + 1 : floor - 1;
    s.moveDay = (week + 1) * ENDLESS.days + 1;
    this.cancelPath();
    s.sleeping = null;
    this.swapCell(floor, alive(s.mate));
    Object.assign(s, { room: 'cell', sweep: null, inspection: false, inspectionT: 0, happening: null, warden: null, unseen: 0 });
    Object.assign(s.player, { x: SPAWN.x, y: SPAWN.y, face: 'down', moving: false });
    // Whoever slept here before left in a hurry.
    const lying = (s.ground[`${floor}:cell`] ??= []);
    for (let i = 0, n = rng.int(2, 3); i < n; i++) {
      const id = rng.pick(LEFTOVERS);
      lying.push({ id, qty: 1, fresh: ITEMS[id].spoilHours ? 0.6 : null, dur: ITEMS[id].durability, x: 640 + i * 90, y: 760 });
    }
    this.emit('relocated', floor);
  }

  // Another floor, another cell. A cellmate who trusts your deal climbs with you.
  changeFloor(floor) {
    const s = this.state;
    const down = floor > s.floor;
    const m = s.mate;
    const follows = alive(m) && m.pact && m.trust >= 20;
    this.swapCell(floor, follows);
    this.passTime(2, false);
    if (s.dead) return;

    // You come out of the shaft in that floor's technical room; its door opens from inside.
    const plan = floorPlan(s.seed, floor, s.size);
    const [door] = Object.entries(plan.common.objects).find(([, o]) => o.to === 'technical');
    s.opened[`${floor}:common:${door}`] = true;
    s.room = 'technical';
    s.visited[`${floor}:technical`] = true;
    const landing = Object.values(plan.technical.objects).find((o) => o.kind === (down ? 'ladder' : 'hatch'));
    Object.assign(s.player, { x: landing.stand.x, y: landing.stand.y + 6, face: 'down', moving: false });
    this.cancelPath();
    this.emit('floorChanged', floor);
  }

  do_fill(target) {
    const s = this.state;
    const slot = s.inventory.findIndex((i) => i?.id === 'bottle');
    if (slot < 0) return this.emit('message', 'noBottle');
    // Your own pipe drips over time; a washroom tap holds only what was left in it.
    const tap = inCell(s) ? null : lootOf(s, target);
    if (tap ? !tap.length : s.drip < DRIP_HOURS) return this.emit('message', 'noWater');
    this.startAction('fill', 2.2, () => {
      const at = s.inventory.findIndex((i) => i?.id === 'bottle');
      if (at < 0) return;
      removeAt(s.inventory, at);
      if (!addItem(s.inventory, 'dirtyWater')) {
        addItem(s.inventory, 'bottle');
        return this.emit('message', 'full');
      }
      if (tap) {
        tap.pop();
        s.loot[objectKey(s, target)] = tap;
      } else s.drip -= DRIP_HOURS;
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
    this.state.rulesRead = true;
    this.emit('rules');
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

  // Put something down: one unit, or the whole stack when dragged. It stays where it lands.
  dropSlot(index, point = null, all = false) {
    const s = this.state;
    const slot = s.inventory[index];
    if (s.dead || !slot) return;
    const lying = (s.ground[groundKey(s)] ??= []);
    // A floor only holds so much: rotten things, then the oldest, get trodden into rubbish.
    if (lying.length >= GROUND_LIMIT) lying.splice(Math.max(0, lying.findIndex((g) => g.fresh === 0)), 1);
    const item = all ? { ...slot } : { ...slot, qty: 1 };
    delete item.equipped;
    slot.qty -= item.qty;
    if (!slot.qty) s.inventory[index] = null;
    lying.push({ ...item, ...this.landing(point, lying.length) });
    this.emit('drop');
  }

  // Where a thrown-down thing ends up: the spot you aimed at if it is within reach, else by your feet.
  landing(point, n) {
    const { player } = this.state;
    const room = roomOf(this.state);
    if (point && Math.hypot(point.x - player.x, point.y - player.y) < 260 && walkable(point.x, point.y, room)) return { x: point.x, y: point.y };
    const side = player.face === 'left' ? -1 : 1;
    const spread = (n % 4) * 22;
    const options = [{ x: player.x + side * (44 + spread), y: player.y + 10 }, { x: player.x - side * (44 + spread), y: player.y + 10 }];
    return options.find((o) => walkable(o.x, o.y, room)) ?? { x: player.x, y: player.y };
  }

  pickUp(index) {
    const s = this.state;
    const item = groundHere(s)[index];
    if (!item) return;
    this.goTo(item, () => {
      const lying = groundHere(s);
      if (!lying.includes(item)) return;
      if (!canAdd(s.inventory, item.id, item.fresh)) return this.emit('message', 'full');
      this.startAction('grab', 0.45, () => {
        if (!lying.includes(item)) return;
        while (item.qty > 0 && addItem(s.inventory, item.id, item.fresh, item.dur)) item.qty -= 1;
        if (item.qty > 0) this.emit('message', 'full');
        else lying.splice(lying.indexOf(item), 1);
        this.emit('pickup', item.id);
      });
    });
  }

  // --- Storage chest -------------------------------------------------------------

  atChest() {
    const s = this.state;
    const { stand } = OBJECTS.chest;
    return inCell(s) && !s.dead && !s.fight && !s.sleeping && Math.hypot(s.player.x - stand.x, s.player.y - stand.y) < 90;
  }

  do_stash() {
    if (this.state.sweep) return this.emit('message', 'watched');
    this.emit('chestOpen');
  }

  // Drag between bag and chest. `from`/`to` are [where, slot]; where is 'bag' or 'chest'.
  moveItem([fromWhere, from], [toWhere, to = null]) {
    const s = this.state;
    if (s.dead || s.action) return;
    if ((fromWhere === 'chest' || toWhere === 'chest') && !this.atChest()) return;
    const slots = { bag: s.inventory, chest: s.chest };
    const limit = (where) => (where === 'bag' ? INVENTORY.maxWeight : Infinity);
    const moved = moveStack(slots[fromWhere], from, slots[toWhere], to, limit(toWhere), limit(fromWhere));
    if (moved) this.emit('moved');
    else if (fromWhere !== toWhere) this.emit('message', 'full');
  }

  // --- Story ---------------------------------------------------------------------

  do_study(target) {
    const index = readNote(this.state, objectKey(this.state, target));
    this.emit('note', index);
  }

  do_examine() {
    examine(this);
  }

  do_saw() {
    saw(this);
  }

  do_wedge() {
    wedge(this);
  }

  do_shaft() {
    this.emit('crossroads', 'shaft');
  }

  do_exit() {
    if (!mayPass(this, null)) return;
    this.emit('crossroads', 'top');
  }

  do_delve() {
    if (!mayPass(this, null)) return;
    this.emit('crossroads', 'bottom');
  }

  chooseEnding(where, id) {
    const s = this.state;
    const objects = roomOf(s).objects;
    const kind = where === 'top' ? 'ladder' : 'hatch';
    // The broken chain hangs in your own cell; the other two ways are at the ends of the prison.
    const gate = where === 'shaft' ? objects.chain : Object.values(objects).find((o) => o.kind === kind);
    const last = where === 'shaft' ? inCell(s) && !!s.chain.broken : where === 'top' ? s.floor <= 1 : s.floor >= s.size;
    if (this.busy || !gate || !last || Math.hypot(s.player.x - gate.stand.x, s.player.y - gate.stand.y) > 90) return false;
    if (!endingsAt(s, where).some((e) => e.id === id && e.open)) return false;
    s.ended = { id, days: s.clock.day, floor: s.floor };
    this.cancelPath();
    this.emit('ending', s.ended);
    return true;
  }

  // --- Coded locks ---------------------------------------------------------------

  // The puzzle on a locked door of this room, with your progress on it.
  puzzleFor(id) {
    const s = this.state;
    const door = roomOf(s).objects[id];
    if (!door?.puzzle || !isLocked(s, id)) return null;
    const key = objectKey(s, id);
    const saved = s.puzzles[key] ?? { tries: 0 };
    const round = Math.floor(saved.tries / TRIES_PER_CODE);
    const puzzle = makePuzzle(door.puzzle, s.seed, key, round, depthOf(s.floor, s.size));
    return { ...puzzle, id, key, left: TRIES_PER_CODE - (saved.tries % TRIES_PER_CODE), lights: saved.lights ?? puzzle.start, used: saved.used ?? 0 };
  }

  atDoor(id) {
    const s = this.state;
    const door = roomOf(s).objects[id];
    return !!door && !this.busy && Math.hypot(s.player.x - door.stand.x, s.player.y - door.stand.y) < 90;
  }

  do_unlock(target) {
    this.emit('puzzle', target);
  }

  answerPuzzle(id, value) {
    const puzzle = this.puzzleFor(id);
    if (!puzzle || puzzle.kind === 'lights' || !this.atDoor(id)) return null;
    if (String(value).trim() === puzzle.answer) return this.solve(puzzle);
    return this.failPuzzle(puzzle);
  }

  pressLight(id, cell) {
    const puzzle = this.puzzleFor(id);
    if (!puzzle || puzzle.kind !== 'lights' || !this.atDoor(id) || !(cell >= 0 && cell < 9)) return null;
    const lights = pressCell(puzzle.lights, cell);
    const used = puzzle.used + 1;
    if (lights.every(Boolean)) return this.solve(puzzle);
    if (used >= puzzle.limit) return this.failPuzzle(puzzle);
    this.state.puzzles[puzzle.key] = { ...this.state.puzzles[puzzle.key], tries: this.state.puzzles[puzzle.key]?.tries ?? 0, lights, used };
    return 'pressed';
  }

  solve(puzzle) {
    this.state.opened[puzzle.key] = true;
    delete this.state.puzzles[puzzle.key];
    this.emit('unlocked');
    return 'open';
  }

  // The lock bites back: a shock, lost time, and after a few mistakes a new combination.
  failPuzzle(puzzle) {
    const s = this.state;
    const tries = (s.puzzles[puzzle.key]?.tries ?? 0) + 1;
    s.puzzles[puzzle.key] = { tries };
    s.body.health = Math.max(1, s.body.health - 6);
    s.body.stamina = Math.max(0, s.body.stamina - 15);
    this.emit('shock');
    this.passTime(0.5, false);
    return 'wrong';
  }

  cancelPath() {
    this.path = [];
    this.pending = null;
  }

  // Advance game-time effects shared by waking and sleeping.
  passTime(hours, asleep) {
    const s = this.state;
    const hourBefore = Math.floor(s.clock.hour);
    s.clock.hour += hours;
    if (Math.floor(s.clock.hour) !== hourBefore) {
      forage(this);
      thieves(this);
    }
    while (s.clock.hour >= 24) {
      s.clock.hour -= 24;
      s.clock.day += 1;
      this.emit('newDay', s.clock.day);
      if (s.endless && s.clock.day >= s.moveDay) s.relocate = true;
      newDay(this);
      elderNewDay(this.state);
      s.suspicion = Math.max(0, s.suspicion - 0.15);
      const event = eventOn(s);
      if (event) this.emit('floorEvent', event);
    }
    tickBody(s.body, hours, { asleep, drain: DIFFICULTY[s.difficulty].drain });
    if (roomOf(s).variant === 'foul') {
      s.body.health = Math.max(0, s.body.health - 4 * hours);
      s.body.lastHarm = 'gas';
    }
    spoil(s.inventory, hours);
    tickSchemes(this);
    for (const slots of [...Object.values(s.hides).flatMap((h) => Object.values(h.spots)), s.chest, ...Object.values(s.ground), ...Object.values(s.floors).map((f) => f.chest ?? [])]) spoil(slots, hours);
    s.drip = Math.min(DRIP_HOURS * 2, s.drip + hours * (s.clock.day < s.pipeUntil ? 2 : 1));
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
    if (s.dead || s.ended) return;
    s.time += seconds;
    if (s.relocate && !s.fight && !s.action) this.relocate();
    if (s.inspection && inCell(s)) s.inspectionT = Math.min(INSPECT.arrives, s.inspectionT + seconds);
    this.checkHazards();
    tickSweep(this, seconds);
    tickWarden(this, seconds);
    tickHappenings(this, seconds);
    tickIncidents(this);
    const hours = seconds / TIME.secondsPerHour;
    const ctx = { seed: s.seed, floor: s.floor, skim: skimOf(s), depth: depthOf(s.floor, s.size), difficulty: s.difficulty, occupants: alive(s.mate) ? 2 : 1 };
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
        if (!s.chain.broken) tickLift(s.lift, 0, s.clock, ctx, emit);
        regenStamina(s.body, step * TIME.secondsPerHour, false);
        if (s.sleeping && s.sleeping.left <= 1e-6) this.wake();
      }
      s.player.moving = false;
      return;
    }

    const wasAlive = alive(s.mate);
    const wasOpen = doorsOpen(s.clock);
    const hourBefore = s.clock.hour;
    this.passTime(hours, false);
    if (s.dead) return;
    if (doorsOpen(s.clock) !== wasOpen) this.emit(wasOpen ? 'doorsLocked' : 'doorsOpened');
    if (!inCell(s) && hourBefore < 21 && s.clock.hour >= 21) this.emit('message', 'lockSoon');
    if (s.chain.wedged === s.clock.day && s.lift.phase === 'docked') s.lift.t = 0; // it is not going anywhere
    if (!s.chain.broken) tickLift(s.lift, seconds, s.clock, ctx, emit);
    tickCellmate(this, seconds, hours);
    tickPeople(this, seconds);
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
    const air = roomOf(s).variant === 'foul' ? 0.5 : 1;
    if (!p.moving || !p.running) regenStamina(s.body, air * (s.fight ? seconds * (s.fight.you.block > 0 ? 0.2 : 0.6) : seconds), p.moving);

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
    const room = roomOf(s);
    const speed = (p.running ? RUN_SPEED : WALK_SPEED) * moveFactor(s.body) * (s.fight?.you.block > 0 ? 0.4 : 1) * (room.variant === 'flooded' ? 0.7 : 1);
    const dist = Math.min(speed * seconds, distanceLimit);
    const nx = p.x + (dx / len) * dist;
    const ny = p.y + (dy / len) * dist * 0.8;
    const before = { x: p.x, y: p.y };
    if (walkable(nx, ny, room)) {
      p.x = nx;
      p.y = ny;
    } else if (walkable(nx, p.y, room)) {
      p.x = nx;
    } else if (walkable(p.x, ny, room)) {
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

for (const [name, fn] of Object.entries({ ...HANDLE, ...FINDS, ...ELDER_HANDLE })) Game.prototype[`do_${name}`] = function () { fn(this); };
