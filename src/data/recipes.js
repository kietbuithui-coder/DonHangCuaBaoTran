// What can be made from what. `needs` is consumed; `gives` lands in the bag.
export const RECIPES = [
  { gives: 'pick', needs: { wire: 2 } },
  { gives: 'trap', needs: { wire: 2 } },
  { gives: 'shiv', needs: { tin: 1, cloth: 1 } },
  { gives: 'club', needs: { stick: 1, tin: 1, cloth: 1 } },
  { gives: 'panel', needs: { tin: 2, cloth: 1 } },
  { gives: 'water', needs: { dirtyWater: 1, cloth: 1 } }, // strained through rag
  { gives: 'stew', needs: { potato: 1, meat: 1, water: 1 }, stove: true },
  { gives: 'stew', needs: { ratMeat: 1, carrot: 1, water: 1 }, stove: true },
  { gives: 'fishSoup', needs: { fish: 1, carrot: 1, water: 1 }, stove: true },
  { gives: 'eggBread', needs: { egg: 1, bread: 1 }, stove: true },
  { gives: 'porridge', needs: { rice: 1, water: 1 }, stove: true },
  { gives: 'compote', needs: { apple: 1, biscuit: 1 }, stove: true },
  { gives: 'tonic', needs: { medicine: 1, water: 1 }, stove: true },
  { gives: 'laced', needs: { bread: 1, mystery: 1 } },
  { gives: 'rope', needs: { cloth: 3 } },
  { gives: 'saw', needs: { tin: 2, wire: 1 } },
  { gives: 'wedge', needs: { tin: 1, wire: 2 } },
];
export const CRAFT_HOURS = 0.3;

// Hiding places in a cell: how much fits and how likely a searcher is to look there.
export const HIDES = {
  brick: { slots: 1, find: 0.1 },
  pipe: { slots: 2, find: 0.25 },
  mattress: { slots: 3, find: 0.45 },
};
export const TRAPS = { max: 3, hours: 8, chance: 0.35, found: 0.25, catches: 3 }; // a trap falls apart after this many rats
export const INSPECT = { hour: 10, first: 3, foodLimit: 4, arrives: 8, sickDays: 6 }; // seconds between the key turning and the search
// Endless runs: every `days` you wake on another floor, and on the whole further down.
export const ENDLESS = { days: 7 };
