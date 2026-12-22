// Shared Art Bible primitives: one palette, one outline colour, one light direction (upper centre).
export const PAL = {
  ink: '#10171a', tealDeep: '#0c1b1f', teal: '#1d3a3e', tealLight: '#33585a',
  concrete: '#5b6564', concreteDark: '#3c4648', concreteLight: '#7b8582',
  rust: '#6e4330', rustLight: '#9a6241', steel: '#47545a', steelLight: '#77868a',
  lamp: '#f2e3ac', danger: '#8e2f2a', cloth: '#6f6a55', wood: '#6a4d34', woodLight: '#8b6a47',
};

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function path(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

export function poly(ctx, points, fill, stroke = null, width = 3) {
  path(ctx, points);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

export function rrect(ctx, x, y, w, h, r, fill, stroke = PAL.ink, width = 3) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function ellipse(ctx, x, y, rx, ry, fill, stroke = null, width = 3) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function vgrad(ctx, y0, y1, ...colors) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}

export function glow(ctx, x, y, r, color, alpha = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color},${alpha})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// A box seen from the 3/4 camera: top face + front face.
export function box(ctx, x, y, w, depth, height, top, front) {
  rrect(ctx, x, y - height, w, height, 4, front);
  poly(ctx, [[x + 8, y - height - depth], [x + w - 8, y - height - depth], [x + w, y - height], [x, y - height]], top, PAL.ink);
}
