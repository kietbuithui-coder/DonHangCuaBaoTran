import { SURVIVAL as S } from '../data/config.js';

const clamp = (v) => Math.max(0, Math.min(100, v));

// Injuries are game hours left to heal (bleed: hours it keeps bleeding).
export const noInjuries = () => ({ bleed: 0, arm: 0, leg: 0, head: 0 });

export const createBody = () => ({ health: 90, hunger: 58, thirst: 55, stamina: 100, sick: 0, awake: 0, lastHarm: null, injuries: noInjuries() });

// How weakened the body is, 0 (fine) .. 1 (collapsing). Drives speed, action time and posture.
export function weakness(b) {
  const need = Math.min(b.hunger, b.thirst);
  const starving = need >= 40 ? 0 : (40 - need) / 40;
  const hurt = b.health >= 50 ? 0 : (50 - b.health) / 50;
  const wounded = (b.injuries.leg > 0 ? 0.2 : 0) + (b.injuries.head > 0 ? 0.15 : 0);
  return Math.min(1, starving * 0.8 + hurt * 0.5 + (b.sick > 0 ? 0.25 : 0) + wounded);
}

export const moveFactor = (b) => (1 - weakness(b) * 0.45) * (b.injuries.leg > 0 ? 0.75 : 1);
export const actionFactor = (b) => 1 + weakness(b) * 0.9 + (b.injuries.arm > 0 ? 0.25 : 0);

export function staminaCap(b) {
  const need = Math.min(b.hunger, b.thirst);
  let cap = need >= 40 ? 100 : 35 + need * 1.625;
  if (b.awake > S.exhaustedHours) cap -= (b.awake - S.exhaustedHours) * 2.5;
  if (b.sick > 0) cap -= 20;
  if (b.injuries.head > 0) cap -= 25;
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
  const inj = b.injuries;
  if (inj.bleed > 0) {
    harms.push(['bleed', 2]);
    // An open wound left long enough turns bad.
    if (inj.bleed > 0 && inj.bleed - hours <= 0 && b.sick === 0) b.sick = 12;
  }
  const heal = hours * (asleep ? 1.6 : 1);
  for (const k of Object.keys(inj)) inj[k] = Math.max(0, inj[k] - (k === 'bleed' ? hours : heal));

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
