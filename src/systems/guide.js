// The single most useful thing to do right now, as a key into the strings. No DOM here.
import { ITEMS, isFood } from '../data/items.js';
import { inCell, cellJammed, doorsOpen } from './floorgen.js';
import { countOf, contraband, trapsHere, trapReady, inspectionDay } from './schemes.js';

export function nextGoal(s) {
  if (s.dead || s.ended || s.sleeping || s.action) return null;
  if (s.fight) return 'fight';
  const has = (id) => countOf(s, id) > 0;
  const bag = (test) => s.inventory.some((i) => i && test(i));
  const hidden = bag((i) => contraband(i.id));
  const here = inCell(s);
  if (s.inspection && here) return hidden ? 'hideNow' : null;
  if (s.body.injuries.bleed > 0 && has('cloth')) return 'bandage';
  if (s.body.sick > 0 && has('medicine')) return 'medicine';
  if (s.body.thirst < 40) {
    if (has('water')) return 'drink';
    if (has('dirtyWater')) return 'boil';
    if (has('bottle')) return here ? 'fill' : 'findWater';
    return 'findWater';
  }
  if (s.body.hunger < 40) {
    if (bag((i) => isFood(i.id) && !ITEMS[i.id].cooksInto && i.fresh !== 0)) return 'eat';
    if (bag((i) => isFood(i.id) && ITEMS[i.id].cooksInto && i.fresh !== 0)) return 'cook';
  }
  if (here && s.lift.phase === 'docked' && s.lift.cargo.some(Boolean)) return 'cage';
  if (here && trapsHere(s).some((t) => trapReady(s, t))) return 'checkTrap';
  if (s.body.hunger < 40) {
    if (has('trap')) return 'setTrap';
    if (!trapsHere(s).length) return countOf(s, 'wire') >= 2 ? 'makeTrap' : 'wire';
  }
  if (here && hidden && inspectionDay(s, s.clock.day + 1)) return 'hideSoon';
  if (here && doorsOpen(s.clock) && cellJammed(s)) {
    if (has('pick') || has('masterpick')) return 'pickDoor';
    return countOf(s, 'wire') >= 2 ? 'makePick' : 'wire';
  }
  if (here && s.clock.day === 1) {
    if (s.stashes.locker.length || s.stashes.crate.length) return 'search';
    if (doorsOpen(s.clock)) return 'goOut';
    return s.clock.hour < 12 ? 'waitCage' : null;
  }
  if (s.clock.hour >= 22 || s.clock.hour < 5) return here ? 'sleep' : null;
  return here && doorsOpen(s.clock) ? 'goOut' : null;
}
