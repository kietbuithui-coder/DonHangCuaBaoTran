import { SURVIVAL as S } from '../data/config.js';

const clamp = (v) => Math.max(0, Math.min(100, v));

export const createBody = () => ({ health: 90, hunger: 58, thirst: 55, stamina: 100, sick: 0, awake: 0, lastHarm: null });

// How weakened the body is, 0 (fine) .. 1 (collapsing). Drives speed, action time and posture.
export function weakness(b) {
  const need = Math.min(b.hunger, b.thirst);
  const starving = need >= 40 ? 0 : (40 - need) / 40;
  const hurt = b.health >= 50 ? 0 : (50 - b.health) / 50;
  return Math.min(1, starving * 0.8 + hurt * 0.5 + (b.sick > 0 ? 0.25 : 0));
}

export const moveFactor = (b) => 1 - weakness(b) * 0.45;
export const actionFactor = (b) => 1 + weakness(b) * 0.9;

export function staminaCap(b) {
  const need = Math.min(b.hunger, b.thirst);
  let cap = need >= 40 ? 100 : 35 + need * 1.625;
  if (b.awake > S.exhaustedHours) cap -= (b.awake - S.exhaustedHours) * 2.5;
  if (b.sick > 0) cap -= 20;
  return Math.max(20, cap);
}

// Advance the body by `hours` of game time.
export function tickBody(b, hours, { asleep = false, drain = 1 } = {}) {
  const rate = drain * (asleep ? S.sleepDrainFactor : 1);
  b.hunger = clamp(b.hunger - S.hungerDrain * rate * hours);
  b.thirst = clamp(b.thirst - S.thirstDrain * rate * (b.sick > 0 ? 1.3 : 1) * hours);
  b.awake = asleep ? Math.max(0, b.awake - hours * 3) : b.awake + hours;

  const harms = [];
  if (b.thirst <= 0) harms.push(['thirst', S.dehydrateDamage]);
  if (b.hunger <= 0) harms.push(['starve', S.starveDamage]);
  if (b.sick > 0) {
    harms.push(['sick', S.sickDamage]);
    b.sick = Math.max(0, b.sick - hours * (asleep ? 1.5 : 1));
  }
  if (b.awake > S.collapseHours) harms.push(['exhaust', 0.6]);

  if (harms.length) {
    b.health = clamp(b.health - harms.reduce((sum, [, d]) => sum + d, 0) * hours);
    b.lastHarm = harms[0][0];
  } else if (b.hunger > 35 && b.thirst > 35) {
    b.health = clamp(b.health + (asleep ? S.regenAsleep : S.regenAwake) * hours);
  }
  b.stamina = Math.min(b.stamina, staminaCap(b));
}

export function regenStamina(b, seconds, moving) {
  const need = Math.min(b.hunger, b.thirst);
  const rate = (need < S.lowThreshold ? 4 : 11) * (moving ? 0.5 : 1);
  b.stamina = Math.min(staminaCap(b), b.stamina + rate * seconds);
}
