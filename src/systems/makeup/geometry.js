/* Face geometry & zone definitions (pure data + sampling helpers, no DOM) */
(() => {
  const PP = (globalThis.PP ||= {});
  const D = () => PP.draw;

  const W = 150, H = 170;

  const G = {
    W, H,
    head: { cx: 75, cy: 92, rx: 50, ry: 46 },
    muzzle: { cx: 75, cy: 111, rx: 25, ry: 14 },
    earL: [[42, 60], [50, 16], [72, 52]],
    earR: [[108, 60], [100, 16], [78, 52]],
    earInL: [[48, 54], [53, 28], [65, 50]],
    earInR: [[102, 54], [97, 28], [85, 50]],
    eyeL: { cx: 52, cy: 86, rx: 12, ry: 7 },
    eyeR: { cx: 98, cy: 86, rx: 12, ry: 7 },
    lidL: { cx: 52, cy: 76, rx: 12, ry: 5 },
    lidR: { cx: 98, cy: 76, rx: 12, ry: 5 },
    browGuideL: { p0: [40, 73], p1: [52, 64], p2: [64, 70] },
    browGuideR: { p0: [110, 73], p1: [98, 64], p2: [86, 70] },
    browBandL: { cx: 52, cy: 69, rx: 13, ry: 6 },
    browBandR: { cx: 98, cy: 69, rx: 13, ry: 6 },
    nose: { cx: 75, cy: 101, w: 10, h: 7 },
    lips: [[61, 110], [66, 107], [71, 108.5], [75, 110.5], [79, 108.5], [84, 107], [89, 110], [87, 114.5], [80, 119], [75, 120], [70, 119], [63, 114.5]],
    lipsOuter: [[58, 109], [75, 104.5], [92, 109], [90, 117], [75, 123], [60, 117]], // spill-detect area
    blushL: { cx: 44, cy: 101, r: 13 },
    blushR: { cx: 106, cy: 101, r: 13 },
    contourL: { cx: 43, cy: 96, rx: 10, ry: 5 },
    contourR: { cx: 107, cy: 96, rx: 10, ry: 5 },
    contourF: { cx: 75, cy: 57, rx: 22, ry: 5 }, // forehead hairline shadow
    hlNose: { x: 72, y: 86, w: 6, h: 13 },
    hlCheekL: { cx: 49, cy: 92, r: 5 },
    hlCheekR: { cx: 101, cy: 92, r: 5 },
    hlCupid: { cx: 75, cy: 105.5, r: 3.5 },
    concUnderL: { cx: 52, cy: 94, rx: 9, ry: 4 },
    concUnderR: { cx: 98, cy: 94, rx: 9, ry: 4 },
    concNose: { cx: 75, cy: 96, rx: 4, ry: 7 },
    concChin: { cx: 75, cy: 126, rx: 9, ry: 5 },
    prepZones: [
      { id: 'forehead', sh: { t: 'e', cx: 75, cy: 62, rx: 24, ry: 9 } },
      { id: 'cheekL', sh: { t: 'e', cx: 47, cy: 96, rx: 13, ry: 11 } },
      { id: 'cheekR', sh: { t: 'e', cx: 103, cy: 96, rx: 13, ry: 11 } },
      { id: 'chin', sh: { t: 'e', cx: 75, cy: 124, rx: 13, ry: 8 } },
    ],
    // powder zones
    powderZones: [
      { id: 'T-zone', sh: { t: 'e', cx: 75, cy: 70, rx: 20, ry: 12 } },
      { id: 'cheekL', sh: { t: 'e', cx: 46, cy: 100, rx: 12, ry: 10 } },
      { id: 'cheekR', sh: { t: 'e', cx: 104, cy: 100, rx: 12, ry: 10 } },
      { id: 'chin', sh: { t: 'e', cx: 75, cy: 124, rx: 12, ry: 8 } },
    ],
    sprayZones: [
      { id: 'center', sh: { t: 'e', cx: 75, cy: 80, rx: 22, ry: 18 } },
      { id: 'left', sh: { t: 'e', cx: 45, cy: 100, rx: 14, ry: 14 } },
      { id: 'right', sh: { t: 'e', cx: 105, cy: 100, rx: 14, ry: 14 } },
    ],
    linerL: null, linerR: null, // filled below (needs quad samples)
    lashesUpperL: null, lashesUpperR: null,
    eyeMaskL: null, eyeMaskR: null,
  };

  // eyeliner guide paths (upper lash line + wing)
  G.linerL = D().quad([41, 88], [52, 77.5], [63.5, 85], 22).concat(D().quad([63.5, 85], [68, 82], [71.5, 78.5], 6));
  G.linerR = D().quad([109, 88], [98, 77.5], [86.5, 85], 22).concat(D().quad([86.5, 85], [82, 82], [78.5, 78.5], 6));
  // wing-only segments (last samples)
  G.wingL = G.linerL.slice(22);
  G.wingR = G.linerR.slice(22);
  // upper lash line for mascara strokes
  G.lashesUpperL = D().quad([42, 87], [52, 79], [63, 85], 14);
  G.lashesUpperR = D().quad([108, 87], [98, 79], [87, 85], 14);
  G.lashesLowerL = D().quad([44, 90], [52, 93], [61, 89], 8);
  G.lashesLowerR = D().quad([106, 90], [98, 93], [89, 89], 8);
  // eye whites (for expression overlays)
  G.eyeMaskL = G.eyeL; G.eyeMaskR = G.eyeR;

  // lip outline path (for tracing): top curve + bottom curve
  G.lipOutline = (() => {
    const top = D().quad([61, 110], [75, 104], [89, 110], 16);
    const bot = D().quad([89, 110], [75, 124], [61, 110], 16);
    return top.concat(bot);
  })();

  // helpers
  function inEllipse(x, y, e, pad = 0) {
    const dx = (x - e.cx) / (e.rx + pad), dy = (y - e.cy) / (e.ry + pad);
    return dx * dx + dy * dy <= 1;
  }
  function inCircle(x, y, c, pad = 0) {
    const dx = x - c.cx, dy = y - c.cy;
    return dx * dx + dy * dy <= (c.r + pad) * (c.r + pad);
  }
  function distToPath(x, y, pts) {
    let best = 1e9;
    for (const p of pts) {
      const d = Math.hypot(x - p[0], y - p[1]);
      if (d < best) best = d;
    }
    return best;
  }
  function pathAccuracy(strokePts, guidePts, tol = 3.2) {
    if (!strokePts.length) return 0;
    let hit = 0;
    for (const g of guidePts) {
      let ok = false;
      for (const s of strokePts) {
        if (Math.hypot(g[0] - s[0], g[1] - s[1]) <= tol) { ok = true; break; }
      }
      if (ok) hit++;
    }
    return hit / guidePts.length;
  }

  G.inEllipse = inEllipse; G.inCircle = inCircle;
  G.distToPath = distToPath; G.pathAccuracy = pathAccuracy;

  PP.geo = G;
})();