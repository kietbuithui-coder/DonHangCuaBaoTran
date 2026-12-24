// What turns up in a cell, and how a floor looks on its bad days. All of it is drawn, none of it written.
import { RIOT_FIRES } from '../data/rooms.js';
import { PAL, glow, ellipse, rrect, poly } from './util.js';
import { drawItem } from './items.js';

const INK = PAL.ink;
const CLEAR = 'rgba(0,0,0,0)';

const line = (ctx, pts, width, color) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.stroke();
};

// A rat, facing the way it runs.
function rat(ctx, x, y, face, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ellipse(ctx, 0, 2, 30, 8, 'rgba(0,0,0,0.3)');
  line(ctx, [[-22, -8], [-40, -4 + Math.sin(t * 12) * 4], [-54, -10]], 4, '#a98474');
  ellipse(ctx, 0, -12, 26, 14, '#5d5148', INK, 3);
  ellipse(ctx, 24, -14, 13, 10, '#6b5e54', INK, 3);
  ellipse(ctx, 20, -25, 6, 6, '#a98474', INK, 2);
  ellipse(ctx, 30, -17, 2.5, 2.5, '#ffce6b');
  for (const lx of [-12, 10]) line(ctx, [[lx, -2], [lx + Math.sin(t * 20 + lx) * 6, 4]], 4, '#a98474');
  ctx.restore();
}

const ART = {
  // A grate in the floor breathing something yellow-grey.
  smoke(ctx, o, t) {
    const { x, y, w, h } = o.hit;
    const cx = x + w / 2;
    ellipse(ctx, cx, y + h - 14, 34, 13, '#14100e', INK, 3);
    for (let i = -2; i <= 2; i++) line(ctx, [[cx + i * 11, y + h - 23], [cx + i * 11, y + h - 6]], 3, '#77695c');
    for (let i = 0; i < 7; i++) {
      const k = (t * 0.45 + i / 7) % 1;
      ellipse(ctx, cx + Math.sin(t + i * 2) * 26 * k, y + h - 18 - k * 150, 12 + k * 30, 10 + k * 22, `rgba(196,190,140,${0.55 * (1 - k)})`);
    }
  },
  // A string let down through the ceiling, an empty tin swinging on it.
  string(ctx, o, t) {
    const x = o.hit.x + o.hit.w / 2 + Math.sin(t * 1.9) * 7;
    const y = o.hit.y + 92;
    line(ctx, [[o.hit.x + o.hit.w / 2, 60], [x, y]], 2.5, '#d8d0ac');
    drawItem(ctx, 'tin', x, y + 16, 40, null);
    // What it is asking for, scratched on a tag.
    rrect(ctx, x - 20, y + 40, 40, 28, 3, '#d8d0ac', INK, 2);
    drawItem(ctx, 'bread', x, y + 54, 24, 1);
  },
  // Three knocks on the side wall, and dust coming off it each time.
  knock(ctx, o, t) {
    const x = o.hit.x + o.hit.w / 2;
    const y = o.hit.y + o.hit.h / 2;
    const beat = (t * 1.1) % 2;
    const n = beat < 1.2 ? Math.floor(beat / 0.4) : -1;
    const k = n >= 0 ? (beat % 0.4) / 0.4 : 1;
    ellipse(ctx, x, y, 14, 18, '#5a5348', INK, 3);
    line(ctx, [[x - 6, y - 12], [x + 3, y - 2], [x - 4, y + 12]], 3, INK);
    if (n < 0) return;
    for (const r of [20, 34]) ellipse(ctx, x, y, r + k * 22, (r + k * 22) * 1.2, CLEAR, `rgba(235,232,214,${0.8 * (1 - k)})`, 3);
    for (let i = 0; i < 3; i++) ellipse(ctx, x - 14 + i * 13, y + 22 + k * 46 + i * 5, 3, 3, `rgba(200,190,170,${1 - k})`);
  },
  // Daylight, or something like it, through a crack far above.
  light(ctx, o, t) {
    const { x, y, w, h } = o.hit;
    const cx = x + w / 2;
    const a = 0.2 + Math.sin(t * 1.3) * 0.05;
    poly(ctx, [[cx - 16, 40], [cx + 16, 40], [cx + w / 2, y + h / 2], [cx - w / 2, y + h / 2]], `rgba(255,236,170,${a * 0.7})`, null);
    ellipse(ctx, cx, y + h / 2, w / 2, h / 3, `rgba(255,236,170,${a + 0.2})`);
    for (let i = 0; i < 6; i++) ellipse(ctx, cx + Math.sin(t * 0.7 + i * 2) * 36, 260 + ((i * 83 + t * 22) % 420), 2.5, 2.5, 'rgba(255,245,200,0.85)');
  },
  parcel(ctx, o, t) {
    const { x, y, w, h } = o.hit;
    ellipse(ctx, x + w / 2, y + h - 4, w / 2, 9, 'rgba(0,0,0,0.35)');
    rrect(ctx, x + 12, y + 10, w - 24, h - 16, 12, '#8d836b', INK, 3);
    line(ctx, [[x + w / 2, y + 11], [x + w / 2 + 3, y + h - 7]], 4, '#4a3a28');
    line(ctx, [[x + 13, y + 26], [x + w - 13, y + 24]], 4, '#4a3a28');
    ellipse(ctx, x + w / 2 + 14, y + 24, 9, 6, `rgba(110,40,30,${0.7 + Math.sin(t * 2) * 0.1})`);
  },
  bag(ctx, o, t) {
    const x = o.hit.x + o.hit.w / 2 + Math.sin(t * 1.6) * 5;
    const y = o.hit.y + 62;
    line(ctx, [[o.hit.x + o.hit.w / 2, 90], [x, y]], 3, '#c9c3a4');
    poly(ctx, [[x - 8, y], [x + 8, y], [x + 25, y + 34], [x + 16, y + 48], [x - 16, y + 48], [x - 25, y + 34]], '#6f6a55', INK, 3);
    line(ctx, [[x - 10, y + 5], [x + 10, y + 5]], 5, '#4a3a28');
    // What it wants is pinned to it.
    rrect(ctx, x - 26, y + 52, 52, 30, 3, '#d8d0ac', INK, 2);
    drawItem(ctx, 'wire', x - 12, y + 67, 24, null);
    drawItem(ctx, 'cloth', x + 13, y + 67, 24, null);
  },
  rats(ctx, o, t) {
    const { x, y, w } = o.hit;
    const k = Math.sin(t * 1.3);
    rat(ctx, x + w / 2 + k * (w / 2 - 40), y + 45 + Math.sin(t * 7) * 2, Math.cos(t * 1.3) >= 0 ? 1 : -1, t);
  },
  leak(ctx, o, t) {
    const x = o.hit.x + o.hit.w / 2;
    const y = o.hit.y + 45;
    ellipse(ctx, x, y, 46, 15, 'rgba(120,180,185,0.45)', 'rgba(190,225,220,0.5)', 2);
    const k = (t * 1.4) % 1;
    ellipse(ctx, x, 90 + (y - 90) * k * k, 4, 9, 'rgba(180,220,215,0.95)');
    if (k < 0.35) ellipse(ctx, x, y, 12 + k * 90, 4 + k * 26, CLEAR, `rgba(200,235,230,${0.8 - k * 2})`, 2);
    ellipse(ctx, x, 90, 20, 7, '#0b1416');
  },
  hand(ctx, o, t) {
    const x = o.hit.x + o.hit.w / 2;
    const y = 232 + Math.sin(t * 2.2) * 3;
    rrect(ctx, 1274, 216, 52, 30, 4, '#020405');
    // Thin arm, open palm.
    line(ctx, [[1300, 232], [x, y + 18]], 13, '#b9997f');
    ellipse(ctx, x, y + 26, 13, 10, '#c3a389', INK, 2);
    for (let i = 0; i < 4; i++) line(ctx, [[x - 9 + i * 6, y + 31], [x - 13 + i * 9, y + 46 + Math.sin(t * 5 + i) * 2]], 5, '#c3a389');
  },
  brick(ctx, o, t, state) {
    const { x, y, w } = o.hit;
    rrect(ctx, x, y + 4, w, 28, 2, '#0b1214');
    rrect(ctx, x + 5, y + 10, w - 4, 26, 3, '#77695c', INK, 3);
    // One scratch for every time it has been opened, and one more.
    for (let i = 0; i <= state.thread; i++) line(ctx, [[x + 14 + i * 7, y + 16], [x + 12 + i * 7, y + 30]], 2.5, '#e4ddc4');
    line(ctx, [[x + w - 6, y + 40], [x + w - 10, y + 52]], 3, 'rgba(228,221,196,0.5)');
  },
};

export function drawHappening(ctx, id, o, t, state, hot) {
  const { x, y, w, h } = o.hit;
  glow(ctx, x + w / 2, y + h / 2, hot ? 90 : 60, '255,235,160', hot ? 0.4 : 0.12 + Math.sin(t * 3) * 0.05);
  ART[id](ctx, o, t, state);
}

// The lamp over the way out tells the day's mood: red spins for a riot, amber for short tempers, a white rag for a truce.
export function drawSignal(ctx, x, y, event, t) {
  if (event === 'truce') {
    line(ctx, [[x - 34, y - 14], [x + 34, y - 14]], 6, PAL.steelLight);
    const sway = Math.sin(t * 1.4) * 5;
    poly(ctx, [[x - 20, y - 14], [x + 20, y - 14], [x + 24 + sway, y + 34], [x + 4 + sway, y + 24], [x - 18 + sway, y + 36]], '#e9e6d6', INK, 3);
    return;
  }
  if (event !== 'riot' && event !== 'tension') return;
  const riot = event === 'riot';
  const k = 0.5 + Math.sin(t * (riot ? 9 : 2)) * 0.5;
  const color = riot ? '224,70,52' : '232,170,60';
  rrect(ctx, x - 16, y - 8, 32, 16, 4, '#26363a', INK, 3);
  ellipse(ctx, x, y - 10, 11, 11, `rgb(${color})`, INK, 3);
  glow(ctx, x, y - 10, 60 + k * (riot ? 200 : 60), color, 0.2 + k * (riot ? 0.35 : 0.2));
}

// Tally in fives, scratched above the cot.
export function drawWeeks(ctx, n) {
  for (let i = 0; i < Math.min(n, 25); i++) {
    const x = 180 + (i % 5) * 9;
    const y = 180 + Math.floor(i / 5) * 24;
    if (i % 5 === 4) line(ctx, [[x - 40, y + 14], [x + 2, y + 2]], 3, '#e4ddc4');
    else line(ctx, [[x, y], [x - 2, y + 18]], 3, '#e4ddc4');
  }
}

// What a riot leaves lying around, and what is still burning.
export function drawRiot(ctx, t) {
  for (const [x, y, a] of [[420, 700, 0.3], [690, 520, -0.8], [980, 790, 1.2], [1180, 640, 0.1]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    rrect(ctx, -34, -5, 68, 10, 2, '#5a4636', INK, 2);
    poly(ctx, [[20, 14], [34, 24], [14, 28]], '#77695c', INK, 2);
    ctx.restore();
  }
  for (const { x, y } of RIOT_FIRES) {
    glow(ctx, x, y - 20, 130, '255,140,50', 0.3 + Math.sin(t * 11 + x) * 0.08);
    for (let i = 0; i < 4; i++) {
      const h = 26 + Math.sin(t * 9 + i * 2 + x) * 10;
      poly(ctx, [[x - 24 + i * 13, y], [x - 16 + i * 13, y - h], [x - 8 + i * 13, y]], i % 2 ? '#ffb03a' : '#e8612c', null);
    }
    rrect(ctx, x - 28, y - 3, 56, 10, 3, '#14100e', INK, 2);
  }
}
