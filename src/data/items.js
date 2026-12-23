// Item catalogue. Every entry has a real use; art lives in render/items.js under the same id.
// hunger/thirst: restored on consume. risk: chance of food sickness. spoilHours: fresh -> spoiled.
const food = (hunger, extra = {}) => ({ kind: 'food', hunger, thirst: 0, weight: 0.4, risk: 0, spoilHours: 72, ...extra });

export const ITEMS = {
  bread: food(22, { spoilHours: 60 }),
  rice: food(28, { spoilHours: 40 }),
  porridge: food(20, { thirst: 8, weight: 0.5, spoilHours: 30 }),
  soup: food(18, { thirst: 15, weight: 0.6, spoilHours: 30 }),
  beans: food(20, { spoilHours: 48 }),
  potato: food(8, { risk: 0.3, spoilHours: 200, cooksInto: 'potatoCooked', weight: 0.3 }),
  potatoCooked: food(22, { spoilHours: 48, weight: 0.3 }),
  apple: food(10, { thirst: 8, weight: 0.2, spoilHours: 96 }),
  carrot: food(8, { thirst: 5, weight: 0.2, spoilHours: 110 }),
  meat: food(14, { risk: 0.5, spoilHours: 24, cooksInto: 'meatCooked', weight: 0.5 }),
  meatCooked: food(34, { spoilHours: 48, weight: 0.4 }),
  fish: food(12, { risk: 0.5, spoilHours: 20, cooksInto: 'fishCooked', weight: 0.5 }),
  fishCooked: food(28, { spoilHours: 36, weight: 0.4 }),
  egg: food(10, { risk: 0.2, spoilHours: 120, cooksInto: 'eggCooked', weight: 0.1 }),
  eggCooked: food(14, { spoilHours: 72, weight: 0.1 }),
  jerky: food(18, { thirst: -6, spoilHours: 600, weight: 0.2 }),
  can: food(28, { spoilHours: 2000, weight: 0.7, leaves: 'tin' }),
  biscuit: food(12, { thirst: -3, spoilHours: 600, weight: 0.2 }),
  ration: food(30, { spoilHours: 900, weight: 0.5 }),
  mystery: food(16, { risk: 0.45, spoilHours: 30 }),

  ratMeat: food(9, { risk: 0.55, spoilHours: 24, cooksInto: 'ratCooked', weight: 0.3 }),
  ratCooked: food(20, { spoilHours: 40, weight: 0.25 }),

  // Cooked from several things: worth far more than its parts.
  stew: food(48, { thirst: 18, weight: 0.7, spoilHours: 40, meal: true }),
  fishSoup: food(38, { thirst: 22, weight: 0.7, spoilHours: 30, meal: true }),
  eggBread: food(40, { weight: 0.4, spoilHours: 40, meal: true }),
  compote: food(26, { thirst: 14, weight: 0.3, spoilHours: 50 }),
  laced: food(16, { risk: 1, spoilHours: 60 }), // looks like bread; is not only bread
  tonic: { kind: 'medicine', weight: 0.15, heal: 40 },
  rope: { kind: 'tool', weight: 0.5 },
  parcel: { kind: 'tool', weight: 0.6 }, // sealed: someone else's business
  saw: { kind: 'tool', weight: 0.5 }, // for the cage chain
  wedge: { kind: 'tool', weight: 0.6 }, // holds the cage where it is

  water: { kind: 'water', hunger: 0, thirst: 34, weight: 0.8, risk: 0, leaves: 'bottle' },
  dirtyWater: { kind: 'water', hunger: 0, thirst: 28, weight: 0.8, risk: 0.45, cooksInto: 'water', leaves: 'bottle' },
  bottle: { kind: 'container', weight: 0.15 },
  medicine: { kind: 'medicine', weight: 0.1, heal: 18 },

  // Weapons wear out: durability is the number of blows they survive.
  stick: { kind: 'weapon', weight: 0.9, durability: 14, damage: 1.5, bleed: 0, limb: 0.3 },
  pipe: { kind: 'weapon', weight: 1.6, durability: 24, damage: 1.9, bleed: 0.05, limb: 0.45 },
  shiv: { kind: 'weapon', weight: 0.2, durability: 8, damage: 1.6, bleed: 0.6, limb: 0.05 },

  club: { kind: 'weapon', weight: 1.1, durability: 18, damage: 2.1, bleed: 0.25, limb: 0.35 },

  wire: { kind: 'scrap', weight: 0.05 }, // pulled from a bed frame
  pick: { kind: 'tool', weight: 0.05, durability: 4 }, // survives this many wrong pins
  masterpick: { kind: 'tool', weight: 0.05, durability: 20 }, // left behind by whoever had the cell before
  trap: { kind: 'tool', weight: 0.4 }, // set by the rat hole in a cell
  panel: { kind: 'tool', weight: 0.3 }, // a false bottom for the hiding places

  cloth: { kind: 'cloth', weight: 0.1 }, // bandage, or grip for a shiv
  tin: { kind: 'scrap', weight: 0.05 }, // sharp lid left over from a can
};

export const isFood = (id) => ITEMS[id]?.kind === 'food';
export const isConsumable = (id) => ['food', 'water', 'medicine'].includes(ITEMS[id]?.kind);
