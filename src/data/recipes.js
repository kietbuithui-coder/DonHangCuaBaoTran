// What can be made from what. `needs` is consumed; `gives` lands in the bag.
export const RECIPES = [
  { gives: 'pick', needs: { wire: 2 } },
  { gives: 'trap', needs: { wire: 2 } },
  { gives: 'shiv', needs: { tin: 1, cloth: 1 } },
  { gives: 'club', needs: { stick: 1, tin: 1, cloth: 1 } },
  { gives: 'panel', needs: { tin: 2, cloth: 1 } },
];
export const CRAFT_HOURS = 0.3;

// Hiding places in a cell: how much fits and how likely a searcher is to look there.
export const HIDES = {
  brick: { slots: 1, find: 0.1 },
  pipe: { slots: 2, find: 0.25 },
  mattress: { slots: 3, find: 0.45 },
};
export const TRAPS = { max: 3, hours: 8, chance: 0.35, found: 0.25, catches: 3 }; // a trap falls apart after this many rats
export const INSPECT = { hour: 10, first: 3, foodLimit: 4, arrives: 8 }; // seconds between the key turning and the search
// Endless runs: every `days` you wake on another floor, and on the whole further down.
export const ENDLESS = { days: 7 };
