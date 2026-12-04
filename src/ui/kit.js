/* Immediate-mode UI kit: panels, buttons, sliders, tooltips, hotspots */
(() => {
  const PP = (globalThis.PP ||= {});
  const ui = {
    hot: [],          // hit regions this frame
    _slider: null,    // active slider id
    _hover: null,     // hovered hotspot
    _tooltip: null,
  };

  function begin() { ui.hot.length = 0; ui._tooltip = null; }

  function addHot(h) { ui.hot.push(h); return h; }

  function hovered(x, y, w, h) {
    const m = PP.engine.mouse;
    return m.x >= x && m.x < x + w && m.y >= y && m.y < y + h;
  }

  function panel(ctx, x, y, w, h, opts = {}) {
    const D = PP.draw; const pal = PP.pal;
    const title = opts.title;
    const th = title ? 12 : 0;
    // shadow
    D.shadowRect(ctx, x + 2, y + 2, w, h + th, 0.25);
    // body: outer border band + inner fill
    D.rect(ctx, x, y + th, w, h, opts.bg || pal.panelBg);
    D.rect(ctx, x + 1, y + th + 1, w - 2, h - 2, opts.bg2 || pal.panelBg2);
    D.rect(ctx, x + 2, y + th + 2, w - 4, h - 4, opts.bg || pal.panelBg);
    // border
    D.rectO(ctx, x, y + th, w, h, pal.ink);
    D.rectO(ctx, x + 1, y + th + 1, w - 2, h - 2, D.rgba('#e8b85c', 0.5));
    // title bar
    if (title) {
      D.rect(ctx, x, y, w, th, opts.titleBg || pal.cocoa);
      D.rectO(ctx, x, y, w, th, pal.ink);
      D.rect(ctx, x + 1, y + 1, w - 2, 1, D.shade(pal.cocoa, 0.25));
      PP.font.draw(ctx, title, x + w / 2, y + 4, opts.titleColor || pal.goldL, { align: 'c', shadow: true });
      if (opts.closable) {
        button(ctx, x + w - 12, y + 2, 9, 8, 'X', { style: 'danger', small: true }, () => { PP.audio.play('cancel'); opts.onClose(); });
      }
    }
    // corner notches
    D.px(ctx, x, y + th, pal.ink); D.px(ctx, x + w - 1, y + th, pal.ink);
    D.px(ctx, x, y + th + h - 1, pal.ink); D.px(ctx, x + w - 1, y + th + h - 1, pal.ink);
  }

  function button(ctx, x, y, w, h, label, opts = {}, cb = null) {
    const D = PP.draw; const pal = PP.pal;
    const dis = opts.disabled;
    const hov = !dis && hovered(x, y, w, h);
    const sel = opts.selected;
    let bg = opts.style === 'primary' ? pal.teal : opts.style === 'danger' ? pal.roseD : opts.style === 'rose' ? pal.rose : pal.beige;
    if (sel) bg = pal.gold;
    if (hov) bg = D.shade(bg, 0.12);
    if (dis) bg = D.shade(bg, -0.35);
    const fg = dis ? D.shade(pal.ink, 0.4) : pal.ink;
    const yOff = PP.engine.mouse.down && hov ? 1 : 0;
    D.rect(ctx, x, y + 1 + yOff, w, h, D.shade(bg, -0.3));       // bottom edge
    D.rect(ctx, x, y + yOff, w, h, bg);
    D.rectO(ctx, x, y + yOff, w, h, pal.ink);
    D.rect(ctx, x + 1, y + 1 + yOff, w - 2, 1, D.shade(bg, 0.25));
    const fs = opts.small ? 1 : 1;
    // overflow guard: never let a label spill outside the button box
    let lbl = String(label);
    if (PP.font.measure(lbl, fs) + 2 > w - 4) {
      while (lbl.length > 1 && PP.font.measure(lbl + '...', fs) + 2 > w - 4) lbl = lbl.slice(0, -1);
      lbl += '...';
    }
    PP.font.draw(ctx, lbl, x + w / 2, y + Math.floor((h - 5) / 2) + yOff, opts.fg || fg, { align: 'c', scale: fs });
    if (cb && !dis) {
      addHot({ x, y, w, h, cb: () => cb(), tip: opts.tip, disabled: dis, label });
      if (hov) ui._hover = { x, y, w, h, tip: opts.tip, label };
    }
    return hov;
  }

  function slider(ctx, x, y, w, value, min, max, opts = {}) {
    const D = PP.draw; const pal = PP.pal;
    const id = opts.id || ('sl' + x + '_' + y);
    const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
    D.rect(ctx, x, y + 1, w, 3, D.shade(pal.creamDD, -0.1));
    D.rectO(ctx, x, y + 1, w, 3, pal.ink);
    // filled
    D.rect(ctx, x + 1, y + 2, Math.round((w - 2) * frac), 1, opts.color || pal.teal);
    // knob
    const kx = x + Math.round(frac * (w - 4));
    D.rect(ctx, kx, y - 1, 4, 7, opts.color ? D.shade(opts.color, 0.2) : pal.gold);
    D.rectO(ctx, kx, y - 1, 4, 7, pal.ink);
    if (opts.label) PP.font.draw(ctx, opts.label, x, y - 8, pal.cocoaD);
    // interaction
    const hotRegion = { x: x - 2, y: y - 4, w: w + 4, h: 12 };
    const m = PP.engine.mouse;
    if (ui._slider === id) {
      const nf = Math.max(0, Math.min(1, (m.x - x - 2) / (w - 4)));
      if (opts.onInput) opts.onInput(min + nf * (max - min));
    }
    addHot({
      x: hotRegion.x, y: hotRegion.y, w: hotRegion.w, h: hotRegion.h,
      cb: () => {
        const nf = Math.max(0, Math.min(1, (m.x - x - 2) / (w - 4)));
        ui._slider = id;
        if (opts.onInput) opts.onInput(min + nf * (max - min));
      },
      tip: opts.tip,
    });
    if (hovered(hotRegion.x, hotRegion.y, hotRegion.w, hotRegion.h)) ui._hover = { tip: opts.tip };
  }

  function onRelease() { ui._slider = null; }

  function bar(ctx, x, y, w, h, frac, color, bgCol) {
    const D = PP.draw; const pal = PP.pal;
    D.rect(ctx, x, y, w, h, bgCol || 'rgba(43,29,38,0.35)');
    D.rect(ctx, x + 1, y + 1, Math.max(0, Math.round((w - 2) * Math.max(0, Math.min(1, frac)))), h - 2, color);
    D.rectO(ctx, x, y, w, h, pal.ink);
  }

  function starRow(ctx, x, y, n, max = 5) {
    const D = PP.draw;
    for (let i = 0; i < max; i++) {
      const filled = i < n;
      D.heart(ctx, x + i * 6, y, 2, filled ? PP.pal.gold : D.shade(PP.pal.gold, -0.55));
    }
  }

  function dim(ctx, a = 0.45) {
    PP.draw.rect(ctx, 0, 0, PP.W, PP.H, `rgba(30,20,32,${a})`);
  }

  function tooltip(ctx) {
    if (!ui._hover || !ui._hover.tip) return;
    const m = PP.engine.mouse;
    const tip = ui._hover.tip;
    const lines = PP.font.wrap(ctx, tip, 150, 1);
    const w = Math.max(...lines.map(l => PP.font.measure(l, 1))) + 8;
    const h = lines.length * 7 + 6;
    let x = m.x + 8, y = m.y + 10;
    if (x + w > PP.W - 2) x = PP.W - 2 - w;
    if (y + h > PP.H - 2) y = m.y - h - 6;
    const D = PP.draw;
    D.rect(ctx, x, y, w, h, '#2e2029');
    D.rectO(ctx, x, y, w, h, PP.pal.goldD);
    lines.forEach((l, i) => PP.font.draw(ctx, l, x + 4, y + 4 + i * 7, PP.pal.cream));
  }

  function drawTooltip(ctx) { tooltip(ctx); }

  // custom cursor (paw or tool) drawn last
  function cursor(ctx, kind) {
    const m = PP.engine.mouse;
    const x = Math.round(m.x), y = Math.round(m.y);
    if (kind === 'none') return;
    const D = PP.draw;
    if (kind === 'paw') {
      D.ellipse(ctx, x + 2, y + 3, 2.5, 2, PP.pal.cream);
      D.px(ctx, x, y, PP.pal.cream); D.px(ctx, x + 2, y - 1, PP.pal.cream); D.px(ctx, x + 4, y, PP.pal.cream);
      D.ellipseO(ctx, x + 2, y + 3, 2.5, 2, PP.pal.ink);
    } else if (kind === 'hand') {
      D.rect(ctx, x, y, 3, 5, PP.pal.cream);
      D.rectO(ctx, x, y, 3, 5, PP.pal.ink);
    } else {
      // simple arrow
      D.poly(ctx, [[x, y], [x, y + 8], [x + 2.5, y + 6], [x + 4.5, y + 9], [x + 6, y + 8], [x + 4, y + 5], [x + 7, y + 4.5]], PP.pal.white);
      const pts = [[x, y], [x, y + 8], [x + 2.5, y + 6], [x + 4.5, y + 9], [x + 6, y + 8], [x + 4, y + 5], [x + 7, y + 4.5]];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        D.line(ctx, a[0], a[1], b[0], b[1], PP.pal.ink);
      }
    }
  }

  function listScroller(ctx, x, y, w, h, total, view, setView, rowH) {
    // simple up/down buttons + clipped content handled by caller via view
    const pages = Math.max(1, Math.ceil(total / view));
    PP.ui.button(ctx, x + w - 10, y, 10, h / 2, '>', { small: true }, () => setView(Math.min(pages - 1, view + 1)));
    PP.ui.button(ctx, x + w - 10, y + h / 2 + 1, 10, h / 2, '<', { small: true }, () => setView(Math.max(0, view - 1)));
  }

  PP.ui = { begin, button, panel, slider, onRelease, bar, starRow, dim, tooltip, drawTooltip, cursor, hovered, addHot, listScroller, get hot() { return ui.hot; }, get hover() { return ui._hover; }, get activeSlider() { return ui._slider; }, set activeSlider(v) { ui._slider = v; } };
})();