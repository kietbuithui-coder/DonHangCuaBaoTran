// Item art, drawn in a 100x100 space. Each item has its own silhouette and colour mass
// so it stays readable at small sizes on the cage tray and in the bag.
import { PAL, rrect, ellipse, poly, canvas } from './util.js';

const INK = PAL.ink;
const line = (ctx, pts, color, w = 4) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.stroke();
};
const dots = (ctx, list, color, r = 3) => list.forEach(([x, y]) => ellipse(ctx, x, y, r, r, color));

function bowl(ctx, body, rim, filling) {
  ctx.beginPath();
  ctx.moveTo(12, 52);
  ctx.bezierCurveTo(14, 96, 86, 96, 88, 52);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  ellipse(ctx, 50, 52, 38, 15, rim, INK, 4);
  ellipse(ctx, 50, 52, 31, 10, filling);
}

const bottleShape = (ctx, liquid, level) => {
  rrect(ctx, 41, 6, 18, 12, 3, '#3f6f7a');
  ctx.beginPath();
  ctx.roundRect(29, 24, 42, 70, 12);
  ctx.rect(40, 16, 20, 10);
  ctx.fillStyle = 'rgba(180,215,220,0.35)';
  ctx.fill();
  if (liquid) rrect(ctx, 33, 90 - level, 34, level, 8, liquid, null);
  rrect(ctx, 29, 24, 42, 70, 12, null, INK, 4);
  line(ctx, [[37, 34], [37, 80]], 'rgba(255,255,255,0.6)', 4);
};

const steak = (ctx, main, fat, marks) => {
  ctx.beginPath();
  ctx.moveTo(14, 56);
  ctx.bezierCurveTo(10, 22, 58, 18, 82, 34);
  ctx.bezierCurveTo(98, 50, 86, 82, 58, 80);
  ctx.bezierCurveTo(40, 80, 18, 82, 14, 56);
  ctx.fillStyle = main;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  line(ctx, [[22, 46], [42, 30], [68, 34]], fat, 7);
  ellipse(ctx, 66, 56, 9, 7, fat, INK, 2);
  if (marks) for (const x of [28, 44, 60]) line(ctx, [[x, 72], [x + 16, 46]], marks, 5);
};

const fishShape = (ctx, main, belly, cooked) => {
  poly(ctx, [[70, 50], [94, 28], [88, 50], [94, 72]], main, INK, 4);
  ellipse(ctx, 44, 50, 36, 20, main, INK, 4);
  ellipse(ctx, 42, 58, 26, 8, belly);
  ellipse(ctx, 23, 44, 4, 4, cooked ? '#2b1a10' : '#f4f4e8', INK, 2);
  if (cooked) for (const x of [38, 52, 64]) line(ctx, [[x, 36], [x - 8, 62]], '#4a2614', 4);
  else line(ctx, [[34, 36], [30, 50], [34, 62]], INK, 3);
};

const eggShape = (ctx, x, y, fill) => ellipse(ctx, x, y, 19, 25, fill, INK, 4);

const DRAW = {
  bread(ctx) {
    ctx.beginPath();
    ctx.roundRect(10, 36, 80, 46, [30, 30, 12, 12]);
    ctx.fillStyle = '#c08a48';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();
    rrect(ctx, 18, 66, 64, 11, 5, '#e0b878', null);
    for (const x of [30, 48, 66]) line(ctx, [[x, 42], [x + 8, 58]], '#f0d29a', 6);
  },
  rice(ctx) {
    bowl(ctx, '#4d6c80', '#7391a3', '#eeeade');
    ellipse(ctx, 50, 45, 27, 17, '#f4f1e6', INK, 3);
    dots(ctx, [[38, 42], [50, 36], [62, 43], [46, 50], [58, 52], [33, 50]], '#cfcab8', 2.5);
  },
  porridge(ctx) {
    bowl(ctx, '#7d5a42', '#a47a58', '#e6dcbd');
    dots(ctx, [[42, 50], [58, 54], [62, 48]], '#8aa25a', 4);
    line(ctx, [[60, 50], [88, 22]], '#aab4b4', 7);
  },
  soup(ctx) {
    bowl(ctx, '#77808a', '#a1abb2', '#c2622f');
    dots(ctx, [[36, 52], [62, 55]], '#e6b23c', 5);
    dots(ctx, [[50, 49]], '#6f9447', 5);
    for (const x of [34, 52, 70]) line(ctx, [[x, 34], [x - 5, 24], [x + 3, 12]], 'rgba(235,240,235,0.75)', 4);
  },
  beans(ctx) {
    bowl(ctx, '#555f4e', '#77836b', '#5d2c22');
    for (const [x, y] of [[34, 48], [48, 42], [62, 47], [42, 55], [57, 55], [70, 53], [52, 49]]) ellipse(ctx, x, y, 7, 5.5, '#a8503a', INK, 2);
  },
  potato(ctx) {
    ellipse(ctx, 50, 54, 38, 27, '#9a7a4d', INK, 4);
    dots(ctx, [[32, 46], [58, 40], [70, 60], [44, 68]], '#5e4729', 3.5);
    line(ctx, [[30, 66], [40, 70]], '#5e4729', 3);
  },
  potatoCooked(ctx) {
    ellipse(ctx, 50, 58, 39, 26, '#c99c55', INK, 4);
    ellipse(ctx, 50, 52, 28, 14, '#f3da8a', INK, 3);
    line(ctx, [[32, 52], [50, 46], [68, 54]], '#fff2bd', 5);
    for (const x of [40, 62]) line(ctx, [[x, 30], [x - 4, 20], [x + 3, 9]], 'rgba(235,240,235,0.75)', 4);
  },
  apple(ctx) {
    ellipse(ctx, 37, 58, 25, 28, '#a9352c', INK, 4);
    ellipse(ctx, 63, 58, 25, 28, '#a9352c', INK, 4);
    ellipse(ctx, 50, 59, 22, 26, '#a9352c');
    line(ctx, [[50, 34], [55, 14]], '#4c3320', 6);
    ellipse(ctx, 67, 21, 13, 7, '#5f8a3c', INK, 3);
    ellipse(ctx, 34, 48, 7, 10, 'rgba(255,230,210,0.55)');
  },
  carrot(ctx) {
    poly(ctx, [[64, 22], [82, 40], [14, 90]], '#d8702a', INK, 4);
    for (const [a, b] of [[[52, 46], [62, 52]], [[38, 62], [46, 68]], [[58, 34], [66, 40]]]) line(ctx, [a, b], '#8e4416', 3);
    for (const p of [[70, 6], [88, 14], [94, 30]]) line(ctx, [[72, 30], p], '#55803a', 8);
  },
  meat: (ctx) => steak(ctx, '#b4434a', '#eac6b8'),
  meatCooked: (ctx) => steak(ctx, '#7a4222', '#c99560', '#33190d'),
  fish: (ctx) => fishShape(ctx, '#6e93a6', '#cfdde0', false),
  fishCooked: (ctx) => fishShape(ctx, '#a86a32', '#d9a662', true),
  egg(ctx) {
    eggShape(ctx, 36, 58, '#e9d9bd');
    eggShape(ctx, 66, 52, '#d9b98f');
    dots(ctx, [[30, 52], [70, 60], [62, 42]], '#9b7b55', 2);
  },
  eggCooked(ctx) {
    ellipse(ctx, 50, 56, 37, 30, '#f4f1e8', INK, 4);
    ellipse(ctx, 50, 57, 17, 15, '#eea827', INK, 3);
    ellipse(ctx, 44, 51, 5, 4, '#ffe39a');
  },
  jerky(ctx) {
    for (const [dx, dy] of [[0, 0], [20, 6], [40, -2]]) {
      poly(ctx, [[14 + dx, 22 + dy], [30 + dx, 18 + dy], [34 + dx, 44 + dy], [46 + dx, 80 + dy], [28 + dx, 84 + dy], [20 + dx, 50 + dy]], '#6b2f22', INK, 4);
      line(ctx, [[22 + dx, 30 + dy], [34 + dx, 70 + dy]], '#b06a4a', 3);
    }
  },
  can(ctx) {
    rrect(ctx, 22, 22, 56, 66, 8, '#97a4a6');
    rrect(ctx, 22, 38, 56, 34, 0, '#93402f');
    ellipse(ctx, 50, 24, 28, 9, '#c3cdce', INK, 4);
    ellipse(ctx, 50, 23, 9, 3, '#6d7a7c', INK, 2);
    ellipse(ctx, 50, 55, 11, 11, '#e2c25a', INK, 3);
  },
  biscuit(ctx) {
    for (const [x, y] of [[34, 68], [66, 62], [46, 38]]) {
      rrect(ctx, x - 22, y - 18, 44, 36, 7, '#d3a95c');
      dots(ctx, [[x - 9, y - 6], [x + 9, y - 6], [x - 9, y + 7], [x + 9, y + 7], [x, y]], '#8a672f', 2.5);
    }
  },
  ration(ctx) {
    poly(ctx, [[16, 22], [84, 16], [90, 80], [12, 86]], '#8b8a5e', INK, 4);
    for (const y of [26, 74]) line(ctx, [[18, y], [84, y - 5]], '#c6c49a', 3);
    rrect(ctx, 30, 38, 40, 28, 3, '#d8d4b4', INK, 3);
    line(ctx, [[37, 48], [63, 47]], '#4d4c32', 5);
    line(ctx, [[37, 58], [55, 57]], '#4d4c32', 4);
  },
  mystery(ctx) {
    bowl(ctx, '#3f4542', '#5c635f', '#665c3d');
    ellipse(ctx, 42, 46, 16, 11, '#756a48', INK, 3);
    ellipse(ctx, 62, 50, 11, 8, '#4f5f46', INK, 3);
    dots(ctx, [[46, 42], [68, 55], [34, 54]], '#a2ab72', 3);
    line(ctx, [[62, 46], [80, 24]], '#c9c1a8', 6);
  },
  water: (ctx) => bottleShape(ctx, '#4fa9cf', 52),
  dirtyWater(ctx) {
    bottleShape(ctx, '#7d6a38', 46);
    dots(ctx, [[42, 72], [56, 60], [50, 80], [60, 78]], '#3f3418', 3.5);
  },
  bottle: (ctx) => bottleShape(ctx, null, 0),
  stick(ctx) {
    poly(ctx, [[14, 80], [72, 14], [84, 18], [88, 28], [24, 90]], '#8b6a47', INK, 4);
    line(ctx, [[28, 72], [70, 28]], '#b08c62', 4);
    line(ctx, [[72, 16], [78, 30], [86, 26]], '#5a4028', 3);
    dots(ctx, [[36, 68], [62, 38]], '#3b2a1a', 3);
  },
  pipe(ctx) {
    line(ctx, [[20, 84], [74, 24]], INK, 19);
    line(ctx, [[20, 84], [74, 24]], '#77868a', 12);
    line(ctx, [[20, 80], [70, 24]], '#b9c7ca', 3);
    ellipse(ctx, 76, 22, 13, 13, '#5c696e', INK, 4);
    ellipse(ctx, 76, 22, 5, 5, '#1a2326');
    line(ctx, [[22, 74], [31, 83]], '#9a6241', 6);
  },
  shiv(ctx) {
    poly(ctx, [[46, 48], [86, 10], [78, 40], [60, 62]], '#c3cdce', INK, 4);
    line(ctx, [[58, 46], [78, 22]], '#f4f8f8', 3);
    line(ctx, [[20, 84], [52, 54]], INK, 22);
    line(ctx, [[20, 84], [52, 54]], '#8f8a74', 15);
    for (const k of [0, 10, 20]) line(ctx, [[22 + k, 74 - k], [32 + k, 84 - k]], '#4c493c', 3);
  },
  cloth(ctx) {
    poly(ctx, [[14, 34], [70, 18], [88, 40], [34, 58]], '#d9d4c2', INK, 4);
    poly(ctx, [[34, 58], [88, 40], [80, 66], [62, 62], [56, 80], [42, 70], [24, 76]], '#b9b3a0', INK, 4);
    line(ctx, [[30, 40], [68, 29]], '#8f8a78', 3);
  },
  tin(ctx) {
    ellipse(ctx, 50, 54, 34, 30, '#aab6b9', INK, 4);
    ellipse(ctx, 50, 54, 22, 19, '#97a4a6', INK, 2);
    poly(ctx, [[72, 30], [92, 14], [82, 42]], '#c3cdce', INK, 3);
    line(ctx, [[36, 44], [48, 37]], '#eef4f4', 4);
  },
  ratMeat(ctx) {
    ellipse(ctx, 52, 58, 30, 18, '#b86a66', INK, 4);
    ellipse(ctx, 26, 52, 12, 10, '#c4807a', INK, 4);
    line(ctx, [[80, 62], [92, 74], [84, 84]], '#d29a94', 4);
  },
  ratCooked(ctx) {
    line(ctx, [[10, 82], [90, 30]], '#8a6a46', 6);
    ellipse(ctx, 50, 56, 28, 17, '#7a4626', INK, 4);
    line(ctx, [[40, 66], [56, 46]], '#3d1f10', 5);
  },
  wire(ctx) {
    const loop = Array.from({ length: 25 }, (_, i) => [50 + 30 * Math.cos(i / 3.82), 52 + 26 * Math.sin(i / 3.82)]);
    line(ctx, loop, INK, 9);
    line(ctx, loop, '#b9c2c4', 4);
    line(ctx, [[72, 34], [90, 20]], '#b9c2c4', 5);
  },
  pick(ctx) {
    rrect(ctx, 14, 62, 34, 16, 6, '#6a3b30', INK, 4);
    line(ctx, [[46, 68], [80, 34], [80, 24]], INK, 10);
    line(ctx, [[46, 68], [80, 34], [80, 24]], '#d0d8da', 4);
  },
  trap(ctx) {
    rrect(ctx, 14, 52, 72, 30, 4, '#8a6a46', INK, 4);
    line(ctx, [[24, 56], [24, 30], [70, 30], [70, 56]], '#c3cdce', 6);
    ellipse(ctx, 56, 66, 8, 6, '#d8b04a', INK, 3);
  },
  masterpick(ctx) {
    rrect(ctx, 12, 60, 36, 18, 6, '#2f4a52', INK, 4);
    line(ctx, [[46, 68], [82, 32], [74, 20]], INK, 11);
    line(ctx, [[46, 68], [82, 32], [74, 20]], '#e8c977', 5);
  },
  panel(ctx) {
    poly(ctx, [[14, 40], [70, 24], [88, 58], [32, 76]], '#77837f', INK, 4);
    dots(ctx, [[26, 45], [66, 34], [76, 56], [36, 67]], INK, 4);
  },
  club(ctx) {
    line(ctx, [[20, 84], [72, 30]], INK, 18);
    line(ctx, [[20, 84], [72, 30]], '#8a6a46', 11);
    line(ctx, [[58, 28], [68, 44]], '#c3cdce', 5);
    line(ctx, [[74, 18], [70, 34]], '#c3cdce', 5);
    line(ctx, [[82, 44], [66, 40]], '#c3cdce', 5);
  },
  stew(ctx) {
    bowl(ctx, '#5a4636', '#8a6a48', '#8a4a22');
    dots(ctx, [[36, 50], [56, 54], [66, 49]], '#d9a662', 6);
    line(ctx, [[38, 30], [34, 14]], 'rgba(255,255,255,0.5)', 4);
    line(ctx, [[60, 30], [64, 12]], 'rgba(255,255,255,0.5)', 4);
  },
  fishSoup(ctx) {
    bowl(ctx, '#3d5a66', '#6e93a6', '#c9a45a');
    poly(ctx, [[52, 50], [70, 40], [68, 58]], '#6e93a6', INK, 3);
    ellipse(ctx, 42, 50, 14, 7, '#cfdde0', INK, 3);
    line(ctx, [[50, 30], [46, 12]], 'rgba(255,255,255,0.5)', 4);
  },
  eggBread(ctx) {
    rrect(ctx, 14, 34, 72, 44, 20, '#c98a3f', INK, 4);
    ellipse(ctx, 50, 52, 22, 15, '#f4f0dc', INK, 3);
    ellipse(ctx, 50, 52, 9, 9, '#f0b62c');
  },
  compote(ctx) {
    bowl(ctx, '#6a3f55', '#96607c', '#c8503c');
    dots(ctx, [[38, 50], [54, 54], [64, 49]], '#e8c878', 5);
  },
  laced(ctx) {
    rrect(ctx, 14, 36, 72, 40, 18, '#b0834a', INK, 4);
    dots(ctx, [[34, 50], [52, 62], [66, 48], [44, 44]], '#6c8a3a', 5);
  },
  tonic(ctx) {
    bottleShape(ctx, '#8ac46a', 46);
    rrect(ctx, 44, 48, 12, 28, 3, '#f4f4e8');
    rrect(ctx, 36, 56, 28, 12, 3, '#f4f4e8');
  },
  parcel(ctx) {
    rrect(ctx, 18, 30, 64, 48, 8, '#8a6d48', INK, 4);
    line(ctx, [[50, 30], [50, 78]], '#3d2f20', 6);
    line(ctx, [[18, 54], [82, 54]], '#3d2f20', 6);
    ellipse(ctx, 50, 54, 10, 10, '#a33c30', INK, 3);
  },
  rope(ctx) {
    for (let i = 0; i < 4; i++) ellipse(ctx, 50, 68 - i * 10, 34 - i * 3, 15, 'rgba(0,0,0,0)', '#b59a6a', 8);
    line(ctx, [[70, 46], [88, 22]], '#b59a6a', 8);
  },
  saw(ctx) {
    poly(ctx, [[10, 44], [72, 44], [72, 58], [64, 68], [56, 58], [48, 68], [40, 58], [32, 68], [24, 58], [16, 68], [10, 58]], '#b9c4c6', INK, 4);
    rrect(ctx, 68, 36, 24, 34, 8, '#8f5a32', INK, 4);
  },
  wedge(ctx) {
    poly(ctx, [[12, 74], [88, 74], [88, 30]], '#8a949a', INK, 4);
    line(ctx, [[62, 46], [62, 74]], '#d9a662', 6);
    line(ctx, [[44, 57], [44, 74]], '#d9a662', 6);
  },
  medicine(ctx) {
    rrect(ctx, 26, 30, 48, 62, 8, '#d9d4c2');
    rrect(ctx, 30, 12, 40, 18, 4, '#8e2f2a');
    line(ctx, [[50, 46], [50, 76]], '#a8352e', 11);
    line(ctx, [[36, 61], [64, 61]], '#a8352e', 11);
  },
};

export const HAS_ART = (id) => id in DRAW;

// Spoiled food gets mould blotches, so freshness is visible without numbers.
export function drawItem(ctx, id, x, y, size, fresh = null) {
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = 'round';
  DRAW[id](ctx);
  if (fresh !== null && fresh < 0.25) {
    for (const [mx, my, r] of [[36, 52, 9], [60, 44, 6], [56, 66, 8]]) {
      ellipse(ctx, mx, my, r, r * 0.8, fresh === 0 ? 'rgba(96,140,70,0.92)' : 'rgba(110,125,70,0.55)');
      dots(ctx, [[mx - 2, my - 2], [mx + 3, my + 1]], '#c3d39a', 1.6);
    }
  }
  ctx.restore();
}

const iconCache = new Map();
export function itemIcon(id, fresh = null) {
  const band = fresh === null || fresh >= 0.25 ? 1 : fresh === 0 ? 0 : 0.2;
  const key = `${id}:${band}`;
  if (!iconCache.has(key)) {
    const c = canvas(128, 128);
    drawItem(c.getContext('2d'), id, 64, 64, 120, band === 1 ? null : band);
    iconCache.set(key, c.toDataURL());
  }
  return iconCache.get(key);
}
