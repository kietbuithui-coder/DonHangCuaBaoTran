// What goes through your head. Never an instruction, never often. No DOM here.
import { ITEMS } from '../data/items.js';
import { inCell, cellJammed, doorsOpen, isAllowed } from './floorgen.js';
import { contraband, inspectionDay } from './schemes.js';
import { watched, escorted, smoking } from './warden.js';

export const GAP_SECONDS = 70; // quiet between one thought and the next
export const REPEAT_SECONDS = 600; // before the same one comes back
const FIRST_AFTER = 4;

// In order of how loudly each one presses.
const THOUGHTS = [
  ['missing', (s) => !inCell(s) && !isAllowed(s, s.room) && !escorted(s)],
  ['bleed', (s) => s.body.injuries.bleed > 0],
  ['sick', (s) => s.body.sick > 0],
  ['thirst', (s) => s.body.thirst < 30],
  ['hunger', (s) => s.body.hunger < 30],
  ['tired', (s) => s.body.awake > 26],
  ['search', (s) => inCell(s) && inspectionDay(s, s.clock.day + 1) && s.inventory.some((i) => i && contraband(i.id))],
  ['jammed', (s) => inCell(s) && doorsOpen(s.clock) && cellJammed(s)],
  ['smoke', (s) => escorted(s) && smoking(s)],
  ['guard', (s) => watched(s)],
  ['rats', (s) => inCell(s) && s.body.hunger < 55 && s.clock.day > 2],
  ['wake', (s) => inCell(s) && s.clock.day === 1],
  ['paper', (s) => inCell(s) && !s.rulesRead],
  ['rotting', (s) => s.inventory.some((i) => i && ITEMS[i.id].spoilHours && i.fresh !== null && i.fresh < 0.25 && i.fresh > 0)],
  ['night', (s) => inCell(s) && (s.clock.hour >= 22 || s.clock.hour < 5)],
];
export const THOUGHT_KEYS = THOUGHTS.map(([key]) => key);

// `memory` is { last, seen } and lives outside the save: thoughts are not progress.
export function nextThought(s, memory, now) {
  if (s.dead || s.ended || s.sleeping || s.fight || s.action) return null;
  memory.born ??= now;
  if (now - memory.born < FIRST_AFTER || (memory.last !== undefined && now - memory.last < GAP_SECONDS)) return null;
  memory.seen ??= {};
  const found = THOUGHTS.find(([key, when]) => now - (memory.seen[key] ?? -Infinity) >= REPEAT_SECONDS && when(s));
  if (!found) return null;
  memory.last = now;
  memory.seen[found[0]] = now;
  return found[0];
}
