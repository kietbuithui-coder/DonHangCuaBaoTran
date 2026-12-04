/* SHOP hub scene: day flow, customers, consultation, prep check, HUD */
(() => {
  const PP = (globalThis.PP ||= {});
  const D = () => PP.draw;

  const sc = {
    t: 0,
    ents: [],
    fx: { doorT: 99, doorOpen: false },
    state: 'morning',       // morning | open | consult | prep | evening
    consultEnt: null,
    toasts: [],
    summaryData: null,
    place: null,            // decor placement mini-game state
    styleView: 0,
    selStyle: null,
    selTier: 'basic',
    prepOk: false,
    servedThisVisit: 0,
  };

  function toast(text, color) {
    sc.toasts.push({ text, t: 0, color: color || PP.pal.goldL });
    if (sc.toasts.length > 3) sc.toasts.shift();
  }

  function queueSpot() {
    const L = PP.shop.L;
    const maxQ = 3 + (PP.state.staffHasTask(PP.G, 'receptionist', 'front') ? 1 : 0);
    const waiting = sc.ents.filter(e => e.state === 'waiting' || e.state === 'toCounter' || e.state === 'consult').length;
    if (waiting >= maxQ) return null;
    return L.queue[waiting];
  }

  function spawnEnt(arrival) {
    const spot = queueSpot();
    if (!spot) return false;
    sc.ents.push({
      x: 24, y: 220, tx: spot.x, ty: spot.y,
      prof: { fur: arrival.cust.fur, fur2: arrival.cust.fur2, pattern: arrival.cust.pattern, eye: arrival.cust.eye, name: arrival.cust.name, acc: arrival.cust.vip ? 'bow' : null, seed: PP.hashStr(arrival.cust.uid) % 999 },
      custRef: arrival, arrival,
      patience: 1, patienceMax: arrival.cust.patienceMin,
      state: 'walkin', pose: 'walk', dir: 1, walkPhase: 0,
      expr: 'neutral', showPatience: false,
    });
    return true;
  }

  function entLeaves(ent, happy) {
    ent.state = 'leaving';
    ent.tx = 20; ent.dir = -1;
    ent.pose = 'walk';
    ent.expr = happy ? 'happy' : 'sad';
    ent.showPatience = false;
    if (ent.arrival) ent.arrival.state = 'gone';
  }

  function beginConsult(ent) {
    // start walking to the counter; modal opens on arrival
    sc.consultEnt = ent;
    ent.state = 'toCounter';
    ent.tx = PP.shop.L.counter.x; ent.ty = PP.shop.L.counter.y;
    ent.dir = -1; ent.pose = 'walk';
    ent.showPatience = false;
    const styles = PP.prog.unlockedStyles(PP.G);
    sc.selStyle = ent.arrival.cust.styleId;
    if (!styles.find(s => s.id === sc.selStyle)) sc.selStyle = styles[0].id;
    sc.selTier = ent.arrival.cust.tier;
    sc.styleView = 0;
  }
  function openConsultModal(ent) {
    sc.consultEnt = ent;
    sc.state = 'consult';
  }

  function requiredChecks() {
    const S = PP.G;
    const has = (cat) => PP.products.list.some(p => p.cat === cat && (S.inv[p.id] || 0) > 0);
    const items = [
      { label: 'Cleanser', ok: has('cleanser') },
      { label: 'Cotton pads', ok: has('cleaning') },
      { label: 'Foundation', ok: has('foundation') },
      { label: 'Eyeshadow', ok: has('eyeshadow') },
      { label: 'Blush', ok: has('blush') },
      { label: 'Lip color', ok: has('lipstick') || has('tint') },
      { label: 'Setting spray', ok: has('setting') },
    ];
    return { items, toolsClean: S.hygiene.toolsClean, allOk: items.every(i => i.ok) && S.hygiene.toolsClean };
  }

  function startService() {
    const S = PP.G;
    const ent = sc.consultEnt;
    const session = PP.service.start(S, ent.arrival, sc.selStyle, sc.selTier);
    ent.arrival.state = 'served';
    ent.arrival.served = true;
    // wait time so far -> patience fraction for experience score
    session.waitMin = Math.round((1 - ent.patience) * ent.patienceMax);
    sc.ents = sc.ents.filter(e => e !== ent);
    PP.state.advanceClock(S, 3);
    sc.state = 'open';
    sc.consultEnt = null;
    PP.cursorKind = 'none';
    PP.engine.setScene('makeup');
  }

  function closeDay() {
    const S = PP.G;
    // unserved clients leave gently
    for (const e of sc.ents) if (e.arrival) e.arrival.state = 'gone';
    sc.ents = [];
    sc.consultEnt = null;
    const sum = PP.econ.summary(S);
    PP.econ.endDay(S);
    S.arrivals = [];
    sc.summaryData = sum;
    sc.state = 'evening';
    PP.save.save(S);
    PP.audio.play('ding');
  }

  PP.SCENES.shop = {
    enter(params) {
      PP.cursorKind = 'paw';
      const S = PP.G;
      if (!S) { PP.engine.setScene('title'); return; }
      sc.t = 0;
      sc.ents = [];
      sc.fx = { doorT: 99, doorOpen: false };
      sc.toasts = [];
      if (S.service) { PP.engine.setScene('makeup', { restore: true }); return; }
      if (!S.open) {
        sc.state = 'morning';
        if (!S.quests.length) PP.prog.genDailyQuests(S);
      } else {
        sc.state = 'open';
        if (!S.arrivals.length) PP.cust.scheduleDay(S);
      }
      PP.audio.startMusic();
    },
    exit() { PP.cursorKind = 'arrow'; },
    update(dt) {
      sc.t += dt;
      const S = PP.G;
      // toasts
      for (let i = sc.toasts.length - 1; i >= 0; i--) {
        sc.toasts[i].t += dt;
        if (sc.toasts[i].t > 3.4) sc.toasts.splice(i, 1);
      }
      if (PP.panels.active) return; // paused while a panel is open
      // ---- decor placement mini-game (I): carried item sweeps, click drops it ----
      if (PP.panels.placing && !sc.place && sc.state === 'open') {
        sc.place = { id: PP.panels.placing, x: 120, dir: 1 };
      } else if (!PP.panels.placing && sc.place) {
        sc.place = null;
      }
      if (sc.place) {
        sc.place.x += sc.place.dir * 120 * dt;
        if (sc.place.x > 430) { sc.place.x = 430; sc.place.dir = -1; }
        if (sc.place.x < 70) { sc.place.x = 70; sc.place.dir = 1; }
      }
      if (sc.fx.doorT < 3) sc.fx.doorT += dt;
      if (sc.state === 'open') {
        PP.state.advanceClock(S, dt * PP.MIN_PER_SEC);
        // spawn arrivals
        const arr = PP.cust.nextArrival(S);
        if (arr && !sc.consultEnt) {
          const spot = queueSpot();
          if (spot) {
            if (spawnEnt(arr)) {
              arr.state = 'walking';
              sc.fx.doorT = 0; sc.fx.doorOpen = true;
              PP.audio.play('chime');
              if (arr.cust.vip) toast('VIP client arriving!', PP.pal.gold);
            }
          }
        }
        // door auto close
        if (sc.fx.doorOpen && sc.fx.doorT > 1.2) sc.fx.doorOpen = false;
        // entities
        for (const ent of sc.ents.slice()) {
          updateEnt(ent, dt, S);
        }
        sc.ents = sc.ents.filter(e => !e.remove);
        // end of day
        if (S.clock >= PP.dayEndMin + 60 && sc.ents.length === 0) closeDay();
        else if (S.clock >= PP.dayEndMin + 90) { for (const e of sc.ents) entLeaves(e, true); }
      } else if (sc.state === 'consult' || sc.state === 'prep') {
        // patience drains slowly during dialogs
        const ent = sc.consultEnt;
        if (ent) {
          ent.patience -= dt * 0.028 * PP.MIN_PER_SEC;
          if (ent.patience <= 0) {
            toast(ent.arrival.cust.name + ' ran out of patience!', '#c9556b');
            S.rep = Math.max(0, S.rep - 1);
            ent.arrival.state = 'gone';
            entLeaves(ent, false);
            sc.ents = sc.ents.filter(e => e !== ent);
            sc.consultEnt = null;
            sc.state = 'open';
            PP.audio.play('error');
          }
        }
      }
    },
    draw(ctx) {
      const S = PP.G; const d = D(); const pal = PP.pal;
      PP.shop.drawScene(ctx, S, sc.t, sc.ents, Object.assign(sc.fx, {
        artist: S.player, artistTool: false,
      }));
      drawHoverLabels(ctx);
      drawHUD(ctx);
      if (sc.state === 'morning') drawMorning(ctx);
      if (sc.state === 'consult') drawConsult(ctx);
      if (sc.state === 'prep') drawPrep(ctx);
      if (sc.state === 'evening') drawEvening(ctx);
      if (sc.place) drawPlacement(ctx);
      if (PP.panels.active) PP.panels.draw(ctx);
      drawToasts(ctx);
      // quest strip
      drawQuestStrip(ctx);
      drawLangButton(ctx, S);
    },
    onDown(x, y) {
      const S = PP.G;
      if (PP.panels.active || sc.state !== 'open') return;
      if (sc.consultEnt) return; // one consult at a time
      // click customers
      for (const ent of sc.ents) {
        if (ent.state === 'waiting' && Math.abs(x - ent.x) < 12 && y > ent.y - 42 && y < ent.y + 4) {
          PP.audio.play('confirm');
          beginConsult(ent);
          return;
        }
      }
      // hotspots
      const hs = PP.shop.hotspots(S);
      for (const h of hs) {
        if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) {
          hotspotAction(h.id);
          return;
        }
      }
    },
    onKey(key) {
      if (sc.place) {
        if (key === 'Escape') cancelPlacement();
        else if (key === 'Enter' || key === ' ') dropPlacement();
        return;
      }
      if (PP.panels.active) { PP.panels.onKey(key); return; }
      if (key === 'Escape') {
        if (sc.state === 'consult' || sc.state === 'prep') {
          const ent = sc.consultEnt;
          if (ent) {
            ent.arrival.state = 'gone';
            sc.ents = sc.ents.filter(e => e !== ent);
          }
          sc.consultEnt = null; sc.state = 'open';
        }
      }
      const k = key.toLowerCase();
      if (sc.state === 'open') {
        if (k === 'i') PP.panels.open('inventory');
        else if (k === 'u') PP.panels.open('upgrades');
        else if (k === 'g') PP.panels.open('gallery');
        else if (k === 'f') PP.panels.open('finance');
        else if (k === 'o') PP.panels.open('organize');
      }
    },
  };

  function updateEnt(ent, dt, S) {
    const speed = 46;
    if (ent.state === 'walkin' || ent.state === 'toCounter' || ent.state === 'leaving') {
      const dx = ent.tx - ent.x;
      if (Math.abs(dx) > 1.5) {
        ent.x += Math.sign(dx) * speed * dt;
        ent.dir = dx > 0 ? 1 : -1;
        ent.pose = 'walk';
        ent.walkPhase += dt * 9;
        if (ent.state === 'leaving' && ent.x < 26) { ent.remove = true; }
      } else {
        ent.x = ent.tx;
        if (ent.state === 'walkin') {
          ent.state = 'waiting'; ent.pose = 'idle'; ent.dir = -1;
          ent.showPatience = true;
          ent.y = ent.ty;
        } else if (ent.state === 'toCounter') {
          ent.state = 'consulting';
          ent.pose = 'idle';
          openConsultModal(ent);
        }
      }
      if (ent.state === 'walkin' || ent.state === 'leaving') ent.y = 220;
    }
    if (ent.state === 'waiting') {
      ent.patience -= dt * PP.MIN_PER_SEC / ent.patienceMax;
      if (ent.patience <= 0) {
        toast(ent.arrival.cust.name + ' left - too slow!', '#c9556b');
        S.rep = Math.max(0, S.rep - 1);
        ent.arrival.state = 'gone';
        entLeaves(ent, false);
        PP.audio.play('error');
      }
    }
  }

  function hotspotAction(id) {
    const S = PP.G;
    switch (id) {
      case 'shelf': PP.panels.open('inventory'); break;
      case 'register': PP.panels.open('finance'); break;
      case 'computer': PP.panels.open('suppliers'); break;
      case 'boxes': {
        const ready = PP.orders.readyOrders(S);
        if (ready.length) PP.panels.open('receive', { orderId: ready[0].id });
        else { toast(PP.t('No deliveries yet.')); PP.panels.open('suppliers'); }
        break;
      }
      case 'mirror': {
        if (sc.consultEnt) break;
        const waiting = sc.ents.find(e => e.state === 'waiting');
        if (waiting) { beginConsult(waiting); }
        else toast('No client waiting. Clients arrive during open hours.');
        break;
      }
      case 'table': PP.panels.open('clean'); break;
      case 'sofa': toast('Cozy! Clients wait here.'); break;
      case 'door': toast('The bell is for clients. You are the artist!'); PP.audio.play('meow'); break;
    }
  }

  function drawHoverLabels(ctx) {
    const S = PP.G;
    const m = PP.engine.mouse;
    if (sc.state !== 'open' || PP.panels.active) return;
    // entity hover
    for (const ent of sc.ents) {
      if (ent.state === 'waiting' && Math.abs(m.x - ent.x) < 12 && m.y > ent.y - 42 && m.y < ent.y + 4) {
        const label = ent.arrival.cust.name + (ent.arrival.cust.vip ? ' (VIP)' : '');
        tipBox(ctx, m.x, m.y, 'Click to consult - ' + label);
        return;
      }
    }
    const hs = PP.shop.hotspots(S);
    for (const h of hs) {
      if (m.x >= h.x && m.x < h.x + h.w && m.y >= h.y && m.y < h.y + h.h) {
        tipBox(ctx, m.x, m.y, h.label);
        return;
      }
    }
  }

  function tipBox(ctx, mx, my, text) {
    const d = D(); const pal = PP.pal;
    const w = PP.font.measure(text, 1) + 8;
    let x = mx + 8, y = my - 14;
    if (x + w > 478) x = 478 - w;
    if (y < 18) y = my + 12;
    d.rect(ctx, x, y, w, 10, '#2e2029');
    d.rectO(ctx, x, y, w, 10, pal.goldD);
    PP.font.draw(ctx, text, x + 4, y + 3, pal.cream);
  }

  // ---------- HUD ----------
  function drawHUD(ctx) {
    const S = PP.G; const d = D(); const pal = PP.pal;
    d.rect(ctx, 0, 0, 480, 16, d.rgba('#2e2029', 0.82));
    d.rect(ctx, 0, 16, 480, 1, pal.goldD);
    PP.font.draw(ctx, `${PP.t('DAY')} ${S.day}`, 6, 5, pal.goldL);
    PP.font.draw(ctx, PP.state.fmtClock(S), 44, 5, pal.cream);
    PP.props.coinIcon(ctx, 84, 8);
    PP.font.draw(ctx, String(S.cash), 90, 5, pal.goldL);
    PP.ui.starRow(ctx, 130, 8, PP.state.repStars(S), 5);
    const xi = PP.prog.xpInto(S);
    PP.font.draw(ctx, `LV${S.level}`, 172, 5, pal.tealL);
    PP.ui.bar(ctx, 194, 5, 40, 6, xi.pct, pal.teal);
    // daily event chip — floats below the HUD (the top bar is full; drawing it
    // inside the bar used to hide it under the OPEN/SAVE buttons)
    const ev = PP.events.forDay(S);
    let evName = PP.t(ev.name);
    while (PP.font.measure(evName, 1) + 2 > 62 && evName.length > 3) evName = evName.slice(0, -1);
    const evW = PP.font.measure(evName, 1) + 10;
    d.rect(ctx, 4, 19, evW, 12, d.rgba('#2e2029', 0.7));
    d.rectO(ctx, 4, 19, evW, 12, d.rgba('#e8b85c', 0.45));
    PP.font.draw(ctx, evName, 9, 22, pal.goldL);
    // right buttons (VI abbreviations; full name in the tooltip)
    const btns = [
      ['KHO', 'inventory', 26, 'INVENTORY'], ['NCC', 'suppliers', 26, 'SUPPLIERS & ORDERS'],
      ['TÀI', 'finance', 26, 'FINANCE'], ['NC', 'upgrades', 26, 'UPGRADES & DECOR'],
      ['ẢNH', 'gallery', 26, 'GALLERY'], ['NV', 'staff', 26, 'STAFF'],
    ];
    let bx = 476;
    for (const [label, panelName, w, tipKey] of btns) {
      bx -= w + 2;
      PP.ui.button(ctx, bx, 2, w, 12, label, { small: true, tip: PP.t(tipKey) }, () => PP.panels.open(panelName));
    }
    bx -= 34;
    PP.ui.button(ctx, bx, 2, 32, 12, 'SAVE', { small: true }, () => {
      if (PP.save.save(S)) { toast(PP.t('Game saved!')); PP.audio.play('confirm'); }
      else toast(PP.t('Save failed!'), '#c9556b');
    });
    bx -= 40;
    if (S.open) {
      PP.ui.button(ctx, bx, 2, 38, 12, 'CLOSE', { small: true, style: 'danger' }, () => closeDay());
    } else {
      PP.ui.button(ctx, bx, 2, 38, 12, 'OPEN', { small: true, style: 'primary' }, () => {
        S.open = true; sc.state = 'open';
        if (!S.arrivals.length) PP.cust.scheduleDay(S);
        PP.audio.play('confirm');
        toast(PP.t('Shop is open!'));
      });
    }
  }

  // language quick-toggle, always reachable from the shop (bottom-right)
  function drawLangButton(ctx, S) {
    if (sc.place) return; // placement mini-game owns every click
    const isVi = PP.i18n.lang === 'vi';
    PP.ui.button(ctx, 438, 256, 38, 11, isVi ? 'VI ✓' : 'EN ✓', {
      small: true,
      tip: isVi ? 'Switch to English' : 'Đổi sang tiếng Việt',
    }, () => {
      PP.i18n.setLang(isVi ? 'en' : 'vi');
      S.settings.lang = PP.i18n.lang;
      PP.audio.play('click');
      PP.save.save(S);
    });
  }

  function drawQuestStrip(ctx) {
    const S = PP.G; const d = D(); const pal = PP.pal;
    const q = S.quests.find(q => !q.claimed);
    if (!q) return;
    const text = `${PP.t(q.text)} (${q.prog}/${q.n})`;
    const w = PP.font.measure(text, 1) + 10;
    d.rect(ctx, 4, 256, w, 11, d.rgba('#2e2029', 0.7));
    d.rectO(ctx, 4, 256, w, 11, d.rgba('#e8b85c', 0.4));
    PP.font.draw(ctx, text, 9, 259, q.done ? pal.goldL : pal.cream);
  }

  function drawToasts(ctx) {
    const d = D();
    sc.toasts.forEach((tst, i) => {
      const a = tst.t < 0.2 ? tst.t / 0.2 : tst.t > 2.9 ? Math.max(0, (3.4 - tst.t) / 0.5) : 1;
      const w = PP.font.measure(tst.text, 1) + 12;
      d.rect(ctx, 240 - w / 2, 24 + i * 14, w, 12, d.rgba('#2e2029', 0.85 * a));
      d.rectO(ctx, 240 - w / 2, 24 + i * 14, w, 12, d.rgba('#e8b85c', 0.5 * a));
      PP.font.draw(ctx, tst.text, 240, 27 + i * 14, tst.color, { align: 'c', alpha: a });
    });
  }

  // ---------- morning ----------
  function drawMorning(ctx) {
    const S = PP.G; const d = D(); const pal = PP.pal;
    PP.ui.dim(ctx, 0.5);
    const px = 110, py = 34, pw = 260, ph = 200;
    PP.ui.panel(ctx, px, py, pw, ph, { title: `${PP.t('MORNING')} - ${PP.t('DAY')} ${S.day}` });
    const low = PP.inv.lowStock(S);
    const ready = PP.orders.readyOrders(S);
    // daily event banner
    const ev = PP.events.forDay(S);
    d.rect(ctx, px + 8, py + 20, pw - 16, 24, pal.panelBg2);
    d.rectO(ctx, px + 8, py + 20, pw - 16, 24, pal.goldD);
    let evName = PP.t(ev.name);
    while (PP.font.measure(evName, 1) + 2 > pw - 16 - 12 && evName.length > 3) evName = evName.slice(0, -1);
    PP.font.draw(ctx, PP.t('TODAY:') + ' ' + evName, px + 14, py + 24, pal.textGold);
    PP.font.draw(ctx, PP.t(ev.desc).slice(0, 58), px + 14, py + 34, pal.textSub);
    let y = py + 50;
    const row = (label, val, col) => {
      PP.font.draw(ctx, PP.t(label), px + 12, y, pal.cocoa);
      PP.font.draw(ctx, val, px + pw - 12, y, col || pal.textGold, { align: 'r' });
      y += 12;
    };
    row('Cash on hand', S.cash + 'c');
    row('Tools hygiene', S.hygiene.toolsClean ? PP.t('CLEAN') : PP.t('DIRTY'), S.hygiene.toolsClean ? pal.textGreen : pal.textRed);
    row('Low stock items', String(low.length), low.length ? pal.textGold : pal.cocoa);
    row('Deliveries ready', String(ready.length), ready.length ? pal.textGreen : pal.cocoa);
    row('Clients expected', String(S.arrivals.filter(a => a.state === 'scheduled').length));
    y += 4;
    PP.font.draw(ctx, PP.t("TODAY'S QUESTS"), px + 12, y, pal.textTeal); y += 11;
    for (const q of S.quests) {
      PP.font.draw(ctx, (q.claimed ? 'x ' : q.done ? '> ' : '- ') + PP.t(q.text), px + 12, y, q.done ? pal.textGold : pal.textSub);
      PP.font.draw(ctx, `${q.prog}/${q.n}`, px + pw - 12, y, pal.cocoa, { align: 'r' });
      y += 10;
    }
    y += 6;
    PP.ui.button(ctx, px + 16, py + ph - 40, 108, 14, PP.t('INVENTORY'), { small: true }, () => PP.panels.open('inventory'));
    PP.ui.button(ctx, px + 132, py + ph - 40, 112, 14, PP.t('SUPPLIERS'), { small: true }, () => PP.panels.open('suppliers'));
    PP.ui.button(ctx, px + 60, py + ph - 22, 140, 16, PP.t('OPEN SHOP'), { style: 'primary' }, () => {
      S.open = true; sc.state = 'open';
      if (!S.arrivals.length) PP.cust.scheduleDay(S);
      PP.audio.play('chime');
      toast(PP.t('The doors are open!'));
    });
    // hygiene warning
    if (!S.hygiene.toolsClean) {
      PP.font.draw(ctx, PP.t('TOOLS ARE DIRTY - WASH BEFORE SERVICE!'), 240, py + ph + 6, '#e8735f', { align: 'c' });
    }
  }

  // ---------- consult ----------
  function drawConsult(ctx) {
    const S = PP.G; const d = D(); const pal = PP.pal;
    const ent = sc.consultEnt;
    if (!ent) { sc.state = 'open'; return; }
    const c = ent.arrival.cust;
    PP.ui.dim(ctx, 0.55);
    const px = 74, py = 26, pw = 332, ph = 224;
    PP.ui.panel(ctx, px, py, pw, ph, { title: PP.t('CONSULTATION') });
    // patience bar
    PP.ui.bar(ctx, px + 8, py + 15, pw - 16, 5, ent.patience, ent.patience > 0.4 ? '#7ba05b' : '#c9556b');
    // portrait
    d.rect(ctx, px + 10, py + 26, 52, 58, d.shade(pal.panelBg2, -0.15));
    d.rectO(ctx, px + 10, py + 26, 52, 58, pal.ink);
    PP.cat.drawHead(ctx, px + 36, py + 54, 1.5, ent.prof, sc.t, 'neutral');
    PP.font.draw(ctx, c.name, px + 36, py + 88, pal.textGold, { align: 'c' });
    PP.font.draw(ctx, c.personalityName.toUpperCase(), px + 36, py + 96, pal.textTeal, { align: 'c' });
    PP.ui.starRow(ctx, px + 16, py + 108, Math.min(5, Math.ceil(c.budget)), 5);
    // info
    let iy = py + 26;
    const info = (label, val) => {
      PP.font.draw(ctx, label, px + 70, iy, pal.textSub);
      PP.font.draw(ctx, val, px + 128, iy, pal.cocoa);
      iy += 10;
    };
    info(PP.t('EVENT:'), c.event ? PP.t(c.event) : '');
    info(PP.t('WANTS:'), c.requestRepeat ? PP.t('LAST LOOK AGAIN!') : PP.t(PP.styles.byId[c.styleId].name).toUpperCase());
    info(PP.t('BUDGET:'), PP.cust.budgetCap(c.tier) + 'c');
    info(PP.t('DISLIKES:'), c.dislikes.join(', ').slice(0, 24));
    // fav colors
    PP.font.draw(ctx, PP.t('LOVES:'), px + 70, iy, pal.textSub);
    c.favColors.forEach((fc, i) => {
      d.rect(ctx, px + 128 + i * 10, iy, 8, 7, fc);
      d.rectO(ctx, px + 128 + i * 10, iy, 8, 7, pal.ink);
    });
    iy += 14;
    // style picker
    PP.font.draw(ctx, PP.t('STYLE:'), px + 10, iy, pal.textGold);
    iy += 10;
    const styles = PP.prog.unlockedStyles(S);
    const perPage = 5;
    const pages = Math.ceil(styles.length / perPage);
    sc.styleView = Math.min(sc.styleView, pages - 1);
    const shown = styles.slice(sc.styleView * perPage, sc.styleView * perPage + perPage);
    shown.forEach((st, i) => {
      const ry = iy + i * 13;
      const price = PP.cust.priceFor(S, st.id, sc.selTier);
      const want = st.id === c.styleId;
      const sel = st.id === sc.selStyle;
      PP.ui.button(ctx, px + 10, ry, 150, 12, (sel ? '> ' : '') + PP.t(st.name) + (want ? ' *' : ''), { small: true, selected: sel }, () => { sc.selStyle = st.id; PP.audio.play('pop'); });
      PP.font.draw(ctx, price + 'c', px + 168, ry + 3, pal.textGold);
      if (want) PP.font.draw(ctx, PP.t('WANTS'), px + 200, ry + 3, pal.textGreen);
    });
    if (pages > 1) {
      PP.ui.button(ctx, px + 10, iy + shown.length * 13, 16, 12, '<', { small: true }, () => { sc.styleView = (sc.styleView + pages - 1) % pages; });
      PP.ui.button(ctx, px + 28, iy + shown.length * 13, 16, 12, '>', { small: true }, () => { sc.styleView = (sc.styleView + 1) % pages; });
    }
    // tier picker (right column)
    const tx = px + 236;
    PP.font.draw(ctx, PP.t('TIER:'), tx, iy - 20, pal.textGold);
    ['basic', 'premium', 'luxury'].forEach((tid, i) => {
      const ry = iy - 8 + i * 15;
      const locked = tid === 'luxury' && PP.state.repStars(S) < 3;
      PP.ui.button(ctx, tx, ry, 84, 13, PP.t(PP.tier[tid].name) + ' ' + PP.cust.priceFor(S, sc.selStyle, tid) + 'c',
        { small: true, selected: sc.selTier === tid, disabled: locked }, () => { sc.selTier = tid; PP.audio.play('pop'); });
    });
    PP.font.draw(ctx, PP.t(c.personalityDesc).slice(0, 22), tx, iy + 42, pal.textSub);
    // accept / decline
    const price = PP.cust.priceFor(S, sc.selStyle, sc.selTier);
    PP.ui.button(ctx, px + 90, py + ph - 20, 80, 15, PP.t('ACCEPT') + ' ' + price + 'c', { style: 'primary' }, () => {
      sc.state = 'prep';
      PP.audio.play('confirm');
    });
    PP.ui.button(ctx, px + 178, py + ph - 20, 60, 15, PP.t('DECLINE'), { style: 'danger' }, () => {
      entLeaves(ent, false);
      sc.ents = sc.ents.filter(e => e !== ent);
      sc.consultEnt = null; sc.state = 'open';
      toast(c.name + ' was declined.');
    });
  }

  // ---------- prep check ----------
  function drawPrep(ctx) {
    const S = PP.G; const d = D(); const pal = PP.pal;
    PP.ui.dim(ctx, 0.55);
    const px = 110, py = 40, pw = 260, ph = 190;
    PP.ui.panel(ctx, px, py, pw, ph, { title: PP.t('PREP CHECK') });
    const chk = requiredChecks();
    let y = py + 22;
    PP.font.draw(ctx, PP.t('REQUIRED SUPPLIES'), px + 12, y, pal.textTeal); y += 12;
    for (const it of chk.items) {
      PP.font.draw(ctx, (it.ok ? '+ ' : '! ') + PP.t(it.label), px + 16, y, it.ok ? pal.textGreen : pal.textRed);
      y += 10;
    }
    y += 2;
    PP.font.draw(ctx, (chk.toolsClean ? '+ ' : '! ') + PP.t('Tools hygiene'), px + 16, y, chk.toolsClean ? pal.textGreen : pal.textRed);
    y += 14;
    if (!chk.allOk) {
      PP.font.draw(ctx, PP.t('MISSING ITEMS? ORDER FROM SUPPLIERS'), px + 12, y, pal.textGold); y += 10;
    }
    PP.ui.button(ctx, px + 12, py + ph - 22, 90, 15, PP.t('WASH TOOLS'), { small: true }, () => PP.panels.open('clean'));
    PP.ui.button(ctx, px + 108, py + ph - 22, 66, 15, PP.t('ORDER'), { small: true }, () => PP.panels.open('suppliers'));
    PP.ui.button(ctx, px + 180, py + ph - 22, 68, 15, PP.t('BACK'), { small: true }, () => { sc.state = 'consult'; });
    const canStart = chk.items.filter(i => ['Cleanser', 'Foundation', 'Lip color'].some(n => i.label === n)).every(i => i.ok);
    PP.ui.button(ctx, px + 90, py + ph - 44, 80, 16, PP.t('START'), { style: 'primary', disabled: !canStart, tip: canStart ? 'Begin the service' : 'Missing core products' }, () => {
      if (!chk.toolsClean) { toast(PP.t('Tools are dirty! Wash them or accept a hygiene penalty.'), '#e8735f'); }
      startService();
    });
    if (!chk.toolsClean) PP.font.draw(ctx, PP.t('WARNING: DIRTY TOOLS = HYGIENE PENALTY'), px + 12, py + ph - 54, pal.textRed);
  }

  // ---------- evening ----------
  function drawEvening(ctx) {
    const S = PP.G; const d = D(); const pal = PP.pal;
    const sum = sc.summaryData;
    PP.ui.dim(ctx, 0.6);
    const px = 120, py = 30, pw = 240, ph = 210;
    PP.ui.panel(ctx, px, py, pw, ph, { title: PP.t('DAY CLOSED') });
    let y = py + 24;
    const row = (l, v, col) => {
      PP.font.draw(ctx, PP.t(l), px + 14, y, pal.cocoa);
      PP.font.draw(ctx, v, px + pw - 14, y, col || pal.cocoa, { align: 'r' });
      y += 12;
    };
    row('Services', String(sum.services));
    row('Revenue', '+' + sum.revenue + 'c', pal.textGreen);
    if (sum.tips) row('Tips', '+' + sum.tips + 'c', pal.textGreen);
    row('Expenses', '-' + sum.expenses + 'c', pal.textRed);
    row('Rent', '-' + sum.rent + 'c', pal.textRed);
    row('Wages', '-' + sum.wages + 'c', pal.textRed);
    y += 2;
    row('NET', (sum.net >= 0 ? '+' : '') + sum.net + 'c', sum.net >= 0 ? pal.textGreen : pal.textRed);
    y += 4;
    PP.font.draw(ctx, `${PP.t('Cash:')} ${S.cash}c   ${PP.t('Rep:')} ${S.rep}`, px + 14, y, pal.textGold); y += 12;
    const ready = PP.orders.readyOrders(S);
    if (ready.length) { PP.font.draw(ctx, ready.length + ' ' + PP.t('BOX(ES) ARRIVED - CHECK DELIVERIES'), px + 14, y, pal.textGreen); y += 12; }
    const ups = [];
    PP.font.draw(ctx, PP.t('GAME AUTOSAVED'), px + 14, y, pal.textTeal); y += 16;
    PP.ui.button(ctx, px + 60, py + ph - 24, 120, 16, PP.t('NEXT DAY'), { style: 'primary' }, () => {
      sc.state = 'morning';
      sc.summaryData = null;
      toast(PP.t('A new day dawns!'));
    });
  }

  // ---------- decor placement mini-game (I) ----------
  function nearestFreeSpot(x) {
    const S = PP.G;
    const free = PP.decorSpots.filter(sp => !S.upgrades.placed[sp.id]);
    if (!free.length) return null;
    let best = free[0], nd = 1e9;
    for (const sp of free) {
      const dx = Math.abs(sp.x - x);
      if (dx < nd) { nd = dx; best = sp; }
    }
    return { spot: best, dx: nd };
  }
  function dropPlacement() {
    const S = PP.G;
    if (!sc.place) return;
    const near = nearestFreeSpot(sc.place.x);
    if (!near) { toast(PP.t('No free spots!')); cancelPlacement(); return; }
    S.upgrades.placed[near.spot.id] = sc.place.id;
    let msg = PP.t('Placed. A bit off-center, but cozy.');
    let sfx = 'pop';
    if (near.dx <= 4) { S.rep = Math.min(99, S.rep + 2); msg = PP.t('PERFECT SPOT! +2 rep'); sfx = 'sparkle'; }
    else if (near.dx <= 12) { S.rep = Math.min(99, S.rep + 1); msg = PP.t('Good spot! +1 rep'); sfx = 'chime'; }
    toast(msg);
    PP.audio.play(sfx);
    PP.save.save(S);
    sc.place = null;
    PP.panels.placing = null;
  }
  function cancelPlacement() {
    sc.place = null;
    PP.panels.placing = null;
    toast(PP.t('Placement cancelled.'));
  }
  function drawPlacement(ctx) {
    const S = PP.G; const d = D(); const pal = PP.pal;
    const u = PP.upgrades.byId[sc.place.id];
    PP.ui.dim(ctx, 0.35);
    // free spots: blinking markers
    const near = nearestFreeSpot(sc.place.x);
    for (const sp of PP.decorSpots) {
      if (S.upgrades.placed[sp.id]) continue;
      const isNear = near && near.spot.id === sp.id;
      const blink = Math.sin(sc.t * 6) > -0.3 || isNear;
      d.rectO(ctx, sp.x - 4, sp.y - 4, 8, 8, blink ? (isNear ? pal.gold : pal.textGold) : d.rgba('#2b1d26', 0.5));
      d.px(ctx, sp.x, sp.y, pal.gold);
    }
    // carried decor swinging from a rail
    const x = Math.round(sc.place.x);
    d.line(ctx, x, 17, x, 25, pal.ink);
    d.rect(ctx, x - 7, 25, 14, 12, pal.panelBg);
    d.rectO(ctx, x - 7, 25, 14, 12, pal.ink);
    d.px(ctx, x - 5, 27, pal.rose); d.px(ctx, x + 4, 34, pal.lavD); d.px(ctx, x - 1, 31, pal.gold);
    PP.font.draw(ctx, (u ? u.name : 'DECOR').slice(0, 18), x, 41, pal.cream, { align: 'c', shadow: true });
    // grade preview + instructions
    if (near) {
      const grade = near.dx <= 4 ? 'PERFECT +2' : near.dx <= 12 ? 'GOOD +1' : 'OK';
      PP.font.draw(ctx, grade, 240, 236, near.dx <= 4 ? pal.goldL : pal.cream, { align: 'c', shadow: true });
    }
    PP.font.draw(ctx, 'CLICK TO HANG IT - ESC CANCELS', 240, 246, pal.cream, { align: 'c', shadow: true });
    // full-screen drop zone (registered last -> dispatched first)
    PP.ui.addHot({ x: 0, y: 0, w: 480, h: 270, cb: () => dropPlacement(), tip: 'Drop the decor here' });
  }

  // test hooks (used by test/boot.test.js)
  PP.SCENES.shop._test = { sc, spawnEnt, queueSpot, openConsultModal, dropPlacement, cancelPlacement };
})();