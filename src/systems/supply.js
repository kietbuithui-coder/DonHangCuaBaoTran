// The supply cage: what it carries on a given floor/day, and its movement cycle.
import { createRng } from '../core/rng.js';
import { tierForFloor, famine } from '../data/floors.js';
import { ITEMS, isFood } from '../data/items.js';
import { TIME, DIFFICULTY } from '../data/config.js';

export const LIFT_SLOTS = 12;

export function rollCargo(seed, floor, day, difficulty = 'standard', occupants = 1, depth = floor, skim = 0) {
  const rng = createRng(seed, 'cargo', floor, day);
  const tier = tierForFloor(depth);
  const cargo = Array(LIFT_SLOTS).fill(null);
  // Day 1 is never empty: the first cage teaches the loop.
  if (day > 1 && rng.chance(tier.emptyChance)) return cargo;
  // A shared cell is sent more, though not double.
  const share = DIFFICULTY[difficulty].supply * (occupants > 1 ? 1.5 : 1);
  let count = Math.max(1, Math.min(LIFT_SLOTS, Math.round(rng.int(...tier.count) * share)));
  // Whoever holds the floor helps themselves, but leaves you something.
  if (count > 3) count = Math.max(3, count - skim);
  const ids = tier.guaranteed.slice(0, count);
  while (ids.length < count) ids.push(rng.weighted(tier.table));
  const slots = [...Array(LIFT_SLOTS).keys()];
  for (const id of ids) {
    const slot = slots.splice(rng.int(0, slots.length - 1), 1)[0];
    const [lo, hi] = tier.freshness;
    cargo[slot] = { id, fresh: ITEMS[id].spoilHours ? lo + rng() * (hi - lo) : null };
  }
  // The bottom is starved: often nothing comes, and what does has little to eat in it.
  const lack = famine(depth);
  if (lack && day > 1) {
    const cut = createRng(seed, 'famine', floor, day);
    if (cut.chance(0.7 * lack)) return cargo.fill(null);
    cargo.forEach((c, i) => c && isFood(c.id) && cut.chance(0.8 * lack) && (cargo[i] = null));
  }
  return cargo;
}

export const createLift = () => ({ phase: 'away', t: 0, cargo: [], servedDay: 0, warnedDay: 0 });

// phase: away -> arriving -> docked -> leaving -> away. Emits via `emit`.
export function tickLift(lift, seconds, clock, ctx, emit) {
  if (lift.phase === 'away') {
    if (lift.warnedDay < clock.day && clock.hour >= TIME.liftHour - TIME.liftWarningHours && clock.hour < TIME.liftHour) {
      lift.warnedDay = clock.day;
      emit('bell');
    }
    if (lift.servedDay < clock.day && clock.hour >= TIME.liftHour) {
      lift.servedDay = clock.day;
      lift.phase = 'arriving';
      lift.t = 0;
      lift.cargo = rollCargo(ctx.seed, ctx.floor, clock.day, ctx.difficulty, ctx.occupants, ctx.depth, ctx.skim);
      emit('liftArriving');
    }
    return;
  }
  lift.t += seconds;
  if (lift.phase === 'arriving' && lift.t >= TIME.liftTravelSeconds) {
    lift.phase = 'docked';
    lift.t = 0;
    emit('liftDocked');
  } else if (lift.phase === 'docked' && lift.t >= TIME.liftDockSeconds) {
    lift.phase = 'leaving';
    lift.t = 0;
    emit('liftLeaving');
  } else if (lift.phase === 'leaving' && lift.t >= TIME.liftTravelSeconds) {
    lift.phase = 'away';
    lift.t = 0;
    lift.cargo = [];
  }
}

export function hoursUntilLift(lift, clock) {
  if (lift.phase !== 'away') return 0;
  const today = lift.servedDay < clock.day ? TIME.liftHour - clock.hour : 24 - clock.hour + TIME.liftHour;
  return Math.max(0, today);
}
