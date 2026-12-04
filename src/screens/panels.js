/* Modal management panels: inventory, suppliers, receive, finance, upgrades, gallery, staff, quests, clean */
(() => {
  const PP = (globalThis.PP ||= {});
  const D = () => PP.draw;
  const pal = () => PP.pal;

  const panels = {
    active: null,      // {name, params}
    view: {},          // local ui state
    placing: null,     // upgradeId awaiting decor placement
    _imgs: {},         // dataURL -> Image cache
  };

  function getImg(url) {
    if (!url) return null;
    if (!panels._imgs[url]) {
      const img = new Image();
      img.onload = () => {};
      img.src = url;
      panels._imgs[url] = img;
    }
    const img = panels._imgs[url];
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  panels.open = function (name, params) {
    panels.active = { name, params: params || {} };
    panels.view = {};
    PP.audio.play('drawer');
  };
  panels.close = function () {
    panels.active = null;
    panels.placing = null;
    PP.audio.play('click');
  };
  panels.onKey = function (key) {
    if (key === 'Escape') panels.close();
  };

  // ---------- shared row helpers ----------
  function qualityStars(ctx, x, y, q) {
    const d = D();
    for (let i = 0; i < 5; i++) {
      d.px(ctx, x + i * 3, y, i < q ? pal().gold : d.shade(pal().gold, -0.6));
      d.px(ctx, x + i * 3, y + 1, i < q ? pal().goldD : d.shade(pal().goldD, -0.6));
    }
  }

  function itemRow(ctx, x, y, w, p, S, opts = {}) {
    const d = D(); const P = pal();
    const count = S.inv[p.id] || 0;
    const sel = panels.view.selItem === p.id;
    d.rect(ctx, x, y, w, 16, sel ? d.shade(P.panelBg2, -0.12) : P.panelBg);
    d.rectO(ctx, x, y, w, 16, sel ? P.goldD : d.rgba('#2b1d26', 0.35));
    PP.props.productIcon(ctx, x + 2, y, p, 1);
    PP.font.draw(ctx, PP.products.vi(p).slice(0, 22), x + 16, y + 2, count > 0 ? P.ink : d.shade(P.ink, 0.45));
    qualityStars(ctx, x + 16, y + 9, p.q);
    if (opts.qty !== undefined) {
      // supplier cart row
      PP.font.draw(ctx, p.buy + 'c', x + w - 64, y + 5, P.cocoaD);
      PP.ui.button(ctx, x + w - 44, y + 2, 12, 12, '-', { small: true }, () => opts.onQty(p.id, -1));
      PP.font.draw(ctx, String(opts.qty || 0), x + w - 26, y + 5, P.ink, { align: 'c' });
      PP.ui.button(ctx, x + w - 20, y + 2, 12, 12, '+', { small: true }, () => opts.onQty(p.id, 1));
    } else {
      PP.font.draw(ctx, 'x' + count, x + w - 46, y + 5, count > 2 ? P.cocoaD : P.textRed);
      if (opts.onSell) {
        PP.ui.button(ctx, x + w - 30, y + 2, 26, 12, PP.t('SELL'), { small: true, disabled: count < 1 }, () => {
          const r = PP.econ.sellProduct(S, p.id);
          PP.audio.play(r.ok ? 'coin' : 'error');
          panels.view.msg = r.msg;
        });
      }
    }
    PP.ui.addHot({ x, y, w: opts.qty !== undefined ? w - 48 : w - 50, h: 16, cb: () => { panels.view.selItem = p.id; }, tip: p.desc });
  }

  function pager(ctx, x, y, w, page, pages, setView) {
    if (pages <= 1) return;
    PP.ui.button(ctx, x, y, 14, 11, '<', { small: true }, () => setView(Math.max(0, page - 1)));
    PP.font.draw(ctx, `${page + 1}/${pages}`, x + 24, y + 3, pal().cream);
    PP.ui.button(ctx, x + 44, y, 14, 11, '>', { small: true }, () => setView(Math.min(pages - 1, page + 1)));
  }

  function frame(ctx, title, w = 440, h = 226) {
    const x = (480 - w) / 2, y = (270 - h) / 2;
    PP.ui.dim(ctx, 0.55);
    PP.ui.panel(ctx, x, y, w, h, { title, closable: true, onClose: () => panels.close() });
    return { x, y, w, h };
  }

  // ---------- INVENTORY ----------
  function drawInventory(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, PP.t('INVENTORY'));
    if (!panels.view.cat) panels.view.cat = 'ALL';
    if (panels.view.page === undefined) panels.view.page = 0;
    // category tabs (2 columns of buttons)
    const cats = ['ALL', 'LOW', ...PP.products.CATS.map(c => c.id)];
    const lowIds = new Set(PP.inv.lowStock(S).map(l => l.id));
    let items = PP.products.list.filter(p => {
      if (panels.view.cat === 'ALL') return (S.inv[p.id] || 0) > 0;
      if (panels.view.cat === 'LOW') return lowIds.has(p.id);
      return p.cat === panels.view.cat && (S.inv[p.id] || 0) > 0;
    });
    // left: category list
    const lx = f.x + 6, ly = f.y + 18;
    d.rect(ctx, lx, ly, 84, f.h - 40, d.shade(P.panelBg2, -0.1));
    d.rectO(ctx, lx, ly, 84, f.h - 40, P.ink);
    const catPerPage = 12;
    if (panels.view.catPage === undefined) panels.view.catPage = 0;
    const catPages = Math.ceil(cats.length / catPerPage);
    cats.slice(panels.view.catPage * catPerPage, panels.view.catPage * catPerPage + catPerPage).forEach((c, i) => {
      const label = c === 'ALL' ? PP.t('ALL STOCK') : c === 'LOW' ? PP.t('! LOW STOCK') : PP.t(PP.products.CATS.find(x => x.id === c)?.name || c).toUpperCase();
      const sel = panels.view.cat === c;
      PP.ui.button(ctx, lx + 3, ly + 3 + i * 14, 78, 12, label, { small: true, selected: sel }, () => { panels.view.cat = c; panels.view.page = 0; });
    });
    pager(ctx, lx + 20, ly + f.h - 56, 60, panels.view.catPage, catPages, (p) => { panels.view.catPage = p; });
    // right: item rows
    const rx = lx + 90, rw = f.w - 98;
    const perPage = 9;
    const pages = Math.max(1, Math.ceil(items.length / perPage));
    panels.view.page = Math.min(panels.view.page, pages - 1);
    const shown = items.slice(panels.view.page * perPage, panels.view.page * perPage + perPage);
    if (!items.length) PP.font.draw(ctx, panels.view.cat === 'LOW' ? PP.t('No low stock items!') : PP.t('Nothing here. Order from suppliers!'), rx + 6, ly + 8, P.textSub);
    shown.forEach((p, i) => itemRow(ctx, rx, ly + i * 17, rw, p, S, { onSell: true }));
    pager(ctx, rx + rw - 70, ly + perPage * 17 + 2, 70, panels.view.page, pages, (p) => { panels.view.page = p; });
    // detail line
    const selP = panels.view.selItem ? PP.products.get(panels.view.selItem) : null;
    if (selP) {
      const dy = f.y + f.h - 16;
      d.rect(ctx, f.x + 6, dy, f.w - 12, 12, P.panelBg2);
      d.rectO(ctx, f.x + 6, dy, f.w - 12, 12, d.rgba('#2b1d26', 0.35));
      PP.font.draw(ctx, `${PP.products.vi(selP)} - ${selP.desc || ''}`, f.x + 10, dy + 3, P.cocoa);
    }
    if (panels.view.msg) { PP.font.draw(ctx, panels.view.msg, f.x + f.w - 8, f.y + 4, P.textGold, { align: 'r' }); panels.view.msg = null; }
    // capacity
    PP.font.draw(ctx, `${PP.t('CAP')} ${PP.state.stockUnits(S)}/${PP.state.capacity(S)}   ${PP.t('VALUE')} ${PP.inv.value(S)}c`, f.x + 8, f.y + f.h - 12, P.textTeal);
    PP.ui.button(ctx, f.x + f.w - 74, f.y + 3, 66, 12, PP.t('TIDY UP'), { small: true, tip: 'Shelf organization mini-game: earn XP' }, () => panels.open('organize'));
  }

  // ---------- SUPPLIERS ----------
  function drawSuppliers(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, PP.t('SUPPLIERS & ORDERS'), 452, 236);
    if (panels.view.sup === undefined) panels.view.sup = PP.suppliers[0].id;
    if (!panels.view.cart) panels.view.cart = {};
    if (panels.view.supPage === undefined) panels.view.supPage = 0;
    const sup = PP.suppliers.byId[panels.view.sup];
    // left: supplier cards
    const lx = f.x + 6, ly = f.y + 18, lw = 128;
    PP.suppliers.forEach((sp, i) => {
      const ry = ly + i * 25;
      if (ry > f.y + f.h - 30) return;
      const locked = S.level < sp.lvl;
      const sel = sp.id === panels.view.sup;
      d.rect(ctx, lx, ry, lw, 23, sel ? d.shade(P.panelBg2, -0.12) : P.panelBg);
      d.rectO(ctx, lx, ry, lw, 23, sel ? P.goldD : d.rgba('#2b1d26', 0.4));
      PP.font.draw(ctx, sp.name.slice(0, 18), lx + 3, ry + 2, locked ? d.shade(P.ink, 0.5) : P.ink);
      PP.font.draw(ctx, locked ? PP.t('LOCKED') + ' - LV' + sp.lvl : PP.t('LEAD') + ' ' + sp.lead + 'd - ' + PP.t('MIN') + ' ' + sp.min, lx + 3, ry + 10, locked ? P.textRed : P.cocoaD);
      if (!locked) PP.ui.addHot({ x: lx, y: ry, w: lw, h: 23, cb: () => { panels.view.sup = sp.id; panels.view.supPage = 0; } });
    });
    // right: catalog
    const rx = lx + lw + 6, rw = f.w - lw - 16;
    const catItems = PP.products.list.filter(p => p.brand === sup.id && p.unlock <= S.level && !p.tool);
    const perPage = 8;
    const pages = Math.max(1, Math.ceil(catItems.length / perPage));
    panels.view.supPage = Math.min(panels.view.supPage, pages - 1);
    d.rect(ctx, rx, ly, rw, perPage * 17 + 4, d.rgba('#2b1d26', 0.12));
    d.rectO(ctx, rx, ly, rw, perPage * 17 + 4, d.rgba('#2b1d26', 0.4));
    const shown = catItems.slice(panels.view.supPage * perPage, panels.view.supPage * perPage + perPage);
    shown.forEach((p, i) => {
      const ry = ly + 2 + i * 17;
      const qty = panels.view.cart[p.id] || 0;
      itemRow(ctx, rx + 2, ry, rw - 4, p, S, {
        qty,
        onQty: (pid, delta) => {
          panels.view.cart[pid] = Math.max(0, (panels.view.cart[pid] || 0) + delta);
          if (!panels.view.cart[pid]) delete panels.view.cart[pid];
        },
      });
    });
    pager(ctx, rx + rw - 70, ly + perPage * 17 - 12, 70, panels.view.supPage, pages, (p) => { panels.view.supPage = p; });
    // cart + orders bottom
    const by = f.y + f.h - 74;
    d.rect(ctx, f.x + 6, by, f.w - 12, 68, d.shade(P.panelBg2, -0.08));
    d.rectO(ctx, f.x + 6, by, f.w - 12, 68, P.ink);
    PP.font.draw(ctx, `${PP.t('ORDER')} - ${sup.name.toUpperCase()}`, f.x + 12, by + 3, P.cocoaD);
    const cartIds = Object.keys(panels.view.cart);
    const ownIds = cartIds.filter(pid => (PP.products.get(pid) || {}).brand === sup.id);
    const otherN = cartIds.length - ownIds.length;
    const units = PP.orders.cartUnits(sup.id, panels.view.cart);
    const cost = PP.orders.cartTotal(S, sup.id, panels.view.cart);
    PP.font.draw(ctx, `${units} units - ${cost}c`, f.x + 220, by + 3, units >= sup.min ? P.textGold : P.textRed);
    if (otherN) PP.font.draw(ctx, `+${otherN} other-supplier item(s) in cart`, f.x + 300, by + 3, P.textSub);
    // delivery calendar: next 7 days
    PP.font.draw(ctx, PP.t('DELIVERIES'), f.x + 12, by + 13, P.cocoaD);
    for (let i = 0; i < 7; i++) {
      const day = S.day + i;
      const bx = f.x + 70 + i * 24;
      const arrivals = S.orders.filter(o => o.status === 'transit' && o.arrive === day);
      const ready = i === 0 ? S.orders.filter(o => o.status === 'ready').length : 0;
      d.rect(ctx, bx, by + 11, 22, 12, i === 0 ? d.shade(P.panelBg, -0.15) : P.panelBg);
      d.rectO(ctx, bx, by + 11, 22, 12, arrivals.length || ready ? P.goldD : d.rgba('#2b1d26', 0.3));
      PP.font.draw(ctx, ready ? 'R' + ready : arrivals.length ? String(arrivals.length) : (i === 0 ? 'NOW' : '.'), bx + 11, by + 14, ready ? P.textGreen : arrivals.length ? P.textGold : d.shade(P.ink, 0.5), { align: 'c' });
      PP.font.draw(ctx, 'D' + day, bx + 11, by + 24, P.textSub, { align: 'c' });
    }
    // cart strip with per-line totals
    let cx = f.x + 12;
    if (!ownIds.length) PP.font.draw(ctx, otherN ? PP.t('Cart holds other suppliers - switch brand or add items') : PP.t('Cart empty - click + on items'), cx, by + 38, P.textSub);
    ownIds.slice(0, 4).forEach((pid, i) => {
      const p = PP.products.get(pid);
      const q = panels.view.cart[pid];
      const lc = Math.round(PP.orders.lineCost(S, sup, pid, q));
      const xx = cx + (i % 2) * 150, yy = by + 38 + Math.floor(i / 2) * 11;
      PP.font.draw(ctx, `${PP.products.vi(p).slice(0, 15)} x${q}=${lc}c`, xx, yy, P.ink);
    });
    if (ownIds.length > 4) PP.font.draw(ctx, `+${ownIds.length - 4} more`, cx + 230, by + 38 + 11, P.textSub);
    PP.ui.button(ctx, f.x + f.w - 112, by + 34, 100, 14, PP.t('PLACE ORDER'), {
      style: 'primary', disabled: units < sup.min || cost > S.cash || !ownIds.length,
      tip: !ownIds.length ? 'Add items from this supplier' : units < sup.min ? `Minimum ${sup.min} units` : cost > S.cash ? 'Not enough cash' : 'Deducts cash now, arrives in ' + sup.lead + ' day(s)',
    }, () => {
      const r = PP.orders.placeOrder(S, sup.id, panels.view.cart);
      panels.view.msg = r.msg;
      if (r.ok) {
        for (const pid of ownIds) delete panels.view.cart[pid];
        PP.audio.play('confirm');
        PP.prog.trackQuest(S, 'order', 1);
        PP.save.save(S);
      } else PP.audio.play('error');
    });
    // orders list
    let oy = by + 50;
    const openOrders = S.orders.filter(o => o.status === 'transit' || o.status === 'ready').slice(-2);
    if (!openOrders.length) PP.font.draw(ctx, PP.t('No open orders.'), f.x + 12, oy, P.textSub);
    openOrders.forEach((o, i) => {
      const ry = oy + i * 11;
      const st = o.status === 'ready' ? 'READY!' : `ETA day ${o.arrive}`;
      PP.font.draw(ctx, `#${o.id} ${PP.suppliers.byId[o.sup].name.slice(0, 14)} - ${st}`, f.x + 12, ry, o.status === 'ready' ? P.textGreen : P.cocoa);
      if (o.status === 'ready') {
        PP.ui.button(ctx, f.x + f.w - 112, ry - 2, 100, 11, PP.t('RECEIVE BOX'), { small: true, style: 'primary' }, () => panels.open('receive', { orderId: o.id }));
      }
    });
    if (panels.view.msg) { PP.font.draw(ctx, panels.view.msg, f.x + f.w - 10, f.y + f.h - 10, P.textGold, { align: 'r' }); }
  }

  // ---------- RECEIVE mini-game ----------
  // ---------- RECEIVE mini-game (G): cut tape, reveal items, count, flag damage ----------
  function drawReceive(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const o = S.orders.find(x => x.id === panels.active.params.orderId);
    if (!o || o.status !== 'ready') { panels.close(); return; }
    const f = frame(ctx, PP.t('RECEIVE BOX') + ' #' + o.id, 360, 222);
    const rx = panels.view.rx;
    const flat = [];
    for (const it of o.items) for (let i = 0; i < PP.orders.physOf(o, it); i++) flat.push(it);
    if (!rx) {
      panels.view.rx = { phase: 'tape', revealed: 0, last: 0, counted: {}, dmg: {} };
      for (const it of o.items) { panels.view.rx.counted[it.pid] = 0; panels.view.rx.dmg[it.pid] = 0; }
      return;
    }
    const v = panels.view.rx;
    // deterministic reveal of physical units, one at a time
    if (v.phase === 'reveal') {
      const now = (globalThis.performance || Date).now();
      if (!v.last) v.last = now;
      if (v.revealed < flat.length && now - v.last > 380) {
        v.revealed++; v.last = now; PP.audio.play('pop');
        if (v.revealed >= flat.length) v.phase = 'counted';
      }
    }
    const phys = (it) => PP.orders.physOf(o, it);

    if (v.phase === 'tape') {
      PP.props.boxSprite(ctx, f.x + f.w / 2 - 26, f.y + 58, true, 52, 36);
      PP.font.draw(ctx, PP.t('A delivery box. The tape looks intact...'), f.x + 12, f.y + 24, P.cocoaD);
      if (o._short) PP.font.draw(ctx, PP.t('It feels lighter than it should.'), f.x + 12, f.y + 36, P.textRed);
      PP.ui.button(ctx, f.x + f.w / 2 - 50, f.y + 120, 100, 16, PP.t('CUT THE TAPE'), { style: 'primary' }, () => {
        v.phase = 'reveal'; v.last = 0; PP.audio.play('box');
      });
      PP.ui.button(ctx, f.x + f.w / 2 - 40, f.y + 142, 80, 13, PP.t('LATER'), {}, () => panels.close());
      return;
    }

    if (v.phase === 'reveal' || v.phase === 'counted') {
      PP.font.draw(ctx, v.phase === 'reveal' ? PP.t('UNPACKING...') : PP.t('ITEMS OUT - CLICK EACH ONE TO COUNT IT'), f.x + 12, f.y + 20, P.cocoaD);
      let i = 0, cx = f.x + 16, cy = f.y + 34;
      for (const it of o.items) {
        const n = phys(it);
        for (let k = 0; k < n; k++) {
          const p = PP.products.get(it.pid);
          const shown = i < v.revealed;
          if (shown) {
            const key = it.pid + '#' + k;
            const got = !!v['c_' + key];
            PP.props.productIcon(ctx, cx, cy, p, 1);
            if (got) { d.px(ctx, cx + 7, cy + 11, P.textGreen); d.px(ctx, cx + 8, cy + 12, P.textGreen); d.px(ctx, cx + 9, cy + 11, P.textGreen); d.px(ctx, cx + 10, cy + 10, P.textGreen); d.px(ctx, cx + 10, cy + 9, P.textGreen); }
            if (v.phase === 'counted' && !got) {
              PP.ui.addHot({
                x: cx - 1, y: cy - 1, w: 14, h: 14, cb: () => {
                  v['c_' + key] = true; v.counted[it.pid]++; PP.audio.play('click');
                },
              });
            }
          }
          i++;
          cx += 16; if (cx > f.x + f.w - 24) { cx = f.x + 16; cy += 18; }
        }
      }
      if (v.phase === 'counted') {
        const uncounted = flat.length - Object.values(v.counted).reduce((a, b) => a + b, 0);
        PP.font.draw(ctx, uncounted ? uncounted + ' ' + PP.t('left to count - uncounted units count as missing!') : PP.t('All counted. Flag damage, then confirm.'), f.x + 12, f.y + f.h - 46, uncounted ? P.textRed : P.textSub);
        PP.ui.button(ctx, f.x + 60, f.y + f.h - 30, 110, 15, PP.t('GO TO INSPECTION'), { style: 'primary' }, () => { v.phase = 'inspect'; });
        PP.ui.button(ctx, f.x + 190, f.y + f.h - 30, 90, 15, PP.t('COUNT ALL'), { small: true }, () => {
          for (const it of o.items) { v.counted[it.pid] = phys(it); for (let k = 0; k < phys(it); k++) v['c_' + it.pid + '#' + k] = true; }
        });
      }
      return;
    }

    // inspect: report counts + damage claims
    if (!v.started) { v.started = true; }
    PP.font.draw(ctx, PP.t('PACKING SLIP vs YOUR COUNT'), f.x + 12, f.y + 20, P.cocoaD);
    let ry = f.y + 34;
    PP.font.draw(ctx, PP.t('ITEM'), f.x + 12, ry, P.ink);
    PP.font.draw(ctx, PP.t('SLIP'), f.x + 168, ry, P.ink);
    PP.font.draw(ctx, PP.t('IN BOX'), f.x + 200, ry, P.ink);
    PP.font.draw(ctx, PP.t('FOUND'), f.x + 240, ry, P.ink);
    PP.font.draw(ctx, PP.t('DMG'), f.x + 300, ry, P.ink);
    ry += 12;
    for (const it of o.items) {
      const p = PP.products.get(it.pid);
      const inBox = phys(it);
      const found = Math.min(v.counted[it.pid] || 0, inBox);
      PP.props.productIcon(ctx, f.x + 12, ry - 3, p, 1);
      PP.font.draw(ctx, PP.products.vi(p).slice(0, 18), f.x + 26, ry + 2, P.ink);
      PP.font.draw(ctx, 'x' + it.qty, f.x + 168, ry + 2, P.textSub);
      PP.font.draw(ctx, 'x' + inBox, f.x + 200, ry + 2, inBox < it.qty ? P.textRed : P.textSub);
      PP.ui.button(ctx, f.x + 232, ry, 11, 11, '-', { small: true }, () => { v.counted[it.pid] = Math.max(0, (v.counted[it.pid] || 0) - 1); });
      PP.font.draw(ctx, 'x' + found, f.x + 248, ry + 2, found < inBox ? P.textRed : P.ink);
      PP.ui.button(ctx, f.x + 268, ry, 11, 11, '+', { small: true }, () => { v.counted[it.pid] = Math.min(inBox, (v.counted[it.pid] || 0) + 1); });
      PP.ui.button(ctx, f.x + 292, ry, 11, 11, '-', { small: true, tip: 'Flag damaged units for a return' }, () => { v.dmg[it.pid] = Math.max(0, (v.dmg[it.pid] || 0) - 1); });
      PP.font.draw(ctx, 'x' + (v.dmg[it.pid] || 0), f.x + 306, ry + 2, (v.dmg[it.pid] || 0) > 0 ? P.textRed : P.textSub);
      PP.ui.button(ctx, f.x + 322, ry, 11, 11, '+', { small: true, tip: 'Flag damaged units for a return' }, () => { v.dmg[it.pid] = Math.min(inBox, (v.dmg[it.pid] || 0) + 1); });
      ry += 16;
    }
    ry += 2;
    PP.font.draw(ctx, PP.t('Report honestly: refunds only for real shortfalls (90%) and real damage.'), f.x + 12, ry, P.textSub);
    ry += 12;
    const dmgN = Object.values(v.dmg).reduce((a, b) => a + b, 0);
    PP.ui.button(ctx, f.x + 80, ry, 100, 15, PP.t('CONFIRM') + (dmgN ? ` (+${dmgN} DMG)` : ''), { style: 'primary' }, () => {
      const r = PP.orders.receive(S, o.id, v.counted, v.dmg);
      panels.view.msg = r.msg;
      PP.audio.play(r.ok ? (r.refund ? 'coin' : 'confirm') : 'error');
      if (r.ok) { PP.prog.trackQuest(S, 'receive', 1); PP.save.save(S); panels.close(); }
    });
    PP.ui.button(ctx, f.x + 190, ry, 80, 15, PP.t('LATER'), {}, () => panels.close());
  }

  // ---------- FINANCE ----------
  function drawFinance(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, PP.t('FINANCE'), 400, 220);
    const sum = PP.econ.summary(S);
    let x = f.x + 12, y = f.y + 22;
    const col = (label, val, c, xx, yy) => {
      PP.font.draw(ctx, label, xx, yy, P.textSub);
      PP.font.draw(ctx, val, xx, yy + 9, c || P.textGold);
    };
    col(PP.t('CASH'), S.cash + 'c', P.goldL, x, y);
    col(PP.t('INVENTORY VALUE'), PP.inv.value(S) + 'c', P.tealL, x + 90, y);
    col(PP.t('TODAY REVENUE'), '+' + sum.revenue + 'c', P.textGreen, x + 200, y);
    col(PP.t('TODAY EXPENSES'), '-' + sum.expenses + 'c', P.textRed, x + 290, y);
    y += 26;
    col(PP.t('RENT (daily)'), '-' + PP.state.rentFor(S) + 'c', P.textRed, x, y);
    col(PP.t('WAGES (daily)'), '-' + S.staff.reduce((a, s) => a + s.wage, 0) + 'c', P.textRed, x + 90, y);
    col(PP.t('LIFETIME IN'), S.stats.revenueTotal + 'c', P.textGreen, x + 200, y);
    col(PP.t('LIFETIME OUT'), S.stats.expenseTotal + 'c', P.textRed, x + 290, y);
    y += 26;
    // 7-day net bars
    PP.font.draw(ctx, PP.t('NET PER DAY'), x, y, P.textSub);
    const hist = S.history.slice(-7);
    const bx = x, byy = y + 40;
    const maxN = Math.max(30, ...hist.map(h => Math.abs(h.net)));
    hist.forEach((h, i) => {
      const bh = Math.round(Math.abs(h.net) / maxN * 34);
      const colr = h.net >= 0 ? P.textGreen : P.textRed;
      d.rect(ctx, bx + i * 18, byy - (h.net >= 0 ? bh : 0), 12, Math.max(1, bh), colr);
      PP.font.draw(ctx, 'D' + h.day, bx + i * 18, byy + 3, P.textSub);
    });
    d.line(ctx, bx - 2, byy, bx + 7 * 18, byy, P.ink);
    if (!hist.length) PP.font.draw(ctx, PP.t('No history yet.'), bx + 140, byy - 14, P.textSub);
    // ledger
    if (!panels.view.ledPage) panels.view.ledPage = 0;
    const led = S.ledger.slice().reverse();
    const perPage = 6;
    const pages = Math.max(1, Math.ceil(led.length / perPage));
    panels.view.ledPage = Math.min(panels.view.ledPage, pages - 1);
    const ly = f.y + f.h - 96;
    PP.font.draw(ctx, PP.t('LEDGER'), f.x + 12, ly - 10, P.textSub);
    led.slice(panels.view.ledPage * perPage, panels.view.ledPage * perPage + perPage).forEach((e, i) => {
      const ry = ly + i * 11;
      PP.font.draw(ctx, `D${e.day} ${String(Math.floor(e.min / 60)).padStart(2, '0')}:${String(e.min % 60).padStart(2, '0')}`, f.x + 12, ry, P.textSub);
      PP.font.draw(ctx, PP.t(e.reason).slice(0, 30), f.x + 70, ry, P.cocoa);
      PP.font.draw(ctx, (e.amount >= 0 ? '+' : '') + e.amount + 'c', f.x + f.w - 12, ry, e.amount >= 0 ? P.textGreen : P.textRed, { align: 'r' });
    });
    pager(ctx, f.x + f.w - 70, ly + perPage * 11, 70, panels.view.ledPage, pages, (p) => { panels.view.ledPage = p; });
  }

  // ---------- UPGRADES ----------
  function drawUpgrades(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, PP.t('UPGRADES & DECOR'), 420, 226);
    if (!panels.view.ucat) panels.view.ucat = 'furniture';
    if (!panels.view.upage) panels.view.upage = 0;
    const tabs = ['furniture', 'equipment', 'interior', 'decor'];
    tabs.forEach((tc, i) => {
      PP.ui.button(ctx, f.x + 8 + i * 66, f.y + 18, 62, 12, PP.t(tc.toUpperCase()), { small: true, selected: panels.view.ucat === tc }, () => { panels.view.ucat = tc; panels.view.upage = 0; });
    });
    const items = PP.upgrades.filter(u => u.cat === panels.view.ucat);
    const perPage = 6;
    const pages = Math.max(1, Math.ceil(items.length / perPage));
    panels.view.upage = Math.min(panels.view.upage, pages - 1);
    items.slice(panels.view.upage * perPage, panels.view.upage * perPage + perPage).forEach((u, i) => {
      const ry = f.y + 36 + i * 26;
      const owned = S.upgrades.owned.includes(u.id);
      const placedSpot = Object.entries(S.upgrades.placed).find(([s, id]) => id === u.id);
      d.rect(ctx, f.x + 8, ry, f.w - 16, 24, P.panelBg);
      d.rectO(ctx, f.x + 8, ry, f.w - 16, 24, d.rgba('#2b1d26', 0.4));
      PP.font.draw(ctx, PP.t(u.name), f.x + 14, ry + 3, P.ink);
      PP.font.draw(ctx, PP.t(u.effect) + (u.decor ? ` (${PP.t('decor')} ${u.decor})` : ''), f.x + 14, ry + 11, P.textTeal);
      PP.font.draw(ctx, PP.t(u.desc).slice(0, 40), f.x + 14, ry + 18, P.textSub);
      if (owned) {
        PP.font.draw(ctx, placedSpot ? PP.t('PLACED') : PP.t('OWNED'), f.x + f.w - 70, ry + 8, P.textGreen);
        if (u.cat === 'decor' && !placedSpot) {
          PP.ui.button(ctx, f.x + f.w - 56, ry + 5, 40, 13, PP.t('PLACE'), { small: true, tip: 'Hang it yourself: timing mini-game' }, () => {
            panels.close();
            panels.placing = u.id;
          });
        }
      } else {
        const locked = S.level < u.lvl;
        PP.ui.button(ctx, f.x + f.w - 66, ry + 5, 52, 13, locked ? `LV${u.lvl}` : u.cost + 'c', { small: true, disabled: locked || S.cash < u.cost, style: locked ? undefined : 'primary' }, () => {
          PP.econ.transact(S, -u.cost, `Upgrade: ${u.name}`, 'upgrade');
          S.upgrades.owned.push(u.id);
          PP.audio.play('unlock');
          PP.save.save(S);
          if (u.cat === 'decor') {
            // hand it to the placement mini-game instead of auto-placing
            panels.close();
            panels.placing = u.id;
          }
        });
      }
    });
    pager(ctx, f.x + f.w - 80, f.y + f.h - 16, 70, panels.view.upage, pages, (p) => { panels.view.upage = p; });
    PP.font.draw(ctx, PP.t('Decor placed in the shop attracts clients (+rep gain, +arrivals).'), f.x + 10, f.y + f.h - 14, P.textSub);
  }

  // ---------- GALLERY ----------
  function drawGallery(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, PP.t('GALLERY'), 420, 226);
    if (panels.view.galView === undefined) panels.view.galView = -1;
    if (!panels.view.galFilter) panels.view.galFilter = 'ALL';
    if (panels.view.galPage === undefined) panels.view.galPage = 0;
    if (panels.view.galView >= 0) { drawGalleryDetail(ctx, f); return; }
    const entries = S.gallery.filter(g => panels.view.galFilter === 'ALL' || g.style === panels.view.galFilter);
    // filter cycle
    const filters = ['ALL', ...new Set(S.gallery.map(g => g.style))];
    PP.ui.button(ctx, f.x + 8, f.y + 18, 70, 12, PP.t('FILTER:') + ' ' + (panels.view.galFilter === 'ALL' ? PP.t('ALL STOCK') : (PP.styles.byId[panels.view.galFilter] ? PP.t(PP.styles.byId[panels.view.galFilter].name) : panels.view.galFilter)).slice(0, 12), { small: true }, () => {
      const i = filters.indexOf(panels.view.galFilter);
      panels.view.galFilter = filters[(i + 1) % filters.length];
      panels.view.galPage = 0;
    });
    const perRow = 6, perPage = perRow * 2;
    const pages = Math.max(1, Math.ceil(entries.length / perPage));
    panels.view.galPage = Math.min(panels.view.galPage, pages - 1);
    entries.slice(panels.view.galPage * perPage, panels.view.galPage * perPage + perPage).forEach((g, i) => {
      const gx = f.x + 12 + (i % perRow) * 66, gy = f.y + 36 + Math.floor(i / perRow) * 88;
      d.rect(ctx, gx, gy, 60, 82, P.panelBg2);
      d.rectO(ctx, gx, gy, 60, 82, P.ink);
      const imgAfter = getImg(g.after), imgBefore = getImg(g.before);
      if (imgAfter) {
        // draw cropped face
        ctx.drawImage(imgAfter, 0, 0, 150, 170, gx + 2, gy + 2, 56, 56);
      } else {
        d.rect(ctx, gx + 2, gy + 2, 56, 56, d.shade(P.panelBg2, -0.2));
        PP.font.draw(ctx, '...', gx + 26, gy + 26, P.textSub);
      }
      PP.font.draw(ctx, g.cust.slice(0, 9), gx + 30, gy + 60, P.ink, { align: 'c' });
      PP.font.draw(ctx, g.style.slice(0, 10), gx + 30, gy + 67, P.textTeal, { align: 'c' });
      PP.font.draw(ctx, g.score + (g.fav ? ' *' : ''), gx + 30, gy + 74, P.textGold, { align: 'c' });
      PP.ui.addHot({ x: gx, y: gy, w: 60, h: 82, cb: () => { panels.view.galView = S.gallery.indexOf(g); } });
    });
    if (!entries.length) PP.font.draw(ctx, PP.t('No finished looks yet. Complete a service to save one!'), f.x + 40, f.y + 100, P.textSub);
    pager(ctx, f.x + f.w - 80, f.y + f.h - 16, 70, panels.view.galPage, pages, (p) => { panels.view.galPage = p; });
  }

  function drawGalleryDetail(ctx, f) {
    const S = PP.G; const d = D(); const P = pal();
    const g = S.gallery[panels.view.galView];
    if (!g) { panels.view.galView = -1; return; }
    if (!panels.view.galSide) panels.view.galSide = 'after';
    const img = getImg(panels.view.galSide === 'after' ? g.after : g.before);
    // big view
    d.rect(ctx, f.x + 14, f.y + 22, 160, 180, d.shade(P.panelBg2, -0.2));
    d.rectO(ctx, f.x + 14, f.y + 22, 160, 180, P.ink);
    if (img) ctx.drawImage(img, 0, 0, 150, 170, f.x + 20, f.y + 26, 148, 168);
    PP.ui.button(ctx, f.x + 14, f.y + 206, 76, 13, PP.t('BEFORE'), { small: true, selected: panels.view.galSide === 'before' }, () => { panels.view.galSide = 'before'; });
    PP.ui.button(ctx, f.x + 96, f.y + 206, 78, 13, PP.t('AFTER'), { small: true, selected: panels.view.galSide === 'after' }, () => { panels.view.galSide = 'after'; });
    // meta
    const mx = f.x + 190;
    let my = f.y + 26;
    const row = (l, v, c) => { PP.font.draw(ctx, l, mx, my, P.textSub); PP.font.draw(ctx, v, mx + 62, my, c || P.cocoa); my += 11; };
    row(PP.t('CLIENT'), g.cust);
    row(PP.t('STYLE'), g.style);
    row(PP.t('DAY'), String(g.day));
    row(PP.t('SCORE'), String(g.score), g.score >= 85 ? P.textGreen : g.score >= 60 ? P.goldL : P.textRed);
    row(PP.t('TIER'), g.tier || '-');
    if (g.photo) row(PP.t('PHOTO'), g.photo);
    my += 2;
    PP.font.draw(ctx, PP.t('PRODUCTS USED:'), mx, my, P.textSub); my += 10;
    (g.products || []).slice(0, 6).forEach(pn => {
      PP.font.draw(ctx, '- ' + pn.slice(0, 26), mx, my, P.cocoa);
      my += 10;
    });
    PP.ui.button(ctx, mx, f.y + 190, 70, 13, g.fav ? PP.t('UNFAV') : PP.t('FAVORITE'), { small: true, selected: g.fav }, () => { g.fav = !g.fav; PP.audio.play('pop'); });
    PP.ui.button(ctx, mx + 78, f.y + 190, 60, 13, PP.t('DELETE'), { small: true, style: 'danger' }, () => {
      S.gallery.splice(panels.view.galView, 1);
      panels.view.galView = -1;
      PP.save.save(S);
    });
    PP.ui.button(ctx, f.x + f.w - 60, f.y + 206, 50, 13, PP.t('BACK'), { small: true }, () => { panels.view.galView = -1; });
  }

  // ---------- STAFF ----------
  function drawStaff(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, PP.t('STAFF'), 400, 236);
    PP.font.draw(ctx, PP.t('Current team (pick a duty):'), f.x + 12, f.y + 20, P.textSub);
    let y = f.y + 31;
    if (!S.staff.length) { PP.font.draw(ctx, PP.t('No staff yet. You run everything yourself!'), f.x + 12, y, P.cocoa); y += 14; }
    S.staff.forEach((st, i) => {
      const role = PP.staffRoles.find(r => r.id === st.role);
      PP.font.draw(ctx, `${st.name} - ${PP.t(role.name)}`, f.x + 12, y, P.ink);
      PP.font.draw(ctx, st.wage + 'c/day', f.x + 240, y, P.textGold);
      PP.ui.button(ctx, f.x + 300, y - 2, 44, 12, PP.t('FIRE'), { small: true, style: 'danger' }, () => {
        S.staff.splice(i, 1);
        PP.audio.play('cancel');
        PP.save.save(S);
      });
      y += 13;
      const cur = PP.state.staffTask(S, st.role);
      (role.tasks || []).forEach((t, ti) => {
        PP.ui.button(ctx, f.x + 12 + ti * 110, y, 106, 12, PP.t(t.name), {
          small: true, selected: cur === t.id, tip: PP.t(t.effect),
        }, () => {
          st.task = t.id;
          PP.audio.play('click');
          PP.save.save(S);
        });
      });
      y += 15;
    });
    y += 5;
    PP.font.draw(ctx, PP.t('Hire (paid daily at day end):'), f.x + 12, y, P.textSub); y += 13;
    PP.staffRoles.forEach((r, i) => {
      const ry = y + i * 24;
      const hired = S.staff.some(s => s.role === r.id);
      const locked = S.level < r.lvl;
      d.rect(ctx, f.x + 12, ry, f.w - 24, 22, P.panelBg);
      d.rectO(ctx, f.x + 12, ry, f.w - 24, 22, d.rgba('#2b1d26', 0.35));
      PP.font.draw(ctx, PP.t(r.name) + ` - ${r.wage}c/ngay`, f.x + 18, ry + 3, P.ink);
      PP.font.draw(ctx, PP.t(r.effect).slice(0, 46), f.x + 18, ry + 12, P.textTeal);
      if (locked) PP.font.draw(ctx, `LV${r.lvl}`, f.x + f.w - 40, ry + 7, P.textRed);
      else if (!hired) PP.ui.button(ctx, f.x + f.w - 66, ry + 4, 46, 13, PP.t('HIRE'), { small: true, style: 'primary' }, () => {
        const rng = PP.rngNow();
        S.staff.push({ id: 'st' + Date.now(), role: r.id, name: rng.pick(r.names), wage: r.wage, task: r.tasks[0].id, prof: { fur: rng.pick(PP.customers.FURS)[0], fur2: rng.pick(PP.customers.FURS)[1], pattern: rng.pick(PP.customers.FURS)[2], eye: rng.pick(PP.customers.EYES), name: '', acc: null } });
        PP.audio.play('confirm');
        PP.save.save(S);
      });
      else PP.font.draw(ctx, PP.t('HIRED'), f.x + f.w - 52, ry + 7, P.textGreen);
    });
  }

  // ---------- QUESTS ----------
  function drawQuests(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, PP.t('QUESTS'), 340, 190);
    let y = f.y + 26;
    if (!S.quests.length) PP.font.draw(ctx, PP.t('No quests today.'), f.x + 14, y, P.textSub);
    S.quests.forEach((q) => {
      d.rect(ctx, f.x + 12, y, f.w - 24, 34, P.panelBg);
      d.rectO(ctx, f.x + 12, y, f.w - 24, 34, d.rgba('#2b1d26', 0.35));
      PP.font.draw(ctx, PP.t(q.text), f.x + 18, y + 5, q.done ? P.textGold : P.ink);
      PP.ui.bar(ctx, f.x + 18, y + 16, 140, 6, q.prog / q.n, q.done ? P.textGreen : P.teal);
      PP.font.draw(ctx, `${q.prog}/${q.n}`, f.x + 166, y + 16, P.textSub);
      PP.font.draw(ctx, `+${q.reward.cash}c +${q.reward.xp}xp`, f.x + 196, y + 16, P.textGold);
      if (q.done && !q.claimed) {
        PP.ui.button(ctx, f.x + f.w - 76, y + 10, 58, 14, PP.t('CLAIM'), { small: true, style: 'primary' }, () => {
          const r = PP.prog.claim(S, q.id);
          if (r.ok) {
            PP.audio.play(r.levelUps.length ? 'levelup' : 'coin');
            if (r.levelUps.length) { PP.audio.play('unlock'); }
            PP.save.save(S);
          }
        });
      } else if (q.claimed) PP.font.draw(ctx, PP.t('DONE'), f.x + f.w - 50, y + 14, P.textGreen);
      y += 40;
    });
  }

  // ---------- CLEAN TOOLS mini-game ----------
  function drawClean(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, PP.t('WASH TOOLS'), 360, 200);
    if (!panels.view.clean) {
      panels.view.clean = { phase: 0, bar: 0, dir: 1, hits: 0, scrub: 0, lastX: null, msg: '' };
    }
    const c = panels.view.clean;
    const phases = [PP.t('1. RINSE - hold the button, release in the green zone'), PP.t('2. SHAMPOO - click when the marker is in the zone (x3)'), PP.t('3. SWIRL - scrub side to side fast!'), PP.t('4. DRY - click the fan 3 times')];
    PP.font.draw(ctx, phases[c.phase], f.x + 12, f.y + 22, P.textGold);
    const cx = f.x + 180, cy = f.y + 110;
    // basin
    d.ellipse(ctx, cx, cy + 16, 60, 18, d.shade(P.tealL, -0.1));
    d.ellipseO(ctx, cx, cy + 16, 60, 18, P.ink);
    // brushes in basin
    for (let i = 0; i < 3; i++) {
      const bx = cx - 20 + i * 20;
      d.line(ctx, bx, cy + 10, bx + 6, cy - 16, P.cocoaD, 2);
      d.rect(ctx, bx + 5, cy - 20, 3, 5, c.phase >= 1 ? d.shade('#d8c0a0', -0.3) : '#d8c0a0');
    }
    if (c.phase === 0) {
      // rinse: hold to fill; green zone 60-85%
      const m = PP.engine.mouse;
      const holding = m.down && m.x > cx - 70 && m.x < cx + 70 && m.y > cy - 40 && m.y < cy + 40;
      if (holding) {
        c.bar = Math.min(1.15, c.bar + 0.012);
        if (Math.random() < 0.3) PP.audio.play('water');
        d.rect(ctx, cx - 40, cy - 44, 80, 8, 'rgba(43,29,38,0.4)');
        d.rect(ctx, cx - 39, cy - 43, Math.round(78 * Math.min(1, c.bar / 1.15)), 6, c.bar >= 0.6 && c.bar <= 0.85 ? P.textGreen : '#6fa8e8');
        d.rect(ctx, cx - 39 + Math.round(78 * 0.52), cy - 44, Math.round(78 * 0.22), 8, 'rgba(123,160,91,0.25)');
      } else if (c.bar > 0) {
        if (c.bar >= 0.6 && c.bar <= 0.85) { c.phase = 1; c.bar = 0; c.msg = PP.t('Good rinse!'); PP.audio.play('confirm'); }
        else { c.msg = c.bar > 0.85 ? PP.t('Too much! Try again.') : PP.t('Not clean enough.'); c.bar = 0; PP.audio.play('error'); }
      }
      PP.font.draw(ctx, PP.t('HOLD inside the basin'), cx - 44, cy + 40, P.textSub);
    } else if (c.phase === 1) {
      // shampoo timing
      const m = PP.engine.mouse;
      c.bar += c.dir * 0.02;
      if (c.bar > 1 || c.bar < 0) c.dir *= -1;
      d.rect(ctx, f.x + 40, cy - 40, 280, 10, 'rgba(43,29,38,0.4)');
      d.rect(ctx, f.x + 40 + Math.round(280 * 0.4), cy - 41, Math.round(280 * 0.2), 12, 'rgba(123,160,91,0.35)');
      d.rectO(ctx, f.x + 40 + Math.round(280 * 0.4), cy - 41, Math.round(280 * 0.2), 12, P.textGreen);
      d.rect(ctx, f.x + 40 + Math.round(280 * c.bar), cy - 44, 3, 16, P.gold);
      PP.font.draw(ctx, PP.t('CLICK anywhere on the panel in the zone'), f.x + 60, cy + 30, P.textSub);
      // hit detection via panel body (excluding title bar close button)
      PP.ui.addHot({
        x: f.x, y: f.y + 14, w: f.w, h: f.h - 14, cb: () => {
          if (c.bar >= 0.4 && c.bar <= 0.6) {
            c.hits++;
            PP.audio.play('scrub');
            c.bar = Math.random();
            if (c.hits >= 3) { c.phase = 2; c.scrub = 0; PP.audio.play('confirm'); }
          } else { PP.audio.play('error'); c.hits = Math.max(0, c.hits - 1); }
        },
      });
      PP.font.draw(ctx, `${PP.t('HITS:')} ${c.hits}/3`, f.x + 40, cy - 56, P.ink);
    } else if (c.phase === 2) {
      // scrub: move mouse left-right fast over basin
      const m = PP.engine.mouse;
      if (c.lastX !== null && m.y > cy - 50 && m.y < cy + 40) {
        c.scrub += Math.abs(m.x - c.lastX);
        if (Math.random() < 0.15) PP.audio.play('scrub');
      }
      c.lastX = m.x;
      const frac = Math.min(1, c.scrub / 900);
      PP.ui.bar(ctx, f.x + 60, cy - 50, 240, 8, frac, P.teal);
      PP.font.draw(ctx, PP.t('SCRUB SIDE TO SIDE'), f.x + 100, cy + 34, P.textSub);
      if (frac >= 1) { c.phase = 3; c.hits = 0; PP.audio.play('sparkle'); }
    } else if (c.phase === 3) {
      const m = PP.engine.mouse;
      PP.font.draw(ctx, `${PP.t('FAN DRY - CLICKS:')} ${c.hits}/3`, f.x + 110, cy - 50, P.ink);
      // fan sprite
      d.ellipse(ctx, cx + 80, cy - 10, 12, 12, P.creamD);
      d.ellipseO(ctx, cx + 80, cy - 10, 12, 12, P.ink);
      const ang = PP.engine.time * (c.hits > 0 ? 8 : 1);
      for (let i = 0; i < 3; i++) {
        const a = ang + i * 2.09;
        d.line(ctx, cx + 80, cy - 10, cx + 80 + Math.cos(a) * 9, cy - 10 + Math.sin(a) * 9, P.tealD, 2);
      }
      PP.ui.addHot({
        x: cx + 60, y: cy - 30, w: 40, h: 40, cb: () => {
          c.hits++;
          PP.audio.play('fan');
          if (c.hits >= 3) {
            S.hygiene.toolsClean = true;
            PP.prog.trackQuest(S, 'clean', 1);
            PP.audio.play('sparkle');
            PP.save.save(S);
            panels.view.msg = PP.t('Tools sparkling clean!');
            setTimeout(() => panels.close(), 900);
          }
        },
      });
      PP.font.draw(ctx, PP.t('Clean brushes = better hygiene score'), f.x + 60, cy + 34, P.textSub);
    }
    if (c.msg) { PP.font.draw(ctx, c.msg, f.x + 12, f.y + 34, P.textTeal); }
    PP.font.draw(ctx, S.hygiene.toolsClean ? PP.t('STATUS: TOOLS CLEAN') : PP.t('STATUS: TOOLS DIRTY'), f.x + 12, f.y + f.h - 14, S.hygiene.toolsClean ? P.textGreen : P.textRed);
    if (c.phase >= 3 && c.hits >= 3) panels.view.clean = { phase: 0, bar: 0, dir: 1, hits: 0, scrub: 0, lastX: null, msg: '' };
  }

  // ---------- ORGANIZE mini-game (H): sort shelf units into the right bays ----------
  function drawOrganize(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, PP.t('SHELF ORGANIZATION'), 380, 226);
    if (!panels.view.og) {
      panels.view.og = { phase: 'intro', round: null, sel: -1, placed: {}, correct: 0, misses: 0, streak: 0 };
    }
    const v = panels.view.og;
    const BAYS = PP.organize.BAYS;

    if (v.phase === 'intro') {
      PP.font.draw(ctx, PP.t('A tidy shelf is a fast shelf.'), f.x + 12, f.y + 24, P.cocoaD);
      PP.font.draw(ctx, PP.t('Pick a unit from the counter, then click the bay'), f.x + 12, f.y + 40, P.textSub);
      PP.font.draw(ctx, PP.t('it belongs to. Wrong bays cost accuracy - and XP.'), f.x + 12, f.y + 50, P.textSub);
      PP.ui.button(ctx, f.x + 60, f.y + 80, 120, 15, PP.t('START ROUND'), { style: 'primary' }, () => {
        const round = PP.organize.makeRound(S, 12);
        if (!round.length) { panels.view.msg = PP.t('Nothing to sort - order supplies first.'); panels.close(); return; }
        v.round = round; v.phase = 'play'; v.placed = {}; v.sel = -1; v.correct = 0; v.misses = 0;
        for (const b of BAYS) v.placed[b.id] = 0;
        PP.audio.play('drawer');
      });
      PP.ui.button(ctx, f.x + 200, f.y + 80, 90, 15, PP.t('BACK'), {}, () => panels.close());
      if (S.stats.tidyRounds) {
        PP.font.draw(ctx, `${PP.t('Best accuracy:')} ${Math.round((S.stats.tidyBest || 0) * 100)}% - ${S.stats.tidyRounds} ${PP.t('rounds:')}`, f.x + 12, f.y + 120, P.textGold);
      }
      return;
    }

    const total = v.round.length;
    const done = v.correct + v.misses >= total;
    if (done && v.phase !== 'done') {
      v.phase = 'done';
      const r = PP.organize.reward(S, v.correct, v.misses);
      v.lastReward = r;
      PP.prog.trackQuest(S, 'tidy', 1);
      PP.audio.play(v.correct === total ? 'sparkle' : 'chime');
      PP.save.save(S);
    }

    // bays (left column)
    PP.font.draw(ctx, PP.t('BAYS'), f.x + 12, f.y + 20, P.cocoaD);
    BAYS.forEach((b, i) => {
      const ry = f.y + 32 + i * 26;
      const tint = { peach: '#e8b7a0', lavender: '#c3b2e0', rose: '#e0a0b4', teal: '#9fc9c4', beige: '#d8c8a8' }[b.tint] || P.panelBg2;
      d.rect(ctx, f.x + 12, ry, 96, 22, d.shade(tint, -0.25));
      d.rectO(ctx, f.x + 12, ry, 96, 22, P.ink);
      PP.font.draw(ctx, PP.t(b.name), f.x + 16, ry + 2, P.ink);
      PP.font.draw(ctx, 'x' + (v.placed[b.id] || 0), f.x + 100, ry + 2, P.textSub, { align: 'r' });
      PP.font.draw(ctx, b.cats.map(c => PP.t(c)).join('/').slice(0, 22), f.x + 16, ry + 11, d.shade(P.ink, 0.35));
      if (v.phase === 'play' && v.sel >= 0 && !done) {
        PP.ui.addHot({ x: f.x + 12, y: ry, w: 96, h: 22, cb: () => {
          const unit = v.round[v.sel];
          if (!v.usedSet[v.sel]) {
            v.usedSet[v.sel] = true;
            if (unit.bay === b.id) {
              v.correct++; v.placed[b.id] = (v.placed[b.id] || 0) + 1; v.streak++;
              PP.audio.play('pop');
            } else {
              v.misses++; v.streak = 0;
              PP.audio.play('error');
            }
          }
          v.sel = -1;
        }, tip: `Sort into ${b.name}` });
      }
    });

    // progress
    PP.font.draw(ctx, `${Math.min(v.correct + v.misses, total)}/${total}`, f.x + 12, f.y + f.h - 30, P.textSub);
    PP.ui.bar(ctx, f.x + 50, f.y + f.h - 30, 120, 5, total ? (v.correct + v.misses) / total : 0, P.goldL);
    if (v.streak >= 3) PP.font.draw(ctx, `${PP.t('STREAK')} x${v.streak}`, f.x + 180, f.y + f.h - 31, P.textGold);

    // counter tray (right)
    PP.font.draw(ctx, PP.t('COUNTER - CLICK A UNIT'), f.x + 124, f.y + 20, P.cocoaD);
    if (!v.usedSet) v.usedSet = {};
    if (v.phase === 'play' && !done) {
      v.round.forEach((unit, i) => {
        const gx = f.x + 124 + (i % 6) * 40, gy = f.y + 32 + Math.floor(i / 6) * 46;
        const used = !!v.usedSet[i];
        const isSel = v.sel === i;
        d.rect(ctx, gx - 2, gy - 2, 36, 42, isSel ? d.shade(P.panelBg2, -0.2) : used ? d.shade(P.panelBg, -0.25) : P.panelBg);
        d.rectO(ctx, gx - 2, gy - 2, 36, 42, isSel ? P.goldD : d.rgba('#2b1d26', 0.35));
        if (!used) {
          const p = PP.products.get(unit.pid);
          if (p) PP.props.productIcon(ctx, gx + 11, gy, p, 1);
          PP.font.draw(ctx, (p ? PP.products.vi(p) : unit.pid).slice(0, 9), gx + 16, gy + 20, P.textSub, { align: 'c' });
          PP.ui.addHot({ x: gx - 2, y: gy - 2, w: 36, h: 42, cb: () => { v.sel = i; PP.audio.play('click'); }, tip: p ? PP.products.vi(p) : '' });
        }
      });
    } else if (v.phase === 'done') {
      const r = v.lastReward || { acc: 0, xp: 0 };
      PP.font.draw(ctx, `${PP.t('ACCURACY')} ${Math.round(r.acc * 100)}%`, f.x + 140, f.y + 50, r.acc >= 0.8 ? P.textGreen : P.textRed);
      PP.font.draw(ctx, `+${r.xp} XP`, f.x + 140, f.y + 66, P.textGold);
      PP.font.draw(ctx, v.correct === total ? PP.t('Perfect sort!') : v.correct > v.misses ? PP.t('Nice and tidy.') : PP.t('The shelf survived.'), f.x + 140, f.y + 84, P.textSub);
      PP.ui.button(ctx, f.x + 130, f.y + 110, 100, 15, PP.t('AGAIN'), { style: 'primary' }, () => {
        const round = PP.organize.makeRound(S, 12);
        if (!round.length) { panels.close(); return; }
        v.round = round; v.phase = 'play'; v.usedSet = {}; v.sel = -1; v.correct = 0; v.misses = 0; v.streak = 0;
        for (const b of BAYS) v.placed[b.id] = 0;
      });
      PP.ui.button(ctx, f.x + 130, f.y + 130, 100, 15, PP.t('DONE'), {}, () => panels.close());
    }
    if (panels.view.msg) { PP.font.draw(ctx, panels.view.msg, f.x + f.w - 10, f.y + f.h - 10, P.textGold, { align: 'r' }); }
  }

  // ---------- dispatcher ----------
  panels.draw = function (ctx) {
    if (!panels.active) return;
    switch (panels.active.name) {
      case 'inventory': drawInventory(ctx); break;
      case 'suppliers': drawSuppliers(ctx); break;
      case 'receive': drawReceive(ctx); break;
      case 'finance': drawFinance(ctx); break;
      case 'upgrades': drawUpgrades(ctx); break;
      case 'gallery': drawGallery(ctx); break;
      case 'staff': drawStaff(ctx); break;
      case 'quests': drawQuests(ctx); break;
      case 'clean': drawClean(ctx); break;
      case 'organize': drawOrganize(ctx); break;
      default: panels.close();
    }
  };

  PP.panels = panels;
})();