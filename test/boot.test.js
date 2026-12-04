/* Headless boot smoke test: shim DOM+Canvas, load ALL browser scripts in
 * index.html order, then drive real gameplay through real input events:
 * title -> new game -> shop -> full 15-step makeup service -> payment -> panels. */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

/* ---------------- DOM / Canvas shim with REAL pixel rasterization ----------------
 * PP.draw primitives all reduce to fillRect / drawImage / composite ops, so we
 * implement a software framebuffer: masks, coverage and compositing behave like
 * the browser and the game logic can be exercised headlessly. */
class FakeImageData {
  constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); }
}
function parseColor(c) {
  if (typeof c !== 'string') return [255, 0, 255, 255];
  let s = c.trim();
  if (s.startsWith('#')) {
    let h = s.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255];
  }
  let m = s.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1].split(',').map(v => parseFloat(v));
    return [p[0] | 0, p[1] | 0, p[2] | 0, p.length > 3 ? Math.round(p[3] * 255) : 255];
  }
  return [255, 0, 255, 255];
}
class FakeCanvas {
  constructor(w = 300, h = 150) {
    this._w = w; this._h = h; this.style = {}; this._ctx = null; this._ls = {}; this._buf = null;
  }
  get width() { return this._w; }
  set width(v) { this._w = v; this._buf = null; }
  get height() { return this._h; }
  set height(v) { this._h = v; this._buf = null; }
  buf() {
    if (!this._buf || this._buf.length !== this._w * this._h * 4) this._buf = new Uint8ClampedArray(this._w * this._h * 4);
    return this._buf;
  }
  getContext(t) { if (t !== '2d') return null; if (!this._ctx) this._ctx = makeCtx(this); return this._ctx; }
  toDataURL() { return 'data:image/png;base64,FAKE'; }
  addEventListener(ev, fn) { (this._ls[ev] ||= []).push(fn); }
  removeEventListener() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: this._w * 2, height: this._h * 2 }; }
  dispatch(ev, e) { for (const fn of this._ls[ev] || []) fn(e); }
}
function makeCtx(canvas) {
  const grad = { addColorStop() {} };
  const st = {
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    font: '', textAlign: 'left', textBaseline: 'top', imageSmoothingEnabled: true,
    lineCap: 'butt', lineJoin: 'miter', filter: 'none',
    shadowColor: 'transparent', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0,
  };
  const stack = [];
  function fillRect(x, y, w, h) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    const [r, g, b, ca] = parseColor(st.fillStyle);
    const a = Math.round(ca * st.globalAlpha);
    if (a <= 0 || w <= 0 || h <= 0) return;
    const buf = canvas.buf();
    const W = canvas._w, H = canvas._h;
    const op = st.globalCompositeOperation;
    const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) {
        const ii = (yy * W + xx) * 4;
        const da = buf[ii + 3];
        if (op === 'destination-out') buf[ii + 3] = da * (1 - a / 255);
        else if (op === 'destination-in') buf[ii + 3] = da * (a / 255);
        else {
          const sa = a / 255;
          buf[ii] = r * sa + buf[ii] * (1 - sa);
          buf[ii + 1] = g * sa + buf[ii + 1] * (1 - sa);
          buf[ii + 2] = b * sa + buf[ii + 2] * (1 - sa);
          buf[ii + 3] = Math.min(255, Math.max(da, a));
        }
      }
    }
  }
  function drawImage(src, dx, dy) {
    if (!(src instanceof FakeCanvas)) return;
    dx = Math.round(dx || 0); dy = Math.round(dy || 0);
    const sb = src.buf(), W = canvas._w, H = canvas._h;
    const db = canvas.buf();
    const op = st.globalCompositeOperation;
    for (let y = 0; y < src._h; y++) {
      const ty = y + dy;
      if (ty < 0 || ty >= H) continue;
      for (let x = 0; x < src._w; x++) {
        const tx = x + dx;
        if (tx < 0 || tx >= W) continue;
        const si = (y * src._w + x) * 4, di = (ty * W + tx) * 4;
        const sa = (sb[si + 3] / 255) * st.globalAlpha;
        if (sa <= 0 && op === 'source-over') continue;
        const da = db[di + 3] / 255;
        if (op === 'destination-out') db[di + 3] = db[di + 3] * (1 - sa);
        else if (op === 'destination-in') db[di + 3] = db[di + 3] * sa;
        else {
          db[di] = sb[si] * sa + db[di] * (1 - sa);
          db[di + 1] = sb[si + 1] * sa + db[di + 1] * (1 - sa);
          db[di + 2] = sb[si + 2] * sa + db[di + 2] * (1 - sa);
          db[di + 3] = Math.min(255, Math.max(db[di + 3], sa * 255));
        }
      }
    }
  }
  const impl = {
    save() { stack.push({ ...st }); },
    restore() { const s = stack.pop(); if (s) Object.assign(st, s); },
    translate() {}, rotate() {}, scale() {}, setTransform() {}, transform() {}, resetTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {},
    arc() {}, ellipse() {}, rect() {}, fill() {}, stroke() {}, clip() {}, strokeRect() {},
    fillText() {}, strokeText() {}, setLineDash() {}, getLineDash: () => [],
    clearRect(x, y, w, h) {
      const buf = canvas.buf(), W = canvas._w, H = canvas._h;
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++)
        for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) {
          const ii = (yy * W + xx) * 4;
          buf[ii] = buf[ii + 1] = buf[ii + 2] = buf[ii + 3] = 0;
        }
    },
    fillRect, drawImage,
    createImageData: (w, h) => new FakeImageData(w, h),
    getImageData(x, y, w, h) {
      const out = new FakeImageData(w, h);
      const buf = canvas.buf(), W = canvas._w;
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
        const sx = x + xx, sy = y + yy;
        if (sx < 0 || sy < 0 || sx >= W || sy >= canvas._h) continue;
        const si = (sy * W + sx) * 4, di = (yy * w + xx) * 4;
        out.data[di] = buf[si]; out.data[di + 1] = buf[si + 1]; out.data[di + 2] = buf[si + 2]; out.data[di + 3] = buf[si + 3];
      }
      return out;
    },
    putImageData(img, x, y) {
      const buf = canvas.buf(), W = canvas._w;
      for (let yy = 0; yy < img.height; yy++) for (let xx = 0; xx < img.width; xx++) {
        const tx = x + xx, ty = y + yy;
        if (tx < 0 || ty < 0 || tx >= W || ty >= canvas._h) continue;
        const si = (yy * img.width + xx) * 4, di = (ty * W + tx) * 4;
        buf[di] = img.data[si]; buf[di + 1] = img.data[si + 1]; buf[di + 2] = img.data[si + 2]; buf[di + 3] = img.data[si + 3];
      }
    },
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    createPattern: () => null,
    measureText: (t) => ({ width: (t ? String(t).length : 0) * 6 }),
  };
  return new Proxy(impl, {
    get(t, prop) {
      if (prop in t) return t[prop];
      if (prop in st) return st[prop];
      const k = '__noop_' + String(prop);
      if (!t[k]) t[k] = () => {};
      return t[k];
    },
    set(t, prop, val) {
      if (prop in st) { st[prop] = val; return true; }
      t[prop] = val; return true;
    },
    has() { return true; },
  });
}
const gameCanvas = new FakeCanvas(480, 270);
const listeners = {};
let rafCb = null;
global.window = {
  innerWidth: 1920, innerHeight: 1080, devicePixelRatio: 1,
  addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
  removeEventListener() {},
  AudioContext: undefined, webkitAudioContext: undefined,
};
global.document = {
  readyState: 'complete',
  getElementById: (id) => (id === 'game' ? gameCanvas : null),
  createElement: (tag) => (tag === 'canvas' ? new FakeCanvas() : { style: {} }),
  addEventListener() {}, removeEventListener() {},
  body: { appendChild() {} },
};
const store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
if (typeof global.navigator === 'undefined') global.navigator = { userAgent: 'node' };
else Object.defineProperty(global, 'navigator', { value: { userAgent: 'node' }, configurable: true });
global.Image = class { constructor() { this.complete = false; this.naturalWidth = 0; } set src(v) { this._src = v; } get src() { return this._src; } };
global.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
global.cancelAnimationFrame = () => {};

/* ---------------- load scripts in index.html order ---------------- */
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; console.log('  ok: ' + name); } else { fail++; console.error('  FAIL: ' + name); } }
function section(s) { console.log('\n-- ' + s); }

for (const s of scripts) {
  const code = fs.readFileSync(path.join(ROOT, s), 'utf8');
  try { (0, eval)(code); } catch (e) { console.error('LOAD FAIL ' + s + ': ' + e.stack); process.exit(1); }
}
const PP = globalThis.PP;
ok(scripts.length >= 33, 'all ' + scripts.length + ' scripts loaded in order');

/* ---------------- input/frame helpers ---------------- */
let tNow = 0;
function frame(dtMs = 16.7) {
  tNow += dtMs;
  const cb = rafCb; rafCb = null;
  if (cb) cb(tNow);
}
function frames(n) { for (let i = 0; i < n; i++) frame(); }
function pointer(x, y, type) {
  const ev = { clientX: x * 2, clientY: y * 2, preventDefault() {}, cancelable: true };
  if (type === 'move') gameCanvas.dispatch('pointermove', ev);
  else if (type === 'down') { gameCanvas.dispatch('pointerdown', ev); for (const fn of listeners['pointerdown'] || []) fn(ev); }
  else { for (const fn of listeners['pointerup'] || []) fn(ev); }
}
function click(x, y) { pointer(x, y, 'move'); frame(); pointer(x, y, 'down'); frame(); pointer(x, y, 'up'); frame(); }
function clickLabel(label, prefix) {
  frame(); // ensure hot list fresh
  const h = [...PP.ui.hot].reverse().find(hh => (prefix ? String(hh.label || '').startsWith(label) : hh.label === label) && !hh.disabled);
  if (!h) return false;
  click(h.x + h.w / 2, h.y + h.h / 2);
  return true;
}
function key(k) {
  for (const fn of listeners['keydown'] || []) fn({ key: k, preventDefault() {} });
  for (const fn of listeners['keyup'] || []) fn({ key: k });
  frame();
}
// face-local -> screen (makeup scene: FX=109, FY=26)
const FX = 109, FY = 26;
const scr = (p) => [FX + p[0], FY + p[1]];
function dragThrough(points) { // face-local points
  if (!points.length) return;
  const [sx, sy] = scr(points[0]);
  pointer(sx, sy, 'down'); frame();
  for (let i = 1; i < points.length; i++) { const [a, b] = scr(points[i]); pointer(a, b, 'move'); frame(); }
  pointer(sx, sy, 'up'); frame();
}
function maskPoints(name, stride) {
  const pts = T.sc.face.maskPix[name];
  if (!pts || !pts.length) throw new Error('no maskPix.' + name);
  const out = [];
  for (let i = 0; i < pts.length; i += stride * 2) out.push([pts[i], pts[i + 1]]);
  return out;
}
function serpentine(name, stride, passes) {
  const pts = maskPoints(name, stride);
  const byRow = {};
  for (const [x, y] of pts) (byRow[y] ||= []).push(x);
  const rows = Object.keys(byRow).map(Number).sort((a, b) => a - b);
  for (let pass = 0; pass < passes; pass++) {
    for (const y of rows) {
      const xs = byRow[y].sort((a, b) => (pass % 2 ? b - a : a - b));
      dragThrough(xs.map(x => [x, y]));
    }
  }
}
function holdAt(facePt, n) {
  const [sx, sy] = scr(facePt);
  pointer(sx, sy, 'down');
  for (let i = 0; i < n; i++) frame();
  pointer(sx, sy, 'up'); frame();
}
function pick(cat) {
  const p = PP.products.list.find(p => p.cat === cat && (PP.G.inv[p.id] || 0) > 0);
  if (!p) throw new Error('no stock for cat: ' + cat);
  PP.G.service.selected[cat] = p.id;
  return p;
}
// 'lipcolor' is the virtual picker category merging lipstick + tint
function pickLip() {
  const p = PP.products.list.find(p => (p.cat === 'lipstick' || p.cat === 'tint') && (PP.G.inv[p.id] || 0) > 0);
  if (!p) throw new Error('no lipstick/tint stock');
  PP.G.service.selected['lipcolor'] = p.id;
  return p;
}

/* ================= PHASE 1: title ================= */
section('TITLE');
frames(10);
ok(PP.engine.sceneName === 'title', 'title scene active');
ok(clickLabel('NEW GAME'), 'clicked NEW GAME');
frames(3);
ok(clickLabel('START'), 'clicked START in character creation');
frames(5);
ok(PP.engine.sceneName === 'shop', 'new game -> shop scene (got ' + PP.engine.sceneName + ')');
ok(!!PP.G && PP.G.player && PP.G.player.name, 'game state created with player name');
ok(!!PP.save.meta(), 'autosave written on new game');

/* ================= PHASE 2: shop sim ================= */
section('SHOP');
frames(60);
ok(clickLabel('OPEN'), 'clicked OPEN to start the day');
frames(2);
ok(PP.G.open === true, 'shop state is open');
frames(120); // arrivals walk in
ok(true, 'shop sim runs 120 frames without errors');
// keyboard panels
for (const [k, name] of [['i', 'inventory'], ['u', 'upgrades'], ['g', 'gallery'], ['f', 'finance']]) {
  key(k); frames(2);
  ok(PP.panels.active && PP.panels.active.name === name, 'key "' + k + '" opens ' + name + ' panel');
  key('Escape'); frames(2);
  ok(!PP.panels.active, name + ' panel closes with Escape');
}
// force a customer arrival & consult flow via systems (UI walk path exercised above)
PP.state.advanceClock(PP.G, 20);
frames(60);
ok(true, 'clock advanced + customers simulated');

/* ================= PHASE 3: full makeup service ================= */
section('MAKEUP PIPELINE');
// start a service through the real consult path
const cust = PP.customers.make(PP.makeRng(55), { level: PP.G.level });
const started = PP.service.start(PP.G, { uid: 'bootarr', cust }, 'natural', 'basic');
ok(!!started && !!PP.G.service, 'service.start created session');
PP.engine.setScene('makeup');
frames(5);
ok(PP.engine.sceneName === 'makeup', 'makeup scene entered');
const S = PP.G;
const T = PP.SCENES.makeup._test;
ok(!!T && !!T.sc.face, 'scene internals + face built');
// stock everything so consumption can proceed
for (const p of PP.products.list) S.inv[p.id] = Math.max(S.inv[p.id] || 0, 6);

const style = PP.styles.byId[S.service.styleId];
const doneBtn = () => {
  const label = T.sc.state === 'inspect' ? 'PRESENT TO MIRROR'
    : T.stepId() === 'lips' ? (T.sc.lipSub === 0 ? 'SET LINER' : T.sc.lipSub === 1 ? 'FILL OK?' : 'FINISH LIPS')
    : 'DONE STEP';
  return clickLabel(label);
};
function serpentineRect(stepX, stepY, passes) {
  for (let p = 0; p < passes; p++) {
    const pts = [];
    for (let y = 18; y < 162; y += stepY) {
      for (let x = 12; x < 138; x += stepX) {
        pts.push(p % 2 ? [138 - (x - 12), y] : [x, y]);
      }
    }
    dragThrough(pts);
  }
}
// step(name, setupFn, retryFn?) — setup drives the mechanic, retry re-drives when blocked
let allSteps = true;
function step(name, setup, retry) {
  const before = { id: T.stepId(), lipSub: T.sc.lipSub };
  setup();
  for (let tries = 0; tries < 3; tries++) {
    const r = T.stepReady();
    if (r.ok) break;
    if (retry) retry(tries); else break;
  }
  const r = T.stepReady();
  if (!r.ok) { console.log('    [blocked] ' + name + ': ' + r.need); allSteps = false; console.log('  FAILED STEP: ' + name + ' (still at ' + T.stepId() + ')'); return false; }
  doneBtn();
  frames(4);
  if (T.stepId() === before.id && T.sc.lipSub === before.lipSub && T.sc.state === 'work' && S.service) {
    console.log('    [stuck] ' + name); allSteps = false; return false;
  }
  console.log('  ok: step ' + name);
  return true;
}

// 1. CLEANSE — wipe dirt off
step('cleanse',
  () => { pick('cleanser'); pick('cleaning'); T.sc.brush.size = 16; serpentineRect(5, 4, 2); },
  () => { serpentineRect(4, 3, 2); });

// 2. PREP — click all 4 zones for each of 4 products
step('prep',
  () => {
    const cats = ['toner', 'serum', 'moisturizer', 'primer'];
    for (let sub = 0; sub < 4 && T.sc.prepSub === sub; sub++) {
      pick(cats[sub]);
      for (const z of PP.geo.prepZones) {
        if (!T.sc.prepZones[z.id]) { const [a, b] = scr([z.sh.cx, z.sh.cy]); click(a, b); }
      }
    }
  });

// 3. FOUNDATION — paint face mask
step('foundation',
  () => {
    const p = pick('foundation');
    pick('brushes');
    if (p.shade) S.service.shade = p.shade; // {tone, name, hex}
    serpentine('face', 3, 2);
  },
  () => serpentine('face', 2, 1));

// 4. CONCEALER
step('concealer',
  () => { pick('concealer'); serpentine('concealer', 2, 1); },
  () => serpentine('concealer', 1, 1));

// 5. POWDER — hold puff in each zone
step('powder',
  () => { pick('powder'); pick('sponges'); for (const z of PP.geo.powderZones) holdAt([z.sh.cx, z.sh.cy], 52); });

// 6. BROWS — trace guides
step('brows',
  () => {
    pick('brow');
    const g = PP.geo;
    for (const b of [g.browGuideL, g.browGuideR]) dragThrough(PP.draw.quad(b.p0, b.p1, b.p2, 16));
  });

// 7. EYESHADOW — paint both lids
step('eyeshadow',
  () => {
    const p = pick('eyeshadow');
    T.sc.selColor = (p.colors && p.colors[0]) || '#c9a08a';
    const need = { light: 1, medium: 2, bold: 3, rich: 3 }[style.need.shadow] || 1;
    if (need >= 2 && p.colors && p.colors.length >= need) S.service.extraShadowColors = p.colors.slice(1, need);
    serpentine('lidL', 1, 1); serpentine('lidR', 1, 1);
  },
  () => { serpentine('lidL', 1, 1); serpentine('lidR', 1, 1); });

// 8. EYELINER — trace lash lines (+wings if style wants)
step('eyeliner',
  () => {
    pick('eyeliner');
    const g = PP.geo;
    for (const [guide, wing] of [[g.linerL, g.wingL], [g.linerR, g.wingR]]) {
      const n = T.sc.wingOn ? guide.length : 22;
      dragThrough(guide.slice(0, n));
      if (T.sc.wingOn && wing) dragThrough(wing);
    }
  });

// 9. MASCARA — wiggle wand
step('mascara',
  () => {
    pick('mascara');
    if (style.need.lashes >= 2) { const p = PP.products.list.find(p => p.cat === 'lashes' && (S.inv[p.id] || 0) > 0); if (p) T.attachLashes(p); }
    const path = PP.geo.lashesUpperL;
    const mid = path[Math.floor(path.length / 2)];
    const [sx, sy] = scr(mid);
    pointer(sx, sy, 'down'); frame();
    for (let i = 0; i < 14; i++) { pointer(sx, sy + (i % 2 ? -4 : 4), 'move'); frame(); }
    pointer(sx, sy, 'up'); frame();
  });

// 10. BLUSH
step('blush',
  () => { pick('blush'); serpentine('blushL', 2, 1); serpentine('blushR', 2, 1); },
  () => { serpentine('blushL', 1, 1); serpentine('blushR', 1, 1); });

// 11. CONTOUR
step('contour',
  () => { pick('contour'); serpentine('contour', 2, 1); },
  () => serpentine('contour', 1, 1));

// 12. HIGHLIGHT
step('highlight',
  () => { pick('highlighter'); serpentine('highlight', 2, 1); },
  () => serpentine('highlight', 1, 1));

// 13. LIPS — liner trace, then fill + finish via repeated done-clicks
step('lips',
  () => { pick('lip liner'); dragThrough(PP.geo.lipOutline); dragThrough([...PP.geo.lipOutline].reverse()); });
{
  let guard = 0;
  while (T.stepId() === 'lips' && guard++ < 6) {
    if (T.sc.lipSub === 1) {
      const p = pickLip();
      if (p.colors) T.sc.selColor = p.colors[0];
      serpentine('lip', 1, 1);
      if (!S.service.glossDone) {
        const gp = PP.products.list.find(p => p.cat === 'gloss' && (S.inv[p.id] || 0) > 0);
        if (gp) { S.service.selected['gloss'] = gp.id; T.applyGloss(); }
      }
    }
    const r = T.stepReady();
    if (!r.ok) { console.log('    [lips blocked sub' + T.sc.lipSub + ']: ' + r.need); allSteps = false; break; }
    doneBtn(); frames(4);
  }
  ok(T.stepId() !== 'lips', 'lips sub-steps completed (liner -> fill -> finish)');
}

// 14. SPRAY
step('spray',
  () => { pick('setting'); for (const z of PP.geo.sprayZones) holdAt([z.sh.cx, z.sh.cy], 60); });

// 15. INSPECT -> reveal -> score
ok(T.stepId() === 'inspect' || T.sc.state === 'inspect', 'reached inspect step (at ' + T.stepId() + '/' + T.sc.state + ')');
const cashBefore = S.cash;
clickLabel('PRESENT TO MIRROR');
frames(5);
ok(T.sc.state === 'reveal', 'present -> client reveal');
frames(230); // reveal timer 3.2s
ok(T.sc.state === 'score', 'reveal -> score card');
ok(!!T.sc.result && T.sc.result.total > 0, 'score computed: ' + (T.sc.result && T.sc.result.total) + ' (' + (T.sc.result && T.sc.result.grade.label) + ')');
ok(T.sc.result.total >= 60, 'well-executed service scores >= 60');

// photo mini-game -> payment
ok(clickLabel('BEAUTY PHOTO'), 'clicked BEAUTY PHOTO');
frames(3);
ok(T.sc.state === 'photo', 'photo state');
click(150, 235); // frame option button area (options row)
frames(2);
ok(clickLabel('CAPTURE'), 'clicked CAPTURE');
frames(3);
ok(T.sc.state === 'paid', 'capture -> payment');
ok(S.service === null, 'service cleared after finish');
ok(S.gallery.length >= 1, 'gallery entry written (' + S.gallery.length + ')');
ok(S.cash > cashBefore, 'cash increased by payment (' + cashBefore + ' -> ' + S.cash + ')');
ok(S.stats.services === 1, 'services stat counted');
ok(S.ledger.some(e => e.reason === 'Makeup service'), 'ledger has service revenue');
ok(clickLabel('BACK TO SHOP'), 'clicked BACK TO SHOP');
frames(5);
ok(PP.engine.sceneName === 'shop', 'returned to shop');
ok(allSteps, 'all 15 pipeline steps driven end-to-end');

/* ================= PHASE 4: panels ================= */
section('PANELS');
const panelNames = ['inventory', 'suppliers', 'receive', 'finance', 'upgrades', 'gallery', 'staff', 'quests', 'clean', 'organize'];
let panelFails = 0;
for (const name of panelNames) {
  try {
    PP.panels.open(name, name === 'receive' ? {} : {});
    frames(3);
    PP.panels.draw(PP.engine.ctx);
    frames(2);
    PP.panels.onKey('Escape');
    frames(2);
  } catch (e) { panelFails++; fail++; console.error('  PANEL FAIL ' + name + ': ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
}
ok(panelFails === 0, 'all ' + panelNames.length + ' panels render without errors');

/* ================= PHASE 5: place an order through supplier panel ================= */
section('SUPPLY CHAIN');
try {
  PP.panels.open('suppliers');
  frames(2);
  const sup0 = PP.suppliers[0];
  S.cash = 5000;
  // simulate selling down stock so capacity allows the order (storage-full was
  // correctly enforced earlier in this very test — economy integrity check)
  const kit = PP.products.starterKit();
  S.inv = {};
  for (const pid in kit) S.inv[pid] = kit[pid];
  const cheap = PP.products.list.filter(p => p.brand === sup0.id && !p.tool).slice(0, 2);
  const cart = {}; cart[cheap[0].id] = sup0.min;
  PP.panels.view = PP.panels.view || {};
  // drive the order system directly (UI rows exercised in panel render test)
  const r = PP.orders.placeOrder(S, sup0.id, cart);
  ok(r.ok, 'order placed via systems: ' + r.msg);
  S.day = S.orders[0].arrive; PP.orders.tick(S);
  ok(S.orders[0].status === 'ready', 'order arrived');
  // --- drive the unboxing mini-game UI end to end ---
  PP.panels.open('receive', { orderId: S.orders[0].id });
  frames(3);
  ok(clickLabel('CUT THE TAPE'), 'cut the tape');
  const t0 = Date.now();
  while (PP.panels.view.rx && PP.panels.view.rx.phase !== 'counted' && Date.now() - t0 < 8000) frames(1);
  ok(PP.panels.view.rx && PP.panels.view.rx.phase === 'counted', 'items revealed one by one');
  ok(clickLabel('COUNT ALL'), 'count all units');
  ok(clickLabel('GO TO INSPECTION'), 'reach inspection');
  frames(2);
  ok(clickLabel('CONFIRM', true), 'confirm shipment');
  frames(2);
  ok(S.orders[0].status === 'received', 'box received through the UI');
  PP.panels.close();
  // --- hidden damage claim: honest refund only for flagged units ---
  const cart2 = {}; cart2[cheap[1].id] = 4;
  S.cash = 5000;
  const r2 = PP.orders.placeOrder(S, sup0.id, cart2);
  ok(r2.ok, 'second order placed: ' + r2.msg);
  const o2 = S.orders[S.orders.length - 1];
  o2.status = 'ready';
  o2._short = null;
  o2._dmg = { pid: cheap[1].id, n: 2 };
  const unitBuy = PP.products.get(cheap[1].id).buy;
  const invBefore = S.inv[cheap[1].id] || 0;
  const cashBefore = S.cash;
  const rec2 = PP.orders.receive(S, o2.id, { [cheap[1].id]: 4 }, { [cheap[1].id]: 2 });
  ok(rec2.ok && (S.inv[cheap[1].id] || 0) === invBefore + 2, 'damaged units excluded from stock (2 of 4 shelved)');
  ok(S.cash - cashBefore === Math.round(2 * unitBuy * 0.9), 'damage refund = 90% of flagged units (' + (S.cash - cashBefore) + 'c)');
  // unflagged damage earns nothing
  const cart3 = {}; cart3[cheap[0].id] = 3;
  const r3 = PP.orders.placeOrder(S, sup0.id, cart3);
  const o3 = S.orders[S.orders.length - 1];
  o3.status = 'ready'; o3._short = null; o3._dmg = { pid: cheap[0].id, n: 1 };
  const cashBefore3 = S.cash;
  const rec3 = PP.orders.receive(S, o3.id, { [cheap[0].id]: 3 }, null);
  ok(rec3.ok && S.cash === cashBefore3, 'no refund when damage is not flagged');
} catch (e) { fail++; console.error('  SUPPLY PHASE ERROR: ' + e.stack); }

/* ================= PHASE 5b: organize mini-game playthrough ================= */
section('SHELF ORGANIZATION');
try {
  const xpBefore = S.xp;
  PP.panels.open('organize');
  frames(3);
  ok(clickLabel('START ROUND'), 'organize round started');
  frames(2);
  let guard = 0;
  while (PP.panels.view.og && PP.panels.view.og.phase === 'play' && guard++ < 60) {
    const v = PP.panels.view.og;
    const i = v.round.findIndex((_, idx) => !v.usedSet[idx]);
    if (i < 0) break;
    const unit = v.round[i];
    const name = PP.products.get(unit.pid).name;
    frame();
    const tray = [...PP.ui.hot].reverse().find(h => h.tip === name);
    if (!tray) { fail++; console.error('  no tray hotspot for ' + name); break; }
    click(tray.x + tray.w / 2, tray.y + tray.h / 2);
    const bayName = 'Sort into ' + PP.organize.BAYS.find(b => b.id === unit.bay).name;
    frame();
    const bay = [...PP.ui.hot].reverse().find(h => h.tip === bayName);
    if (!bay) { fail++; console.error('  no bay hotspot for ' + bayName); break; }
    click(bay.x + bay.w / 2, bay.y + bay.h / 2);
  }
  frames(3);
  ok(PP.panels.view.og && PP.panels.view.og.phase === 'done', 'round finished');
  ok((S.stats.tidyRounds || 0) === 1, 'tidy round recorded in stats');
  ok(S.xp > xpBefore || S.level > 1, 'XP rewarded for tidying');
  ok(clickLabel('DONE'), 'organize panel closed');
} catch (e) { fail++; console.error('  ORGANIZE PHASE ERROR: ' + e.stack); }

/* ================= PHASE 6: save -> continue ================= */
section('SAVE / CONTINUE');
PP.save.save(S);
ok(!!PP.save.meta(), 'save meta present');
// mid-service serialization roundtrip
const sess2 = PP.service.start(S, { uid: 'u2', cust: PP.customers.make(PP.makeRng(3), { level: 1 }) }, 'cute', 'basic');
sess2.results.cleanse = { done: true, tech: 95, data: {} };
sess2.faceData = PP.faceArt.serialize(T.sc.face);
const json = JSON.stringify(sess2);
const back = JSON.parse(json);
ok(back.results.cleanse.tech === 95 && typeof back.faceData === 'object', 'service session (with layer data) JSON-roundtrips');
PP.service.abandon(S, sess2);
// continue from title
PP.engine.setScene('title');
frames(5);
ok(clickLabel('CONTINUE', true), 'clicked CONTINUE');
frames(5);
ok(PP.engine.sceneName === 'shop' || PP.engine.sceneName === 'makeup', 'continue resumes into ' + PP.engine.sceneName);

/* ================= PHASE 7: title help & settings ================= */
section('TITLE SCREENS');
PP.engine.setScene('title');
frames(5);
ok(clickLabel('HOW TO PLAY'), 'opened HOW TO PLAY');
frames(3);
ok(clickLabel('X'), 'help X closes panel');
frames(2);
ok(clickLabel('SETTINGS'), 'opened SETTINGS');
frames(3);
ok(clickLabel('BACK'), 'settings BACK returns to menu');
frames(2);
ok(clickLabel('NEW GAME'), 'menu reachable again (NEW GAME present)');
key('Escape'); frames(2);

/* ================= PHASE 8: consult -> service -> abandon -> day end ================= */
section('CONSULT & DAY END');
PP.engine.setScene('shop');
frames(10);
if (!PP.G.open) ok(clickLabel('OPEN'), 'reopened shop');
frames(2);
// ensure upcoming arrivals exist (old day's arrivals are spent)
let sched = PP.G.arrivals.filter(a => a.state === 'scheduled');
if (!sched.length || Math.min(...sched.map(a => a.time)) > PP.G.clock + 600) {
  PP.cust.scheduleDay(PP.G);
  sched = PP.G.arrivals.filter(a => a.state === 'scheduled');
}
ok(sched.length > 0, 'arrivals scheduled for the day');
if (sched.length) {
  const firstArr = Math.min(...sched.map(a => a.time));
  if (PP.G.clock < firstArr) PP.state.advanceClock(PP.G, firstArr - PP.G.clock + 2);
}
const ST = PP.SCENES.shop._test;
let consulted = false;
for (let i = 0; i < 400 && !consulted; i++) {
  frames(6);
  // click any waiting customer to start the consult
  const waiting = (ST.sc.ents || []).find(e => e.state === 'waiting');
  if (waiting && !ST.sc.consultEnt) { click(waiting.x, waiting.y - 18); frames(2); }
  consulted = PP.ui.hot.some(h => String(h.label || '').startsWith('ACCEPT'));
}
ok(consulted, 'arrived customer opened the consult modal');
if (consulted) {
  ok(clickLabel('ACCEPT', true), 'clicked ACCEPT in consult');
  frames(3);
  // prep checklist screen -> START (enabled when core products in stock)
  const started = clickLabel('START');
  frames(5);
  ok(started && PP.engine.sceneName === 'makeup' && !!PP.G.service, 'prep START launched the makeup service');
  if (PP.G.service) {
    key('Escape'); frames(2);
    ok(clickLabel('ABANDON SERVICE'), 'abandoned service via pause menu');
    frames(5);
    ok(PP.engine.sceneName === 'shop' && !PP.G.service, 'back in shop with service cleared');
  }
}
// force the end of day
const dayB = PP.G.day, histB = PP.G.history.length;
PP.state.advanceClock(PP.G, Math.max(0, PP.dayEndMin + 95 - PP.G.clock));
for (let i = 0; i < 400 && PP.G.day === dayB; i++) frames(6);
ok(PP.G.day === dayB + 1, 'end of day rolled over to day ' + PP.G.day);
ok(PP.G.history.length === histB + 1, 'day history entry recorded');

/* ================= PHASE 9: three consecutive days - VIP client + mid-service restock ================= */
section('THREE DAY SIM');
try {
  const S9 = PP.G;
  S9.level = Math.max(S9.level, 4); // VIP gate opens at level 4
  const day0 = S9.day;
  let lastOrderId = null;
  for (let day = 0; day < 3; day++) {
    const dayStart = S9.day;
    PP.engine.setScene('shop');
    frames(10);
    if (!S9.open) ok(clickLabel('OPEN'), `day ${dayStart}: reopened shop`);
    frames(2);
    // yesterday's order (lead 1) should be ready today
    if (lastOrderId) {
      ok(PP.orders.readyOrders(S9).some(o => o.id === lastOrderId), `day ${dayStart}: yesterday's order arrived (ready)`);
      // receive it through the systems so the day stays clean
      const oPrev = S9.orders.find(o => o.id === lastOrderId);
      if (oPrev && oPrev.status === 'ready') {
        const cnt = {}; for (const it of oPrev.items) cnt[it.pid] = PP.orders.physOf(oPrev, it);
        PP.orders.receive(S9, oPrev.id, cnt, null);
      }
      lastOrderId = null;
    }
    // fresh starter stock so capacity + prep gate are satisfied
    const kit9 = PP.products.starterKit();
    S9.inv = {}; for (const pid in kit9) S9.inv[pid] = kit9[pid];
    S9.cash = Math.max(S9.cash, 1200);
    // schedule the day and inject a deterministic VIP (Waffles = c24) as first arrival
    PP.cust.scheduleDay(S9);
    const vipCust = PP.customers.make(PP.makeRng(4242 + day), { profileId: 'c24' });
    ok(vipCust.vip === true && vipCust.name === 'Waffles', `day ${dayStart}: VIP profile built`);
    S9.arrivals = S9.arrivals.filter(a => a.state === 'scheduled');
    S9.arrivals.push({ time: PP.dayStartMin + 5, cust: vipCust, state: 'scheduled', served: false });
    S9.arrivals.sort((a, b) => a.time - b.time);
    if (S9.clock < S9.arrivals[0].time) PP.state.advanceClock(S9, S9.arrivals[0].time + 2 - S9.clock);
    const ST9 = PP.SCENES.shop._test;
    let vipEnt = null;
    for (let i = 0; i < 500 && !vipEnt; i++) {
      frames(4);
      vipEnt = (ST9.sc.ents || []).find(e => e.state === 'waiting' && e.arrival && e.arrival.cust && e.arrival.cust.vip);
    }
    ok(!!vipEnt, `day ${dayStart}: VIP client arrived and waits`);
    if (!vipEnt) { PP.econ.endDay(S9); continue; }
    click(vipEnt.x, vipEnt.y - 18); frames(2);
    // the VIP walks to the counter; the consult modal opens on arrival
    let consultOpen = false;
    for (let i = 0; i < 400 && !consultOpen; i++) {
      frames(4);
      consultOpen = ST9.sc.state === 'consult' && !!ST9.sc.consultEnt;
    }
    ok(consultOpen && ST9.sc.consultEnt.arrival.cust.vip === true, `day ${dayStart}: consult opened for the VIP`);
    ok(clickLabel('ACCEPT', true), `day ${dayStart}: VIP consult accepted`);
    frames(3);
    ok(clickLabel('START'), `day ${dayStart}: prep START`);
    frames(5);
    ok(PP.engine.sceneName === 'makeup' && !!S9.service, `day ${dayStart}: VIP service running`);
    // --- mid-service restock: order, expedite, receive while the service is active ---
    const sup9 = PP.suppliers[0];
    const cheap9 = PP.products.list.filter(p => p.brand === sup9.id && !p.tool)[0];
    const cart9 = {}; cart9[cheap9.id] = sup9.min;
    const rOrd = PP.orders.placeOrder(S9, sup9.id, cart9);
    ok(rOrd.ok, `day ${dayStart}: supply order placed mid-service`);
    const oR = S9.orders[S9.orders.length - 1];
    oR.arrive = S9.day; PP.orders.tick(S9); // same-day express for the test
    const invBefore9 = PP.state.stockUnits(S9);
    const cnt9 = {}; for (const it of oR.items) cnt9[it.pid] = PP.orders.physOf(oR, it);
    const dmg9 = oR._dmg ? { [oR._dmg.pid]: PP.orders.dmgOf(oR, oR.items.find(i => i.pid === oR._dmg.pid)) } : null;
    const rec9 = PP.orders.receive(S9, oR.id, cnt9, dmg9);
    ok(rec9.ok, `day ${dayStart}: box received mid-service`);
    ok(PP.state.stockUnits(S9) > invBefore9, `day ${dayStart}: stock grew while service ran`);
    ok(!!S9.service && PP.engine.sceneName === 'makeup', `day ${dayStart}: service unaffected by restock`);
    PP.save.save(S9);
    ok(PP.save.meta() && PP.save.meta().day === S9.day, `day ${dayStart}: mid-service save OK`);
    lastOrderId = null;
    // back to shop and close the day
    key('Escape'); frames(2);
    ok(clickLabel('ABANDON SERVICE'), `day ${dayStart}: VIP service abandoned`);
    frames(5);
    // place tomorrow's delivery (lead 1) so the next loop iteration can verify arrival
    const rNext = PP.orders.placeOrder(S9, sup9.id, (() => { const c = {}; c[cheap9.id] = sup9.min; return c; })());
    if (rNext.ok) lastOrderId = S9.orders[S9.orders.length - 1].id;
    // deterministic day close: unserved clients leave gently, no late spawns
    for (const a of S9.arrivals) if (a.state === 'scheduled') a.state = 'gone';
    for (const e of ST9.sc.ents) { if (e.arrival) e.arrival.state = 'gone'; e.remove = true; }
    frames(3);
    const dayB9 = S9.day;
    PP.state.advanceClock(S9, Math.max(0, PP.dayEndMin + 95 - S9.clock));
    for (let i = 0; i < 400 && S9.day === dayB9; i++) frames(6);
    if (S9.day === dayB9) {
      console.error(`  [dbg] day stuck: clock=${S9.clock} open=${S9.open} state=${ST9.sc.state} ents=${ST9.sc.ents.length} consult=${!!ST9.sc.consultEnt} service=${!!S9.service}`);
    }
    ok(S9.day === dayB9 + 1, `day ${dayStart}: rolled over to day ${S9.day}`);
    ok(S9.quests.length === 3 && S9.quests[0].id.indexOf('q' + S9.day + '_') === 0, `day ${S9.day}: fresh daily quests`);
  }
  ok(S9.day === day0 + 3, `three consecutive days simulated (day ${day0} -> ${S9.day})`);
} catch (e) { fail++; console.error('  THREE DAY SIM ERROR: ' + e.stack); }

/* ================= PHASE 10: staff duties + decor placement mini-game ================= */
section('STAFF & DECOR');
try {
  const S10 = PP.G;
  S10.cash = 5000;
  S10.level = Math.max(S10.level, 3);
  PP.engine.setScene('shop');
  frames(8);
  if (!S10.open) { ok(clickLabel('OPEN SHOP'), 'opened the shop'); frames(3); }
  // ---- staff panel: hire + duty toggle ----
  PP.panels.open('staff');
  frames(3);
  ok(clickLabel('HIRE'), 'hired first staff member');
  frames(2);
  ok(S10.staff.length === 1, 'staff joined the team');
  const role10 = PP.staffRoles.find(r => r.id === S10.staff[0].role);
  ok(PP.state.staffTask(S10, role10.id) === role10.tasks[0].id, 'default duty = first task');
  const t2 = role10.tasks[1];
  ok(clickLabel(t2.name), 'duty button clicked: ' + t2.name);
  frames(2);
  ok(PP.state.staffTask(S10, role10.id) === t2.id, 'duty switched and persisted');
  PP.panels.close();
  // ---- duty effects hook into the multipliers ----
  let cleaner10 = S10.staff.find(s => s.role === 'cleaner');
  if (!cleaner10) { cleaner10 = { id: 'stT0', role: 'cleaner', name: 'T0', wage: 18, task: 'tips', prof: {} }; S10.staff.push(cleaner10); }
  cleaner10.task = 'tips';
  ok(PP.state.tipMul(S10) >= 1.05, 'cleaner on TIPS duty boosts tips');
  cleaner10.task = 'hygiene';
  ok(PP.state.staffHasTask(S10, 'cleaner', 'hygiene'), 'cleaner duty readable via staffHasTask');
  ok(PP.state.tipMul(S10) < 1.05, 'leaving TIPS duty drops the tip bonus');
  const capA = PP.state.capacity(S10);
  S10.staff.push({ id: 'stT2', role: 'inventory', name: 'T2', wage: 20, task: 'orders', prof: {} });
  ok(PP.state.capacity(S10) === capA, 'ORDERS duty does not add capacity');
  S10.staff.find(s => s.id === 'stT2').task = 'audit';
  ok(PP.state.capacity(S10) === capA + 8, 'inventory on AUDIT duty adds +8 capacity');
  S10.staff = S10.staff.filter(s => s.id !== 'stT0' && s.id !== 'stT2');
  // ---- decor placement mini-game ----
  const decor10 = PP.upgrades.find(u => u.cat === 'decor' && u.lvl <= S10.level && !S10.upgrades.owned.includes(u.id));
  ok(!!decor10, 'an unowned decor item exists');
  S10.cash = 5000;
  const repBefore10 = S10.rep;
  PP.panels.open('upgrades');
  frames(2);
  ok(clickLabel('DECOR'), 'decor tab selected');
  frames(2);
  ok(clickLabel(decor10.cost + 'c'), 'bought ' + decor10.name + ' via panel');
  frames(3);
  ok(PP.panels.placing === decor10.id, 'placement mini-game engaged after purchase');
  const ST10 = PP.SCENES.shop._test;
  ok(!ST10.sc.place || ST10.sc.place.id === decor10.id, 'scene picked up the placing state');
  // wait for the sweep (120px/s, ~2px/frame, moving right) to reach the window
  // just left of wall_left (x=148); the click path advances it ~4px before dispatch
  let aligned = false;
  for (let i = 0; i < 3000; i++) {
    frames(1);
    const p = ST10.sc.place;
    if (p && p.dir > 0 && p.x >= 143.5 && p.x <= 146.5) { aligned = true; break; }
    if (!p) break;
  }
  ok(aligned, 'sweep aligned with a free spot');
  click(240, 135);
  frames(3);
  ok(Object.values(S10.upgrades.placed).includes(decor10.id), 'decor placed into a spot');
  ok(S10.rep === repBefore10 + 2, 'PERFECT drop granted +2 rep');
  ok(!PP.panels.placing && !ST10.sc.place, 'placement mode exited cleanly');
  // escape cancels a placement in progress
  PP.panels.placing = decor10.id;
  frames(3);
  ok(!!ST10.sc.place, 'placement re-engaged');
  key('Escape');
  frames(2);
  ok(!ST10.sc.place && !PP.panels.placing, 'ESC cancelled placement');
  PP.save.save(S10);
  ok(PP.save.meta().day === S10.day, 'save after placement OK');
} catch (e) { fail++; console.error('  STAFF & DECOR PHASE ERROR: ' + e.stack); }

/* ================= PHASE 11: daily events (banner, chip, hooks) ================= */
section('DAILY EVENTS');
try {
  const S11 = PP.G;
  const ev11 = PP.events.forDay(S11);
  ok(!!ev11 && PP.events.POOL.includes(ev11), "today's event resolves from the pool");
  ok(!!ev11.name && !!ev11.desc, 'event has display text');
  ok(PP.events.forDay(S11).id === ev11.id, 'event stable across calls (cached)');
  // morning panel (banner) + HUD (chip) must render cleanly
  S11.open = false;
  PP.engine.setScene('shop');
  frames(10);
  ok(PP.engine.sceneName === 'shop' && PP.SCENES.shop._test.sc.state === 'morning', 'morning panel with event banner renders');
  // CAT SHOW stub -> guaranteed VIP even in the browser build
  const realForDay11 = PP.events.forDay;
  S11.level = Math.max(S11.level, 4);
  PP.events.forDay = () => ({ id: 'catshow', name: 'CAT SHOW', desc: 'A VIP judge is visiting the shop today!', vip: true });
  S11.arrivals = [];
  const arr11 = PP.cust.scheduleDay(S11);
  ok(arr11.some(a => a.cust.vip), 'CAT SHOW guarantees a VIP arrival');
  // festival stub -> bigger crowd than calm
  PP.events.forDay = () => ({ id: 'calm', name: 'C', desc: '' });
  S11.rep = 0; S11.arrivals = [];
  const nCalm11 = PP.cust.scheduleDay(S11).length;
  PP.events.forDay = () => ({ id: 'festival', name: 'F', desc: '', arrivals: 2 });
  S11.arrivals = [];
  const nFest11 = PP.cust.scheduleDay(S11).length;
  ok(nFest11 > nCalm11, `festival crowd > calm crowd (${nCalm11} -> ${nFest11})`);
  PP.events.forDay = realForDay11;
  // back to an open shop so the HUD chip path renders too
  S11.open = true; S11.arrivals = [];
  PP.engine.setScene('shop');
  frames(8);
  ok(PP.engine.sceneName === 'shop', 'open shop with HUD event chip renders');
} catch (e) { fail++; console.error('  DAILY EVENTS PHASE ERROR: ' + e.stack); }

/* ================= PHASE 12: Vietnamese language (i18n) ================= */
section('VIETNAMESE I18N');
try {
  PP.i18n.setLang('vi');
  ok(PP.t('OPEN SHOP') === 'MỞ CỬA', 't() translates UI strings in VI');
  // save round-trip carries the language preference
  PP.G.settings.lang = PP.i18n.lang;
  PP.save.save(PP.G);
  const reloaded12 = PP.save.load();
  ok(reloaded12 && reloaded12.settings.lang === 'vi', 'saved game records lang=vi');
  // title menu + settings toggle render and click in VI
  PP.engine.setScene('title');
  frames(5);
  ok(clickLabel('CÀI ĐẶT'), 'VI settings button clickable');
  frames(3);
  ok(clickLabel('TIẾNG ANH'), 'VI settings shows EN toggle');
  frames(2);
  ok(PP.i18n.lang === 'en', 'EN toggle switches language');
  ok(clickLabel('TIẾNG VIỆT'), 'VI toggle present in EN settings');
  frames(2);
  ok(PP.i18n.lang === 'vi', 'VI toggle switches language back');
  ok(clickLabel('QUAY LẠI'), 'settings BACK closes in VI');
  frames(2);
  // shop morning + panels render in VI without throwing
  PP.engine.setScene('shop');
  frames(10);
  ok(PP.engine.sceneName === 'shop', 'morning panel renders in VI');
  for (const pn of ['inventory', 'suppliers', 'finance', 'upgrades', 'gallery', 'staff', 'quests']) {
    PP.panels.open(pn);
    frames(3);
    ok(PP.panels.active && PP.panels.active.name === pn, `panel ${pn} renders in VI`);
    PP.panels.close();
    frames(2);
  }
  // daily quests generate with VI text
  PP.G.quests = [];
  PP.prog.genDailyQuests(PP.G);
  const VI_RE = /[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹđ]/i;
  ok(PP.G.quests.length > 0 && PP.G.quests.every(q => VI_RE.test(PP.t(q.text))), 'quests render in Vietnamese (gen-time or draw-time)');
  // VI item + tab coverage in the live inventory panel
  PP.panels.open('inventory');
  frames(3);
  ok(clickLabel('CHE KHUYẾT'), 'VI category tab clickable (Concealer)');
  frames(2);
  ok(PP.panels.view.cat === 'concealer', 'VI tab selects the right category');
  PP.panels.close();
  frames(2);
  // shop bottom-right quick toggle — reachable mid-game without the title screen
  PP.engine.setScene('shop');
  frames(6);
  ok(clickLabel('VI ✓'), 'shop language button visible in VI mode');
  frames(2);
  ok(PP.i18n.lang === 'en', 'shop button toggles to EN');
  ok(clickLabel('EN ✓'), 'shop language button visible in EN mode');
  frames(2);
  ok(PP.i18n.lang === 'vi', 'shop button toggles back to VI');
  // restore English for any later runs
  PP.i18n.setLang('en');
  PP.G.settings.lang = 'en';
  PP.save.save(PP.G);
  frames(3);
  ok(PP.t('OPEN SHOP') === 'OPEN SHOP', 'language restored to EN');
} catch (e) { fail++; console.error('  VIETNAMESE I18N PHASE ERROR: ' + e.stack); }

console.log(`\nBOOT RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);