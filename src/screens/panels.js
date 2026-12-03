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
    PP.font.draw(ctx, p.name.slice(0, 22), x + 16, y + 2, count > 0 ? P.ink : d.shade(P.ink, 0.45));
    qualityStars(ctx, x + 16, y + 9, p.q);
    if (opts.qty !== undefined) {
      // supplier cart row
      PP.font.draw(ctx, p.buy + 'c', x + w - 64, y + 5, P.cocoaD);
      PP.ui.button(ctx, x + w - 44, y + 2, 12, 12, '-', { small: true }, () => opts.onQty(p.id, -1));
      PP.font.draw(ctx, String(opts.qty || 0), x + w - 26, y + 5, P.ink, { align: 'c' });
      PP.ui.button(ctx, x + w - 20, y + 2, 12, 12, '+', { small: true }, () => opts.onQty(p.id, 1));
    } else {
      PP.font.draw(ctx, 'x' + count, x + w - 46, y + 5, count > 2 ? P.cocoaD : '#c9556b');
      if (opts.onSell) {
        PP.ui.button(ctx, x + w - 30, y + 2, 26, 12, 'SELL', { small: true, disabled: count < 1 }, () => {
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
    const f = frame(ctx, 'INVENTORY');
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
      const label = c === 'ALL' ? 'ALL STOCK' : c === 'LOW' ? '! LOW STOCK' : (PP.products.CATS.find(x => x.id === c)?.name || c).toUpperCase();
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
    if (!items.length) PP.font.draw(ctx, panels.view.cat === 'LOW' ? 'No low stock items!' : 'Nothing here. Order from suppliers!', rx + 6, ly + 8, P.creamD);
    shown.forEach((p, i) => itemRow(ctx, rx, ly + i * 17, rw, p, S, { onSell: true }));
    pager(ctx, rx + rw - 70, ly + perPage * 17 + 2, 70, panels.view.page, pages, (p) => { panels.view.page = p; });
    // detail line
    const selP = panels.view.selItem ? PP.products.get(panels.view.selItem) : null;
    if (selP) {
      const dy = f.y + f.h - 16;
      d.rect(ctx, f.x + 6, dy, f.w - 12, 12, d.rgba('#2b1d26', 0.5));
      PP.font.draw(ctx, `${selP.name} - ${selP.desc || ''}`, f.x + 10, dy + 3, P.cream);
    }
    if (panels.view.msg) { PP.font.draw(ctx, panels.view.msg, f.x + f.w - 8, f.y + 4, P.goldL, { align: 'r' }); panels.view.msg = null; }
    // capacity
    PP.font.draw(ctx, `CAP ${PP.state.stockUnits(S)}/${PP.state.capacity(S)}   VALUE ${PP.inv.value(S)}c`, f.x + 8, f.y + f.h - 12, P.tealL);
  }

  // ---------- SUPPLIERS ----------
  function drawSuppliers(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, 'SUPPLIERS & ORDERS', 452, 236);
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
      PP.font.draw(ctx, locked ? `LOCKED - LV${sp.lvl}` : `LEAD ${sp.lead}d - MIN ${sp.min}`, lx + 3, ry + 10, locked ? '#c9556b' : P.cocoaD);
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
    const by = f.y + f.h - 62;
    d.rect(ctx, f.x + 6, by, f.w - 12, 56, d.shade(P.panelBg2, -0.08));
    d.rectO(ctx, f.x + 6, by, f.w - 12, 56, P.ink);
    PP.font.draw(ctx, `ORDER - ${sup.name.toUpperCase()}`, f.x + 12, by + 3, P.cocoaD);
    let units = 0; const cost = PP.orders.cartTotal(S, sup.id, panels.view.cart);
    for (const pid in panels.view.cart) units += panels.view.cart[pid];
    let cx = f.x + 12;
    const cartIds = Object.keys(panels.view.cart);
    if (!cartIds.length) PP.font.draw(ctx, 'Cart empty - click + on items', cx, by + 14, P.creamD);
    cartIds.slice(0, 4).forEach((pid, i) => {
      const p = PP.products.get(pid);
      PP.font.draw(ctx, `${p.name.slice(0, 14)} x${panels.view.cart[pid]}`, cx + (i % 2) * 110, by + 14 + Math.floor(i / 2) * 10, P.ink);
    });
    PP.font.draw(ctx, `${units} units - ${cost}c`, f.x + 240, by + 3, units >= sup.min ? P.goldL : '#c9556b');
    PP.ui.button(ctx, f.x + 330, by + 10, 100, 14, 'PLACE ORDER', {
      style: 'primary', disabled: units < sup.min || cost > S.cash,
      tip: units < sup.min ? `Minimum ${sup.min} units` : cost > S.cash ? 'Not enough cash' : 'Deducts cash now, arrives in ' + sup.lead + ' day(s)',
    }, () => {
      const r = PP.orders.placeOrder(S, sup.id, panels.view.cart);
      panels.view.msg = r.msg;
      if (r.ok) {
        panels.view.cart = {};
        PP.audio.play('confirm');
        PP.prog.trackQuest(S, 'order', 1);
        PP.save.save(S);
      } else PP.audio.play('error');
    });
    // orders list
    let oy = by + 28;
    const openOrders = S.orders.filter(o => o.status === 'transit' || o.status === 'ready').slice(-2);
    if (!openOrders.length) PP.font.draw(ctx, 'No open orders.', f.x + 12, oy, P.creamD);
    openOrders.forEach((o, i) => {
      const ry = oy + i * 12;
      const st = o.status === 'ready' ? 'READY!' : `ETA day ${o.arrive}`;
      PP.font.draw(ctx, `#${o.id} ${PP.suppliers.byId[o.sup].name.slice(0, 14)} - ${st}`, f.x + 12, ry, o.status === 'ready' ? '#7ba05b' : P.cream);
      if (o.status === 'ready') {
        PP.ui.button(ctx, f.x + 330, ry - 2, 100, 12, 'RECEIVE BOX', { small: true, style: 'primary' }, () => panels.open('receive', { orderId: o.id }));
      }
    });
    if (panels.view.msg) { PP.font.draw(ctx, panels.view.msg, f.x + f.w - 10, f.y + f.h - 10, P.goldL, { align: 'r' }); }
  }

  // ---------- RECEIVE mini-game ----------
  function drawReceive(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const o = S.orders.find(x => x.id === panels.active.params.orderId);
    if (!o || o.status !== 'ready') { panels.close(); return; }
    const f = frame(ctx, 'RECEIVE BOX #' + o.id, 340, 210);
    if (!panels.view.count) {
      panels.view.count = {};
      for (const it of o.items) panels.view.count[it.pid] = it.qty;
    }
    PP.props.boxSprite(ctx, f.x + 14, f.y + 30, true, 26, 18);
    PP.font.draw(ctx, 'PACKING SLIP vs YOUR COUNT', f.x + 50, f.y + 22, P.cocoaD);
    if (o._short && !panels.view.foundShort) {
      PP.font.draw(ctx, 'Hmm... this box feels lighter than it should.', f.x + 50, f.y + 34, '#c9556b');
    }
    let ry = f.y + 50;
    PP.font.draw(ctx, 'ITEM', f.x + 14, ry, P.ink);
    PP.font.draw(ctx, 'SLIP', f.x + 190, ry, P.ink);
    PP.font.draw(ctx, 'COUNT', f.x + 236, ry, P.ink);
    ry += 12;
    for (const it of o.items) {
      const p = PP.products.get(it.pid);
      PP.props.productIcon(ctx, f.x + 14, ry - 3, p, 1);
      PP.font.draw(ctx, p.name.slice(0, 20), f.x + 28, ry + 2, P.ink);
      PP.font.draw(ctx, 'x' + it.qty, f.x + 190, ry + 2, P.creamD);
      PP.ui.button(ctx, f.x + 218, ry, 12, 11, '-', { small: true }, () => { panels.view.count[it.pid] = Math.max(0, panels.view.count[it.pid] - 1); });
      PP.font.draw(ctx, 'x' + panels.view.count[it.pid], f.x + 244, ry + 2, panels.view.count[it.pid] < it.qty ? '#e8735f' : P.ink);
      PP.ui.button(ctx, f.x + 262, ry, 12, 11, '+', { small: true }, () => { panels.view.count[it.pid] = Math.min(it.qty, panels.view.count[it.pid] + 1); });
      ry += 16;
    }
    ry += 4;
    PP.font.draw(ctx, 'Report shortfalls honestly for a 90% refund.', f.x + 14, ry, P.creamD); ry += 12;
    PP.ui.button(ctx, f.x + 90, ry, 80, 15, 'CONFIRM', { style: 'primary' }, () => {
      const r = PP.orders.receive(S, o.id, panels.view.count);
      panels.view.msg = r.msg;
      PP.audio.play(r.ok ? 'box' : 'error');
      if (r.ok) { PP.save.save(S); panels.close(); }
    });
    PP.ui.button(ctx, f.x + 180, ry, 70, 15, 'LATER', {}, () => panels.close());
  }

  // ---------- FINANCE ----------
  function drawFinance(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, 'FINANCE', 400, 220);
    const sum = PP.econ.summary(S);
    let x = f.x + 12, y = f.y + 22;
    const col = (label, val, c, xx, yy) => {
      PP.font.draw(ctx, label, xx, yy, P.creamD);
      PP.font.draw(ctx, val, xx, yy + 9, c || P.goldL);
    };
    col('CASH', S.cash + 'c', P.goldL, x, y);
    col('INVENTORY VALUE', PP.inv.value(S) + 'c', P.tealL, x + 90, y);
    col('TODAY REVENUE', '+' + sum.revenue + 'c', '#7ba05b', x + 200, y);
    col('TODAY EXPENSES', '-' + sum.expenses + 'c', '#c9556b', x + 290, y);
    y += 26;
    col('RENT (daily)', '-' + PP.state.rentFor(S) + 'c', '#c9556b', x, y);
    col('WAGES (daily)', '-' + S.staff.reduce((a, s) => a + s.wage, 0) + 'c', '#c9556b', x + 90, y);
    col('LIFETIME IN', S.stats.revenueTotal + 'c', '#7ba05b', x + 200, y);
    col('LIFETIME OUT', S.stats.expenseTotal + 'c', '#c9556b', x + 290, y);
    y += 26;
    // 7-day net bars
    PP.font.draw(ctx, 'NET PER DAY', x, y, P.creamD);
    const hist = S.history.slice(-7);
    const bx = x, byy = y + 40;
    const maxN = Math.max(30, ...hist.map(h => Math.abs(h.net)));
    hist.forEach((h, i) => {
      const bh = Math.round(Math.abs(h.net) / maxN * 34);
      const colr = h.net >= 0 ? '#7ba05b' : '#c9556b';
      d.rect(ctx, bx + i * 18, byy - (h.net >= 0 ? bh : 0), 12, Math.max(1, bh), colr);
      PP.font.draw(ctx, 'D' + h.day, bx + i * 18, byy + 3, P.creamD);
    });
    d.line(ctx, bx - 2, byy, bx + 7 * 18, byy, P.ink);
    if (!hist.length) PP.font.draw(ctx, 'No history yet.', bx + 140, byy - 14, P.creamD);
    // ledger
    if (!panels.view.ledPage) panels.view.ledPage = 0;
    const led = S.ledger.slice().reverse();
    const perPage = 6;
    const pages = Math.max(1, Math.ceil(led.length / perPage));
    panels.view.ledPage = Math.min(panels.view.ledPage, pages - 1);
    const ly = f.y + f.h - 96;
    PP.font.draw(ctx, 'LEDGER', f.x + 12, ly - 10, P.creamD);
    led.slice(panels.view.ledPage * perPage, panels.view.ledPage * perPage + perPage).forEach((e, i) => {
      const ry = ly + i * 11;
      PP.font.draw(ctx, `D${e.day} ${String(Math.floor(e.min / 60)).padStart(2, '0')}:${String(e.min % 60).padStart(2, '0')}`, f.x + 12, ry, P.creamD);
      PP.font.draw(ctx, e.reason.slice(0, 30), f.x + 70, ry, P.cream);
      PP.font.draw(ctx, (e.amount >= 0 ? '+' : '') + e.amount + 'c', f.x + f.w - 12, ry, e.amount >= 0 ? '#7ba05b' : '#c9556b', { align: 'r' });
    });
    pager(ctx, f.x + f.w - 70, ly + perPage * 11, 70, panels.view.ledPage, pages, (p) => { panels.view.ledPage = p; });
  }

  // ---------- UPGRADES ----------
  function drawUpgrades(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, 'UPGRADES & DECOR', 420, 226);
    if (!panels.view.ucat) panels.view.ucat = 'furniture';
    if (!panels.view.upage) panels.view.upage = 0;
    const tabs = ['furniture', 'equipment', 'interior', 'decor'];
    tabs.forEach((tc, i) => {
      PP.ui.button(ctx, f.x + 8 + i * 66, f.y + 18, 62, 12, tc.toUpperCase(), { small: true, selected: panels.view.ucat === tc }, () => { panels.view.ucat = tc; panels.view.upage = 0; });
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
      PP.font.draw(ctx, u.name, f.x + 14, ry + 3, P.ink);
      PP.font.draw(ctx, u.effect + (u.decor ? ` (decor ${u.decor})` : ''), f.x + 14, ry + 11, P.tealD);
      PP.font.draw(ctx, u.desc.slice(0, 40), f.x + 14, ry + 18, P.creamD);
      if (owned) {
        PP.font.draw(ctx, placedSpot ? 'PLACED' : 'OWNED', f.x + f.w - 70, ry + 8, '#7ba05b');
        if (u.cat === 'decor' && !placedSpot) {
          PP.ui.button(ctx, f.x + f.w - 56, ry + 5, 40, 13, 'PLACE', { small: true }, () => {
            panels.placing = u.id;
            panels.close();
          });
        }
      } else {
        const locked = S.level < u.lvl;
        PP.ui.button(ctx, f.x + f.w - 66, ry + 5, 52, 13, locked ? `LV${u.lvl}` : u.cost + 'c', { small: true, disabled: locked || S.cash < u.cost, style: locked ? undefined : 'primary' }, () => {
          PP.econ.transact(S, -u.cost, `Upgrade: ${u.name}`, 'upgrade');
          S.upgrades.owned.push(u.id);
          if (u.cat === 'decor') {
            const spot = PP.decorSpots.find(sp => sp.id === u.spot && !S.upgrades.placed[sp.id]) || PP.decorSpots.find(sp => !S.upgrades.placed[sp.id]);
            if (spot) S.upgrades.placed[spot.id] = u.id;
          }
          PP.audio.play('unlock');
          PP.save.save(S);
        });
      }
    });
    pager(ctx, f.x + f.w - 80, f.y + f.h - 16, 70, panels.view.upage, pages, (p) => { panels.view.upage = p; });
    PP.font.draw(ctx, 'Decor placed in the shop attracts clients (+rep gain, +arrivals).', f.x + 10, f.y + f.h - 14, P.creamD);
  }

  // ---------- GALLERY ----------
  function drawGallery(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, 'GALLERY', 420, 226);
    if (panels.view.galView === undefined) panels.view.galView = -1;
    if (!panels.view.galFilter) panels.view.galFilter = 'ALL';
    if (panels.view.galPage === undefined) panels.view.galPage = 0;
    if (panels.view.galView >= 0) { drawGalleryDetail(ctx, f); return; }
    const entries = S.gallery.filter(g => panels.view.galFilter === 'ALL' || g.style === panels.view.galFilter);
    // filter cycle
    const filters = ['ALL', ...new Set(S.gallery.map(g => g.style))];
    PP.ui.button(ctx, f.x + 8, f.y + 18, 70, 12, 'FILTER: ' + panels.view.galFilter.slice(0, 8), { small: true }, () => {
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
        PP.font.draw(ctx, '...', gx + 26, gy + 26, P.creamD);
      }
      PP.font.draw(ctx, g.cust.slice(0, 9), gx + 30, gy + 60, P.ink, { align: 'c' });
      PP.font.draw(ctx, g.style.slice(0, 10), gx + 30, gy + 67, P.tealD, { align: 'c' });
      PP.font.draw(ctx, g.score + (g.fav ? ' *' : ''), gx + 30, gy + 74, P.goldD, { align: 'c' });
      PP.ui.addHot({ x: gx, y: gy, w: 60, h: 82, cb: () => { panels.view.galView = S.gallery.indexOf(g); } });
    });
    if (!entries.length) PP.font.draw(ctx, 'No finished looks yet. Complete a service to save one!', f.x + 40, f.y + 100, P.creamD);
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
    PP.ui.button(ctx, f.x + 14, f.y + 206, 76, 13, 'BEFORE', { small: true, selected: panels.view.galSide === 'before' }, () => { panels.view.galSide = 'before'; });
    PP.ui.button(ctx, f.x + 96, f.y + 206, 78, 13, 'AFTER', { small: true, selected: panels.view.galSide === 'after' }, () => { panels.view.galSide = 'after'; });
    // meta
    const mx = f.x + 190;
    let my = f.y + 26;
    const row = (l, v, c) => { PP.font.draw(ctx, l, mx, my, P.creamD); PP.font.draw(ctx, v, mx + 62, my, c || P.cream); my += 11; };
    row('CLIENT', g.cust);
    row('STYLE', g.style);
    row('DAY', String(g.day));
    row('SCORE', String(g.score), g.score >= 85 ? '#7ba05b' : g.score >= 60 ? P.goldL : '#c9556b');
    row('TIER', g.tier || '-');
    if (g.photo) row('PHOTO', g.photo);
    my += 2;
    PP.font.draw(ctx, 'PRODUCTS USED:', mx, my, P.creamD); my += 10;
    (g.products || []).slice(0, 6).forEach(pn => {
      PP.font.draw(ctx, '- ' + pn.slice(0, 26), mx, my, P.cream);
      my += 10;
    });
    PP.ui.button(ctx, mx, f.y + 190, 70, 13, g.fav ? 'UNFAV' : 'FAVORITE', { small: true, selected: g.fav }, () => { g.fav = !g.fav; PP.audio.play('pop'); });
    PP.ui.button(ctx, mx + 78, f.y + 190, 60, 13, 'DELETE', { small: true, style: 'danger' }, () => {
      S.gallery.splice(panels.view.galView, 1);
      panels.view.galView = -1;
      PP.save.save(S);
    });
    PP.ui.button(ctx, f.x + f.w - 60, f.y + 206, 50, 13, 'BACK', { small: true }, () => { panels.view.galView = -1; });
  }

  // ---------- STAFF ----------
  function drawStaff(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, 'STAFF', 400, 210);
    PP.font.draw(ctx, 'Current team:', f.x + 12, f.y + 22, P.creamD);
    let y = f.y + 34;
    if (!S.staff.length) { PP.font.draw(ctx, 'No staff yet. You run everything yourself!', f.x + 12, y, P.cream); y += 14; }
    S.staff.forEach((st, i) => {
      PP.font.draw(ctx, `${st.name} - ${PP.staffRoles.find(r => r.id === st.role).name}`, f.x + 12, y, P.ink);
      PP.font.draw(ctx, st.wage + 'c/day', f.x + 240, y, P.goldD);
      PP.ui.button(ctx, f.x + 300, y - 2, 44, 12, 'FIRE', { small: true, style: 'danger' }, () => {
        S.staff.splice(i, 1);
        PP.save.save(S);
      });
      y += 15;
    });
    y += 6;
    PP.font.draw(ctx, 'Hire (paid daily at day end):', f.x + 12, y, P.creamD); y += 13;
    PP.staffRoles.forEach((r, i) => {
      const ry = y + i * 24;
      const hired = S.staff.some(s => s.role === r.id);
      const locked = S.level < r.lvl;
      d.rect(ctx, f.x + 12, ry, f.w - 24, 22, P.panelBg);
      d.rectO(ctx, f.x + 12, ry, f.w - 24, 22, d.rgba('#2b1d26', 0.35));
      PP.font.draw(ctx, r.name + ` - ${r.wage}c/day`, f.x + 18, ry + 3, P.ink);
      PP.font.draw(ctx, r.effect.slice(0, 46), f.x + 18, ry + 12, P.tealD);
      if (locked) PP.font.draw(ctx, `LV${r.lvl}`, f.x + f.w - 40, ry + 7, '#c9556b');
      else if (!hired) PP.ui.button(ctx, f.x + f.w - 66, ry + 4, 46, 13, 'HIRE', { small: true, style: 'primary' }, () => {
        const rng = PP.rngNow();
        S.staff.push({ id: 'st' + Date.now(), role: r.id, name: rng.pick(r.names), wage: r.wage, prof: { fur: rng.pick(PP.customers.FURS)[0], fur2: rng.pick(PP.customers.FURS)[1], pattern: rng.pick(PP.customers.FURS)[2], eye: rng.pick(PP.customers.EYES), name: '', acc: null } });
        PP.audio.play('confirm');
        PP.save.save(S);
      });
      else PP.font.draw(ctx, 'HIRED', f.x + f.w - 52, ry + 7, '#7ba05b');
    });
  }

  // ---------- QUESTS ----------
  function drawQuests(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, 'QUESTS', 340, 190);
    let y = f.y + 26;
    if (!S.quests.length) PP.font.draw(ctx, 'No quests today.', f.x + 14, y, P.creamD);
    S.quests.forEach((q) => {
      d.rect(ctx, f.x + 12, y, f.w - 24, 34, P.panelBg);
      d.rectO(ctx, f.x + 12, y, f.w - 24, 34, d.rgba('#2b1d26', 0.35));
      PP.font.draw(ctx, q.text, f.x + 18, y + 5, q.done ? P.goldL : P.ink);
      PP.ui.bar(ctx, f.x + 18, y + 16, 140, 6, q.prog / q.n, q.done ? '#7ba05b' : P.teal);
      PP.font.draw(ctx, `${q.prog}/${q.n}`, f.x + 166, y + 16, P.creamD);
      PP.font.draw(ctx, `+${q.reward.cash}c +${q.reward.xp}xp`, f.x + 196, y + 16, P.goldD);
      if (q.done && !q.claimed) {
        PP.ui.button(ctx, f.x + f.w - 76, y + 10, 58, 14, 'CLAIM', { small: true, style: 'primary' }, () => {
          const r = PP.prog.claim(S, q.id);
          if (r.ok) {
            PP.audio.play(r.levelUps.length ? 'levelup' : 'coin');
            if (r.levelUps.length) { PP.audio.play('unlock'); }
            PP.save.save(S);
          }
        });
      } else if (q.claimed) PP.font.draw(ctx, 'DONE', f.x + f.w - 50, y + 14, '#7ba05b');
      y += 40;
    });
  }

  // ---------- CLEAN TOOLS mini-game ----------
  function drawClean(ctx) {
    const S = PP.G; const d = D(); const P = pal();
    const f = frame(ctx, 'WASH TOOLS', 360, 200);
    if (!panels.view.clean) {
      panels.view.clean = { phase: 0, bar: 0, dir: 1, hits: 0, scrub: 0, lastX: null, msg: '' };
    }
    const c = panels.view.clean;
    const phases = ['1. RINSE - hold the button, release in the green zone', '2. SHAMPOO - click when the marker is in the zone (x3)', '3. SWIRL - scrub side to side fast!', '4. DRY - click the fan 3 times'];
    PP.font.draw(ctx, phases[c.phase], f.x + 12, f.y + 22, P.goldL);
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
        d.rect(ctx, cx - 39, cy - 43, Math.round(78 * Math.min(1, c.bar / 1.15)), 6, c.bar >= 0.6 && c.bar <= 0.85 ? '#7ba05b' : '#6fa8e8');
        d.rect(ctx, cx - 39 + Math.round(78 * 0.52), cy - 44, Math.round(78 * 0.22), 8, 'rgba(123,160,91,0.25)');
      } else if (c.bar > 0) {
        if (c.bar >= 0.6 && c.bar <= 0.85) { c.phase = 1; c.bar = 0; c.msg = 'Good rinse!'; PP.audio.play('confirm'); }
        else { c.msg = c.bar > 0.85 ? 'Too much! Try again.' : 'Not clean enough.'; c.bar = 0; PP.audio.play('error'); }
      }
      PP.font.draw(ctx, 'HOLD inside the basin', cx - 44, cy + 40, P.creamD);
    } else if (c.phase === 1) {
      // shampoo timing
      const m = PP.engine.mouse;
      c.bar += c.dir * 0.02;
      if (c.bar > 1 || c.bar < 0) c.dir *= -1;
      d.rect(ctx, f.x + 40, cy - 40, 280, 10, 'rgba(43,29,38,0.4)');
      d.rect(ctx, f.x + 40 + Math.round(280 * 0.4), cy - 41, Math.round(280 * 0.2), 12, 'rgba(123,160,91,0.35)');
      d.rectO(ctx, f.x + 40 + Math.round(280 * 0.4), cy - 41, Math.round(280 * 0.2), 12, '#7ba05b');
      d.rect(ctx, f.x + 40 + Math.round(280 * c.bar), cy - 44, 3, 16, P.gold);
      PP.font.draw(ctx, 'CLICK anywhere on the panel in the zone', f.x + 60, cy + 30, P.creamD);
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
      PP.font.draw(ctx, `HITS: ${c.hits}/3`, f.x + 40, cy - 56, P.ink);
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
      PP.font.draw(ctx, 'SCRUB SIDE TO SIDE', f.x + 100, cy + 34, P.creamD);
      if (frac >= 1) { c.phase = 3; c.hits = 0; PP.audio.play('sparkle'); }
    } else if (c.phase === 3) {
      const m = PP.engine.mouse;
      PP.font.draw(ctx, `FAN DRY - CLICKS: ${c.hits}/3`, f.x + 110, cy - 50, P.ink);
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
            panels.view.msg = 'Tools sparkling clean!';
            setTimeout(() => panels.close(), 900);
          }
        },
      });
      PP.font.draw(ctx, 'Clean brushes = better hygiene score', f.x + 60, cy + 34, P.creamD);
    }
    if (c.msg) { PP.font.draw(ctx, c.msg, f.x + 12, f.y + 34, P.tealL); }
    PP.font.draw(ctx, S.hygiene.toolsClean ? 'STATUS: TOOLS CLEAN' : 'STATUS: TOOLS DIRTY', f.x + 12, f.y + f.h - 14, S.hygiene.toolsClean ? '#7ba05b' : '#c9556b');
    if (c.phase >= 3 && c.hits >= 3) panels.view.clean = { phase: 0, bar: 0, dir: 1, hits: 0, scrub: 0, lastX: null, msg: '' };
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
      default: panels.close();
    }
  };

  PP.panels = panels;
})();