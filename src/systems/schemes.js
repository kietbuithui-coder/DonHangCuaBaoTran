import { CELL_ROOM } from '../data/room.js';
// Staying alive by your wits: crafting, lockpicking, rat traps, hiding places,
// cell searches and the strange things that happen. No DOM here.
import { createRng } from '../core/rng.js';
import { ITEMS, isFood } from '../data/items.js';
import { RECIPES, CRAFT_HOURS, HIDES, TRAPS, INSPECT } from '../data/recipes.js';
import { ENCOUNTERS, THREAD } from '../data/encounters.js';
import { addItem, removeAt, canAdd } from './inventory.js';
import { depthOf, inCell, objectKey, actionsOf } from './floorgen.js';
import { alive } from './cellmate.js';
import { adjustRep } from './factions.js';

const depth = (s) => depthOf(s.floor, s.size);
const hourNow = (s) => (s.clock.day - 1) * 24 + s.clock.hour;
const find = (slots, id) => slots.findIndex((i) => i?.id === id);
export const countOf = (s, id) => s.inventory.reduce((n, i) => n + (i?.id === id ? i.qty : 0), 0);

// --- Crafting ------------------------------------------------------------------

// Spoiled food is no ingredient.
const good = (id) => (i) => i?.id === id && i.fresh !== 0;
const stock = (s, id) => s.inventory.reduce((n, i) => n + (good(id)(i) ? i.qty : 0), 0);
export const canCraft = (s, recipe) => (!recipe.stove || inCell(s)) && Object.entries(recipe.needs).every(([id, n]) => stock(s, id) >= n);

export function craft(game, gives) {
  const s = game.state;
  const recipe = RECIPES.find((r) => r.gives === gives && canCraft(s, r));
  if (!recipe || game.busy) return false;
  const before = s.inventory.map((i) => i && { ...i });
  for (const [id, n] of Object.entries(recipe.needs)) for (let k = 0; k < n; k++) removeAt(s.inventory, s.inventory.findIndex(good(id)));
  if (!addItem(s.inventory, gives)) {
    s.inventory.splice(0, s.inventory.length, ...before);
    game.emit('message', 'full');
    return false;
  }
  // The bottles come back, unless the water stayed in one.
  for (const [id, n] of Object.entries(recipe.needs)) {
    if (ITEMS[id].leaves && gives !== 'water') for (let k = 0; k < n; k++) addItem(s.inventory, ITEMS[id].leaves);
  }
  game.emit('crafted', gives);
  game.passTime(CRAFT_HOURS, false);
  return true;
}

// Two lengths a day can be worked loose from the bed frame.
export function pullWire(game) {
  const s = game.state;
  if (s.wireDay === s.clock.day) return game.emit('message', 'empty');
  if (!canAdd(s.inventory, 'wire')) return game.emit('message', 'full');
  if (!game.spend(8)) return;
  game.startAction('pry', 2.5, () => {
    const got = [];
    for (let i = 0; i < 2; i++) if (addItem(s.inventory, 'wire')) got.push('wire');
    s.wireDay = s.clock.day;
    game.emit('found', got);
  });
}

// --- Lockpicking ---------------------------------------------------------------

export const pinCount = (s) => (depth(s) > 80 ? 5 : depth(s) > 65 ? 4 : 3);

// The order the pins bind in. The cell bolt settles differently every day.
export function pinOrder(s, target) {
  const rng = createRng(s.seed, 'pins', s.floor, target, inCell(s) ? s.clock.day : 0);
  const left = [...Array(pinCount(s)).keys()];
  return Array.from({ length: left.length }, () => left.splice(rng.int(0, left.length - 1), 1)[0]);
}

const pickAt = (s) => (find(s.inventory, 'masterpick') >= 0 ? find(s.inventory, 'masterpick') : find(s.inventory, 'pick'));

export function lockState(s, target) {
  const key = objectKey(s, target);
  const day = inCell(s) ? s.clock.day : 0;
  const saved = s.pins[key]?.day === day ? s.pins[key].set : [];
  const pick = s.inventory[pickAt(s)];
  return { pins: pinCount(s), set: saved, pick: pick?.dur ?? 0, picks: countOf(s, 'pick') + countOf(s, 'masterpick') };
}

export function startPick(game, target) {
  const s = game.state;
  if (pickAt(s) < 0) return game.emit('message', 'needPick');
  // The bolt is still on the timer: picking only helps once the schedule has let it go.
  if (inCell(s) && !(s.clock.hour >= 13 && s.clock.hour < 22)) return game.emit('message', 'locked');
  game.emit('lockOpen', target);
}

export function pushPin(game, target, pin) {
  const s = game.state;
  const at = pickAt(s);
  if (game.busy || at < 0 || !actionsOf(s, target).includes('picklock')) return null;
  if (inCell(s) && !(s.clock.hour >= 13 && s.clock.hour < 22)) return null;
  const { set, pins } = lockState(s, target);
  if (!(pin >= 0 && pin < pins) || set.includes(pin)) return null;
  const key = objectKey(s, target);
  const day = inCell(s) ? s.clock.day : 0;
  if (pinOrder(s, target)[set.length] === pin) {
    const next = [...set, pin];
    if (next.length < pins) {
      s.pins[key] = { day, set: next };
      game.emit('pin');
      return 'set';
    }
    delete s.pins[key];
    if (inCell(s)) s.picked[s.floor] = s.clock.day;
    else s.opened[key] = true;
    game.emit('unlocked');
    return 'open';
  }
  s.pins[key] = { day, set: [] };
  s.suspicion = Math.min(1, s.suspicion + 0.04);
  const pick = s.inventory[at];
  if (--pick.dur <= 0) {
    s.inventory[at] = null;
    game.emit('broke', pick.id);
    return 'broke';
  }
  game.emit('slip');
  return 'slip';
}

// --- Rat traps -----------------------------------------------------------------

export const trapsHere = (s) => s.traps[s.floor] ?? [];
export const trapReady = (s, t) => hourNow(s) - t.at >= TRAPS.hours;

export function setTrap(game) {
  const s = game.state;
  const list = (s.traps[s.floor] ??= []);
  if (list.length >= TRAPS.max) return game.emit('message', 'trapsFull');
  const at = find(s.inventory, 'trap');
  if (at < 0) return game.emit('message', 'needTrap');
  removeAt(s.inventory, at);
  list.push({ at: hourNow(s) });
  game.emit('message', 'trapSet');
}

// Sprung traps are emptied and armed again where they stand.
export function checkTrap(game) {
  const s = game.state;
  const ready = trapsHere(s).filter((t) => trapReady(s, t));
  if (!ready.length) return game.emit('message', trapsHere(s).length ? 'trapWait' : 'needTrap');
  game.startAction('search', 1.5, () => {
    const got = [];
    for (const t of ready) {
      const caught = createRng(s.seed, 'trap', s.floor, t.at, trapsHere(s).indexOf(t))() < TRAPS.chance;
      if (caught && !addItem(s.inventory, 'ratMeat')) return game.emit('message', 'full');
      if (caught) {
        got.push('ratMeat');
        t.used = (t.used ?? 0) + 1;
      }
      t.at = hourNow(s);
    }
    const list = trapsHere(s);
    for (let i = list.length - 1; i >= 0; i--) {
      if ((list[i].used ?? 0) < TRAPS.catches) continue;
      list.splice(i, 1);
      game.emit('message', 'trapBroke');
    }
    if (got.length) game.emit('found', got);
    else game.emit('message', 'trapEmpty');
  });
}

// --- Hiding places -------------------------------------------------------------

export function hidesHere(s) {
  return (s.hides[s.floor] ??= { panel: false, spots: Object.fromEntries(Object.entries(HIDES).map(([id, h]) => [id, Array(h.slots).fill(null)])) });
}

export const findChance = (s, spot) => Math.min(0.95, HIDES[spot].find * (s.hides[s.floor]?.panel ? 0.5 : 1) * (1 + s.suspicion));

const nearHideout = (s) => inCell(s) && Math.hypot(s.player.x - 725, s.player.y - 745) < 90;

// from: ['bag', slot] hides one of that item in `spot`; [spot, slot] takes it back.
export function moveHidden(game, [where, index], spot) {
  const s = game.state;
  if (game.busy || !nearHideout(s)) return false;
  const hides = hidesHere(s);
  if (where === 'bag') {
    const item = s.inventory[index];
    if (!item) return false;
    if (item.id === 'panel') {
      if (hides.panel) return false;
      removeAt(s.inventory, index);
      hides.panel = true;
      game.emit('moved');
      return true;
    }
    const slots = hides.spots[spot];
    const free = slots?.findIndex((x) => !x) ?? -1;
    if (free < 0) return false;
    slots[free] = { ...removeAt(s.inventory, index), qty: 1 };
  } else {
    const item = hides.spots[where]?.[index];
    if (!item || !addItem(s.inventory, item.id, item.fresh, item.dur)) return false;
    hides.spots[where][index] = null;
  }
  game.emit('moved');
  return true;
}

// --- Searches ------------------------------------------------------------------

export const inspectEvery = (s) => (depth(s) > 80 ? 2 : depth(s) > 40 ? 3 : 4);
export const inspectionDay = (s, day = s.clock.day) => day >= INSPECT.first && (day - INSPECT.first) % inspectEvery(s) === 0;
export function nextInspection(s) {
  let day = s.clock.day;
  while (!inspectionDay(s, day) || day <= s.inspected) day++;
  return day;
}

export const contraband = (id) => ['weapon', 'tool'].includes(ITEMS[id].kind) || id === 'wire';

// He wants more every time you have bought him off.
export const bribePrice = (s) => 1 + Math.min(2, s.inspector.bribes);
export const foodCarried = (s) => s.inventory.reduce((n, i) => n + (i && isFood(i.id) ? i.qty : 0), 0);

// From the door to the middle of the cell while the lock is still ringing in your ears.
export function inspectorAt(s) {
  if (s.sweep) return sweeperAt(s.sweep);
  const k = Math.min(1, s.inspectionT / (INSPECT.arrives * 0.75));
  return { x: 1300 - 300 * k, y: 480 + 150 * k, moving: k < 1 };
}

// Having heard you out he goes over the room, and finds things only when he gets to them.
const SWEEP = ['chest', 'hideout', 'basin', 'bed', 'door'];
const SPOT_AT = { hideout: 'brick', basin: 'pipe', bed: 'mattress' };
const LEG = 1.6; // seconds from one place to the next
const ARRIVE = 0.65; // the share of a leg spent walking
function sweeperAt({ t }) {
  const stops = [{ x: 1000, y: 630 }, ...SWEEP.map((id) => CELL_ROOM.objects[id].stand)];
  const i = Math.min(SWEEP.length - 1, Math.floor(t / LEG));
  const k = Math.min(1, (t / LEG - i) / ARRIVE);
  const [a, b] = [stops[i], stops[i + 1]];
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, moving: k < 1 };
}

// Food left on the floor is the first thing he sees, and he is not above eating it.
function searchFloor(game, taken) {
  const s = game.state;
  const key = `${s.floor}:cell`;
  const lying = s.ground[key];
  if (!lying) return false;
  if (lying.some((g) => g.id === 'laced')) {
    const at = lying.findIndex((g) => g.id === 'laced');
    if (--lying[at].qty <= 0) lying.splice(at, 1);
    return true;
  }
  confiscate(lying, taken, s.sweep);
  s.ground[key] = lying.filter(Boolean);
  return false;
}

function searchStop(game, stop) {
  const s = game.state;
  const { thorough } = s.sweep;
  const rng = createRng(s.seed, 'sweep', s.floor, s.clock.day, stop);
  const taken = [];
  if (SWEEP[stop] === 'chest') {
    if (searchFloor(game, taken)) return poisonInspector(game);
    confiscate(s.chest, taken, s.sweep);
    // Traps sit down in the rat hole; only now and then is one noticed.
    const traps = s.traps[s.floor] ?? [];
    for (let i = traps.length - 1; i >= 0; i--) {
      if (rng() >= TRAPS.found * thorough) continue;
      traps.splice(i, 1);
      taken.push('trap');
    }
  }
  const spot = SPOT_AT[SWEEP[stop]];
  const slots = spot && s.hides[s.floor]?.spots[spot];
  if (slots?.some(Boolean) && rng() < findChance(s, spot) * thorough) confiscate(slots, taken, { food: 0 });
  if (taken.length) game.emit('seized', taken);
}

function poisonInspector(game) {
  const s = game.state;
  s.sweep = null;
  s.inspected = s.clock.day + INSPECT.sickDays;
  s.suspicion = Math.min(1, s.suspicion + 0.2);
  game.emit('message', 'inspectorSick');
}

export function tickSweep(game, seconds) {
  const { sweep } = game.state;
  if (!sweep) return;
  const reached = () => Math.min(SWEEP.length, Math.floor(sweep.t / LEG + 1 - ARRIVE));
  const before = reached();
  sweep.t += seconds;
  for (let stop = before; stop < reached() && game.state.sweep; stop++) {
    if (stop < SWEEP.length - 1) game.emit('rummage');
    searchStop(game, stop);
  }
  if (sweep.t >= SWEEP.length * LEG) game.state.sweep = null;
}

export function inspectionChoices(s) {
  const meal = s.inventory.some((i) => i && ITEMS[i.id].meal && i.fresh !== 0);
  const laced = s.inventory.some((i) => i?.id === 'laced');
  return ['comply', foodCarried(s) >= bribePrice(s) && 'bribe', meal && 'meal', laced && 'poison', 'pocket', alive(s.mate) && 'blame', 'resist'].filter(Boolean);
}

// Takes forbidden things, and any food beyond what a prisoner is allowed to sit on.
function confiscate(slots, taken, allowance) {
  slots.forEach((it, i) => {
    if (!it) return;
    let n = contraband(it.id) ? it.qty : 0;
    if (isFood(it.id)) {
      const keep = Math.min(it.qty, allowance.food);
      allowance.food -= keep;
      n = it.qty - keep;
    }
    for (let k = 0; k < n; k++) taken.push(it.id);
    it.qty -= n;
    if (!it.qty) slots[i] = null;
  });
}

export function resolveInspection(game, choice) {
  const s = game.state;
  if (!s.inspection || !inspectionChoices(s).includes(choice)) return null;
  const rng = createRng(s.seed, 'search', s.floor, s.clock.day, choice);
  const taken = [];
  let outcome = 'searched';
  let searchBag = true;
  let searchCell = true;
  let harm = 0;
  let thorough = 1;
  let skip = 0;
  if (choice === 'bribe') {
    for (let n = bribePrice(s); n > 0; n--) removeAt(s.inventory, s.inventory.findIndex((i) => i && isFood(i.id)));
    s.inspector.bribes += 1;
    if (rng() < (depth(s) > 60 ? 0.6 : 0.8)) {
      outcome = 'bought';
      searchBag = searchCell = false;
    } else thorough = 1.6;
  } else if (choice === 'meal') {
    // A hot meal buys this visit and the next.
    removeAt(s.inventory, s.inventory.findIndex((i) => i && ITEMS[i.id].meal && i.fresh !== 0));
    outcome = 'fed';
    searchBag = searchCell = false;
    s.suspicion = Math.max(0, s.suspicion - 0.3);
    skip = inspectEvery(s);
  } else if (choice === 'poison') {
    removeAt(s.inventory, s.inventory.findIndex((i) => i?.id === 'laced'));
    if (rng() < 0.75) {
      outcome = 'poisoned';
      searchBag = searchCell = false;
      s.suspicion = Math.min(1, s.suspicion + 0.2);
      skip = INSPECT.sickDays;
    } else {
      outcome = 'sniffed';
      harm = 30;
      thorough = 2;
    }
  } else if (choice === 'pocket') {
    if (rng() < 0.6 - s.suspicion * 0.3) {
      outcome = 'slipped';
      searchBag = false;
    } else {
      outcome = 'caught';
      harm = 18;
      thorough = 1.6;
    }
  } else if (choice === 'blame') {
    outcome = 'blamed';
    searchBag = searchCell = false;
    s.mate.trust = Math.max(0, s.mate.trust - 35);
    s.mate.body.health = Math.max(5, s.mate.body.health - 20);
  } else if (choice === 'resist') {
    if (rng() < 0.3) {
      outcome = 'droveOff';
      searchBag = searchCell = false;
      s.suspicion = Math.min(1, s.suspicion + 0.4);
    } else {
      outcome = 'beaten';
      harm = 30;
      thorough = 2;
    }
  }
  // He remembers who stood in his way.
  thorough *= 1 + 0.2 * Math.min(3, s.inspector.defied);
  if (choice === 'resist') s.inspector.defied += 1;
  const allowance = { food: INSPECT.foodLimit };
  if (searchBag) confiscate(s.inventory, taken, allowance);
  if (harm) {
    s.body.health = Math.max(1, s.body.health - harm);
    game.emit('slam');
  }
  s.inspection = false;
  s.inspectionT = 0;
  // The bag is searched on the spot; the room as he walks it.
  if (searchCell) s.sweep = { t: 0, thorough, food: allowance.food };
  s.inspected = s.clock.day + skip;
  return { outcome, taken };
}

// --- Strange things ------------------------------------------------------------

export function encounterChoices(s) {
  if (!s.encounter) return [];
  return Object.entries(ENCOUNTERS[s.encounter]).filter(([, c]) => !c.mate || alive(s.mate)).map(([id, c]) => {
    const open = c.cost === 'food' ? s.inventory.some((i) => i && isFood(i.id))
      : typeof c.cost === 'string' ? find(s.inventory, c.cost) >= 0
      : !c.cost || s.body.stamina >= c.cost;
    return { id, cost: c.cost, open };
  });
}

export function resolveEncounter(game, choice) {
  const s = game.state;
  if (!encounterChoices(s).some((c) => c.id === choice && c.open)) return null;
  const { cost, outcomes } = ENCOUNTERS[s.encounter][choice];
  if (cost === 'food') removeAt(s.inventory, s.inventory.findIndex((i) => i && isFood(i.id)));
  else if (typeof cost === 'string') removeAt(s.inventory, find(s.inventory, cost));
  else if (cost) s.body.stamina -= cost;
  let at = createRng(s.seed, 'encounter', s.floor, s.clock.day, choice)() * outcomes.reduce((n, o) => n + o[0], 0);
  const [, key, fx] = outcomes.find((o) => (at -= o[0]) < 0) ?? outcomes.at(-1);
  const got = [];
  for (const id of fx.give ?? []) {
    if (addItem(s.inventory, id)) got.push(id);
    else dropAtFeet(s, id);
  }
  if (fx.health) s.body.health = Math.max(1, s.body.health + fx.health);
  if (fx.sick) s.body.sick = Math.min(36, s.body.sick + fx.sick);
  if (fx.bleed) s.body.injuries.bleed = Math.max(s.body.injuries.bleed, fx.bleed);
  if (fx.suspicion) s.suspicion = Math.max(0, Math.min(1, s.suspicion + fx.suspicion));
  if (fx.rep) adjustRep(s, ...fx.rep);
  if (fx.trust) s.mate.trust = Math.max(0, Math.min(100, s.mate.trust + fx.trust));
  if (fx.thread) {
    s.thread += 1;
    s.threadDay = s.clock.day;
  }
  if (fx.pins) {
    for (const target of ['door']) s.pins[`${s.floor}:${s.room}:${target}`] = { day: s.clock.day, set: [pinOrder(s, target)[0]] };
  }
  s.encounter = null;
  return { key, got, tip: fx.tip ? nextInspection(s) : null };
}

function dropAtFeet(s, id) {
  (s.ground[`${s.floor}:${s.room}`] ??= []).push({ id, qty: 1, fresh: ITEMS[id].spoilHours ? 1 : null, x: s.player.x, y: s.player.y });
}

// Called as time passes: knocks on the door, and whatever else turns up.
export function tickSchemes(game) {
  const s = game.state;
  if (!inCell(s) || s.fight || s.dead || s.inspection || s.encounter) return;
  const { day, hour } = s.clock;
  if (inspectionDay(s) && s.inspected < day && hour >= INSPECT.hour && hour < 22) {
    s.inspection = true;
    s.inspectionT = 0;
    if (s.sleeping) game.wake();
    game.cancelPath();
    return game.emit('inspection');
  }
  if (day < 2 || s.encounterDay >= day || s.sleeping) return;
  const rng = createRng(s.seed, 'strange', s.floor, day);
  if (hour < 8 + rng() * 12) return;
  s.encounterDay = day;
  if (!rng.chance(0.55)) return;
  // What the last prisoner left behind comes a piece at a time.
  const next = THREAD[s.thread];
  const loose = Object.keys(ENCOUNTERS).filter((id) => !THREAD.includes(id) && (alive(s.mate) || !Object.values(ENCOUNTERS[id]).every((c) => c.mate)));
  s.encounter = next && day - s.threadDay >= 2 && rng.chance(0.4) ? next : rng.pick(loose);
  game.cancelPath();
  game.emit('encounter');
}
