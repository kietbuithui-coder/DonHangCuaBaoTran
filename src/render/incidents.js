// The things lying outside the cell. Each has to read at a glance, with no caption.
import { PAL, glow, ellipse, rrect, poly } from './util.js';
import { drawItem } from './items.js';
import { drawCharacter } from './character.js';
import { createCharacter } from '../systems/character.js';

// The same old man for the whole run.
const elders = new Map();
const elder = (seed) => {
  if (!elders.has(seed)) elders.set(seed, { ...createCharacter(`${seed}:elder`), gender: 'male', hairStyle: 'bald', hairColor: '#cfccc2', shirt: '#8d877a', build: 0.9, height: 0.93 });
  return elders.get(seed);
};

// Tally marks in fives: the days he has counted.
function tally(ctx, x, y, groups) {
  for (let g = 0; g < groups; g++) {
    const gx = x + g * 34;
    for (let i = 0; i < 4; i++) line(ctx, [[gx + i * 6, y - 10], [gx + i * 6 - 2, y + 8]], 3, 'rgba(235,232,214,0.8)');
    line(ctx, [[gx - 5, y + 3], [gx + 23, y - 6]], 3, 'rgba(235,232,214,0.8)');
  }
}

const SCENES = {
  elder_tally(ctx, x, y, t, seed) {
    tally(ctx, x + 40, y + 4, 4);
    drawCharacter(ctx, x, y, elder(seed), { pose: 'search', face: 'right', t: t * 0.35, weak: 0.7 });
  },
  elder_hurt(ctx, x, y, t, seed) {
    ellipse(ctx, x + 14, y + 2, 70, 18, 'rgba(110,30,24,0.55)');
    ctx.save();
    ctx.translate(x + 74, y - 14);
    ctx.rotate(-Math.PI / 2 + 0.05);
    drawCharacter(ctx, 0, 0, elder(seed), { pose: 'idle', face: 'down', t: Math.sin(t * 1.2) * 0.05, weak: 1, scale: 0.9 });
    ctx.restore();
  },
  elder_show(ctx, x, y, t, seed) {
    drawCharacter(ctx, x, y, elder(seed), { pose: 'grab', face: 'right', t, weak: 0.5 });
    // The rope, coiled in his hands.
    for (const r of [20, 14, 8]) ellipse(ctx, x + 56, y - 108, r, r * 0.7, CLEAR, '#b99a62', 4);
  },
  elder_gone(ctx, x, y) {
    rrect(ctx, x - 74, y - 22, 140, 30, 8, '#4b473d', INK, 3);
    ellipse(ctx, x + 34, y - 10, 20, 11, '#8d877a', INK, 3);
    tally(ctx, x - 62, y + 24, 4);
    line(ctx, [[x + 40, y + 26], [x + 70, y + 26]], 5, 'rgba(235,232,214,0.8)');
  },
};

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

// (x, y) is the middle of the thing where it touches the floor.
const ART = {
  // A table on its side and everything that was being hoarded behind it.
  hoard(ctx, x, y, t) {
    ellipse(ctx, x, y + 8, 110, 20, 'rgba(0,0,0,0.4)');
    ctx.save();
    ctx.translate(x - 26, y - 42);
    ctx.rotate(-0.16);
    rrect(ctx, -68, -34, 136, 62, 5, '#5a4636', INK, 3);
    line(ctx, [[-50, -34], [-58, -70]], 10, '#4d3a26');
    line(ctx, [[46, -34], [54, -70]], 10, '#4d3a26');
    ctx.restore();
    for (const [id, dx, dy] of [['can', 20, -22], ['ration', 52, -10], ['can', 70, 4], ['cloth', 30, 2], ['wire', -4, 6], ['biscuit', -48, 8]]) drawItem(ctx, id, x + dx, y + dy, 34, id === 'biscuit' ? 1 : null);
    glow(ctx, x + 10, y - 30, 90, '255,215,120', 0.18 + Math.sin(t * 3) * 0.08);
  },
  // Somebody's bench and mattress, well alight, with a tin showing behind.
  barricade(ctx, x, y, t) {
    ellipse(ctx, x, y + 6, 92, 18, 'rgba(0,0,0,0.4)');
    drawItem(ctx, 'ration', x + 4, y - 38, 34, 1);
    line(ctx, [[x - 74, y - 2], [x + 56, y - 34]], 15, '#4d3a26');
    line(ctx, [[x - 52, y - 40], [x + 76, y - 4]], 15, '#5a4636');
    rrect(ctx, x - 66, y - 16, 128, 22, 8, '#5a5348', INK, 3);
    glow(ctx, x, y - 24, 120, '255,130,50', 0.35 + Math.sin(t * 11) * 0.08);
    for (let i = 0; i < 6; i++) {
      const h = 30 + Math.sin(t * 9 + i * 2.1) * 14;
      const fx = x - 60 + i * 22;
      poly(ctx, [[fx - 10, y - 8], [fx, y - 8 - h], [fx + 10, y - 8]], i % 2 ? '#ffb03a' : '#e8612c', null);
    }
  },
  crate(ctx, x, y) {
    ellipse(ctx, x, y + 4, 74, 16, 'rgba(0,0,0,0.35)');
    ctx.save();
    ctx.translate(x - 12, y - 22);
    ctx.rotate(-0.3);
    rrect(ctx, -38, -26, 70, 52, 4, '#6b5236', INK, 3);
    line(ctx, [[-36, -22], [30, 22]], 6, '#4d3a26');
    rrect(ctx, -26, -10, 26, 16, 2, '#2f3a2a', INK, 2); // the guards' stencil
    ellipse(ctx, -13, -2, 4, 4, '#d5b84a');
    ctx.restore();
    drawItem(ctx, 'can', x + 40, y - 6, 34, null);
    drawItem(ctx, 'biscuit', x + 62, y + 4, 34, 1);
  },
  starved(ctx, x, y, t) {
    ellipse(ctx, x, y + 2, 86, 16, 'rgba(0,0,0,0.35)');
    rrect(ctx, x - 62, y - 30, 100, 30, 14, '#5a5348', INK, 3);
    line(ctx, [[x + 34, y - 12], [x + 76, y - 6]], 13, '#3a352d');
    ellipse(ctx, x - 72, y - 24, 19, 18, '#b9997f', INK, 3);
    line(ctx, [[x - 78, y - 24], [x - 68, y - 22]], 3, INK);
    // A hand that still opens.
    line(ctx, [[x - 30, y - 14], [x - 14, y - 40 - Math.sin(t * 1.7) * 5]], 9, '#b9997f');
    ellipse(ctx, x - 12, y - 44 - Math.sin(t * 1.7) * 5, 9, 7, '#c3a389', INK, 2);
  },
  keys(ctx, x, y, t) {
    ellipse(ctx, x, y - 6, 20, 12, CLEAR, '#c9b35a', 5);
    for (const [a, l] of [[0.2, 34], [0.9, 30], [1.6, 36]]) {
      const ex = x + Math.cos(a) * l;
      const ey = y - 4 + Math.sin(a) * l * 0.45;
      line(ctx, [[x + 8, y - 2], [ex, ey]], 5, '#c9b35a');
      line(ctx, [[ex, ey], [ex + 1, ey + 8]], 4, '#c9b35a');
    }
    const k = (t * 0.8) % 1;
    if (k < 0.3) glow(ctx, x + 14, y - 8, 26, '255,245,190', 0.9 - k * 3);
  },
  candles(ctx, x, y, t) {
    ellipse(ctx, x, y + 2, 66, 16, 'rgba(90,40,100,0.45)');
    drawItem(ctx, 'bread', x - 4, y - 8, 38, 1);
    drawItem(ctx, 'water', x + 24, y - 12, 34, null);
    for (const [dx, h] of [[-44, 30], [-26, 20], [50, 26]]) {
      rrect(ctx, x + dx - 5, y - h, 10, h, 3, '#d8d0b0', INK, 2);
      const f = Math.sin(t * 9 + dx) * 2;
      ellipse(ctx, x + dx + f * 0.5, y - h - 8, 4, 8 + f, '#ffb84a');
      glow(ctx, x + dx, y - h - 8, 34, '255,170,70', 0.35);
    }
  },
  burst(ctx, x, y, t) {
    line(ctx, [[x - 70, y - 6], [x + 70, y - 6]], 18, PAL.rust);
    for (const dx of [-52, 52]) rrect(ctx, x + dx - 8, y - 18, 16, 24, 3, PAL.steel, INK, 3);
    line(ctx, [[x - 8, y - 12], [x, y], [x + 8, y - 11]], 4, INK);
    for (let i = 0; i < 9; i++) {
      const k = (t * 1.3 + i / 9) % 1;
      ellipse(ctx, x + (i - 4) * 13 * k, y - 12 - Math.sin(k * Math.PI) * (50 + (i % 3) * 18), 3.5, 5, `rgba(185,225,225,${1 - k * 0.6})`);
    }
    ellipse(ctx, x, y + 14, 70, 14, 'rgba(120,180,185,0.4)');
  },
  chalk(ctx, x, y) {
    const c = 'rgba(235,232,214,0.85)';
    line(ctx, [[x - 56, y - 4], [x + 34, y - 4]], 7, c);
    line(ctx, [[x + 14, y - 22], [x + 40, y - 4], [x + 14, y + 14]], 7, c);
    for (let i = 0; i < 3; i++) line(ctx, [[x - 52 + i * 14, y + 10], [x - 56 + i * 14, y + 24]], 4, c);
  },
  loose(ctx, x, y, t) {
    poly(ctx, [[x - 48, y - 24], [x + 44, y - 24], [x + 54, y + 12], [x - 58, y + 12]], '#0b1214', INK, 3);
    poly(ctx, [[x - 44, y - 30], [x + 46, y - 24], [x + 54, y + 6], [x - 52, y + 2]], '#596364', INK, 3);
    line(ctx, [[x - 20, y - 16], [x + 4, y - 4], [x - 6, y + 2]], 3, 'rgba(235,232,214,0.85)');
    glow(ctx, x, y - 6, 60, '255,235,160', 0.2 + Math.sin(t * 3) * 0.08);
  },
};

export function drawIncident(ctx, id, o, t, hot, seed) {
  const x = o.hit.x + o.hit.w / 2;
  const y = o.hit.y + 74;
  glow(ctx, x, y - 14, hot ? 110 : 80, '255,235,160', hot ? 0.35 : 0.1);
  (ART[id] ?? SCENES[id])(ctx, x, y, t, seed);
}
