// What a room is built around: pillars, a dividing wall, a counter. Drawn over the same box that stops you.
import { PAL, ellipse, poly, rrect } from './util.js';

const HEIGHT = { pillars: 300, divider: 150, counter: 70, stub: 105 };

export function drawBlock(ctx, o) {
  const h = HEIGHT[o.shape] ?? 100;
  const { x1, y1, x2, y2 } = o;
  ellipse(ctx, (x1 + x2) / 2, y2, (x2 - x1) * 0.62, 14, 'rgba(0,0,0,0.35)');
  // Top, then the face turned to you.
  poly(ctx, [[x1, y1 - h], [x2, y1 - h], [x2, y2 - h], [x1, y2 - h]], o.shape === 'counter' ? '#7b6a4c' : '#6a7576', PAL.ink, 3);
  rrect(ctx, x1, y2 - h, x2 - x1, h, 3, o.shape === 'counter' ? '#5a4a34' : '#465254', PAL.ink, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (let y = y2 - h + 34; y < y2 - 8; y += 36) ctx.fillRect(x1 + 4, y, x2 - x1 - 8, 4);
  // A worn warning stripe at the foot.
  ctx.fillStyle = '#8c7a3c';
  ctx.fillRect(x1 + 3, y2 - 10, x2 - x1 - 6, 6);
}
