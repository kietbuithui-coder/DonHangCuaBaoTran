/* FACE ART: layered cat-face renderer + pixel brush engine + masks + particles + snapshots.
   All layers are independent 150x170 canvases composited through pre-baked zone masks. */
(() => {
  const PP = (globalThis.PP ||= {});
  const W = 150, H = 170;

  function mkCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return { cv: c, ctx: x };
  }

  // ---------- masks (baked white shapes with alpha) ----------
  function buildMask(shapes) {
    const { cv, ctx } = mkCanvas(W, H);
    ctx.fillStyle = '#fff';
    const D = PP.draw;
    for (const sh of shapes) {
      if (sh.t === 'e') D.ellipse(ctx, sh.cx, sh.cy, sh.rx, sh.ry, '#fff');
      else if (sh.t === 'c') D.ellipse(ctx, sh.cx, sh.cy, sh.r, sh.r, '#fff');
      else if (sh.t === 'p') D.poly(ctx, sh.pts, '#fff');
      else if (sh.t === 'r') D.rect(ctx, sh.x, sh.y, sh.w, sh.h, '#fff');
      else if (sh.t === 'l') { for (let i = 0; i < sh.pts.length - 1; i++) D.line(ctx, sh.pts[i][0], sh.pts[i][1], sh.pts[i + 1][0], sh.pts[i + 1][1], '#fff', sh.w || 3); }
    }
    return cv;
  }

  function buildSubMask(baseCv, subCv) {
    // base minus subs (destination-out)
    const ctx = baseCv.getContext('2d');
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(subCv, 0, 0);
    ctx.restore();
    return baseCv;
  }

  const G = () => PP.geo;

  function makeMasks() {
    const g = G(); const D = PP.draw;
    const m = {};
    // head (with ears)
    m.head = buildMask([
      { t: 'p', pts: g.earL }, { t: 'p', pts: g.earR },
      { t: 'e', cx: g.head.cx, cy: g.head.cy, rx: g.head.rx, ry: g.head.ry },
    ]);
    // face = head minus eyes, lips(outer), nostril
    const faceBase = buildMask([{ t: 'e', cx: g.head.cx, cy: g.head.cy, rx: g.head.rx, ry: g.head.ry }]);
    buildSubMask(faceBase, buildMask([
      { t: 'e', cx: g.eyeL.cx, cy: g.eyeL.cy, rx: g.eyeL.rx + 1, ry: g.eyeL.ry + 1 },
      { t: 'e', cx: g.eyeR.cx, cy: g.eyeR.cy, rx: g.eyeR.rx + 1, ry: g.eyeR.ry + 1 },
      { t: 'p', pts: g.lipsOuter },
    ]));
    m.face = faceBase;
    m.prep = buildMask([{ t: 'e', cx: g.head.cx, cy: g.head.cy, rx: g.head.rx - 2, ry: g.head.ry - 2 }]);
    m.concealer = buildMask([
      { t: 'e', cx: g.concUnderL.cx, cy: g.concUnderL.cy, rx: g.concUnderL.rx, ry: g.concUnderL.ry },
      { t: 'e', cx: g.concUnderR.cx, cy: g.concUnderR.cy, rx: g.concUnderR.rx, ry: g.concUnderR.ry },
      { t: 'e', cx: g.concNose.cx, cy: g.concNose.cy, rx: g.concNose.rx, ry: g.concNose.ry },
      { t: 'e', cx: g.concChin.cx, cy: g.concChin.cy, rx: g.concChin.rx, ry: g.concChin.ry },
    ]);
    m.powder = buildMask([{ t: 'e', cx: g.head.cx, cy: g.head.cy, rx: g.head.rx - 1, ry: g.head.ry - 1 }]);
    m.contour = buildMask([
      { t: 'e', cx: g.contourL.cx, cy: g.contourL.cy, rx: g.contourL.rx, ry: g.contourL.ry },
      { t: 'e', cx: g.contourR.cx, cy: g.contourR.cy, rx: g.contourR.rx, ry: g.contourR.ry },
      { t: 'e', cx: g.contourF.cx, cy: g.contourF.cy, rx: g.contourF.rx, ry: g.contourF.ry },
    ]);
    m.blushL = buildMask([{ t: 'c', cx: g.blushL.cx, cy: g.blushL.cy, r: g.blushL.r }]);
    m.blushR = buildMask([{ t: 'c', cx: g.blushR.cx, cy: g.blushR.cy, r: g.blushR.r }]);
    m.highlight = buildMask([
      { t: 'r', x: g.hlNose.x, y: g.hlNose.y, w: g.hlNose.w, h: g.hlNose.h },
      { t: 'c', cx: g.hlCheekL.cx, cy: g.hlCheekL.cy, r: g.hlCheekL.r },
      { t: 'c', cx: g.hlCheekR.cx, cy: g.hlCheekR.cy, r: g.hlCheekR.r },
      { t: 'c', cx: g.hlCupid.cx, cy: g.hlCupid.cy, r: g.hlCupid.r },
    ]);
    m.lidL = buildMask([{ t: 'e', cx: g.lidL.cx, cy: g.lidL.cy, rx: g.lidL.rx, ry: g.lidL.ry }]);
    m.lidR = buildMask([{ t: 'e', cx: g.lidR.cx, cy: g.lidR.cy, rx: g.lidR.rx, ry: g.lidR.ry }]);
    m.browL = buildMask([{ t: 'e', cx: g.browBandL.cx, cy: g.browBandL.cy, rx: g.browBandL.rx, ry: g.browBandL.ry }]);
    m.browR = buildMask([{ t: 'e', cx: g.browBandR.cx, cy: g.browBandR.cy, rx: g.browBandR.rx, ry: g.browBandR.ry }]);
    // liner corridor: lids extended down + wing strokes
    m.liner = buildMask([
      { t: 'e', cx: g.eyeL.cx, cy: g.lidL.cy + 4, rx: g.eyeL.rx + 2, ry: g.eyeL.ry + 2 },
      { t: 'e', cx: g.eyeR.cx, cy: g.lidR.cy + 4, rx: g.eyeR.rx + 2, ry: g.eyeR.ry + 2 },
      { t: 'l', pts: g.wingL, w: 5 }, { t: 'l', pts: g.wingR, w: 5 },
    ]);
    m.lip = buildMask([{ t: 'p', pts: g.lips }]);
    m.lipOuter = buildMask([{ t: 'p', pts: g.lipsOuter }]);
    return m;
  }

  // pixel lists for coverage sampling
  function maskPixels(maskCv) {
    const d = maskCv.getContext('2d').getImageData(0, 0, W, H).data;
    const pts = [];
    for (let i = 0, p = 3; p < d.length; i++, p += 4) if (d[p] > 100) pts.push(i % W, (i / W) | 0);
    return pts; // flat [x,y,x,y...]
  }

  // ---------- layers ----------
  const LAYER_ORDER = [
    ['dirt', 'head'],
    ['prep', 'prep'],
    ['foundation', 'face'],
    ['concealer', 'concealer'],
    ['powder', 'powder'],
    ['contour', 'contour'],
    ['blushL', 'blushL'], ['blushR', 'blushR'],
    ['highlight', 'highlight'],
    ['shadowL', 'lidL'], ['shadowR', 'lidR'],
    ['browL', 'browL'], ['browR', 'browR'],
    ['liner', 'liner'],
    ['lip', 'lipOuter'],
  ];

  function mkLayer() {
    const { cv, ctx } = mkCanvas(W, H);
    return { cv, ctx, img: ctx.createImageData(W, H) };
  }

  // ---------- base face painter ----------
  function paintBase(prof, seed) {
    const g = G(); const D = PP.draw;
    const { cv, ctx } = mkCanvas(W, H);
    const rng = PP.makeRng(seed);
    const fur = prof.fur, fur2 = prof.fur2, ink = PP.pal.ink;
    const light = D.mix(fur, '#ffffff', 0.55);

    // ears
    D.poly(ctx, g.earL, fur); D.polyO(ctx, g.earL, ink);
    D.poly(ctx, g.earR, fur); D.polyO(ctx, g.earR, ink);
    D.poly(ctx, g.earInL, D.mix(fur, '#e89aa8', 0.6));
    D.poly(ctx, g.earInR, D.mix(fur, '#e89aa8', 0.6));

    // head
    D.ellipse(ctx, g.head.cx, g.head.cy, g.head.rx, g.head.ry, fur);
    // cheek fluff
    D.poly(ctx, [[27, 96], [20, 102], [29, 104]], fur);
    D.poly(ctx, [[27, 104], [21, 110], [31, 110]], fur);
    D.poly(ctx, [[123, 96], [130, 102], [121, 104]], fur);
    D.poly(ctx, [[123, 104], [129, 110], [119, 110]], fur);

    // patterns clipped to head
    ctx.save();
    ctx.beginPath(); ctx.ellipse(g.head.cx, g.head.cy, g.head.rx, g.head.ry, 0, 0, Math.PI * 2); ctx.clip();
    if (prof.pattern === 'tabby') {
      const dark = D.shade(fur, -0.22);
      // forehead M stripes
      for (const dx of [-10, 0, 10]) D.line(ctx, 75 + dx, 50, 75 + dx * 0.6, 62, dark, 2);
      // side stripes
      for (let i = 0; i < 3; i++) {
        D.line(ctx, 26, 78 + i * 9, 40, 76 + i * 9, dark, 2);
        D.line(ctx, 124, 78 + i * 9, 110, 76 + i * 9, dark, 2);
      }
    } else if (prof.pattern === 'tuxedo') {
      // white blaze + muzzle/chin
      D.poly(ctx, [[66, 52], [84, 52], [80, 96], [70, 96]], light);
      D.ellipse(ctx, 75, 116, 30, 20, light);
    } else if (prof.pattern === 'calico') {
      D.ellipse(ctx, 50, 66, 16, 12, '#e8a355');
      D.ellipse(ctx, 102, 74, 13, 10, D.shade(fur2, -0.1));
      D.ellipse(ctx, 62, 118, 12, 8, '#e8a355');
      if (prof.fur !== '#e8a355') D.ellipse(ctx, 95, 55, 10, 7, '#e8a355');
    } else if (prof.pattern === 'pointed') {
      const dk = D.shade(fur2, -0.05);
      D.poly(ctx, g.earL, dk); D.poly(ctx, g.earR, dk);
      D.ellipse(ctx, 75, 118, 26, 14, dk);
      D.polyO(ctx, g.earL, ink); D.polyO(ctx, g.earR, ink);
    } else if (prof.pattern === 'bicolor') {
      D.ellipse(ctx, 75, 120, 34, 22, light);
      D.poly(ctx, [[68, 46], [82, 46], [78, 100], [72, 100]], light);
    }
    ctx.restore();

    // head outline
    D.ellipseO(ctx, g.head.cx, g.head.cy, g.head.rx, g.head.ry, ink);
    // soft bottom shading
    ctx.save();
    ctx.beginPath(); ctx.ellipse(g.head.cx, g.head.cy, g.head.rx, g.head.ry, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = D.rgba('#2b1d26', 0.07);
    ctx.beginPath(); ctx.ellipse(75, 136, 42, 10, 0, 0, Math.PI * 2); ctx.fill();

    // muzzle
    D.ellipse(ctx, g.muzzle.cx, g.muzzle.cy, g.muzzle.rx, g.muzzle.ry, light);

    // eyes
    drawEyeBase(ctx, g.eyeL, prof, 1);
    drawEyeBase(ctx, g.eyeR, prof, -1);

    // nose
    D.poly(ctx, [[70.5, 98], [79.5, 98], [75, 104.5]], '#d98a94');
    D.polyO(ctx, [[70.5, 98], [79.5, 98], [75, 104.5]], D.shade('#d98a94', -0.35));
    D.px(ctx, 72, 99, '#f2b8c0');
    // philtrum + mouth
    D.line(ctx, 75, 105, 75, 109, D.shade(fur, -0.4));
    const mq = D.quad([67.5, 109], [71.5, 112.6], [75, 109.6], 8);
    const mq2 = D.quad([75, 109.6], [78.5, 112.6], [82.5, 109], 8);
    for (const p of mq.concat(mq2)) D.px(ctx, p[0], p[1], D.shade(fur, -0.45));
    // whisker dots
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++)
      D.px(ctx, 75 + s * (8 + (i % 2)), 107 + i * 3, D.shade(fur, -0.3));
    // whiskers
    for (const s of [-1, 1]) {
      const ex = 75 + s * 24;
      D.line(ctx, ex, 105, ex + s * 20, 100, 'rgba(255,252,244,0.9)');
      D.line(ctx, ex, 110, ex + s * 21, 110, 'rgba(255,252,244,0.9)');
      D.line(ctx, ex, 115, ex + s * 19, 120, 'rgba(255,252,244,0.9)');
    }
    return cv;
  }

  function drawEyeBase(ctx, e, prof, dir) {
    const D = PP.draw; const ink = PP.pal.ink;
    // sclera
    D.ellipse(ctx, e.cx, e.cy, e.rx, e.ry, '#fdf6ee');
    // iris
    D.ellipse(ctx, e.cx + dir * 0.5, e.cy, 6.5, 6.5, prof.eye);
    D.ellipse(ctx, e.cx + dir * 0.5, e.cy, 6.5, 6.5, 'rgba(0,0,0,0)');
    D.ellipseO(ctx, e.cx + dir * 0.5, e.cy, 6.5, 6.5, D.shade(prof.eye, -0.35));
    // pupil
    D.ellipse(ctx, e.cx + dir * 0.5, e.cy, 2.2, 3.4, ink);
    // highlights
    D.px(ctx, e.cx - 2, e.cy - 3, '#ffffff'); D.px(ctx, e.cx - 1, e.cy - 3, '#ffffff');
    D.px(ctx, e.cx + 2, e.cy + 2, 'rgba(255,255,255,0.7)');
    // upper lash line (thick)
    const top = D.quad([e.cx - e.rx, e.cy + 1], [e.cx, e.cy - e.ry - 2.5], [e.cx + e.rx, e.cy + 1], 14);
    for (const p of top) { D.px(ctx, p[0], p[1], ink); D.px(ctx, p[0], p[1] + 1, ink); }
    // lower line thin
    const bot = D.quad([e.cx - e.rx + 1, e.cy + 2], [e.cx, e.cy + e.ry + 0.5], [e.cx + e.rx - 1, e.cy + 2], 10);
    for (const p of bot) D.px(ctx, p[0], p[1], D.rgba('#2b1d26', 0.55));
    // eye outline
    D.ellipseO(ctx, e.cx, e.cy, e.rx, e.ry, ink);
  }

  // ---------- brush engine ----------
  function flush(L) { L.ctx.putImageData(L.img, 0, 0); }

  function dab(L, x, y, o) {
    const size = o.size || 6, pressure = o.pressure !== undefined ? o.pressure : 0.8;
    const alpha = o.alpha !== undefined ? o.alpha : 0.8;
    const mode = o.mode || 'paint';
    const col = o.color || [200, 120, 120];
    const img = L.img, d = img.data;
    const r = Math.max(1, size / 2);
    const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(W - 1, Math.ceil(x + r));
    const y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(H - 1, Math.ceil(y + r));
    const D = PP.draw;

    if (mode === 'blend') {
      // box-blur mix within radius using a copy of the region
      const rw = x1 - x0 + 1, rh = y1 - y0 + 1;
      const copy = new Uint8ClampedArray(d.buffer.slice(d.byteOffset + y0 * W * 4, d.byteOffset + (y1 + 1) * W * 4));
      const strength = Math.min(1, pressure * 0.55);
      for (let py = y0; py <= y1; py++) for (let px2 = x0; px2 <= x1; px2++) {
        const dist = Math.hypot(px2 - x, py - y);
        if (dist > r) continue;
        const fall = Math.pow(1 - dist / r, 1.2);
        // average 3x3 neighborhood from copy
        let sr = 0, sg = 0, sb = 0, sa = 0, n = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const nx = px2 + ox, ny = py + oy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const ii = ((ny - y0) * W + nx) * 4;
          sr += copy[ii]; sg += copy[ii + 1]; sb += copy[ii + 2]; sa += copy[ii + 3]; n++;
        }
        if (!n) continue;
        const k = strength * fall;
        const ii = ((py - y0) * W + px2) * 4;
        d[ii] += (sr / n - d[ii]) * k;
        d[ii + 1] += (sg / n - d[ii + 1]) * k;
        d[ii + 2] += (sb / n - d[ii + 2]) * k;
      }
      flush(L);
      return;
    }

    for (let py = y0; py <= y1; py++) {
      for (let px2 = x0; px2 <= x1; px2++) {
        const dist = Math.hypot(px2 - x, py - y);
        if (dist > r) continue;
        const fall = Math.pow(1 - dist / r, 1.5);
        const ii = (py * W + px2) * 4;
        const da = d[ii + 3];
        if (mode === 'erase') {
          const k = Math.min(1, fall * pressure * 1.6);
          d[ii + 3] = da * (1 - k);
        } else {
          let a = fall * pressure * alpha;
          if (a <= 0.01) continue;
          // quantize to pixel-art alpha levels
          a = Math.round(a * 6) / 6;
          if (a < 1) {
            // ordered dither for soft edges
            if (D.ditherAt(px2, py) > a * 1.35) continue;
          }
          const sa = a;
          const daN = da / 255;
          const outA = sa + daN * (1 - sa);
          if (outA <= 0.004) { d[ii + 3] = 0; continue; }
          d[ii]     = (col[0] * sa + d[ii]     * daN * (1 - sa)) / outA;
          d[ii + 1] = (col[1] * sa + d[ii + 1] * daN * (1 - sa)) / outA;
          d[ii + 2] = (col[2] * sa + d[ii + 2] * daN * (1 - sa)) / outA;
          d[ii + 3] = outA * 255;
        }
      }
    }
    flush(L);
  }

  function stamp(L, x, y, r, col, alpha) {
    const d = L.img.data;
    for (let py = Math.floor(y - r); py <= Math.ceil(y + r); py++)
      for (let px = Math.floor(x - r); px <= Math.ceil(x + r); px++) {
        if (px < 0 || py < 0 || px >= W || py >= H) continue;
        if (Math.hypot(px - x, py - y) > r) continue;
        const ii = (py * W + px) * 4;
        const a = alpha !== undefined ? alpha : 0.9;
        const da = d[ii + 3] / 255;
        const outA = a + da * (1 - a);
        d[ii] = (col[0] * a + d[ii] * da * (1 - a)) / outA;
        d[ii + 1] = (col[1] * a + d[ii + 1] * da * (1 - a)) / outA;
        d[ii + 2] = (col[2] * a + d[ii + 2] * da * (1 - a)) / outA;
        d[ii + 3] = outA * 255;
      }
    flush(L);
  }

  // ---------- build session ----------
  function build(prof, seed) {
    seed = seed || 12345;
    const masks = makeMasks();
    const layers = {};
    for (const [name] of LAYER_ORDER) layers[name] = mkLayer();
    const maskPix = {};
    for (const k in masks) maskPix[k] = maskPixels(masks[k]);

    const s = {
      prof, seed,
      base: paintBase(prof, seed),
      masks, maskPix, layers,
      particles: [],
      expression: 'neutral',
      lashes: { L: { up: 0, lo: 0, n: 0 }, R: { up: 0, lo: 0, n: 0 }, falseL: false, falseR: false },
      zoneProg: {},
      strokes: {},
      dirtCoverage: 1,
      scratch: mkCanvas(W, H),
      undoStack: [],
    };

    // dirt blobs
    const rng = PP.makeRng(seed ^ 0xbeef);
    const g = G();
    const blobs = [];
    for (let i = 0; i < 7; i++) {
      const a = rng() * Math.PI * 2, rr = rng() * 34;
      blobs.push({ x: 75 + Math.cos(a) * rr * 1.1, y: 92 + Math.sin(a) * rr, r: 4 + rng() * 5 });
    }
    for (const b of blobs) {
      const col = PP.draw.hex2rgb('#6b5540');
      stamp(layers.dirt, b.x, b.y, b.r, col, 0.5);
      for (let i = 0; i < 6; i++) {
        const a = rng() * Math.PI * 2, dd = rng() * b.r;
        stamp(layers.dirt, b.x + Math.cos(a) * dd, b.y + Math.sin(a) * dd, 1, PP.draw.hex2rgb('#4a3a2c'), 0.6);
      }
    }
    s.dirtCoverage = coverage(layers.dirt, 'head').avg;
    return s;
  }

  // ---------- coverage ----------
  function coverage(L, maskName, s, gridN) {
    const pts = s ? s.maskPix[maskName] : null;
    if (!pts || !pts.length) return { avg: 0, cells: [], missed: 0, uniformity: 1, n: 0 };
    const d = L.img.data;
    gridN = gridN || 3;
    // grid bounds from pts
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (let i = 0; i < pts.length; i += 2) {
      minX = Math.min(minX, pts[i]); maxX = Math.max(maxX, pts[i]);
      minY = Math.min(minY, pts[i + 1]); maxY = Math.max(maxY, pts[i + 1]);
    }
    const cw = (maxX - minX + 1) / gridN, ch = (maxY - minY + 1) / gridN;
    const cells = Array.from({ length: gridN * gridN }, () => ({ sum: 0, n: 0 }));
    let sum = 0, cnt = 0;
    for (let i = 0; i < pts.length; i += 2) {
      const x = pts[i], y = pts[i + 1];
      const a = d[(y * W + x) * 4 + 3] / 255;
      sum += a; cnt++;
      const cx = Math.min(gridN - 1, Math.floor((x - minX) / cw));
      const cy = Math.min(gridN - 1, Math.floor((y - minY) / ch));
      const c = cells[cy * gridN + cx];
      c.sum += a; c.n++;
    }
    const avg = cnt ? sum / cnt : 0;
    const cellAvg = cells.filter(c => c.n >= 3).map(c => c.sum / c.n);
    const missed = cellAvg.filter(v => v < 0.3).length;
    const mean = cellAvg.length ? cellAvg.reduce((a, b) => a + b, 0) / cellAvg.length : 0;
    let sd = 0;
    if (cellAvg.length > 1 && mean > 0.001) {
      sd = Math.sqrt(cellAvg.reduce((a, b) => a + (b - mean) * (b - mean), 0) / cellAvg.length);
    }
    const uniformity = mean > 0.001 ? Math.max(0, Math.min(1, 1 - sd / (mean + 0.25))) : 0;
    return { avg, cells: cellAvg, missed, uniformity, n: cnt };
  }

  function spillRatio(L, insidePts, outsideCheck) {
    // count painted pixels outside `inside` set but inside region
    const d = L.img.data;
    let out = 0, tot = 0;
    const set = new Set();
    for (let i = 0; i < insidePts.length; i += 2) set.add(insidePts[i] + ',' + insidePts[i + 1]);
    for (let i = 0; i < outsideCheck.length; i += 2) {
      const x = outsideCheck[i], y = outsideCheck[i + 1];
      const a = d[(y * W + x) * 4 + 3] / 255;
      if (a > 0.25) { tot++; if (!set.has(x + ',' + y)) out++; }
    }
    return tot ? out / tot : 0;
  }

  // ---------- particles ----------
  function addParticles(s, kind, x, y, n = 6, opt = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = opt.spd !== undefined ? opt.spd : (0.2 + Math.random() * 0.8);
      s.particles.push({
        x, y, vx: Math.cos(a) * sp * (opt.dirX !== undefined ? Math.abs(Math.cos(a)) * (opt.dirX > 0 ? 1 : -1) + opt.dirX : 1) * (opt.vx !== undefined ? opt.vx : 1),
        vy: opt.vy !== undefined ? opt.vy : Math.sin(a) * sp,
        life: opt.life || (0.4 + Math.random() * 0.5), max: 1,
        color: opt.color || (kind === 'puff' ? '#efe3cf' : kind === 'spray' ? '#dceef0' : kind === 'sparkle' ? '#f3d491' : '#c98b8b'),
        size: opt.size || 1, grav: opt.grav || 0, kind,
      });
      s.particles[s.particles.length - 1].max = s.particles[s.particles.length - 1].life;
    }
  }

  function updateParticles(s, dt) {
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const p = s.particles[i];
      p.life -= dt;
      if (p.life <= 0) { s.particles.splice(i, 1); continue; }
      p.x += p.vx * dt * 30; p.y += p.vy * dt * 30;
      p.vy += (p.grav || 0) * dt;
    }
  }

  function drawParticles(ctx, s) {
    for (const p of s.particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      if (p.kind === 'sparkle') {
        PP.draw.px(ctx, p.x, p.y - 1, p.color); PP.draw.px(ctx, p.x, p.y + 1, p.color);
        PP.draw.px(ctx, p.x - 1, p.y, p.color); PP.draw.px(ctx, p.x + 1, p.y, p.color);
        PP.draw.px(ctx, p.x, p.y, '#fff8ee');
      } else if (p.kind === 'heart') {
        PP.draw.heart(ctx, p.x, p.y, 3, p.color);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- expressions ----------
  function applyExpression(ctx, s, expr, t) {
    const g = G(); const D = PP.draw; const ink = PP.pal.ink;
    const fur = s.prof.fur;
    expr = expr || s.expression;
    const eyesOpen = expr !== 'happy' && expr !== 'wink2';
    if (expr === 'happy' || expr === 'wink2') {
      // closed happy arcs over eyes (^^)
      for (const e of [g.eyeL, g.eyeR]) {
        D.ellipse(ctx, e.cx, e.cy, e.rx + 0.5, e.ry + 0.5, D.mix(fur, '#ffffff', 0.1));
        const arc = D.quad([e.cx - e.rx + 1, e.cy + 1], [e.cx, e.cy - e.ry], [e.cx + e.rx - 1, e.cy + 1], 10);
        for (const p of arc) { D.px(ctx, p[0], p[1], ink); D.px(ctx, p[0], p[1] + 1, ink); }
      }
    }
    if (expr === 'wink2') {
      // right eye open again
      const e = g.eyeR;
      D.ellipse(ctx, e.cx, e.cy, e.rx, e.ry, '#fdf6ee');
      D.ellipse(ctx, e.cx, e.cy, 6, 6, s.prof.eye);
      D.ellipseO(ctx, e.cx, e.cy, 6, 6, D.shade(s.prof.eye, -0.35));
      D.ellipse(ctx, e.cx, e.cy, 2, 3.2, ink);
      D.px(ctx, e.cx - 2, e.cy - 3, '#fff');
    }
    if (expr === 'surprised') {
      for (const e of [g.eyeL, g.eyeR]) {
        D.ellipse(ctx, e.cx, e.cy, 3, 3, ink); // tiny pupil shock
        D.px(ctx, e.cx - 1, e.cy - 1, '#fff');
      }
    }
    if (expr === 'sad') {
      // droopy lids + tilted brows
      for (const [e, dir] of [[g.eyeL, 1], [g.eyeR, -1]]) {
        D.ellipse(ctx, e.cx, e.cy - 2, e.rx, e.ry - 1, D.mix(fur, '#ffffff', 0.1));
        D.line(ctx, e.cx - e.rx * dir, e.cy - 9 - 2 * dir, e.cx + e.rx * 0.4 * dir, e.cy - 8, ink, 1);
      }
    }
    // mouth variants (drawn over lips area)
    if (expr === 'happy' || expr === 'surprised') {
      // open smile
      D.poly(ctx, [[68, 110], [82, 110], [79, 116], [75, 117.5], [71, 116]], '#8a4a52');
      D.polyO(ctx, [[68, 110], [82, 110], [79, 116], [75, 117.5], [71, 116]], ink);
      D.poly(ctx, [[72, 114.5], [78, 114.5], [76.5, 116.8], [73.5, 116.8]], '#e88a94'); // tongue
    }
  }

  // ---------- main draw ----------
  function draw(s, ctx, x, y, t, opts = {}) {
    const D = PP.draw;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    // base
    ctx.drawImage(s.base, 0, 0);
    // dirt under makeup
    const scratch = s.scratch;
    for (const [name, maskName] of LAYER_ORDER) {
      const L = s.layers[name];
      if (!L) continue;
      // quick skip if fully transparent
      if (name !== 'dirt' && !layerHasInk(L)) continue;
      scratch.ctx.clearRect(0, 0, W, H);
      scratch.ctx.drawImage(L.cv, 0, 0);
      scratch.ctx.globalCompositeOperation = 'destination-in';
      scratch.ctx.drawImage(s.masks[maskName], 0, 0);
      scratch.ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(scratch.cv, 0, 0);
    }
    // lashes (vector)
    drawLashes(ctx, s, t);
    // expression
    if (opts.expression !== false) applyExpression(ctx, s, opts.expression, t);
    // guides
    if (opts.guides) opts.guides(ctx, s, t);
    // particles
    drawParticles(ctx, s);
    ctx.restore();
  }

  function layerHasInk(L) {
    const d = L.img.data;
    // sparse check
    for (let i = 3; i < d.length; i += 4 * 37) if (d[i] > 8) return true;
    for (let i = 7; i < d.length; i += 4 * 997) if (d[i] > 8) return true;
    return false;
  }

  function drawLashes(ctx, s, t) {
    const g = G(); const D = PP.draw; const ink = PP.pal.ink;
    for (const side of ['L', 'R']) {
      const st = s.lashes[side];
      const pts = side === 'L' ? g.lashesUpperL : g.lashesUpperR;
      const lpts = side === 'L' ? g.lashesLowerL : g.lashesLowerR;
      const dir = side === 'L' ? -1 : 1;
      // upper lashes grow from the lash line
      const len = 1.5 + st.up * 0.9;
      for (let i = 1; i < pts.length - 1; i += 2) {
        const p = pts[i];
        const nx = (p[0] - (side === 'L' ? 52 : 98)), ny = (p[1] - 84);
        const l = Math.hypot(nx, ny) || 1;
        const ux = nx / l, uy = ny / l;
        const wig = Math.sin(t * 2 + i) * 0.3;
        for (let k = 1; k <= Math.round(len); k++) {
          D.px(ctx, p[0] + (ux + wig * 0.2) * k * (st.n > 0 ? 1.1 : 0.9), p[1] + uy * k - k * 0.25, st.n > 2 ? '#1a1218' : ink);
        }
      }
      if (st.lo > 0) {
        for (let i = 1; i < lpts.length - 1; i += 3) {
          const p = lpts[i];
          D.px(ctx, p[0], p[1] + 1 + st.lo * 0.4, ink);
        }
      }
      if (s.lashes['false' + side]) {
        // dramatic false lash band
        for (let i = 1; i < pts.length - 1; i += 2) {
          const p = pts[i];
          D.px(ctx, p[0], p[1] - 2, '#1a1218');
          D.px(ctx, p[0] + dir * 0.5, p[1] - 3, '#1a1218');
        }
      }
    }
  }

  // ---------- undo ----------
  function pushUndo(s, layerName) {
    const L = s.layers[layerName];
    s.undoStack.push({ name: layerName, data: new Uint8ClampedArray(L.img.data) });
    if (s.undoStack.length > 8) s.undoStack.shift();
  }
  function popUndo(s) {
    const u = s.undoStack.pop();
    if (!u) return false;
    const L = s.layers[u.name];
    L.img.data.set(u.data);
    flush(L);
    return true;
  }

  // ---------- snapshots & serialize ----------
  function snapshot(s, { withMakeup = true } = {}) {
    const { cv, ctx } = mkCanvas(W, H);
    const saved = s.expression;
    s.expression = 'neutral';
    if (withMakeup) draw(s, ctx, 0, 0, 0, { expression: 'neutral' });
    else {
      ctx.drawImage(s.base, 0, 0);
    }
    s.expression = saved;
    return cv.toDataURL('image/png');
  }

  function serialize(s) {
    const out = { expression: s.expression, lashes: s.lashes, zoneProg: s.zoneProg, strokes: s.strokes, layers: {} };
    for (const [name] of LAYER_ORDER) {
      if (layerHasInk(s.layers[name])) out.layers[name] = s.layers[name].cv.toDataURL('image/png');
    }
    return out;
  }

  function deserialize(s, data) {
    return new Promise((resolve) => {
      if (!data) { resolve(s); return; }
      s.expression = data.expression || 'neutral';
      s.lashes = data.lashes || s.lashes;
      s.zoneProg = data.zoneProg || {};
      s.strokes = data.strokes || {};
      const names = Object.keys(data.layers || {});
      let pending = names.length;
      if (!pending) { resolve(s); return; }
      for (const name of names) {
        const img = new Image();
        img.onload = () => {
          const L = s.layers[name];
          if (L) { L.ctx.clearRect(0, 0, W, H); L.ctx.drawImage(img, 0, 0); L.img = L.ctx.getImageData(0, 0, W, H); }
          if (--pending === 0) resolve(s);
        };
        img.onerror = () => { if (--pending === 0) resolve(s); };
        img.src = data.layers[name];
      }
    });
  }

  PP.faceArt = {
    build, draw, dab, stamp, coverage, spillRatio,
    addParticles, updateParticles,
    pushUndo, popUndo, snapshot, serialize, deserialize,
    flush, layerHasInk, LAYER_ORDER, mkCanvas,
  };
})();