// Furniture, doors and hazards of the generated rooms. Same palette, outline and top light as the cell.
import { PAL, poly, rrect, ellipse, box, vgrad, glow } from './util.js';
import { FLOOR, WORLD } from '../data/room.js';

const INK = PAL.ink;
const line = (ctx, pts, color, width) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
};
const bar = (ctx, x0, y0, x1, y1, color, w) => {
  line(ctx, [[x0, y0], [x1, y1]], INK, w + 5);
  line(ctx, [[x0, y0], [x1, y1]], color, w);
};
const bottle = (ctx, x, y, water) => {
  rrect(ctx, x - 7, y - 30, 14, 30, 4, water ? '#4f8ea3' : 'rgba(150,180,180,0.5)', INK, 2);
  rrect(ctx, x - 4, y - 38, 8, 8, 2, PAL.steelLight, INK, 2);
};
const tin = (ctx, x, y) => {
  rrect(ctx, x - 11, y - 24, 22, 24, 3, '#77868a', INK, 2);
  rrect(ctx, x - 11, y - 17, 22, 10, 0, '#8e4a32', null);
};
const sack = (ctx, x, y, w, h) => {
  poly(ctx, [[x - w / 2, y], [x - w / 2 + 6, y - h], [x - 6, y - h - 10], [x + 8, y - h], [x + w / 2, y - h + 8], [x + w / 2 + 2, y]], PAL.cloth, INK, 3);
  line(ctx, [[x - 8, y - h - 4], [x + 8, y - h - 2]], INK, 3);
};

// Painted sign over each door: where it leads, without a word.
const SIGNS = {
  cell(ctx) { for (const x of [-14, -5, 4, 13]) rrect(ctx, x - 2, -13, 4, 26, 1, '#d8d0a6', null); },
  corridor(ctx) { line(ctx, [[-15, 0], [14, 0]], '#d8d0a6', 6); line(ctx, [[3, -11], [15, 0], [3, 11]], '#d8d0a6', 6); },
  common(ctx) { poly(ctx, [[-17, -1], [17, -1], [9, 13], [-9, 13]], '#d8d0a6'); line(ctx, [[-6, -8], [-2, -15]], '#d8d0a6', 4); line(ctx, [[5, -8], [9, -15]], '#d8d0a6', 4); },
  storage(ctx) { rrect(ctx, -15, -11, 30, 25, 2, null, '#d8d0a6', 4); line(ctx, [[-15, -11], [15, 14]], '#d8d0a6', 4); },
  washroom(ctx) { poly(ctx, [[0, -16], [11, 3], [7, 12], [0, 15], [-7, 12], [-11, 3]], '#d8d0a6'); },
  medical(ctx) { rrect(ctx, -5, -15, 10, 30, 1, '#c0564a', null); rrect(ctx, -15, -5, 30, 10, 1, '#c0564a', null); },
  workshop(ctx) { line(ctx, [[-12, 12], [6, -6]], '#d8d0a6', 7); ellipse(ctx, 8, -8, 8, 8, '#d8d0a6'); ellipse(ctx, 12, -12, 5, 5, '#26363a'); },
  gallery(ctx) { for (const x of [-12, 4]) line(ctx, [[x, -11], [x + 11, 0], [x, 11]], '#d8d0a6', 6); },
  generator(ctx) { ellipse(ctx, 0, 0, 13, 13, 'rgba(0,0,0,0)', '#e0bd58', 5); line(ctx, [[0, -17], [0, -3]], '#e0bd58', 5); },
  guardpost(ctx) { poly(ctx, [[-13, -14], [13, -14], [11, 4], [0, 16], [-11, 4]], '#d8d0a6'); },
  archive(ctx) { for (const y of [-12, -2, 8]) rrect(ctx, -14, y, 28, 7, 1, '#d8d0a6', null); },
  dormitory(ctx) { rrect(ctx, -16, -2, 32, 9, 2, '#d8d0a6', null); rrect(ctx, -16, -12, 9, 9, 3, '#d8d0a6', null); for (const x of [-15, 11]) rrect(ctx, x, 6, 4, 8, 1, '#d8d0a6', null); },
  kitchen(ctx) { ellipse(ctx, -5, 4, 11, 9, '#d8d0a6'); line(ctx, [[4, 0], [16, -10]], '#d8d0a6', 5); },
  technical(ctx) { poly(ctx, [[3, -16], [-11, 3], [-2, 3], [-4, 16], [11, -4], [2, -4]], '#e0bd58'); },
};

export function drawDoor(ctx, obj, { locked, hot, today }) {
  const { x, y, w, h } = obj.hit;
  const cx = x + w / 2;
  if (hot) glow(ctx, cx, y + h / 2, 160, '255,235,160', 0.2);
  if (obj.grate) {
    rrect(ctx, cx - 54, 318, 108, 112, 6, '#05090a', INK, 4);
    for (let gx = cx - 40; gx <= cx + 40; gx += 20) bar(ctx, gx, 322, gx, 426, PAL.steel, 6);
    bar(ctx, cx - 50, 372, cx + 50, 372, PAL.steelLight, 6);
    if (locked) ellipse(ctx, cx + 30, 372, 9, 9, PAL.rustLight, INK, 3);
    return;
  }
  rrect(ctx, x, y + 3, w, h - 1, 6, PAL.concreteDark);
  rrect(ctx, x + 12, y + 15, w - 24, h - 14, 4, vgrad(ctx, y + 15, y + h, obj.cellDoor ? '#665a50' : '#56666b', '#343f42'));
  for (const dy of [30, 130, 245]) for (const dx of [24, w - 24]) ellipse(ctx, x + dx, y + dy, 5, 5, PAL.steelLight, INK, 2);
  rrect(ctx, cx - 26, y + 52, 52, 24, 4, '#0c1416');
  for (let bx = cx - 14; bx < cx + 20; bx += 12) rrect(ctx, bx, y + 52, 3, 24, 1, PAL.steel, null);
  rrect(ctx, x + 24, y + 150, 34, 12, 4, PAL.rustLight);
  // status lamp: red while locked
  ellipse(ctx, x + w - 28, y + 156, 6, 6, locked ? '#e0503e' : '#8fd18a', INK, 3);
  if (locked) glow(ctx, x + w - 28, y + 156, 24, '224,80,62', 0.5);
  if (obj.card) rrect(ctx, x + w - 46, y + 100, 24, 36, 3, locked ? '#c9b35a' : '#8fd18a', INK, 3);
  if (obj.power) for (const dy of [96, 118]) rrect(ctx, x + 18, y + dy, w - 36, 10, 2, locked ? '#3a4446' : '#e0bd58', INK, 2);
  if (locked && !obj.cellDoor && !obj.card && !obj.power) {
    bar(ctx, x + 14, y + 178, x + w - 14, y + 196, PAL.rust, 12);
    ellipse(ctx, cx, y + 187, 11, 11, PAL.steel, INK, 3);
  }
  rrect(ctx, cx - 28, y - 36, 56, 38, 6, '#26363a');
  ctx.save();
  ctx.translate(cx, y - 17);
  SIGNS[obj.to]?.(ctx);
  ctx.restore();
  // Today's area: a green lamp burns over the way in.
  if (today) {
    glow(ctx, cx, y - 52, 70, '120,220,130', 0.55);
    ellipse(ctx, cx, y - 48, 10, 10, '#9be39a', PAL.ink, 3);
  }
}

const PROP_ART = {
  breaker(ctx, x, y, w, h, empty, t, on) {
    rrect(ctx, x, y, w, h, 8, '#5d6a6e');
    rrect(ctx, x + 14, y + 14, w - 28, h - 70, 4, '#222c2f', INK, 2);
    bar(ctx, x + w / 2, y + h * 0.36, x + w / 2 + (on ? 0 : 6), y + (on ? 28 : h * 0.55), PAL.rustLight, 14);
    for (let i = 0; i < 3; i++) ellipse(ctx, x + 36 + i * 38, y + h - 30, 9, 9, on ? '#8fd18a' : '#4a2a26', INK, 3);
  },
  cabinet(ctx, x, y, w, h, empty) {
    rrect(ctx, x, y, w, h, 6, '#4c5f4f');
    rrect(ctx, x + 10, y + 12, w - 20, h - 24, 3, empty ? '#1c2420' : '#60735f', INK, 2);
    ellipse(ctx, x + w - 26, y + h / 2, 7, 7, '#d8c57a', INK, 3);
  },
  files(ctx, x, y, w, h, empty) {
    rrect(ctx, x, y, w, h, 4, '#6b5f4a');
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
      const dx = x + 10 + c * ((w - 20) / 2);
      const dy = y + 10 + r * ((h - 20) / 4);
      rrect(ctx, dx + 3, dy + 3, (w - 20) / 2 - 6, (h - 20) / 4 - 6, 2, empty && r % 2 === c ? '#241f17' : '#8a7c60', INK, 2);
      rrect(ctx, dx + 24, dy + 18, 30, 7, 2, '#d8d0a6', null);
    }
  },
  bunk(ctx, x, y, w, h, empty) {
    for (const px of [x + 6, x + w - 16]) rrect(ctx, px, y, 10, h, 2, PAL.steel);
    for (const by of [y + 36, y + h - 34]) {
      rrect(ctx, x, by, w, 18, 4, PAL.steelLight);
      rrect(ctx, x + 14, by - 14, w - 28, 16, 6, PAL.cloth);
      if (!empty) rrect(ctx, x + 18, by - 22, 46, 14, 6, '#c9c2a4');
    }
  },
  counter(ctx, x, y, w, h, empty) {
    rrect(ctx, x, y + 28, w, h - 28, 4, '#7b8285');
    rrect(ctx, x - 6, y + 18, w + 12, 16, 4, '#a7adab');
    if (!empty) { tin(ctx, x + 40, y + 18); tin(ctx, x + 70, y + 18); sack(ctx, x + 140, y + 18, 56, 30); }
  },
  note(ctx, x, y, w, h, empty, t) {
    glow(ctx, x + w / 2, y + h / 2, 46, '255,240,180', 0.3 + Math.sin(t * 2.5) * 0.12);
    poly(ctx, [[x + 14, y + 16], [x + 62, y + 10], [x + 68, y + 40], [x + 20, y + 46]], '#e4dcb8', INK, 3);
    for (const [dy, len] of [[22, 34], [29, 38], [36, 24]]) line(ctx, [[x + 24, y + dy], [x + 24 + len, y + dy - 4]], '#6b6450', 2);
  },
  shelf(ctx, x, y, w, h, empty) {
    for (const px of [x + 4, x + w - 12]) rrect(ctx, px, y, 9, h, 2, PAL.steel);
    for (let i = 0; i < 3; i++) {
      const sy = y + h * 0.33 * (i + 1) - 8;
      if (!empty) {
        if (i === 0) { sack(ctx, x + 50, sy, 50, 32); tin(ctx, x + 108, sy); tin(ctx, x + 132, sy); }
        if (i === 1) { bottle(ctx, x + 40, sy, true); bottle(ctx, x + 58, sy); rrect(ctx, x + 92, sy - 30, 62, 30, 3, PAL.wood); }
        if (i === 2) { sack(ctx, x + 132, sy, 54, 36); tin(ctx, x + 50, sy); }
      } else if (i === 1) tin(ctx, x + 140, sy);
      rrect(ctx, x, sy, w, 10, 2, PAL.steelLight);
    }
  },
  lockers(ctx, x, y, w, h, empty) {
    for (let i = 0; i < 3; i++) {
      const lx = x + i * (w / 3);
      rrect(ctx, lx, y, w / 3 - 3, h, 4, PAL.steel);
      const open = empty || i === 1;
      rrect(ctx, lx + 6, y + 8, w / 3 - 15, h - 16, 2, open && i === 1 ? '#10191c' : '#51636a');
      if (open && i === 1) { if (!empty) poly(ctx, [[lx + 12, y + h - 50], [lx + 42, y + h - 56], [lx + 46, y + h - 12], [lx + 10, y + h - 12]], PAL.cloth, INK, 2); }
      else for (let sy = y + 20; sy < y + 56; sy += 10) rrect(ctx, lx + 14, sy, w / 3 - 31, 3, 1, INK, null);
    }
  },
  medcab(ctx, x, y, w, h, empty) {
    rrect(ctx, x, y, w, h, 8, '#b9c0ba');
    rrect(ctx, x + 10, y + 10, w - 20, h - 20, 4, empty ? '#2b3536' : '#8f9994', INK, 2);
    if (!empty) { bottle(ctx, x + 30, y + h - 16, true); tin(ctx, x + w - 30, y + h - 16); }
    rrect(ctx, x + w / 2 - 7, y + 26, 14, 46, 2, PAL.danger, null);
    rrect(ctx, x + w / 2 - 23, y + 42, 46, 14, 2, PAL.danger, null);
  },
  toolrack(ctx, x, y, w, h, empty) {
    rrect(ctx, x, y, w, h, 6, PAL.wood);
    for (let px = x + 16; px < x + w; px += 24) for (let py = y + 16; py < y + h; py += 26) ellipse(ctx, px, py, 2.5, 2.5, INK);
    if (!empty) { bar(ctx, x + 30, y + 24, x + 62, y + h - 24, PAL.steelLight, 10); bar(ctx, x + 84, y + 20, x + 90, y + h - 22, PAL.woodLight, 12); }
    ellipse(ctx, x + 136, y + 44, 22, 22, 'rgba(0,0,0,0)', PAL.steelLight, 7);
    bar(ctx, x + 126, y + 90, x + 170, y + 118, PAL.rustLight, 8);
  },
  sink(ctx, x, y, w, h, empty, t) {
    bar(ctx, x + w / 2, y - 50, x + w / 2, y + 26, PAL.steel, 14);
    bar(ctx, x + w / 2, y + 24, x + w / 2 + 22, y + 34, PAL.rustLight, 10);
    ellipse(ctx, x + 30, y + 16, 12, 12, PAL.rust, INK, 3);
    poly(ctx, [[x, y + 74], [x + w, y + 74], [x + w - 22, y + h], [x + 22, y + h]], '#8d9691', INK, 4);
    ellipse(ctx, x + w / 2, y + 74, w / 2, 14, '#1c2a2d', INK, 3);
    if (!empty) {
      ellipse(ctx, x + w / 2, y + 76, w / 3, 7, '#6b6a41');
      const k = (t * 0.6 + x) % 1;
      ellipse(ctx, x + w / 2 + 22, y + 40 + k * k * 30, 3, 5, 'rgba(160,200,190,0.8)');
    }
  },
  ladder(ctx, x, y, w, h) {
    rrect(ctx, x + 6, y - 8, w - 12, h + 8, 30, '#04090a', PAL.steel, 8);
    for (const px of [x + 34, x + w - 34]) bar(ctx, px, y - 14, px, y + h - 4, PAL.rustLight, 8);
    for (let ry = y + 12; ry < y + h - 12; ry += 36) bar(ctx, x + 36, ry, x + w - 36, ry, PAL.steelLight, 7);
    glow(ctx, x + w / 2, y + 10, 70, '170,190,160', 0.3);
  },
  table(ctx, x, y, w, h, empty) {
    const base = y + h - 14;
    for (const px of [x + 14, x + w - 26]) rrect(ctx, px, base - 46, 12, 52, 2, '#3b2c20');
    box(ctx, x, base - 40, w, 36, 16, PAL.woodLight, PAL.wood);
    if (!empty) { ellipse(ctx, x + 54, base - 76, 24, 9, '#8d9691', INK, 3); tin(ctx, x + 132, base - 64); }
    ellipse(ctx, x + 100, base - 72, 14, 5, 'rgba(20,12,8,0.5)');
  },
  barrels(ctx, x, y, w, h, empty) {
    const base = y + h - 14;
    for (const [bx, s] of [[x + 46, 1], [x + 112, 0.82]]) {
      const bw = 70 * s;
      const bh = 96 * s;
      rrect(ctx, bx - bw / 2, base - bh, bw, bh, 10, vgrad(ctx, base - bh, base, '#5b6a52', '#323d31'));
      for (const k of [0.25, 0.75]) rrect(ctx, bx - bw / 2 - 2, base - bh * k - 4, bw + 4, 8, 3, PAL.rust, INK, 2);
      ellipse(ctx, bx, base - bh, bw / 2, 11 * s, empty && s === 1 ? '#0d1412' : '#46523f', INK, 3);
    }
    bottle(ctx, x + w - 8, base + 4, !empty);
  },
  crates(ctx, x, y, w, h, empty) {
    const base = y + h - 14;
    const crate = (cx, cy, cw, ch) => {
      box(ctx, cx, cy, cw, 24, ch, PAL.woodLight, PAL.wood);
      line(ctx, [[cx + 8, cy - ch + 8], [cx + cw - 8, cy - 8]], 'rgba(20,12,8,0.6)', 5);
    };
    crate(x, base, 100, 58);
    crate(x + 92, base + 4, 78, 44);
    if (empty) poly(ctx, [[x + 14, base - 80], [x + 88, base - 80], [x + 80, base - 62], [x + 22, base - 62]], '#16100c', INK, 3);
    else crate(x + 18, base - 66, 66, 34);
  },
  debris(ctx, x, y, w, h, empty) {
    const base = y + h - 14;
    poly(ctx, [[x, base], [x + 40, base - 42], [x + 76, base - 30], [x + 110, base - 56], [x + 150, base - 26], [x + w, base]], '#3c4648', INK, 4);
    bar(ctx, x + 20, base - 8, x + 116, base - 62, PAL.rust, 7);
    bar(ctx, x + 90, base - 12, x + 164, base - 36, PAL.wood, 9);
    if (!empty) { tin(ctx, x + 62, base - 6); rrect(ctx, x + 108, base - 22, 36, 14, 6, PAL.cloth, INK, 2); }
    for (const [px, r] of [[x + 6, 10], [x + w - 14, 13]]) ellipse(ctx, px, base + 2, r, r * 0.6, PAL.concrete, INK, 3);
  },
  gurney(ctx, x, y, w, h) {
    const base = y + h - 14;
    for (const px of [x + 20, x + w - 20]) { bar(ctx, px, base - 46, px, base - 8, PAL.steel, 7); ellipse(ctx, px, base - 2, 9, 9, '#1a2326', PAL.steelLight, 3); }
    box(ctx, x, base - 40, w, 30, 18, '#a8a48e', '#6f6a55');
    rrect(ctx, x + 14, base - 92, 46, 22, 9, '#c5c2b0');
    ellipse(ctx, x + w * 0.6, base - 72, 26, 8, 'rgba(120,35,30,0.5)');
  },
  hatch(ctx, x, y, w, h) {
    const cy = y + h - 34;
    ellipse(ctx, x + w / 2, cy, w / 2, 32, PAL.steel, INK, 4);
    ellipse(ctx, x + w / 2, cy, w / 2 - 14, 23, '#030607', INK, 3);
    for (const dx of [-22, 22]) bar(ctx, x + w / 2 + dx, cy - 18, x + w / 2 + dx, cy + 10, PAL.rustLight, 5);
    for (const dy of [-8, 8]) bar(ctx, x + w / 2 - 22, cy + dy, x + w / 2 + 22, cy + dy, PAL.steelLight, 4);
    poly(ctx, [[x + w - 8, cy - 14], [x + w + 40, cy - 46], [x + w + 54, cy - 24], [x + w + 6, cy + 6]], PAL.rust, INK, 3);
  },
};

export function drawProp(ctx, obj, { empty, hot, t, on }) {
  const { x, y, w, h } = obj.hit;
  if (obj.at) ellipse(ctx, obj.at.x, obj.at.y + 6, w * 0.55, 22, 'rgba(0,0,0,0.35)');
  if (hot) glow(ctx, x + w / 2, y + h / 2, Math.max(w, h) * 0.8, '255,235,160', 0.25);
  PROP_ART[obj.kind](ctx, x, y, w, h, empty, t, on);
}

const floorShape = [[FLOOR.backLeft, FLOOR.backY], [FLOOR.backRight, FLOOR.backY], [FLOOR.frontRight, FLOOR.frontY], [FLOOR.frontLeft, FLOOR.frontY]];

export function drawWater(ctx, t) {
  poly(ctx, floorShape, 'rgba(28,70,78,0.5)');
  for (let i = 0; i < 26; i++) {
    const k = (t * 0.35 + i * 0.137) % 1;
    const x = 160 + ((i * 397) % 1280);
    const y = 470 + ((i * 211) % 400);
    ctx.strokeStyle = `rgba(165,205,200,${0.28 * (1 - k)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 8 + k * 52, 2 + k * 13, 0, 0, 7);
    ctx.stroke();
  }
}

export function drawFumes(ctx, t) {
  for (let i = 0; i < 22; i++) {
    const x = (((i * 331 + t * (12 + (i % 5) * 4)) % (WORLD.w + 300)) + WORLD.w + 300) % (WORLD.w + 300) - 150;
    const y = 380 + ((i * 173) % 480) + Math.sin(t + i) * 14;
    glow(ctx, x, y, 90 + (i % 4) * 25, '150,170,60', 0.16);
  }
}

// Fixed set dressing, painted once into a room's shell. It keeps to the floor and to the
// gaps between the four wall slots, so it never looks like something you can use.
const GAPS = [485, 795, 1110];

function tiles(ctx, color, top) {
  ctx.fillStyle = color;
  ctx.fillRect(FLOOR.backLeft, top, FLOOR.backRight - FLOOR.backLeft, FLOOR.backY - top);
  ctx.strokeStyle = 'rgba(8,18,20,0.35)';
  ctx.lineWidth = 2;
  for (let x = FLOOR.backLeft; x <= FLOOR.backRight; x += 40) line(ctx, [[x, top], [x, FLOOR.backY]], ctx.strokeStyle, 2);
  for (let y = top; y <= FLOOR.backY; y += 32) line(ctx, [[FLOOR.backLeft, y], [FLOOR.backRight, y]], 'rgba(8,18,20,0.35)', 2);
}
const paper = (ctx, x, y, w, h, tilt) => {
  poly(ctx, [[x, y + tilt], [x + w, y], [x + w + 3, y + h], [x + 2, y + h + tilt]], 'rgba(176,170,140,0.75)', INK, 2);
  for (let i = 1; i < 4; i++) line(ctx, [[x + 8, y + (h * i) / 4], [x + w - 8, y + (h * i) / 4]], 'rgba(30,30,20,0.5)', 2);
};
const stripe = (ctx, pts, color = 'rgba(190,160,70,0.35)', w = 10) => line(ctx, pts, color, w);
const chain = (ctx, x, y0, y1) => {
  ctx.strokeStyle = '#4b5a5e';
  ctx.lineWidth = 4;
  for (let y = y0; y < y1; y += 17) {
    ctx.beginPath();
    ctx.ellipse(x, y, 4, 9, 0, 0, 7);
    ctx.stroke();
  }
};
const valve = (ctx, x, y, r) => {
  ellipse(ctx, x, y, r, r, 'rgba(0,0,0,0)', PAL.danger, 7);
  for (const [dx, dy] of [[1, 0], [0, 1], [0.7, 0.7], [-0.7, 0.7]]) line(ctx, [[x - dx * r, y - dy * r], [x + dx * r, y + dy * r]], PAL.danger, 4);
  ellipse(ctx, x, y, 6, 6, PAL.steelLight, INK, 2);
};

const DECOR = {
  corridor(ctx) {
    stripe(ctx, [[235, 520], [1365, 520]]);
    stripe(ctx, [[120, 845], [1480, 845]]);
    for (const x of GAPS) {
      rrect(ctx, x - 17, 196, 34, 46, 14, '#57686a');
      ellipse(ctx, x, 219, 10, 15, '#d9cf98');
      glow(ctx, x, 219, 80, '220,200,120', 0.35);
    }
  },
  common(ctx) {
    for (const x of GAPS) paper(ctx, x - 34, 232, 64, 82, x % 7);
    stripe(ctx, [[200, 352], [1400, 352]], 'rgba(120,45,35,0.45)', 16);
    for (const [x, y] of [[640, 700], [960, 690], [800, 790]]) {
      ellipse(ctx, x, y + 6, 46, 14, 'rgba(0,0,0,0.3)');
      rrect(ctx, x - 34, y - 12, 68, 16, 7, PAL.wood);
    }
  },
  storage(ctx) {
    for (const x of GAPS) {
      sack(ctx, x, 428, 66, 46);
      sack(ctx, x + 24, 430, 44, 28);
    }
    stripe(ctx, [[520, 560], [1080, 560], [1130, 760], [470, 760], [520, 560]], 'rgba(190,160,70,0.28)', 8);
  },
  washroom(ctx) {
    tiles(ctx, 'rgba(130,170,165,0.22)', 232);
    for (const x of GAPS) {
      rrect(ctx, x - 30, 250, 60, 84, 6, '#6f8f92');
      line(ctx, [[x - 18, 262], [x + 6, 300], [x - 4, 322]], 'rgba(220,240,240,0.6)', 2);
    }
    ellipse(ctx, 800, 680, 60, 20, '#1b2628', INK, 4);
    for (let x = 762; x < 840; x += 19) rrect(ctx, x, 665, 5, 30, 2, INK, null);
  },
  medical(ctx) {
    tiles(ctx, 'rgba(190,205,195,0.16)', 300);
    stripe(ctx, [[200, 292], [1400, 292]], 'rgba(140,45,40,0.6)', 9);
    bar(ctx, 420, 130, 1180, 130, PAL.steelLight, 5);
    for (const [x, w] of [[456, 58], [1080, 66]]) {
      poly(ctx, [[x, 133], [x + w, 133], [x + w + 8, 380], [x + w - 14, 366], [x + 24, 392], [x - 6, 372]], '#8fa59b', INK, 3);
      for (const dx of [0.3, 0.65]) line(ctx, [[x + w * dx, 140], [x + w * dx + 4, 360]], 'rgba(30,50,45,0.45)', 4);
    }
    ellipse(ctx, 760, 700, 70, 22, 'rgba(95,25,20,0.4)');
    ellipse(ctx, 846, 728, 18, 7, 'rgba(95,25,20,0.4)');
  },
  workshop(ctx) {
    for (const [x, end] of [[485, 300], [795, 240], [1110, 340]]) {
      chain(ctx, x, 110, end);
      line(ctx, [[x, end - 6], [x + 14, end + 14], [x - 4, end + 26]], PAL.steelLight, 6);
    }
    for (let i = 0; i < 46; i++) {
      const x = 470 + ((i * 229) % 660);
      const y = 560 + ((i * 97) % 260);
      line(ctx, [[x, y], [x + 7, y - 3 + (i % 5)]], i % 3 ? 'rgba(150,165,160,0.55)' : 'rgba(154,98,65,0.7)', 3);
    }
  },
  technical(ctx) {
    for (const x of GAPS) {
      bar(ctx, x, 108, x, 428, x === 795 ? PAL.rust : PAL.steel, 26);
      for (const y of [160, 356]) rrect(ctx, x - 19, y, 38, 14, 3, PAL.steelLight);
    }
    valve(ctx, 485, 300, 30);
    valve(ctx, 1110, 250, 26);
    ellipse(ctx, 795, 240, 28, 28, '#c5c2b0', INK, 5);
    line(ctx, [[795, 240], [811, 226]], PAL.danger, 4);
  },
  secret(ctx) {
    for (const x of GAPS) {
      for (let i = 0; i < 5; i++) line(ctx, [[x - 30 + i * 12, 236], [x - 33 + i * 12, 268]], 'rgba(220,220,200,0.6)', 3);
      line(ctx, [[x - 38, 262], [x + 26, 240]], 'rgba(220,220,200,0.6)', 3);
    }
    poly(ctx, [[620, 640], [930, 632], [985, 752], [575, 764]], 'rgba(95,60,50,0.55)', INK, 3);
    for (const [x, y] of [[690, 610], [905, 620]]) {
      rrect(ctx, x - 6, y - 24, 12, 24, 3, '#d8d0b0', INK, 2);
      ellipse(ctx, x, y - 32, 4, 8, '#ffcf6a');
      glow(ctx, x, y - 30, 110, '255,180,80', 0.4);
    }
  },
};

export const drawDecor = (ctx, type) => DECOR[type]?.(ctx);

// The mark of whoever holds the floor, stencilled on the corridor wall.
const MARKS = {
  gatherers(ctx) { line(ctx, [[-20, -18], [0, 14], [20, -18]], '#d9cfa8', 8); line(ctx, [[0, 14], [0, 24]], '#d9cfa8', 8); },
  council(ctx) { line(ctx, [[-20, -8], [20, -8]], '#d9cfa8', 8); line(ctx, [[-20, 10], [20, 10]], '#d9cfa8', 8); },
  protectors(ctx) { poly(ctx, [[-20, -20], [20, -20], [18, 6], [0, 24], [-18, 6]], 'rgba(0,0,0,0)', '#d9cfa8', 7); },
  cult(ctx) { ellipse(ctx, 0, 0, 22, 22, 'rgba(0,0,0,0)', '#d9cfa8', 7); poly(ctx, [[-10, -6], [10, -6], [0, 14]], '#d9cfa8'); },
  free(ctx) { line(ctx, [[-18, 18], [18, -18]], '#d9cfa8', 8); line(ctx, [[2, -20], [20, -20], [20, -2]], '#d9cfa8', 7); },
};

export function drawMark(ctx, x, y, faction, color) {
  ellipse(ctx, x, y, 38, 38, color, INK, 4);
  ctx.save();
  ctx.translate(x, y);
  MARKS[faction](ctx);
  ctx.restore();
}

// A vent in the floor or a live plate. The warning comes before the burst.
export function drawHazard(ctx, h, state, t) {
  if (h.type === 'steam') {
    ellipse(ctx, h.x, h.y, 56, 24, '#1a2426', INK, 4);
    for (let i = -2; i <= 2; i++) line(ctx, [[h.x + i * 18, h.y - 14], [h.x + i * 18, h.y + 14]], '#6d7f83', 5);
    if (state === 'warn') for (let i = -1; i <= 1; i++) ellipse(ctx, h.x + i * 24, h.y - 20 - ((t * 40 + i * 9) % 22), 7, 7, 'rgba(220,230,230,0.45)');
    if (state === 'burst') for (let i = 0; i < 9; i++) {
      const k = (t * 1.8 + i / 9) % 1;
      ellipse(ctx, h.x + Math.sin(i * 7) * 34, h.y - k * 130, 12 + k * 20, 12 + k * 20, `rgba(225,235,235,${0.55 * (1 - k)})`);
    }
  } else {
    poly(ctx, [[h.x - 60, h.y - 22], [h.x + 60, h.y - 22], [h.x + 68, h.y + 22], [h.x - 68, h.y + 22]], '#3d4a4d', INK, 4);
    for (let i = -2; i <= 2; i++) line(ctx, [[h.x + i * 24 - 10, h.y + 18], [h.x + i * 24 + 10, h.y - 18]], '#c9a93f', 6);
    if (state === 'warn') ellipse(ctx, h.x, h.y, 9, 9, '#ffd060', INK, 3);
    if (state === 'burst') for (let i = 0; i < 5; i++) {
      const sx = h.x - 50 + i * 25;
      line(ctx, [[sx, h.y], [sx + 8, h.y - 22 - Math.sin(t * 30 + i) * 10], [sx - 4, h.y - 34], [sx + 6, h.y - 52]], '#bfe4ff', 3);
    }
  }
}
