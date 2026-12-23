// Tunable constants. Balance is verified by test/balance.test.js.
export const TIME = {
  secondsPerHour: 12, // real seconds per in-game hour
  dayStartHour: 7,
  runStartHour: 11,
  liftHour: 12,
  liftWarningHours: 1,
  liftDockSeconds: 36,
  liftTravelSeconds: 2.6,
};

// Per in-game hour.
export const SURVIVAL = {
  hungerDrain: 1.2,
  thirstDrain: 2.0,
  sleepDrainFactor: 0.6,
  starveDamage: 0.8,
  dehydrateDamage: 1.6,
  sickDamage: 0.9,
  regenAwake: 0.25,
  regenAsleep: 1.4,
  lowThreshold: 25,
  criticalThreshold: 8,
  exhaustedHours: 20, // awake longer than this lowers the stamina ceiling
  collapseHours: 40, // awake longer than this damages health
};

export const INVENTORY = { slots: 8, maxWeight: 6, maxStack: 4, chestSlots: 12 };
export const GROUND_LIMIT = 40; // things lying in one room

export const DIFFICULTY = {
  gentle: { drain: 0.75, supply: 1.25 },
  standard: { drain: 1, supply: 1 },
  harsh: { drain: 1.25, supply: 0.8 },
};
