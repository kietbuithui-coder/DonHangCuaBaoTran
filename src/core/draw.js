/* Pixel-art drawing primitives & color utilities */
(() => {
  const PP = (globalThis.PP ||= {});

  // ---------- color ----------
  function hex2rgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
    return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
  }
  function rgb2hex(r,g,b) {
    const f = (v)=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0');
    return '#'+f(r)+f(g)+f(b);
  }
  function shade(hex, amt) { // amt -1..1
    const [r,g,b] = hex2rgb(hex);
    if (amt >= 0) return rgb2hex(r+(255-r)*amt, g+(255-g)*amt, b+(255-b)*amt);
    const k = 1+amt;
    return rgb2hex(r*k, g*k, b*k);
  }
  function mix(h1, h2, t) {
    const a = hex2rgb(h1), b = hex2rgb(h2);
    return rgb2hex(a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t);
  }
  function hsl2hex(h, s, l) {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    const c = (1 - Math.abs(2*l - 1)) * s;
    const x = c * (1 - Math.abs((h/60) % 2 - 1));
    const m = l - c/2;
    let r=0,g=0,b=0;
    if (h<60){r=c;g=x;} else if (h<120){r=x;g=c;} else if (h<180){g=c;b=x;}
    else if (h<240){g=x;b=c;} else if (h<300){r=x;b=c;} else {r=c;b=x;}
    return rgb2hex((r+m)*255,(g+m)*255,(b+m)*255);
  }
  function hueDist(h1, h2) {
    let d = Math.abs(((h1 - h2) % 360 + 540) % 360 - 180);
    return d; // 0..180
  }
  function hexHue(hex) {
    const [r,g,b] = hex2rgb(hex).map(v=>v/255);
    const mx = Math.max(r,g,b), mn = Math.min(r,g,b), d = mx-mn;
    if (d < 0.02) return -1;
    let h = 0;
    if (mx === r) h = 60 * (((g-b)/d) % 6);
    else if (mx === g) h = 60 * ((b-r)/d + 2);
    else h = 60 * ((r-g)/d + 4);
    return (h+360)%360;
  }
  function rgba(hex, a) {
    const [r,g,b] = hex2rgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  }

  // ---------- primitives ----------
  function px(ctx, x, y, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }

  function rect(ctx, x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function rectO(ctx, x, y, w, h, c) {
    ctx.fillStyle = c;
    x=Math.round(x); y=Math.round(y); w=Math.round(w); h=Math.round(h);
    ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y+h-1, w, 1);
    ctx.fillRect(x, y, 1, h); ctx.fillRect(x+w-1, y, 1, h);
  }

  function ellipse(ctx, cx, cy, rx, ry, c) {
    ctx.fillStyle = c;
    cx = Math.round(cx); cy = Math.round(cy);
    for (let y = -ry; y <= ry; y++) {
      const t = 1 - (y*y)/(ry*ry);
      if (t < 0) continue;
      const w = Math.floor(rx * Math.sqrt(t));
      ctx.fillRect(cx - w, cy + y, w*2 + 1, 1);
    }
  }

  function ellipseO(ctx, cx, cy, rx, ry, c) {
    ctx.fillStyle = c;
    cx = Math.round(cx); cy = Math.round(cy);
    for (let y = -ry; y <= ry; y++) {
      const t = 1 - (y*y)/(ry*ry);
      if (t < 0) continue;
      const w = Math.floor(rx * Math.sqrt(t));
      ctx.fillRect(cx - w, cy + y, 1, 1);
      if (w > 0) ctx.fillRect(cx + w, cy + y, 1, 1);
    }
  }

  function line(ctx, x0, y0, x1, y1, c, w = 1) {
    ctx.fillStyle = c;
    x0=Math.round(x0); y0=Math.round(y0); x1=Math.round(x1); y1=Math.round(y1);
    const dx = Math.abs(x1-x0), dy = Math.abs(y1-y0);
    const sx = x0<x1?1:-1, sy = y0<y1?1:-1;
    let err = dx - dy;
    let x = x0, y = y0;
    for (let i = 0; i < 4096; i++) {
      if (w <= 1) ctx.fillRect(x, y, 1, 1);
      else ctx.fillRect(x, y, w, w);
      if (x === x1 && y === y1) break;
      const e2 = 2*err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }

  function poly(ctx, pts, c) {
    ctx.fillStyle = c;
    if (!pts.length) return;
    let minY = 1e9, maxY = -1e9;
    for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    minY = Math.floor(minY); maxY = Math.ceil(maxY);
    for (let y = minY; y <= maxY; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i+1)%pts.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
          xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
        }
      }
      xs.sort((p,q)=>p-q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const x0 = Math.round(xs[k]), x1 = Math.round(xs[k+1]);
        ctx.fillRect(x0, y, Math.max(1, x1 - x0 + 1), 1);
      }
    }
  }

  function polyO(ctx, pts, c) {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i+1)%pts.length];
      line(ctx, a[0], a[1], b[0], b[1], c);
    }
  }

  // quadratic bezier sampled points
  function quad(p0, p1, p2, n = 24) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i/n, u = 1-t;
      pts.push([
        u*u*p0[0] + 2*u*t*p1[0] + t*t*p2[0],
        u*u*p0[1] + 2*u*t*p1[1] + t*t*p2[1],
      ]);
    }
    return pts;
  }

  function dashedLine(ctx, pts, c, dash = 2) {
    for (let i = 0; i < pts.length - 1; i++) {
      if (i % dash === 0) line(ctx, pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1], c);
    }
  }

  // Bayer 4x4 ordered dithering
  const BAYER = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
  function ditherAt(x, y) { return (BAYER[y & 3][x & 3] + 0.5) / 16; }

  // vertical gradient with dithered band transition
  function gradRect(ctx, x, y, w, h, c1, c2, bands = 6) {
    for (let i = 0; i < bands; i++) {
      const y0 = y + Math.floor(h*i/bands), y1 = y + Math.floor(h*(i+1)/bands);
      rect(ctx, x, y0, w, y1-y0, mix(c1, c2, i/(bands-1||1)));
      if (i < bands-1) {
        // dither seam
        const cNext = mix(c1, c2, (i+1)/(bands-1||1));
        ctx.fillStyle = cNext;
        for (let yy = y1-2; yy <= y1; yy++)
          for (let xx = x; xx < x+w; xx++)
            if (ditherAt(xx, yy) < 0.5) ctx.fillRect(xx, yy, 1, 1);
      }
    }
  }

  function shadowRect(ctx, x, y, w, h, a = 0.18) {
    ctx.fillStyle = `rgba(43,29,38,${a})`;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function circleO(ctx, cx, cy, r, c) {
    ctx.fillStyle = c;
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
    const steps = Math.max(8, r * 6);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      ctx.fillRect(cx + Math.round(Math.cos(a)*r), cy + Math.round(Math.sin(a)*r), 1, 1);
    }
  }

  function star(ctx, cx, cy, r, c) {
    for (let i = 0; i < 8; i++) {
      const a = i/8 * Math.PI*2;
      line(ctx, cx, cy, cx + Math.cos(a)*r, cy + Math.sin(a)*r, c);
    }
  }

  function heart(ctx, cx, cy, s, c) {
    // s ~ scale: 3 or 5
    if (s <= 3) {
      px(ctx,cx-1,cy-1,c); px(ctx,cx+1,cy-1,c);
      px(ctx,cx-2,cy,c); px(ctx,cx-1,cy,c); px(ctx,cx,cy,c); px(ctx,cx+1,cy,c); px(ctx,cx+2,cy,c);
      px(ctx,cx-1,cy+1,c); px(ctx,cx,cy+1,c); px(ctx,cx+1,cy+1,c);
      px(ctx,cx,cy+2,c);
    } else {
      const p = [
        [0,1,1,0,0,1,1,0],
        [1,1,1,1,1,1,1,1],
        [1,1,1,1,1,1,1,1],
        [0,1,1,1,1,1,1,0],
        [0,0,1,1,1,1,0,0],
        [0,0,0,1,1,0,0,0],
      ];
      for (let yy=0; yy<p.length; yy++)
        for (let xx=0; xx<p[yy].length; xx++)
          if (p[yy][xx]) ctx.fillRect(cx-4+xx*s/2|0, cy-3+yy*s/2|0, Math.ceil(s/2), Math.ceil(s/2));
    }
  }

  PP.draw = {
    hex2rgb, rgb2hex, shade, mix, hsl2hex, hueDist, hexHue, rgba,
    px, rect, rectO, ellipse, ellipseO, line, poly, polyO, quad, dashedLine,
    ditherAt, BAYER, gradRect, shadowRect, circleO, star, heart,
  };
})();