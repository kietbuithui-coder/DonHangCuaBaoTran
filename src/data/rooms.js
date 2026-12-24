// What a floor is made of: room types, their furniture and what may be hidden in it.
export const DOORS_OPEN = { from: 13, to: 22 }; // cell doors unlock after the cage, lock for the night

export const WALL_X = [330, 640, 950, 1270];
export const FLOOR_SPOTS = [
  { x: 290, y: 640, side: 1 },
  { x: 1310, y: 640, side: -1 },
  { x: 300, y: 800, side: 1 },
  { x: 1300, y: 800, side: -1 },
];

// wall props hang on the back wall; floor props stand in the room and block the way.
// loot: [min, max] pieces drawn from a weighted table.
export const PROPS = {
  shelf: { wall: true, w: 190, h: 200, action: 'search', loot: [1, 3], table: { bread: 3, biscuit: 4, can: 2, jerky: 2, beans: 2, rice: 2, mystery: 2, bottle: 2 } },
  lockers: { wall: true, w: 180, h: 250, action: 'search', loot: [1, 2], table: { wire: 3, cloth: 4, bottle: 3, biscuit: 3, tin: 2, medicine: 1, jerky: 2, stick: 1 } },
  medcab: { wall: true, w: 130, h: 130, action: 'search', loot: [1, 2], table: { medicine: 4, cloth: 5, water: 2 } },
  toolrack: { wall: true, w: 190, h: 150, action: 'search', loot: [1, 2], table: { wire: 4, pipe: 3, stick: 3, tin: 3, cloth: 2 } },
  sink: { wall: true, w: 150, h: 130, action: 'fill', loot: [1, 3], table: { dirtyWater: 1 } },
  ladder: { wall: true, w: 120, h: 270, action: 'climbUp' },
  table: { w: 190, h: 80, action: 'search', loot: [0, 2], table: { bread: 2, porridge: 3, apple: 1, carrot: 2, potato: 3, tin: 2, bottle: 2 } },
  barrels: { w: 160, h: 130, action: 'search', loot: [1, 2], table: { water: 3, dirtyWater: 4, bottle: 3, potato: 2 } },
  crates: { w: 170, h: 120, action: 'search', loot: [1, 3], table: { can: 3, potato: 3, ration: 1, jerky: 2, biscuit: 2, egg: 1 } },
  debris: { w: 170, h: 70, action: 'search', loot: [0, 2], table: { wire: 3, tin: 3, cloth: 3, stick: 2, bottle: 3, mystery: 1 } },
  gurney: { w: 200, h: 100, action: 'nap' },
  hatch: { w: 160, h: 60, action: 'climbDown' },
  breaker: { wall: true, w: 150, h: 190, action: 'power' },
  cabinet: { wall: true, w: 130, h: 200, action: 'search', loot: [1, 2], table: { cloth: 2, stick: 2, pipe: 1, can: 2, medicine: 1 } },
  files: { wall: true, w: 180, h: 220, action: 'search', loot: [1, 2], table: { medicine: 3, ration: 3, cloth: 2, can: 2 } },
  bunk: { w: 200, h: 130, action: 'search', loot: [0, 2], table: { cloth: 4, biscuit: 2, bread: 2, tin: 1, medicine: 1 } },
  counter: { w: 200, h: 100, action: 'search', loot: [1, 3], table: { rice: 3, beans: 3, potato: 3, meat: 2, fish: 1, egg: 2, tin: 1 } },
};

export const ROOM_TYPES = {
  corridor: { wall: [], floor: ['debris'] },
  common: { wall: ['lockers'], floor: ['table', 'table', 'debris'] },
  storage: { wall: ['shelf', 'shelf'], floor: ['crates', 'barrels'] },
  washroom: { wall: ['sink', 'sink'], floor: ['barrels'] },
  medical: { wall: ['medcab'], floor: ['gurney', 'debris'] },
  workshop: { wall: ['toolrack', 'lockers'], floor: ['table', 'debris'] },
  technical: { wall: ['ladder', 'toolrack'], floor: ['hatch', 'barrels'] },
  secret: { wall: ['shelf'], floor: ['crates', 'gurney'] },
  gallery: { wall: [], floor: ['debris'] },
  generator: { wall: ['breaker'], floor: ['barrels'] },
  guardpost: { wall: ['cabinet'], floor: ['table'] },
  archive: { wall: ['files', 'files'], floor: ['crates', 'table'] },
  dormitory: { wall: ['lockers'], floor: ['bunk', 'bunk', 'debris'] },
  kitchen: { wall: ['shelf', 'sink'], floor: ['counter', 'barrels'] },
};

export const VARIANTS = ['dark', 'flooded', 'foul', 'ransacked', 'cache'];

// Where a burst can come up through the floor, well clear of the doorways.
export const HAZARD_SPOTS = [{ x: 640, y: 640 }, { x: 960, y: 700 }, { x: 800, y: 790 }];
// Where a riot leaves fires burning in the corridor. Painted by render/happenings.js.
export const RIOT_FIRES = [{ x: 300, y: 480 }, { x: 1330, y: 800 }];
export const HAZARDS = {
  steam: { period: 3.6, warn: 0.8, burst: 1.3, damage: 7 }, // on a rhythm: watch, then go
  shock: { period: 2.6, warn: 0.6, burst: 1.0, damage: 9 }, // only while the floor has power
};
