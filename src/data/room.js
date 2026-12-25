// Geometry of the first cell, in world units. Shared by logic (collision, reach) and rendering.
export const WORLD = { w: 1600, h: 940 };
export const FLOOR = { backY: 430, frontY: 900, backLeft: 200, backRight: 1400, frontLeft: 40, frontRight: 1560 };
export const WALK = { minY: 462, maxY: 862, pad: 36 };
export const SPAWN = { x: 800, y: 660 };

export const BEDROLL = { x: 1140, y: 805 };

export const OBSTACLES = [
  { x1: 170, y1: 505, x2: 350, y2: 705 }, // cot
  { x1: 1300, y1: 560, x2: 1480, y2: 655 }, // stove table
  { x1: 290, y1: 765, x2: 440, y2: 838 }, // crate
  { x1: 452, y1: 618, x2: 588, y2: 668 }, // storage chest
];

// stand: where the character stands to use it. hit: clickable rectangle on screen.
export const OBJECTS = {
  // Only there while it is happening (see systems/happenings.js). First, so they are picked over what is behind.
  hand: { when: 'hand', stand: { x: 1300, y: 470 }, face: 'up', hit: { x: 1262, y: 200, w: 80, h: 70 }, actions: ['offer'] },
  parcel: { when: 'parcel', stand: { x: 1222, y: 484 }, face: 'right', hit: { x: 1240, y: 436, w: 90, h: 46 }, actions: ['openParcel'] },
  bag: { when: 'bag', stand: { x: 1040, y: 470 }, face: 'up', hit: { x: 1008, y: 232, w: 56, h: 110 }, actions: ['swap'] },
  rats: { when: 'rats', stand: { x: 770, y: 590 }, face: 'down', hit: { x: 660, y: 540, w: 220, h: 70 }, actions: ['catch'] },
  leak: { when: 'leak', stand: { x: 885, y: 560 }, face: 'right', hit: { x: 905, y: 520, w: 100, h: 70 }, actions: ['collect'] },
  brick: { when: 'brick', stand: { x: 1200, y: 470 }, face: 'up', hit: { x: 1186, y: 318, w: 46, h: 52 }, actions: ['takeBrick'] },
  smoke: { when: 'smoke', stand: { x: 800, y: 800 }, face: 'left', hit: { x: 708, y: 778, w: 68, h: 60 }, actions: ['plug'] },
  string: { when: 'string', stand: { x: 245, y: 480 }, face: 'left', hit: { x: 168, y: 250, w: 72, h: 140 }, actions: ['tie'] },
  knock: { when: 'knock', stand: { x: 1385, y: 520 }, face: 'right', hit: { x: 1405, y: 340, w: 70, h: 100 }, actions: ['knockBack'] },
  light: { when: 'light', stand: { x: 940, y: 735 }, face: 'down', hit: { x: 860, y: 700, w: 160, h: 74 }, actions: ['bask'] },
  bed: { stand: { x: 378, y: 610 }, face: 'left', hit: { x: 150, y: 470, w: 200, h: 235 }, actions: ['nap', 'sleep', 'tear', 'pull'] },
  locker: { stand: { x: 300, y: 470 }, face: 'up', hit: { x: 250, y: 175, w: 105, h: 265 }, actions: ['search'] },
  rules: { stand: { x: 470, y: 470 }, face: 'up', hit: { x: 385, y: 180, w: 170, h: 170 }, actions: ['read'] },
  basin: { stand: { x: 1120, y: 470 }, face: 'up', hit: { x: 1065, y: 160, w: 115, h: 290 }, actions: ['fill'] },
  chain: { stand: { x: 590, y: 470 }, face: 'up', hit: { x: 572, y: 180, w: 48, h: 260 }, actions: ['examine'] },
  door: { stand: { x: 1300, y: 470 }, face: 'up', hit: { x: 1232, y: 165, w: 135, h: 265 }, actions: ['leave'] },
  stove: { stand: { x: 1265, y: 615 }, face: 'right', hit: { x: 1300, y: 510, w: 180, h: 145 }, actions: ['cook'] },
  bedroll: { stand: { x: 1000, y: 812 }, face: 'right', hit: { x: 1050, y: 775, w: 185, h: 70 }, actions: ['rifle'] },
  crate: { stand: { x: 480, y: 805 }, face: 'left', hit: { x: 290, y: 715, w: 150, h: 125 }, actions: ['search'] },
  chest: { stand: { x: 625, y: 655 }, face: 'left', hit: { x: 452, y: 576, w: 136, h: 92 }, actions: ['stash'] },
  hideout: { stand: { x: 725, y: 745 }, face: 'left', hit: { x: 590, y: 715, w: 105, h: 55 }, actions: ['hide'] },
  ratrun: { stand: { x: 540, y: 500 }, face: 'up', hit: { x: 490, y: 396, w: 100, h: 48 }, actions: ['setTrap', 'checkTrap'] },
  vent: { stand: { x: 1462, y: 775 }, face: 'right', hit: { x: 1490, y: 620, w: 75, h: 150 }, actions: ['search'] },
};

export const liftSlotPos = (i) => ({ x: 636 + (i % 6) * 62 + (i >= 6 ? 12 : -2), y: i >= 6 ? 366 : 326 });
export const liftStand = (i) => ({ x: liftSlotPos(i).x, y: 468 });
export const LIFT_HIT = { x: 590, y: 140, w: 420, h: 295 };

export function xBounds(y) {
  const k = (y - FLOOR.backY) / (FLOOR.frontY - FLOOR.backY);
  return [
    FLOOR.backLeft + (FLOOR.frontLeft - FLOOR.backLeft) * k + WALK.pad,
    FLOOR.backRight + (FLOOR.frontRight - FLOOR.backRight) * k - WALK.pad,
  ];
}

// The starting cell in the same shape as generated rooms.
export const CELL_ROOM = { id: 'cell', type: 'cell', variant: null, obstacles: OBSTACLES, objects: OBJECTS };

// The nearest place to stand, for anything found inside furniture or a wall.
export function unstick(thing, room = CELL_ROOM) {
  if (walkable(thing.x, thing.y, room)) return;
  for (let r = 20; r < 400; r += 20) {
    for (let a = 0; a < 16; a++) {
      const x = thing.x + Math.cos((a * Math.PI) / 8) * r;
      const y = thing.y + Math.sin((a * Math.PI) / 8) * r;
      if (walkable(x, y, room)) return void Object.assign(thing, { x, y });
    }
  }
}

export function walkable(x, y, room = CELL_ROOM) {
  if (y < WALK.minY || y > WALK.maxY) return false;
  const [lo, hi] = xBounds(y);
  if (x < lo || x > hi) return false;
  return !room.obstacles.some((o) => x > o.x1 && x < o.x2 && y > o.y1 && y < o.y2);
}
