// Each depth tier owns its own distribution table: how much arrives, what it is,
// and how stale it already is after passing everyone above.
export const PRISON_DEPTH = 100; // deepest tier; smaller prisons squeeze the same tiers into fewer floors
export const PRISON_SIZES = [30, 50, 75, 100];

export const TIERS = [
  {
    id: 'upper', maxFloor: 20, count: [9, 12], freshness: [0.85, 1], emptyChance: 0,
    guaranteed: ['water', 'water'],
    table: { water: 16, meatCooked: 9, fishCooked: 7, rice: 9, soup: 9, bread: 9, apple: 9, eggCooked: 7, meat: 4, fish: 3, carrot: 5, can: 3, medicine: 2 },
  },
  {
    id: 'middle', maxFloor: 55, count: [5, 8], freshness: [0.55, 0.9], emptyChance: 0,
    guaranteed: ['water'],
    table: { water: 13, bread: 14, rice: 9, porridge: 9, beans: 10, potato: 9, soup: 6, apple: 5, carrot: 6, egg: 6, biscuit: 5, meat: 2, can: 2, medicine: 1, bottle: 2 },
  },
  {
    id: 'lower', maxFloor: 85, count: [3, 5], freshness: [0.25, 0.65], emptyChance: 0.03,
    guaranteed: [],
    table: { dirtyWater: 14, water: 5, bread: 14, porridge: 10, beans: 8, potato: 14, carrot: 6, biscuit: 5, mystery: 9, egg: 3, bottle: 6, medicine: 1 },
  },
  {
    id: 'abyss', maxFloor: PRISON_DEPTH, count: [1, 2], freshness: [0.05, 0.5], emptyChance: 0.2,
    guaranteed: [],
    table: { dirtyWater: 14, bread: 14, potato: 16, mystery: 14, porridge: 6, biscuit: 5, bottle: 8, can: 2, jerky: 2, medicine: 1 },
  },
];

// Near the bottom the food all but stops: 0 above depth 60, 1 from depth 95 down.
export const famine = (depth) => Math.max(0, Math.min(1, (depth - 60) / 35));

export const tierForFloor = (floor) => TIERS.find((t) => floor <= t.maxFloor) ?? TIERS[TIERS.length - 1];
