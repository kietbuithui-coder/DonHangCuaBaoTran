// Tuning for fights. Times are real seconds, damage is health points.
export const MOVES = {
  light: { windup: 0.26, recover: 0.28, damage: 6, stamina: 9, reach: 112 },
  heavy: { windup: 0.7, recover: 0.5, damage: 14, stamina: 27, reach: 122 },
  shove: { windup: 0.22, recover: 0.4, damage: 2, stamina: 16, reach: 112, push: 130 },
};

export const DODGE = { time: 0.34, cooldown: 1.3, stamina: 18, distance: 135 };
export const PERFECT_BLOCK = 0.28; // blocking this shortly before a hit opens a counter
export const COUNTER_WINDOW = 1.1;
export const ESCAPE = { distance: 420, seconds: 2.6 }; // stay this far away and the fight ends

export const FISTS = { damage: 1, bleed: 0, limb: 0.12 };
