/* MAKEUP craft screen: 15-step interactive pipeline on the layered face renderer */
(() => {
  const PP = (globalThis.PP ||= {});
  const D = () => PP.draw;

  const FX = 109, FY = 26;           // face origin on screen
  const FACE_W = 150, FACE_H = 170;

  const sc = {
    t: 0,
    session: null,
    face: null,
    state: 'work',                   // work | inspect | reveal | score | photo | paid
    stepIdx: 0,
    brush: { size: 7, pressure: 0.7, alpha: 0.85, mode: 'paint' },
    painting: false,
    stroke: null,                    // active trace stroke
    metrics: {},
    metricTimer: 0,
    msg: '', msgT: 0,
    prepSub: 0, prepZones: {},
    powderZones: {},
    sprayZones: {},
    browShape: 'soft',
    wingOn: true,
    lashCycle: 0, lastLashY: 0,
    lipSub: 0,
    revealT: 0, revealExpr: 'neutral',
    photo: { frame: 'NONE', light: 'NATURAL', angle: 'FULL' },
    result: null,
    beforeURL: null,
    sfxGate: {},
    menuOpen: false,
    prodPage: 0,
    scoreCards: null,
  };

  function sfx(name, gate = 0.12) {
    const now = PP.engine.time;
    if ((sc.sfxGate[name] || 0) + gate > now) return;
    sc.sfxGate[name] = now;
    PP.audio.play(name);
  }

  function toastMsg(text) { sc.msg = text; sc.msgT = 2.6; }

  function step() { return PP.steps[sc.stepIdx]; }
  function stepId() { return step()?.id; }

  function faceXY() {
    const m = PP.engine.mouse;
    return { x: m.x - FX, y: m.y - FY, over: m.x >= FX && m.x < FX + FACE_W && m.y >= FY && m.y < FY + FACE_H };
  }

  function sideOf(x) { return x < 75 ? 'L' : 'R'; }

  function layerForStep(id, x) {
    switch (id) {
      case 'foundation': return 'foundation';
      case 'concealer': return 'concealer';
      case 'powder': return 'powder';
      case 'contour': return 'contour';
      case 'highlight': return 'highlight';
      case 'eyeshadow': return 'shadow' + sideOf(x);
      case 'blush': return 'blush' + sideOf(x);
      case 'brows': return 'brow' + sideOf(x);
      case 'eyeliner': return 'liner';
      case 'lips': return 'lip';
      default: return null;
    }
  }

  function activeColor() {
    const st = step();
    if (!st) return '#c98b8b';
    if (st.id === 'brows') {
      const p = selProduct('brow');
      return p ? p.color : '#8a6248';
    }
    if (st.id === 'eyeliner') {
      const p = selProduct('eyeliner');
      return p ? p.color : '#241c22';
    }
    if (st.id === 'lips') {
      if (sc.lipSub === 0) { const p = selProduct('lip liner'); return p ? p.color : '#c9a08a'; }
      const p = selProduct('lipcolor');
      return p ? p.color : '#c9424f';
    }
    const p = selProduct(st.cats[0]) || selProduct('lipcolor');
    if (!p) return '#c98b8b';
    if (p.colors && p.colors.length) return sc.selColor || p.colors[0];
    return p.color || '#c98b8b';
  }

  function selProduct(cat) {
    const pid = sc.session.selected[cat];
    return pid ? PP.products.get(pid) : null;
  }

  // ---------- lifecycle ----------
  function enter(params) {
    PP.cursorKind = 'none';
    const S = PP.G;
    sc.t = 0; sc.state = 'work'; sc.stepIdx = 0; sc.metrics = {};
    sc.painting = false; sc.stroke = null; sc.msg = ''; sc.menuOpen = false;
    sc.prepSub = 0; sc.prepZones = {}; sc.powderZones = {}; sc.sprayZones = {};
    sc.lipSub = 0; sc.revealT = 0; sc.prodPage = 0; sc.result = null;
    sc.brush = { size: 7, pressure: 0.7, alpha: 0.85, mode: 'paint' };
    if (!S.service) { PP.engine.setScene('shop'); return; }
    sc.session = S.service;
    sc.stepIdx = PP.steps.index(sc.session.stepId || 'cleanse');
    if (sc.stepIdx < 0) sc.stepIdx = 0;
    sc.face = PP.faceArt.build(sc.session.cust, PP.hashStr(sc.session.cust.uid || 'cust') % 99999);
    // restore sub-state
    const z = sc.session.zones || {};
    sc.prepSub = z.prepSub || 0; sc.prepZones = z.prepZones || {};
    sc.powderZones = z.powderZones || {}; sc.sprayZones = z.sprayZones || {};
    sc.lipSub = z.lipSub || 0;
    const done = (r) => r && r.done;
    if (done(sc.session.results.cleanse)) sc.stepIdx = Math.max(sc.stepIdx, 1);
    if (params.restore && sc.session.faceData) {
      PP.faceArt.deserialize(sc.face, sc.session.faceData).then(() => { sc.beforeURL = null; });
    }
    sc.beforeURL = PP.faceArt.snapshot(sc.face, { withMakeup: false });
    PP.audio.startMusic();
  }

  function snapshotService() {
    const S = PP.G;
    if (!S.service) return;
    S.service.faceData = PP.faceArt.serialize(sc.face);
    S.service.zones = { prepSub: sc.prepSub, prepZones: sc.prepZones, powderZones: sc.powderZones, sprayZones: sc.sprayZones, lipSub: sc.lipSub };
    S.service.stepId = stepId();
    PP.save.save(S);
  }

  function exit() { PP.cursorKind = 'arrow'; }

  // ---------- step completion ----------
  function recordResult(id, tech, data) {
    sc.session.results[id] = { done: true, tech: Math.round(Math.max(0, Math.min(100, tech))), data: data || {} };
  }

  function checkStockForStep() {
    const S = PP.G;
    const list = PP.steps.consumeList(stepId(), sc.session);
    for (const c of list) {
      if ((S.inv[c.pid] || 0) < c.n) return PP.products.get(c.pid) ? PP.products.vi(PP.products.get(c.pid)) : c.pid;
    }
    return null;
  }

  function completeStep(tech, data) {
    const id = stepId();
    const lack = checkStockForStep();
    if (lack) { toastMsg('OUT OF STOCK: ' + lack + ' - finish & order more!'); PP.audio.play('error'); return false; }
    const c = PP.service.consumeStep(PP.G, sc.session, id);
    if (!c.ok) { toastMsg('Missing: ' + c.missing.join(', ')); PP.audio.play('error'); return false; }
    // attached false lashes consume their own unit
    if (sc.session.lashPid && !sc.session.consumed[sc.session.lashPid]) {
      if (PP.inv.consume(PP.G, sc.session.lashPid, 1)) sc.session.consumed[sc.session.lashPid] = 1;
    }
    recordResult(id, tech, data);
    PP.audio.play('sparkle');
    PP.faceArt.addParticles(sc.face, 'sparkle', FX + 75, FY + 40, 8, { spd: 1.2, grav: 0.6 });
    sc.stepIdx = Math.min(PP.steps.length - 1, sc.stepIdx + 1);
    initStep();
    snapshotService();
    return true;
  }

  function browGuidePts(side) {
    const g = PP.geo;
    const b = side === 'L' ? g.browGuideL : g.browGuideR;
    let p1 = [b.p1[0], b.p1[1]], p2 = [b.p2[0], b.p2[1]];
    if (sc.browShape === 'arched') p1[1] -= 3;
    else if (sc.browShape === 'strong') { p1[1] -= 1; p2[1] += 1.5; }
    return D().quad(b.p0, p1, p2, 16);
  }

  function initStep() {
    const id = stepId();
    sc.stroke = null; sc.painting = false;
    sc.metrics = {};
    sc.prodPage = 0;
    if (id === 'cleanse') {
      if (!sc.session.selected['cleaning']) {
        const p = PP.products.list.find(p => p.cat === 'cleaning' && (PP.G.inv[p.id] || 0) > 0);
        if (p) sc.session.selected['cleaning'] = p.id;
      }
    }
    if (id === 'powder') {
      if (!sc.session.selected['sponges']) {
        const p = PP.products.list.find(p => p.cat === 'sponges' && (PP.G.inv[p.id] || 0) > 0);
        if (p) sc.session.selected['sponges'] = p.id;
      }
    }
    if (id === 'inspect') { sc.state = 'inspect'; }
    if (id === 'prep') {
      // auto-pick first available product per sub-step
      const cats = ['toner', 'serum', 'moisturizer', 'primer'];
      for (const c of cats) {
        if (!sc.session.selected[c]) {
          const p = PP.products.list.find(p => p.cat === c && (PP.G.inv[p.id] || 0) > 0);
          if (p) sc.session.selected[c] = p.id;
        }
      }
      sc.prepZones = {};
    }
    if (id === 'powder') sc.powderZones = {};
    if (id === 'spray') sc.sprayZones = {};
    if (id === 'lips') { sc.lipSub = 0; sc.stroke = null; }
    if (id === 'eyeshadow') {
      const p = selProduct('eyeshadow');
      if (p && p.colors && !sc.selColor) sc.selColor = p.colors[0];
    }
    if (id === 'eyeliner') {
      const style = PP.styles.byId[sc.session.styleId];
      sc.wingOn = style.need.wing;
    }
    if (id === 'foundation') {
      if (!sc.session.selected['brushes'] && !sc.session.selected['sponges']) {
        const b = PP.products.list.find(p => p.cat === 'brushes' && (PP.G.inv[p.id] || 0) > 0);
        if (b) sc.session.selected['brushes'] = b.id;
      }
      const f = selProduct('foundation');
      if (f && f.shade) sc.session.shade = f.shade;
    }
  }

  function jumpToStep(idx) {
    sc.stepIdx = Math.max(0, Math.min(PP.steps.length - 1, idx));
    sc.state = 'work';
    initStep();
  }

  // ---------- finish & scoring ----------
  function gatherInspectData() {
    const R = sc.session.results;
    const style = PP.styles.byId[sc.session.styleId];
    const data = {
      linerDone: !!(R.eyeliner && R.eyeliner.done),
      wingDone: !!(R.eyeliner && R.eyeliner.data && R.eyeliner.data.wing),
      lashLevel: R.mascara && R.mascara.data ? R.mascara.data.lashLevel : 0,
      mascaraDone: !!(R.mascara && R.mascara.done),
      glossDone: !!(R.lips && R.lips.data && R.lips.data.gloss),
      symmetry: {
        shadow: R.eyeshadow && R.eyeshadow.data ? R.eyeshadow.data.symmetry : 70,
        blush: R.blush && R.blush.data ? R.blush.data.symmetry : 70,
        liner: R.eyeliner && R.eyeliner.data ? R.eyeliner.data.symmetry : 70,
      },
      blendAvg: avg([
        R.foundation && R.foundation.data ? R.foundation.data.blend : null,
        R.eyeshadow && R.eyeshadow.data ? R.eyeshadow.data.blend : null,
        R.contour && R.contour.data ? R.contour.data.blend : null,
      ], 70),
    };
    return data;
  }
  function avg(arr, dflt) {
    const v = arr.filter(x => x !== null && x !== undefined);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : dflt;
  }

  function finishService() {
    const S = PP.G;
    const cust = sc.session.cust;
    const patienceFrac = Math.max(0, Math.min(1, 1 - (sc.session.waitMin || 0) / Math.max(1, cust.patienceMin)));
    // stash inspect data
    sc.session.results.inspect = sc.session.results.inspect || { done: false, tech: 0, data: {} };
    sc.session.results.inspect.data = gatherInspectData();
    sc.session.colors = collectColors();
    const score = PP.score.overall(S, sc.session, { patienceFrac, servedSameDayBonus: false });
    sc.result = score;
    sc.state = 'reveal';
    sc.revealT = 0;
    sc.revealExpr = 'neutral';
  }

  function collectColors() {
    const cols = { shadow: [] };
    const sh = selProduct('eyeshadow');
    if (sh && sh.colors) cols.shadow = [sc.selColor || sh.colors[0]];
    if (sc.session.extraShadowColors) cols.shadow = cols.shadow.concat(sc.session.extraShadowColors);
    const bl = selProduct('blush'); if (bl) cols.blush = bl.color;
    const lc = selProduct('lipcolor'); if (lc) cols.lip = lc.color;
    return cols;
  }

  // ---------- update ----------
  function update(dt) {
    sc.t += dt;
    PP.faceArt.updateParticles(sc.face, dt);
    if (sc.msgT > 0) sc.msgT -= dt;
    if (sc.state === 'work') {
      sc.metricTimer += dt;
      if (sc.metricTimer > 0.25) { sc.metricTimer = 0; updateLiveMetrics(); }
      // hold mechanics
      const m = PP.engine.mouse;
      const id = stepId();
      if (m.down) {
        const f = faceXY();
        if (f.over) {
          if (id === 'powder') doPowder(f, dt);
          else if (id === 'spray') doSpray(f, dt);
        }
      }
    } else if (sc.state === 'reveal') {
      sc.revealT += dt;
      const total = sc.result ? sc.result.total : 0;
      if (sc.revealT < 1.0) sc.revealExpr = 'neutral';
      else if (sc.revealT < 1.9) sc.revealExpr = 'surprised';
      else {
        if (sc.revealExpr !== (total >= 65 ? 'happy' : 'sad')) {
          sc.revealExpr = total >= 65 ? 'happy' : 'sad';
          if (total >= 85) { PP.audio.play('purr'); PP.faceArt.addParticles(sc.face, 'heart', FX + 75, FY + 50, 6, { spd: 0.8, vy: -0.7, life: 1.4 }); }
          else if (total >= 65) PP.audio.play('meow');
          else PP.audio.play('error');
        }
        if (sc.revealT > 3.2) {
          sc.state = 'score';
          sc.face.expression = sc.revealExpr;
        }
      }
    }
  }

  function doPowder(f, dt) {
    const g = PP.geo;
    for (const z of g.powderZones) {
      if (g.inEllipse(f.x, f.y, z.sh)) {
        const cur = sc.powderZones[z.id] || 0;
        sc.powderZones[z.id] = Math.min(1.4, cur + dt * 0.85);
        // deposit powder visually
        const p = selProduct('powder');
        if (p) {
          PP.faceArt.dab(sc.face.layers.powder, f.x, f.y, {
            size: sc.brush.size + 4, pressure: 0.16, alpha: 0.5,
            color: D().hex2rgb(p.color), mode: 'paint',
          });
        }
        if (Math.random() < dt * 14) {
          PP.faceArt.addParticles(sc.face, 'puff', f.x, f.y, 2, { spd: 0.5, life: 0.5, size: 1 });
          sfx('puff', 0.18);
        }
      }
    }
  }

  function doSpray(f, dt) {
    const g = PP.geo;
    for (const z of g.sprayZones) {
      if (g.inEllipse(f.x, f.y, z.sh)) {
        sc.sprayZones[z.id] = Math.min(3, (sc.sprayZones[z.id] || 0) + dt * 1.1);
      }
    }
    PP.faceArt.addParticles(sc.face, 'spray', f.x, f.y, 2, { spd: 0.9, life: 0.35, size: 1 });
    sfx('spray', 0.3);
  }

  function updateLiveMetrics() {
    const id = stepId();
    const fa = PP.faceArt;
    if (id === 'cleanse') {
      sc.metrics.dirt = fa.coverage(sc.face.layers.dirt, 'head', sc.face).avg;
    } else if (id === 'foundation' || id === 'contour' || id === 'highlight' || id === 'concealer') {
      const gridN = id === 'foundation' ? 6 : 3;
      sc.metrics = fa.coverage(sc.face.layers[id === 'concealer' ? 'concealer' : id], id === 'concealer' ? 'concealer' : (id === 'highlight' ? 'highlight' : id === 'contour' ? 'contour' : 'face'), sc.face, gridN);
    } else if (id === 'eyeshadow') {
      sc.metrics.L = fa.coverage(sc.face.layers.shadowL, 'lidL', sc.face);
      sc.metrics.R = fa.coverage(sc.face.layers.shadowR, 'lidR', sc.face);
    } else if (id === 'blush') {
      sc.metrics.L = fa.coverage(sc.face.layers.blushL, 'blushL', sc.face);
      sc.metrics.R = fa.coverage(sc.face.layers.blushR, 'blushR', sc.face);
    } else if (id === 'lips') {
      sc.metrics.lip = fa.coverage(sc.face.layers.lip, 'lip', sc.face);
    }
  }

  // ---------- input ----------
  function onDown(x, y) {
    if (sc.menuOpen) return;
    const f = faceXY();
    const id = stepId();
    if (sc.state === 'work' && f.over) {
      if (id === 'prep') { prepClick(f); return; }
      if (id === 'mascara') { sc.painting = true; sc.lastLashY = f.y; sc.lashDir = 0; return; }
      if (id === 'cleanse') {
        sc.painting = true;
        wipeAt(f);
        return;
      }
      if (id === 'brows' || id === 'eyeliner' || (id === 'lips' && sc.lipSub === 0)) {
        // trace start - points persist on face.strokes for scoring/restore
        const key = traceKey(f, id);
        if (!sc.face.strokes[key]) sc.face.strokes[key] = [];
        sc.face.strokes[key].push([f.x, f.y]);
        sc.stroke = { key, pts: sc.face.strokes[key], id };
        PP.faceArt.pushUndo(sc.face, layerForStep(id, f.x));
        paintAt(f, id, true);
        return;
      }
      if (['foundation', 'concealer', 'eyeshadow', 'blush', 'contour', 'highlight', 'lips'].includes(id)) {
        const L = layerForStep(id, f.x);
        PP.faceArt.pushUndo(sc.face, L);
        sc.painting = true;
        paintAt(f, id, false);
        return;
      }
    }
    // lips fill: color sub-step paint
    if (sc.state === 'work' && id === 'lips' && sc.lipSub >= 1 && f.over) {
      const L = 'lip';
      PP.faceArt.pushUndo(sc.face, L);
      sc.painting = true;
      paintAt(f, id, false);
    }
  }

  function traceKey(f, id) {
    if (id === 'brows') return 'brow' + sideOf(f.x);
    if (id === 'eyeliner') return 'liner' + sideOf(f.x);
    if (id === 'lips') return 'lip';
    return 'trace';
  }

  function onMove(x, y) {
    if (sc.state !== 'work' || sc.menuOpen) return;
    if (!PP.engine.mouse.down) return;
    const f = faceXY();
    const id = stepId();
    if (id === 'cleanse' && sc.painting && f.over) { wipeAt(f); return; }
    if ((id === 'brows' || id === 'eyeliner' || id === 'lips') && sc.stroke && f.over) {
      const last = sc.stroke.pts[sc.stroke.pts.length - 1];
      if (Math.hypot(f.x - last[0], f.y - last[1]) >= 1.2) {
        sc.stroke.pts.push([f.x, f.y]);
        paintAt(f, id, true);
      }
      return;
    }
    if (id === 'mascara' && sc.painting && f.over) {
      const g = PP.geo;
      const nearUp = g.distToPath(f.x, f.y, g.lashesUpperL) < 7 || g.distToPath(f.x, f.y, g.lashesUpperR) < 7;
      const dir = Math.sign(f.y - sc.lastLashY);
      if (nearUp && dir !== 0 && dir !== sc.lashDir) {
        sc.lashDir = dir;
        sc.lashCycle++;
        const side = f.x < 75 ? 'L' : 'R';
        const ls = sc.face.lashes[side];
        ls.up = Math.min(5, ls.up + 0.5);
        sfx('brush', 0.25);
        if (sc.lashCycle % 3 === 0) PP.faceArt.addParticles(sc.face, 'sparkle', f.x, f.y, 1, { life: 0.3 });
      }
      sc.lastLashY = f.y;
      return;
    }
    if (sc.painting && f.over && ['foundation', 'concealer', 'eyeshadow', 'blush', 'contour', 'highlight'].includes(id)) {
      paintAt(f, id, false);
    }
    if (sc.painting && f.over && id === 'lips' && sc.lipSub >= 1) {
      paintAt(f, id, false);
    }
  }

  function onUp() {
    if (sc.stroke) {
      // finalize trace scoring feedback
      const s = sc.stroke;
      sc.stroke = null;
      if (s.id === 'brows' || s.id === 'eyeliner') {
        const g = PP.geo;
        const acc = traceAcc(s);
        if (acc > 0.3) sfx('swish', 0.2);
      }
    }
    sc.painting = false;
  }

  function traceAcc(s) {
    const g = PP.geo;
    if (s.id === 'brows') {
      const guide = browGuidePts(s.key === 'browL' ? 'L' : 'R');
      return g.pathAccuracy(s.pts, guide, 3.6);
    }
    if (s.id === 'eyeliner') {
      const guide = s.key === 'linerL' ? g.linerL : g.linerR;
      const n = sc.wingOn ? guide.length : 22;
      return g.pathAccuracy(s.pts, guide.slice(0, n), 3.4);
    }
    if (s.id === 'lips') {
      return g.pathAccuracy(s.pts, g.lipOutline, 3.6);
    }
    return 0;
  }

  function wipeAt(f) {
    PP.faceArt.dab(sc.face.layers.dirt, f.x, f.y, { mode: 'erase', size: sc.brush.size + 6, pressure: 0.95 });
    sfx('swish', 0.22);
    if (Math.random() < 0.25) PP.faceArt.addParticles(sc.face, 'puff', f.x, f.y, 1, { spd: 0.4, life: 0.3, color: '#a58a6b' });
  }

  function paintAt(f, id, thin) {
    const L = layerForStep(id, f.x);
    if (!L) return;
    const col = activeColor();
    const b = sc.brush;
    PP.faceArt.dab(sc.face.layers[L], f.x, f.y, {
      size: thin ? Math.max(2, b.size - 3) : b.size,
      pressure: b.mode === 'blend' ? Math.min(1, b.pressure + 0.2) : b.pressure,
      alpha: b.alpha,
      color: D().hex2rgb(col),
      mode: b.mode,
    });
    if (!thin) sfx('brush', 0.16);
  }

  function prepClick(f) {
    const g = PP.geo;
    const cats = ['toner', 'serum', 'moisturizer', 'primer'];
    const cat = cats[sc.prepSub];
    if (!cat) return;
    const p = selProduct(cat);
    if (!p) { toastMsg(PP.t('Select a ') + cat + PP.t(' product!')); PP.audio.play('error'); return; }
    if ((PP.G.inv[p.id] || 0) < 1) { toastMsg(PP.t('Out of stock: ') + PP.products.vi(p)); PP.audio.play('error'); return; }
    for (const z of g.prepZones) {
      if (g.inEllipse(f.x, f.y, z.sh) && !sc.prepZones[z.id]) {
        // apply product effect
        const L = sc.face.layers.prep;
        const col = D().hex2rgb(p.color);
        if (cat === 'serum') {
          for (let i = 0; i < 3; i++) PP.faceArt.stamp(L, z.sh.cx + (i - 1) * 5, z.sh.cy + (i % 2) * 3 - 1, 1.6, col, 0.5);
        } else {
          PP.faceArt.dab(L, z.sh.cx, z.sh.cy, { size: z.sh.rx * 1.6, pressure: cat === 'toner' ? 0.10 : 0.16, alpha: 0.5, color: col, mode: 'paint' });
        }
        sc.prepZones[z.id] = 1;
        PP.audio.play('pop');
        PP.faceArt.addParticles(sc.face, 'sparkle', f.x, f.y, 3, { life: 0.4 });
        break;
      }
    }
    // all zones done for this product -> advance to the next one
    if (Object.keys(sc.prepZones).length >= g.prepZones.length) {
      if (sc.prepSub < 3) {
        sc.prepSub++;
        sc.prepZones = {};
        toastMsg(cats[sc.prepSub].toUpperCase() + ' - apply to all zones');
        PP.audio.play('confirm');
      }
    }
  }

  // ---------- done-step criteria per mechanic ----------
  function stepReady() {
    const id = stepId();
    const fa = PP.faceArt;
    const R = sc.session.results;
    switch (id) {
      case 'cleanse': {
        const dirt = fa.coverage(sc.face.layers.dirt, 'head', sc.face).avg;
        return dirt < 0.045 ? { ok: true, tech: 100 } : { ok: false, need: `${PP.t('Dirt left: ')}${Math.round(dirt * 100)}%${PP.t(' - keep wiping (<4%)')}` };
      }
      case 'prep': {
        const n = Object.keys(sc.prepZones).length;
        const cats = ['toner', 'serum', 'moisturizer', 'primer'];
        if (n >= 4) {
          if (sc.prepSub < 3) return { ok: false, need: PP.t('Apply this product to all 4 zones, then next product.') };
          const tech = 90 + (PP.state.hasUpgrade(PP.G, 'steamer') ? 10 : 0);
          return { ok: true, tech };
        }
        return { ok: false, need: `${PP.t('Zones applied: ')}${n}/4 (${PP.t(cats[sc.prepSub])})` };
      }
      case 'foundation': {
        const p = selProduct('foundation');
        if (!p) return { ok: false, need: PP.t('Select a foundation product.') };
        const cov = fa.coverage(sc.face.layers.foundation, 'face', sc.face, 6);
        if (cov.avg < 0.55) return { ok: false, need: `${PP.t('Coverage ')}${Math.round(cov.avg * 100)}%${PP.t(' - paint more (need 55%).')}` };
        if (cov.missed > 5) return { ok: false, need: `${cov.missed}${PP.t(' missed patches - fill the gaps.')}` };
        const diff = Math.abs((sc.session.shade ? sc.session.shade.tone : 3) - sc.session.cust.tone);
        const shadeScore = Math.max(0, 100 - diff * 22);
        const tech = cov.avg * 40 + cov.uniformity * 35 + shadeScore * 0.25;
        return { ok: true, tech, data: { blend: cov.uniformity * 100, coverage: cov.avg } };
      }
      case 'concealer': {
        const cov = fa.coverage(sc.face.layers.concealer, 'concealer', sc.face, 3);
        if (cov.avg < 0.45) return { ok: false, need: `${PP.t('Concealer coverage ')}${Math.round(cov.avg * 100)}%${PP.t(' (need 45%).')}` };
        return { ok: true, tech: 70 + cov.avg * 30 };
      }
      case 'powder': {
        if (!selProduct('sponges')) return { ok: false, need: PP.t('Select the powder puff first.') };
        const g = PP.geo;
        let cakey = 0, done = 0;
        for (const z of g.powderZones) {
          const v = sc.powderZones[z.id] || 0;
          if (v >= 0.65) done++;
          if (v > 1.15) cakey++;
        }
        if (done < 4) return { ok: false, need: `${PP.t('Zones pressed: ')}${done}/4${PP.t(' (hold puff in each zone).')}` };
        const tech = 100 - cakey * 18;
        return { ok: true, tech, data: { cakey } };
      }
      case 'brows': {
        const g = PP.geo;
        const guides = { browL: browGuidePts('L'), browR: browGuidePts('R') };
        const accs = {};
        for (const k of ['browL', 'browR']) {
          const pts = sc.face.strokes[k] || [];
          accs[k] = g.pathAccuracy(pts, guides[k], 3.6);
        }
        const acc = (accs.browL + accs.browR) / 2;
        if (acc < 0.5) return { ok: false, need: `${PP.t('Trace accuracy ')}${Math.round(acc * 100)}%${PP.t(' - trace both brow guides (need 50%).')}` };
        const sym = 100 - Math.abs(accs.browL - accs.browR) * 100;
        return { ok: true, tech: acc * 85 + sym * 0.15, data: { symmetry: sym } };
      }
      case 'eyeshadow': {
        const L = sc.metrics.L || fa.coverage(sc.face.layers.shadowL, 'lidL', sc.face);
        const Rr = sc.metrics.R || fa.coverage(sc.face.layers.shadowR, 'lidR', sc.face);
        const style = PP.styles.byId[sc.session.styleId];
        const needColors = { light: 1, medium: 2, bold: 3, rich: 3 }[style.need.shadow] || 1;
        const colorsUsed = sc.session.extraShadowColors ? 1 + sc.session.extraShadowColors.length : 1;
        const avgCov = (L.avg + Rr.avg) / 2;
        if (avgCov < 0.35) return { ok: false, need: `${PP.t('Lid coverage ')}${Math.round(avgCov * 100)}%${PP.t(' (need 35%).')}` };
        if (colorsUsed < needColors) return { ok: false, need: `${PP.t('Style needs ')}${needColors}${PP.t(' shadow colors - pick another from the palette.')}` };
        const sym = PP.score.symmetryOf(L.avg, Rr.avg);
        const soft = blendSoftness(sc.face, ['shadowL', 'shadowR'], ['lidL', 'lidR']);
        const tech = avgCov * 100 * 0.5 + sym * 0.2 + soft * 0.3;
        return { ok: true, tech, data: { symmetry: sym, blend: soft, colorsUsed } };
      }
      case 'eyeliner': {
        const g = PP.geo;
        const accs = {};
        for (const k of ['linerL', 'linerR']) {
          const pts = (sc.face.strokes[k] = sc.face.strokes[k] || []);
          const guide = k === 'linerL' ? g.linerL : g.linerR;
          const n = sc.wingOn ? guide.length : 22;
          accs[k] = g.pathAccuracy(pts, guide.slice(0, n), 3.4);
        }
        let wingAcc = 1;
        if (sc.wingOn) {
          const ptsL = sc.face.strokes.linerL || [], ptsR = sc.face.strokes.linerR || [];
          wingAcc = Math.min(g.pathAccuracy(ptsL, g.wingL, 3.6), g.pathAccuracy(ptsR, g.wingR, 3.6));
        }
        const acc = (accs.linerL + accs.linerR) / 2;
        if (acc < 0.45) return { ok: false, need: `${PP.t('Liner accuracy ')}${Math.round(acc * 100)}%${PP.t(' - trace both lash lines (need 45%).')}` };
        if (sc.wingOn && wingAcc < 0.35) return { ok: false, need: PP.t('Wing not defined enough - trace the wing tips.') };
        const sym = PP.score.symmetryOf(accs.linerL, accs.linerR);
        return { ok: true, tech: acc * 80 + sym * 0.1 + (sc.wingOn ? wingAcc * 10 : 5), data: { symmetry: sym, wing: sc.wingOn && wingAcc >= 0.35 } };
      }
      case 'mascara': {
        const up = (sc.face.lashes.L.up + sc.face.lashes.R.up) / 2;
        const style = PP.styles.byId[sc.session.styleId];
        const need = style.need.lashes;
        const hasFalse = sc.face.lashes.falseL && sc.face.lashes.falseR;
        const lashLevel = hasFalse ? 2 : up >= 4 ? 2 : up >= 2.2 ? 1 : 0;
        if (need >= 2 && !hasFalse && up < 4) return { ok: false, need: PP.t('This style needs false lashes (attach) or fuller lashes.') };
        if (need >= 1 && up < 2.2 && !hasFalse) return { ok: false, need: PP.t('Wiggle the wand up-down over the lash line.') };
        const lo = (sc.face.lashes.L.lo + sc.face.lashes.R.lo) / 2;
        const tech = Math.min(100, up * 17 + lo * 6 + (hasFalse ? 15 : 0));
        return { ok: true, tech, data: { lashLevel, up } };
      }
      case 'blush': {
        const L = sc.metrics.L || PP.faceArt.coverage(sc.face.layers.blushL, 'blushL', sc.face);
        const R = sc.metrics.R || PP.faceArt.coverage(sc.face.layers.blushR, 'blushR', sc.face);
        const avgC = (L.avg + R.avg) / 2;
        if (avgC < 0.3) return { ok: false, need: `${PP.t('Blush coverage ')}${Math.round(avgC * 100)}%${PP.t(' (need 30%).')}` };
        const sym = PP.score.symmetryOf(L.avg, R.avg);
        return { ok: true, tech: avgC * 100 * 0.6 + sym * 0.4, data: { symmetry: sym } };
      }
      case 'contour': {
        const cov = PP.faceArt.coverage(sc.face.layers.contour, 'contour', sc.face, 3);
        if (cov.avg < 0.3) return { ok: false, need: `${PP.t('Contour coverage ')}${Math.round(cov.avg * 100)}%${PP.t(' (need 30%).')}` };
        const soft = blendSoftness(sc.face, ['contour'], ['contour']);
        return { ok: true, tech: cov.avg * 100 * 0.5 + soft * 0.5, data: { blend: soft } };
      }
      case 'highlight': {
        const cov = PP.faceArt.coverage(sc.face.layers.highlight, 'highlight', sc.face, 3);
        if (cov.avg < 0.18) return { ok: false, need: `${PP.t('Highlight coverage ')}${Math.round(cov.avg * 100)}%${PP.t(' (need 18%).')}` };
        let tech = 100;
        if (cov.avg > 0.85) tech = 60; // greasy
        else if (cov.avg > 0.7) tech = 85;
        return { ok: true, tech };
      }
      case 'lips': {
        const g = PP.geo;
        if (sc.lipSub === 0) {
          const pts = sc.face.strokes.lip || [];
          const acc = g.pathAccuracy(pts, g.lipOutline, 3.6);
          if (acc < 0.45) return { ok: false, need: `${PP.t('Lip liner accuracy ')}${Math.round(acc * 100)}%${PP.t(' - trace the outline (need 45%).')}` };
          return { ok: true, tech: 70 + acc * 30, data: { linerAcc: acc } };
        }
        if (sc.lipSub === 2) {
          const cov = PP.faceArt.coverage(sc.face.layers.lip, 'lip', sc.face, 3);
          return { ok: true, tech: 80, data: { fill: cov.avg, spill: lipSpill(), gloss: !!sc.session.glossDone, linerAcc: sc.lipAcc || 0 } };
        }
        const cov = PP.faceArt.coverage(sc.face.layers.lip, 'lip', sc.face, 3);
        if (!selProduct('lipcolor')) return { ok: false, need: PP.t('Select a lipstick or tint.') };
        if (cov.avg < 0.55) return { ok: false, need: `${PP.t('Lip fill ')}${Math.round(cov.avg * 100)}%${PP.t(' (need 55%).')}` };
        const spill = lipSpill();
        return { ok: true, tech: 80, data: { fill: cov.avg, spill, gloss: !!sc.session.glossDone, linerAcc: sc.lipAcc || 0 } };
      }
      case 'spray': {
        const g = PP.geo;
        let damp = 0, done = 0;
        for (const z of g.sprayZones) {
          const v = sc.sprayZones[z.id] || 0;
          if (v >= 0.9) done++;
          if (v > 1.9) damp++;
        }
        if (done < 3) return { ok: false, need: `${PP.t('Zones sprayed: ')}${done}/3.` };
        return { ok: true, tech: 100 - damp * 15, data: { damp } };
      }
      case 'inspect': {
        return { ok: true, tech: 80 };
      }
    }
    return { ok: true, tech: 70 };
  }

  function lipSpill() {
    const fa = PP.faceArt;
    const inside = sc.face.maskPix.lip;
    // outside check: lipOuter pixels not in lip
    const outer = sc.face.maskPix.lipOuter;
    const inSet = new Set();
    for (let i = 0; i < inside.length; i += 2) inSet.add(inside[i] + ',' + inside[i + 1]);
    const outsidePts = [];
    for (let i = 0; i < outer.length; i += 2) {
      if (!inSet.has(outer[i] + ',' + outer[i + 1])) outsidePts.push(outer[i], outer[i + 1]);
    }
    return fa.spillRatio(sc.face.layers.lip, inside, outsidePts);
  }

  function blendSoftness(s, layerNames, maskNames) {
    // fraction of painted pixels that are partially transparent (soft edges)
    let soft = 0, tot = 0;
    for (let li = 0; li < layerNames.length; li++) {
      const d = s.layers[layerNames[li]].img.data;
      const pts = s.maskPix[maskNames[li]];
      for (let i = 0; i < pts.length; i += 2) {
        const a = d[(pts[i + 1] * 150 + pts[i]) * 4 + 3];
        if (a > 12) { tot++; if (a < 215) soft++; }
      }
    }
    return tot ? Math.round((soft / tot) * 100) : 0;
  }

  function onDoneStep() {
    const id = stepId();
    const r = stepReady();
    if (!r.ok) { toastMsg(r.need); PP.audio.play('error'); return; }
    if (id === 'lips') {
      if (sc.lipSub === 0) {
        sc.lipAcc = r.data ? r.data.linerAcc : 0;
        sc.lipSub = 1;
        toastMsg('Liner set! Now fill with lipstick or tint.');
        PP.audio.play('confirm');
        return;
      }
      if (sc.lipSub === 1) {
        sc.lipSub = 2;
        toastMsg('Gloss is optional - press FINISH LIPS when ready.');
        PP.audio.play('confirm');
        return;
      }
      // finish lips
      const cov = PP.faceArt.coverage(sc.face.layers.lip, 'lip', sc.face, 3);
      const spill = lipSpill();
      const gloss = !!sc.session.glossDone;
      let tech = cov.avg * 100 * 0.4 + (1 - spill) * 100 * 0.25 + (sc.lipAcc || 0) * 20 + (gloss ? 15 : 5);
      if (spill > 0.25) tech -= 10;
      completeStep(tech, { fill: cov.avg, spill, gloss, linerAcc: sc.lipAcc || 0 });
      return;
    }
    completeStep(r.tech, r.data);
  }

  // ---------- payment ----------
  function doPhoto() {
    const S = PP.G;
    const style = PP.styles.byId[sc.session.styleId];
    // affinity scoring
    let bonus = 0;
    const fav = {
      vintage: { frame: 'POLAROID', light: 'WARM' },
      party: { frame: 'HEARTS', light: 'COOL' },
      luxury: { frame: 'GOLD', light: 'WARM' },
      romantic: { frame: 'HEARTS', light: 'WARM' },
      creative: { frame: 'NONE', light: 'COOL' },
      cute: { frame: 'HEARTS', light: 'NATURAL' },
    }[style.id] || {};
    if (sc.photo.frame === fav.frame) bonus += 6;
    if (sc.photo.light === fav.light) bonus += 5;
    if (sc.photo.angle === 'CLOSE' && style.need.shadow !== 'light') bonus += 3;
    if (sc.photo.angle === 'FULL') bonus += 2;
    sc.session.photoBonus = Math.min(15, bonus);
    // save gallery entry
    const after = PP.faceArt.snapshot(sc.face, { withMakeup: true });
    const products = Object.values(sc.session.consumed || {}).length
      ? Object.keys(sc.session.consumed).map(pid => PP.products.get(pid)?.name).filter(Boolean)
      : [];
    S.gallery.push({
      id: 'g' + Date.now(),
      day: S.day,
      cust: sc.session.cust.name,
      style: style.name,
      tier: sc.session.tierId,
      score: sc.result.total,
      before: sc.beforeURL,
      after,
      photo: sc.photo.frame === 'NONE' ? null : `${sc.photo.frame}/${sc.photo.light}/${sc.photo.angle}`,
      products: products.slice(0, 8),
      fav: false,
    });
    if (S.gallery.length > 24) {
      const idx = S.gallery.findIndex(g => !g.fav);
      if (idx >= 0) S.gallery.splice(idx, 1); else S.gallery.shift();
    }
    PP.audio.play('sparkle');
    toPayment();
  }

  function toPayment() {
    const S = PP.G;
    const cust = sc.session.cust;
    const patienceFrac = Math.max(0, Math.min(1, 1 - (sc.session.waitMin || 0) / Math.max(1, cust.patienceMin)));
    // fold photo bonus into experience
    if (sc.session.photoBonus) {
      sc.result.experience = Math.min(100, sc.result.experience + sc.session.photoBonus);
      sc.result.total = Math.min(100, Math.round(
        sc.result.fit * 0.30 + sc.result.technique * 0.30 + sc.result.harmony * 0.15 +
        sc.result.hygiene * 0.10 + sc.result.experience * 0.10 + sc.result.budget * 0.05));
      sc.result.grade = PP.score.grade(sc.result.total);
    }
    const finishR = PP.service.finish(S, sc.session, { patienceFrac, servedSameDayBonus: false });
    sc.payment = {
      price: sc.session.price,
      tip: finishR.score.tip,
      repGain: finishR.applied.repGain,
      xp: finishR.applied.xp,
      levelUps: finishR.applied.levelUps,
      review: finishR.applied.review,
      referral: finishR.applied.referral,
      cash: S.cash,
    };
    // clock passes while serving
    PP.state.advanceClock(S, { basic: 50, premium: 65, luxury: 80 }[sc.session.tierId] || 55);
    PP.prog.trackQuest(S, 'earn', sc.session.price + finishR.score.tip);
    if (finishR.score.total >= 85) PP.prog.trackQuest(S, 'excellent', 1);
    PP.audio.play('ding');
    PP.audio.play('coin');
    if (finishR.applied.levelUps.length) PP.audio.play('levelup');
    PP.save.save(S);
    sc.state = 'paid';
  }

  function backToShop() {
    PP.engine.setScene('shop');
  }

  // ---------- draw ----------
  function draw(ctx) {
    const d = D(); const P = PP.pal; const S = PP.G;
    // backdrop: dressing room wall
    d.gradRect(ctx, 0, 0, 480, 270, '#4a3a48', '#6b5560', 5);
    d.rect(ctx, 0, 236, 480, 34, '#3a2c38');
    // string lights
    for (let i = 0; i < 12; i++) {
      const lx = 10 + i * 42;
      const on = Math.sin(sc.t * 2 + i) > -0.3;
      d.px(ctx, lx, 6 + (i % 2), on ? P.goldL : P.goldD);
    }
    drawTopBar(ctx);
    const interactive = sc.state === 'work' || sc.state === 'inspect';
    drawStepRail(ctx);
    drawFaceArea(ctx);
    if (interactive) {
      drawSidePanel(ctx);
      drawBottomBar(ctx);
    }
    if (sc.state === 'inspect') drawInspect(ctx);
    if (sc.state === 'reveal') drawRevealOverlay(ctx);
    if (sc.state === 'score') drawScoreCard(ctx);
    if (sc.state === 'photo') drawPhoto(ctx);
    if (sc.state === 'paid') drawPaid(ctx);
    if (sc.menuOpen) drawMenu(ctx);
    // msg toast
    if (sc.msgT > 0) {
      const w = PP.font.measure(sc.msg, 1) + 12;
      d.rect(ctx, 240 - w / 2, 200, w, 12, d.rgba('#2e2029', 0.9));
      d.rectO(ctx, 240 - w / 2, 200, w, 12, P.roseD);
      PP.font.draw(ctx, sc.msg, 240, 203, P.cream, { align: 'c' });
    }
    // tool cursor
    const m = PP.engine.mouse;
    const f = faceXY();
    if (f.over && sc.state === 'work' && !sc.menuOpen) {
      const id = stepId();
      let kind = 'brush';
      if (id === 'cleanse') kind = 'cotton';
      else if (id === 'powder') kind = 'puff';
      else if (id === 'spray') kind = 'spray';
      else if (id === 'brows' || (id === 'lips' && sc.lipSub === 0)) kind = 'pencil';
      else if (id === 'eyeliner') kind = 'pencil';
      else if (id === 'mascara') kind = 'wand';
      else if (id === 'foundation' && sc.session.selected['sponges']) kind = 'sponge';
      else if (id === 'prep') kind = 'cotton';
      PP.props.brushCursor(ctx, m.x, m.y, kind, sc.t);
    }
  }

  function drawTopBar(ctx) {
    const d = D(); const P = PP.pal; const S = PP.G;
    d.rect(ctx, 0, 0, 480, 18, d.rgba('#2e2029', 0.85));
    d.rect(ctx, 0, 18, 480, 1, P.goldD);
    const c = sc.session.cust;
    PP.cat.drawHead(ctx, 12, 9, 0.55, { fur: c.fur, fur2: c.fur2, pattern: c.pattern, eye: c.eye, name: c.name, acc: null }, sc.t, 'neutral');
    PP.font.draw(ctx, c.name.toUpperCase(), 24, 3, P.goldL);
    const style = PP.styles.byId[sc.session.styleId];
    PP.font.draw(ctx, `${PP.t(style.name).toUpperCase()} - ${PP.t(PP.tier[sc.session.tierId].name)} - ${sc.session.price}c`, 24, 10, P.cream);
    const st = step();
    PP.font.draw(ctx, `${PP.t('STEP')} ${sc.stepIdx + 1}/15: ${st ? PP.t(st.name) : ''}`, 210, 6, P.tealL, { align: 'c' });
    // progress dots
    for (let i = 0; i < PP.steps.length; i++) {
      const done = sc.session.results[PP.steps[i].id] && sc.session.results[PP.steps[i].id].done;
      d.px(ctx, 150 + i * 8, 14, done ? '#7ba05b' : i === sc.stepIdx ? P.gold : d.rgba('#f6e7d3', 0.25));
    }
    PP.ui.button(ctx, 432, 3, 44, 12, PP.t('MENU'), { small: true }, () => { sc.menuOpen = true; });
  }

  function drawStepRail(ctx) {
    const d = D(); const P = PP.pal;
    const x = 2, y = 22, w = 90, rh = 14;
    d.rect(ctx, x, y, w, PP.steps.length * rh + 6, d.rgba('#2e2029', 0.55));
    d.rectO(ctx, x, y, w, PP.steps.length * rh + 6, d.rgba('#e8b85c', 0.35));
    PP.steps.forEach((st, i) => {
      const ry = y + 3 + i * rh;
      const R = sc.session.results[st.id];
      const done = R && R.done;
      const cur = i === sc.stepIdx;
      if (cur) d.rect(ctx, x + 2, ry, w - 4, rh - 1, d.rgba('#e8b85c', 0.3));
      const icon = done ? '+' : cur ? '>' : ' ';
      const col = done ? '#9fc97b' : cur ? P.goldL : d.rgba('#f6e7d3', 0.55);
      PP.font.draw(ctx, (icon + ' ' + PP.t(st.name)).slice(0, 15), x + 5, ry + 4, col);
      if (done && R.tech !== undefined) {
        const gr = PP.score.grade(R.tech);
        const gc = gr.cls === 2 ? '#9fe87b' : gr.cls === 1 ? P.goldL : gr.cls === 0 ? P.peach : '#e8735f';
        d.px(ctx, x + w - 6, ry + 6, gc);
      }
      if (done && (sc.state === 'work' || sc.state === 'inspect')) {
        PP.ui.addHot({ x, y: ry, w, h: rh - 1, cb: () => { jumpToStep(i); }, tip: 'Re-edit this step' });
      }
    });
  }

  function drawFaceArea(ctx) {
    const d = D(); const P = PP.pal;
    // mirror frame around face
    d.rect(ctx, FX - 10, FY - 8, FACE_W + 20, FACE_H + 16, PP.pal.goldD);
    d.rectO(ctx, FX - 10, FY - 8, FACE_W + 20, FACE_H + 16, P.ink);
    d.rect(ctx, FX - 7, FY - 5, FACE_W + 14, FACE_H + 10, '#5a4a58');
    d.rectO(ctx, FX - 7, FY - 5, FACE_W + 14, FACE_H + 10, d.rgba('#2b1d26', 0.6));
    // bulbs
    for (let i = 0; i < 6; i++) {
      const bx = FX - 4 + i * ((FACE_W + 8) / 5);
      const on = 0.7 + Math.sin(sc.t * 3 + i) * 0.3;
      d.ellipse(ctx, bx, FY - 11, 2, 2, d.rgba('#f7e3b0', on));
      d.ellipseO(ctx, bx, FY - 11, 2, 2, P.ink);
    }
    // the face!
    const guides = drawGuidesFor();
    PP.faceArt.draw(sc.face, ctx, FX, FY, sc.t, {
      guides,
      expression: sc.state === 'reveal' || sc.state === 'score' || sc.state === 'paid' ? sc.revealExpr : (sc.state === 'work' ? 'neutral' : undefined),
    });
    // zone hint ring for current mechanic target
    if (sc.state === 'work') drawZoneHints(ctx);
    // live meter under face
    if (sc.state === 'work' || sc.state === 'inspect') drawLiveMeter(ctx);
  }

  function drawZoneHints(ctx) {
    const d = D(); const g = PP.geo;
    const id = stepId();
    const pulse = 0.4 + Math.sin(sc.t * 4) * 0.25;
    const c = d.rgba('#6fa8a0', pulse);
    ctx.save();
    ctx.translate(FX, FY);
    if (id === 'prep') {
      const cats = ['toner', 'serum', 'moisturizer', 'primer'];
      for (const z of g.prepZones) {
        const doneZ = sc.prepZones[z.id];
        if (!doneZ && sc.prepSub < 4) {
          // only highlight zones relevant? highlight all four subtly
          d.ellipseO(ctx, z.sh.cx, z.sh.cy, z.sh.rx, z.sh.ry, c);
        }
      }
    } else if (id === 'powder') {
      for (const z of g.powderZones) {
        const v = sc.powderZones[z.id] || 0;
        d.ellipseO(ctx, z.sh.cx, z.sh.cy, z.sh.rx, z.sh.ry, v >= 0.65 ? d.rgba('#7ba05b', 0.5) : c);
        if (v > 0) {
          d.rect(ctx, z.sh.cx - 10, z.sh.cy + z.sh.ry + 1, 20, 3, 'rgba(43,29,38,0.5)');
          d.rect(ctx, z.sh.cx - 10, z.sh.cy + z.sh.ry + 1, Math.round(20 * Math.min(1, v / 1.15)), 3, v > 1.15 ? '#c9556b' : '#e8b85c');
        }
      }
    } else if (id === 'spray') {
      for (const z of g.sprayZones) {
        const v = sc.sprayZones[z.id] || 0;
        d.ellipseO(ctx, z.sh.cx, z.sh.cy, z.sh.rx, z.sh.ry, v >= 0.9 ? d.rgba('#7ba05b', 0.5) : c);
        PP.font.draw(ctx, v >= 0.9 ? 'OK' : '', z.sh.cx, z.sh.cy - 2, '#9fc97b', { align: 'c' });
      }
    } else if (id === 'brows' || id === 'eyeliner') {
      const guideCol = d.rgba('#6fa8a0', 0.75);
      if (id === 'brows') {
        d.dashedLine(ctx, browGuidePts('L'), guideCol);
        d.dashedLine(ctx, browGuidePts('R'), guideCol);
      } else {
        d.dashedLine(ctx, g.linerL, guideCol);
        d.dashedLine(ctx, g.linerR, guideCol);
        if (sc.wingOn) { d.dashedLine(ctx, g.wingL, d.rgba('#c9556b', 0.7)); d.dashedLine(ctx, g.wingR, d.rgba('#c9556b', 0.7)); }
      }
    } else if (id === 'lips' && sc.lipSub === 0) {
      d.dashedLine(ctx, g.lipOutline, d.rgba('#6fa8a0', 0.7));
    } else if (id === 'mascara') {
      d.dashedLine(ctx, g.lashesUpperL, d.rgba('#6fa8a0', 0.5));
      d.dashedLine(ctx, g.lashesUpperR, d.rgba('#6fa8a0', 0.5));
    } else if (['foundation', 'concealer', 'contour', 'highlight', 'blush', 'eyeshadow'].includes(id)) {
      // target zone subtle outlines
      const zones = {
        foundation: [{ t: 'e', cx: 75, cy: 92, rx: 50, ry: 46 }],
        concealer: [
          { t: 'e', cx: g.concUnderL.cx, cy: g.concUnderL.cy, rx: g.concUnderL.rx, ry: g.concUnderL.ry },
          { t: 'e', cx: g.concUnderR.cx, cy: g.concUnderR.cy, rx: g.concUnderR.rx, ry: g.concUnderR.ry },
          { t: 'e', cx: g.concNose.cx, cy: g.concNose.cy, rx: g.concNose.rx, ry: g.concNose.ry },
          { t: 'e', cx: g.concChin.cx, cy: g.concChin.cy, rx: g.concChin.rx, ry: g.concChin.ry },
        ],
        contour: [{ t: 'e', cx: g.contourL.cx, cy: g.contourL.cy, rx: g.contourL.rx, ry: g.contourL.ry }, { t: 'e', cx: g.contourR.cx, cy: g.contourR.cy, rx: g.contourR.rx, ry: g.contourR.ry }, { t: 'e', cx: g.contourF.cx, cy: g.contourF.cy, rx: g.contourF.rx, ry: g.contourF.ry }],
        highlight: [{ t: 'r', x: g.hlNose.x, y: g.hlNose.y, w: g.hlNose.w, h: g.hlNose.h }, { t: 'c', cx: g.hlCheekL.cx, cy: g.hlCheekL.cy, r: g.hlCheekL.r }, { t: 'c', cx: g.hlCheekR.cx, cy: g.hlCheekR.cy, r: g.hlCheekR.r }],
        blush: [{ t: 'c', cx: g.blushL.cx, cy: g.blushL.cy, r: g.blushL.r }, { t: 'c', cx: g.blushR.cx, cy: g.blushR.cy, r: g.blushR.r }],
        eyeshadow: [{ t: 'e', cx: g.lidL.cx, cy: g.lidL.cy, rx: g.lidL.rx, ry: g.lidL.ry }, { t: 'e', cx: g.lidR.cx, cy: g.lidR.cy, rx: g.lidR.rx, ry: g.lidR.ry }],
      }[id] || [];
      for (const z of zones) {
        if (z.t === 'e') d.ellipseO(ctx, z.cx, z.cy, z.rx, z.ry, c);
        else if (z.t === 'c') d.ellipseO(ctx, z.cx, z.cy, z.r, z.r, c);
        else if (z.t === 'r') d.rectO(ctx, z.x, z.y, z.w, z.h, c);
      }
    }
    ctx.restore();
  }

  function drawGuidesFor() {
    return null; // guides drawn separately in drawZoneHints
  }

  function drawLiveMeter(ctx) {
    const d = D(); const P = PP.pal;
    const id = stepId();
    let text = '';
    const m = sc.metrics;
    if (id === 'cleanse') text = `${PP.t('DIRT LEFT: ')}${Math.round((m.dirt || 0) * 100)}%`;
    else if (id === 'foundation') text = `${PP.t('COVERAGE ')}${Math.round((m.avg || 0) * 100)}%${PP.t('  UNIFORM ')}${Math.round((m.uniformity || 0) * 100)}%${PP.t('  MISSED ')}${m.missed || 0}`;
    else if (id === 'concealer') text = `${PP.t('COVERAGE ')}${Math.round((m.avg || 0) * 100)}%`;
    else if (id === 'eyeshadow') text = `L ${Math.round(((m.L || {}).avg || 0) * 100)}%  R ${Math.round(((m.R || {}).avg || 0) * 100)}%`;
    else if (id === 'blush') text = `L ${Math.round(((m.L || {}).avg || 0) * 100)}%  R ${Math.round(((m.R || {}).avg || 0) * 100)}%`;
    else if (id === 'contour') text = `${PP.t('COVERAGE ')}${Math.round((m.avg || 0) * 100)}%`;
    else if (id === 'highlight') text = `${PP.t('SHINE ')}${Math.round((m.avg || 0) * 100)}%${PP.t(' (keep under 85%)')}`;
    else if (id === 'lips') text = `${PP.t('LIP FILL ')}${Math.round(((m.lip || {}).avg || 0) * 100)}%`;
    else if (id === 'brows') {
      const g = PP.geo;
      const aL = g.pathAccuracy(sc.face.strokes.browL || [], browGuidePts('L'), 3.6);
      const aR = g.pathAccuracy(sc.face.strokes.browR || [], browGuidePts('R'), 3.6);
      text = `L ${Math.round(aL * 100)}%  R ${Math.round(aR * 100)}%`;
    } else if (id === 'eyeliner') {
      const g = PP.geo;
      const n = sc.wingOn ? undefined : 22;
      const aL = g.pathAccuracy(sc.face.strokes.linerL || [], n ? g.linerL.slice(0, n) : g.linerL, 3.4);
      const aR = g.pathAccuracy(sc.face.strokes.linerR || [], n ? g.linerR.slice(0, n) : g.linerR, 3.4);
      text = `L ${Math.round(aL * 100)}%  R ${Math.round(aR * 100)}%`;
    } else if (id === 'mascara') {
      text = `${PP.t('LASH FULLNESS ')}${Math.round((sc.face.lashes.L.up + sc.face.lashes.R.up))}/10`;
    }
    if (text) {
      const w = PP.font.measure(text, 1) + 10;
      d.rect(ctx, FX + FACE_W / 2 - w / 2, FY + FACE_H + 12, w, 11, d.rgba('#2e2029', 0.8));
      PP.font.draw(ctx, text, FX + FACE_W / 2, FY + FACE_H + 15, P.tealL, { align: 'c' });
    }
    // stroke trail render (trace steps keep points in face.strokes on up)
  }

  function drawSidePanel(ctx) {
    const d = D(); const P = PP.pal;
    const x = 276, y = 22, w = 202, h = 212;
    d.rect(ctx, x, y, w, h, d.rgba('#2e2029', 0.6));
    d.rectO(ctx, x, y, w, h, d.rgba('#e8b85c', 0.4));
    const id = stepId();
    const st = step();
    if (!st) return;
    let cy = y + 4;
    PP.font.draw(ctx, PP.t(st.name), x + w / 2, cy, P.goldL, { align: 'c' }); cy += 9;
    // tip
    const tipLines = PP.font.wrap(ctx, PP.t(st.tip), w - 12, 1);
    for (const ln of tipLines.slice(0, 3)) { PP.font.draw(ctx, ln, x + 6, cy, d.rgba('#f6e7d3', 0.75)); cy += 7; }
    cy += 2;

    // client wants reminder
    const style = PP.styles.byId[sc.session.styleId];
    PP.font.draw(ctx, PP.t('CLIENT WANTS:'), x + 6, cy, P.tealL); cy += 8;
    // style palette swatches
    let sx = x + 6;
    PP.font.draw(ctx, PP.t('EYES'), sx, cy, P.creamD); sx += 22;
    for (const c of style.shadow.slice(0, 4)) { d.rect(ctx, sx, cy - 1, 7, 7, c); d.rectO(ctx, sx, cy - 1, 7, 7, P.ink); sx += 9; }
    sx = x + 6;
    PP.font.draw(ctx, PP.t('CHEEK'), sx, cy + 9, P.creamD); sx += 26;
    for (const c of style.blush.slice(0, 3)) { d.rect(ctx, sx, cy + 8, 7, 7, c); d.rectO(ctx, sx, cy + 8, 7, 7, P.ink); sx += 9; }
    sx = x + 110;
    PP.font.draw(ctx, PP.t('LIPS'), sx, cy + 9, P.creamD); sx += 22;
    for (const c of style.lip.slice(0, 3)) { d.rect(ctx, sx, cy + 8, 7, 7, c); d.rectO(ctx, sx, cy + 8, 7, 7, P.ink); sx += 9; }
    cy += 20;

    // products / controls per step
    drawStepControls(ctx, id, x + 6, cy, w - 12);
  }

  function prodList(cats) {
    const S = PP.G;
    const all = [];
    for (const c of cats) {
      if (c === 'lipcolor') {
        for (const p of PP.products.byCat('lipstick')) all.push(p);
        for (const p of PP.products.byCat('tint')) all.push(p);
      } else {
        for (const p of PP.products.byCat(c)) all.push(p);
      }
    }
    all.sort((a, b) => ((S.inv[b.id] || 0) > 0 ? 1 : 0) - ((S.inv[a.id] || 0) > 0 ? 1 : 0));
    return all;
  }

  function drawStepControls(ctx, id, x, y, w) {
    const d = D(); const P = PP.pal; const S = PP.G;
    const st = step();
    // product grids
    const cats = st.cats.slice();
    if (id === 'lips') { cats.length = 0; cats.push('lip liner', 'lipcolor', 'gloss'); }
    if (id === 'mascara') cats.push('lashes');
    if (id === 'prep') { /* toner..primer handled below */ }
    if (id === 'foundation') cats.push('brushes', 'sponges');
    if (id === 'powder') cats.push('sponges');
    if (id === 'cleanse') cats.push('cleaning');

    if (id === 'prep') {
      const subCats = ['toner', 'serum', 'moisturizer', 'primer'];
      subCats.forEach((c, i) => {
        const active = i === sc.prepSub;
        const doneSub = i < sc.prepSub;
        const p = selProduct(c);
        PP.font.draw(ctx, (doneSub ? '+' : active ? '>' : ' ') + PP.t(c).toUpperCase() + (p ? ': ' + PP.products.vi(p).slice(0, 14) : ': -'), x, y + i * 10, doneSub ? '#9fc97b' : active ? P.goldL : P.creamD);
        if (active) {
          // show picker for this cat
          const items = prodList([c]).filter(pp2 => (S.inv[pp2.id] || 0) > 0).slice(0, 3);
          items.forEach((pp2, j) => {
            const by = y + 42 + j * 16;
            d.rect(ctx, x, by, 180, 14, P.panelBg); d.rectO(ctx, x, by, 180, 14, P.ink);
            PP.props.productIcon(ctx, x + 1, by - 1, pp2, 0.9);
            PP.font.draw(ctx, PP.products.vi(pp2).slice(0, 24), x + 13, by + 4, P.ink);
            PP.ui.addHot({ x, y: by, w: 180, h: 14, cb: () => { S.service.selected[c] = pp2.id; PP.audio.play('pop'); } });
          });
        }
      });
      return;
    }

    let py = y;
    for (const c of cats) {
      if (c === 'brushes' || c === 'sponges' || c === 'cleaning' || c === 'lashes' || c === 'gloss') {
        // tool/optional row: compact selector
        const items = prodList([c]).filter(pp2 => (S.inv[pp2.id] || 0) > 0);
        if (!items.length) continue;
        // cycled selector row: full localized name, no truncated buttons
        let idx = (sc.toolCycle && sc.toolCycle[c]) || 0;
        const si = items.findIndex(pp2 => pp2.id === S.service.selected[c]);
        if (si >= 0) idx = si;
        idx = ((idx % items.length) + items.length) % items.length;
        const pick = (n) => {
          idx = ((n % items.length) + items.length) % items.length;
          sc.toolCycle = sc.toolCycle || {};
          sc.toolCycle[c] = idx;
          const pp2 = items[idx];
          if (c === 'gloss') { S.service.selected[c] = pp2.id; applyGloss(); }
          else if (c === 'lashes') { attachLashes(pp2); }
          else {
            S.service.selected[c] = pp2.id;
            // tool exclusivity for foundation (brush XOR sponge)
            if (id === 'foundation') {
              if (c === 'brushes') delete S.service.selected['sponges'];
              if (c === 'sponges') delete S.service.selected['brushes'];
              if (pp2.shade) S.service.shade = pp2.shade;
            }
            PP.audio.play('pop');
          }
        };
        const cur = items[idx];
        PP.font.draw(ctx, PP.t(c.toUpperCase() + ':'), x, py, P.creamD);
        PP.font.draw(ctx, PP.products.vi(cur).slice(0, 20), x + 46, py, P.goldL);
        PP.ui.addHot({ x: x + 46, y: py - 2, w: 118, h: 12, tip: PP.products.vi(cur) + ' - ' + (cur.desc || '') });
        PP.ui.button(ctx, x + 166, py - 2, 11, 11, '<', { small: true }, () => pick(idx - 1));
        PP.ui.button(ctx, x + 179, py - 2, 11, 11, '>', { small: true }, () => pick(idx + 1));
        py += 13;
        continue;
      }
      // main product category: paged list
      const items = prodList([c]);
      if (!items.length) continue;
      PP.font.draw(ctx, st.cats[0] === c ? PP.t('PRODUCT:') : PP.t(c.toUpperCase() + ':'), x, py, P.creamD);
      py += 9;
      const perPage = 3;
      const pages = Math.ceil(items.length / perPage);
      sc.prodPage = Math.min(sc.prodPage, pages - 1);
      const shown = items.slice(sc.prodPage * perPage, sc.prodPage * perPage + perPage);
      shown.forEach((p, i) => {
        const ry = py + i * 16;
        const owned = (S.inv[p.id] || 0) > 0;
        const selFinal = S.service.selected[c] === p.id;
        d.rect(ctx, x, ry, w, 15, selFinal ? d.shade(P.panelBg2, -0.08) : P.panelBg);
        d.rectO(ctx, x, ry, w, 15, selFinal ? P.goldD : d.rgba('#2b1d26', 0.4));
        ctx.globalAlpha = owned ? 1 : 0.4;
        PP.props.productIcon(ctx, x + 2, ry - 1, p, 0.9);
        ctx.globalAlpha = 1;
        PP.font.draw(ctx, PP.products.vi(p).slice(0, 20), x + 14, ry + 2, owned ? P.ink : d.shade(P.ink, 0.5));
        PP.font.draw(ctx, owned ? 'x' + S.inv[p.id] : PP.t('NONE'), x + w - 30, ry + 2, owned ? P.cocoaD : '#c9556b');
        if (p.shade) { d.rect(ctx, x + w - 16, ry + 4, 8, 7, p.color); d.rectO(ctx, x + w - 16, ry + 4, 8, 7, P.ink); }
        if (owned) {
          PP.ui.addHot({ x, y: ry, w, h: 15, cb: () => {
            S.service.selected[c] = p.id;
            if (p.shade) S.service.shade = p.shade;
            if (p.colors) { S.service.selected[c] = p.id; sc.selColor = p.colors[0]; if (sc.session.extraShadowColors) sc.session.extraShadowColors = sc.session.extraShadowColors.filter(cc => cc !== p.colors[0]); }
            PP.audio.play('pop');
          }, tip: p.desc });
        }
      });
      if (pages > 1) {
        py += perPage * 16;
        PP.ui.button(ctx, x + w - 40, py, 16, 10, '<', { small: true }, () => { sc.prodPage = (sc.prodPage + pages - 1) % pages; });
        PP.font.draw(ctx, `${sc.prodPage + 1}/${pages}`, x + w - 20, py + 2, P.cream);
        PP.ui.button(ctx, x + w - 12, py, 12, 10, '>', { small: true }, () => { sc.prodPage = (sc.prodPage + 1) % pages; });
        py += 12;
      }
      // extra shadow color picker
      if (c === 'eyeshadow') {
        const p = selProduct('eyeshadow');
        if (p && p.colors && p.colors.length > 1) {
          py += 2;
          PP.font.draw(ctx, PP.t('COLOR:'), x, py, P.creamD); py += 9;
          p.colors.forEach((cc, i) => {
            const bx = x + i * 12;
            d.rect(ctx, bx, py, 10, 9, cc); d.rectO(ctx, bx, py, 10, 9, P.ink);
            if (sc.selColor === cc) d.rectO(ctx, bx - 1, py - 1, 12, 11, P.gold);
            PP.ui.addHot({ x: bx, y: py, w: 10, h: 9, cb: () => {
              const extra = sc.session.extraShadowColors || [];
              if (sc.selColor && sc.selColor !== cc && !extra.includes(cc)) {
                sc.session.extraShadowColors = extra.concat([sc.selColor]);
              }
              sc.selColor = cc; PP.audio.play('pop');
            } });
          });
          py += 12;
        }
      }
      py += 4;
    }
    // step-specific toggles (anchored after content so they never leave the panel)
    let ty = py + 2;
    if (id === 'eyeliner') {
      PP.ui.button(ctx, x, ty, 90, 13, PP.t('WING: ') + PP.t(sc.wingOn ? 'ON' : 'OFF'), { small: true, selected: sc.wingOn }, () => { sc.wingOn = !sc.wingOn; });
    }
    if (id === 'brows') {
      ['soft', 'arched', 'strong'].forEach((sh, i) => {
        PP.ui.button(ctx, x + i * 44, ty, 40, 13, PP.t(sh).toUpperCase(), { small: true, selected: sc.browShape === sh }, () => { sc.browShape = sh; });
      });
    }
    if (id === 'mascara') {
      const canFalse = PP.products.list.some(p => p.cat === 'lashes' && (S.inv[p.id] || 0) > 0);
      PP.ui.button(ctx, x, ty, 120, 13, PP.t('ATTACH FALSE LASHES'), { small: true, disabled: !canFalse || (sc.face.lashes.falseL && sc.face.lashes.falseR) }, () => attachLashes(null));
    }
    if (id === 'lips' && sc.lipSub >= 1 && !sc.session.glossDone) {
      PP.ui.button(ctx, x, ty, 110, 13, PP.t('APPLY GLOSS (OPT)'), { small: true }, () => applyGloss());
    }
    // shade hint for foundation (below whatever content was drawn)
    if (id === 'foundation') {
      const ct = sc.session.cust.tone;
      const shadeName = PP.products.SHADES[ct - 1].name;
      const hy = Math.min(Math.max(y + 120, py + 2), y + 196);
      PP.font.draw(ctx, `${PP.t('CLIENT TONE: ')}${ct} ${PP.t(shadeName).toUpperCase()}`, x, hy, P.goldL);
      PP.font.draw(ctx, PP.t('Match the SKU shade!'), x, hy + 9, P.creamD);
    }
  }

  function attachLashes(prod) {
    const S = PP.G;
    if (sc.face.lashes.falseL) return;
    const lp = prod || PP.products.list.find(p => p.cat === 'lashes' && (S.inv[p.id] || 0) > 0);
    if (!lp) { toastMsg(PP.t('No false lashes in stock.')); PP.audio.play('error'); return; }
    sc.face.lashes.falseL = true;
    sc.face.lashes.falseR = true;
    sc.session.lashPid = lp.id;
    PP.audio.play('confirm');
  }

  function applyGloss() {
    const S = PP.G;
    const p = selProduct('gloss') || PP.products.list.find(pp2 => pp2.cat === 'gloss' && (S.inv[pp2.id] || 0) > 0);
    if (!p) { toastMsg(PP.t('No gloss in stock (optional).')); return; }
    S.service.selected['gloss'] = p.id;
    sc.session.glossDone = true;
    // shine stamp + specular pixels
    PP.faceArt.dab(sc.face.layers.lip, 75, 113, { size: 14, pressure: 0.2, alpha: 0.5, color: [255, 250, 240], mode: 'paint' });
    const L = sc.face.layers.lip;
    D().px(L.ctx, 72, 112, '#ffffff');
    D().px(L.ctx, 78, 114, 'rgba(255,255,255,0.8)');
    PP.faceArt.flush(L);
    PP.audio.play('sparkle');
    PP.faceArt.addParticles(sc.face, 'sparkle', FX + 75, FY + 112, 4, { life: 0.5 });
  }

  function drawBottomBar(ctx) {
    const d = D(); const P = PP.pal;
    const y = 240;
    d.rect(ctx, 0, y - 2, 480, 32, d.rgba('#2e2029', 0.85));
    d.rect(ctx, 0, y - 2, 480, 1, P.goldD);
    // brush controls
    PP.font.draw(ctx, PP.t('SIZE'), 8, y + 2, P.creamD);
    PP.ui.slider(ctx, 8, y + 14, 60, sc.brush.size, 2, 16, { id: 'size', onInput: v => { sc.brush.size = Math.round(v); } });
    PP.font.draw(ctx, PP.t('PRESSURE'), 76, y + 2, P.creamD);
    PP.ui.slider(ctx, 76, y + 14, 60, sc.brush.pressure, 0.1, 1, { id: 'press', onInput: v => { sc.brush.pressure = v; } });
    PP.font.draw(ctx, PP.t('FLOW'), 144, y + 2, P.creamD);
    PP.ui.slider(ctx, 144, y + 14, 50, sc.brush.alpha, 0.2, 1, { id: 'alpha', onInput: v => { sc.brush.alpha = v; } });
    // mode buttons
    ['paint', 'blend', 'erase'].forEach((mo, i) => {
      PP.ui.button(ctx, 202 + i * 34, y + 2, 32, 11, PP.t(mo.toUpperCase()), { small: true, selected: sc.brush.mode === mo }, () => { sc.brush.mode = mo; });
    });
    PP.ui.button(ctx, 202, y + 15, 38, 11, PP.t('UNDO'), { small: true }, () => { PP.faceArt.popUndo(sc.face); });
    // color preview
    const col = activeColor();
    d.rect(ctx, 244, y + 16, 12, 12, col); d.rectO(ctx, 244, y + 16, 12, 12, P.ink);
    // hygiene chip
    PP.font.draw(ctx, PP.G.hygiene.toolsClean ? PP.t('TOOLS CLEAN') : PP.t('TOOLS DIRTY'), 260, y + 18, PP.G.hygiene.toolsClean ? '#9fc97b' : '#e8735f');
    // done button
    const r = sc.state === 'work' ? stepReady() : { ok: false };
    const ready = r.ok;
    if (stepId() === 'inspect') {
      PP.ui.button(ctx, 350, y + 4, 122, 18, PP.t('PRESENT TO MIRROR'), { style: 'primary' }, () => {
        // finishService() stashes gatherInspectData() itself
        finishService();
      });
    } else {
      let label = PP.t('DONE STEP');
      if (stepId() === 'lips') label = sc.lipSub === 0 ? PP.t('SET LINER') : sc.lipSub === 1 ? PP.t('FILL OK?') : PP.t('FINISH LIPS');
      PP.ui.button(ctx, 350, y + 4, 122, 18, label, { style: ready ? 'primary' : undefined, disabled: !ready, tip: ready ? PP.t('Complete this step') : r.need }, () => onDoneStep());
    }
    PP.font.draw(ctx, sc.state === 'work' && !ready && r.need ? PP.t(r.need).slice(0, 46) : '', 8, y + 26, d.rgba('#f6e7d3', 0.8));
  }

  // ---------- inspect state ----------
  function drawInspect(ctx) {
    const d = D(); const P = PP.pal;
    // overlay checklist on right side (face remains visible with before/after slider)
    d.rect(ctx, 276, 22, 202, 212, d.rgba('#2e2029', 0.75));
    d.rectO(ctx, 276, 22, 202, 212, P.goldD);
    PP.font.draw(ctx, PP.t('FINAL INSPECTION'), 377, 27, P.goldL, { align: 'c' });
    let ry = 40;
    PP.steps.forEach((st, i) => {
      if (st.id === 'inspect') return;
      const R = sc.session.results[st.id];
      const gr = R && R.done ? PP.score.grade(R.tech) : null;
      const txt = `${R && R.done ? '+' : '!'} ${PP.t(st.name)}`;
      PP.font.draw(ctx, txt, 282, ry, R && R.done ? P.cream : '#e8735f');
      if (gr) {
        const gc = gr.cls === 2 ? '#9fe87b' : gr.cls === 1 ? P.goldL : gr.cls === 0 ? P.peach : '#e8735f';
        PP.font.draw(ctx, PP.t(gr.label), 420, ry, gc);
      }
      if (R && R.done) PP.ui.addHot({ x: 282, y: ry - 3, w: 150, h: 10, cb: () => jumpToStep(i), tip: 'Fix this step' });
      ry += 11;
    });
    // before/after compare slider over face
    if (!sc.compareX) sc.compareX = 0.5;
    const m = PP.engine.mouse;
    if (m.down && m.x > FX - 10 && m.x < FX + FACE_W + 10 && m.y > FY && m.y < FY + FACE_H) {
      sc.compareX = Math.max(0.05, Math.min(0.95, (m.x - FX) / FACE_W));
    }
    // draw "before" image on left portion
    const beforeImg = getImgLocal(sc.beforeURL);
    if (beforeImg) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(FX, FY, FACE_W * sc.compareX, FACE_H);
      ctx.clip();
      ctx.drawImage(beforeImg, FX, FY);
      ctx.restore();
      d.line(ctx, FX + FACE_W * sc.compareX, FY, FX + FACE_W * sc.compareX, FY + FACE_H, P.gold);
      PP.font.draw(ctx, PP.t('BEFORE'), FX + 4, FY + 4, P.cream);
      PP.font.draw(ctx, PP.t('AFTER'), FX + FACE_W - 34, FY + 4, P.cream);
    }
    PP.font.draw(ctx, PP.t('Drag the gold line to compare. Click a step to fix it.'), 276, 226, d.rgba('#f6e7d3', 0.6));
  }

  const _imgCache = {};
  function getImgLocal(url) {
    if (!url) return null;
    if (!_imgCache[url]) { const im = new Image(); im.src = url; _imgCache[url] = im; }
    const im = _imgCache[url];
    return im.complete && im.naturalWidth ? im : null;
  }

  // ---------- reveal ----------
  function drawRevealOverlay(ctx) {
    const d = D(); const P = PP.pal;
    // dim edges + spotlight on face
    d.rect(ctx, 0, 18, 480, 222, d.rgba('#2e2029', 0.25));
    if (sc.revealT > 1.9) {
      const total = sc.result.total;
      const txt = total >= 85 ? PP.t('ABSOLUTELY STUNNING!') : total >= 65 ? PP.t('SO PRETTY!') : total >= 50 ? PP.t('Hmm... cute?') : 'Oh...';
      PP.font.draw(ctx, txt, 240, 216, total >= 65 ? P.goldL : P.roseL, { align: 'c', scale: 2, shadow: true });
    }
  }

  // ---------- score card ----------
  function drawScoreCard(ctx) {
    const d = D(); const P = PP.pal;
    d.rect(ctx, 60, 24, 360, 222, d.rgba('#2e2029', 0.92));
    d.rectO(ctx, 60, 24, 360, 222, P.goldD);
    d.rectO(ctx, 62, 26, 356, 218, d.rgba('#e8b85c', 0.3));
    PP.font.draw(ctx, PP.t('SERVICE RESULT'), 240, 32, P.goldL, { align: 'c', scale: 2, shadow: true });
    const r = sc.result;
    // per-step grades
    let ry = 52;
    PP.font.draw(ctx, PP.t('STEPS'), 72, ry, P.tealL);
    PP.steps.forEach((st, i) => {
      if (st.id === 'inspect') return;
      const col = i % 2, row = Math.floor(i / 2);
      const R = sc.session.results[st.id];
      const gr = R && R.done ? PP.score.grade(R.tech) : null;
      const gc = !gr ? d.rgba('#f6e7d3', 0.4) : gr.cls === 2 ? '#9fe87b' : gr.cls === 1 ? P.goldL : gr.cls === 0 ? P.peach : '#e8735f';
      PP.font.draw(ctx, PP.t(st.name).slice(0, 12), 72 + col * 90, ry + 10 + row * 10, P.creamD);
      PP.font.draw(ctx, gr ? PP.t(gr.label) : '-', 148 + col * 90, ry + 10 + row * 10, gc);
    });
    // weighted breakdown
    let bx = 268;
    PP.font.draw(ctx, PP.t('SCORE'), bx, ry, P.tealL);
    const rows = [
      ['FIT', r.fit, 30], ['TECHNIQUE', r.technique, 30], ['HARMONY', r.harmony, 15],
      ['HYGIENE', r.hygiene, 10], ['EXPERIENCE', r.experience, 10], ['BUDGET', r.budget, 5],
    ];
    rows.forEach((row, i) => {
      const yy = ry + 10 + i * 12;
      PP.font.draw(ctx, PP.t(row[0]), bx, yy, P.creamD);
      PP.ui.bar(ctx, bx + 52, yy, 44, 6, row[1] / 100, row[1] >= 70 ? '#7ba05b' : row[1] >= 50 ? P.gold : '#c9556b');
      PP.font.draw(ctx, String(Math.round(row[1])), bx + 100, yy - 1, P.cream);
      PP.font.draw(ctx, '+' + (row[1] * row[2] / 100).toFixed(0), bx + 118, yy - 1, P.goldD);
    });
    // total
    const gr = PP.score.grade(r.total);
    PP.font.draw(ctx, `${PP.t('TOTAL')} ${r.total} - ${PP.t(gr.label)}`, bx, ry + 86, gr.cls === 2 ? '#9fe87b' : gr.cls === 1 ? P.goldL : gr.cls === 0 ? P.peach : '#e8735f', { scale: 1 });
    // review
    PP.font.draw(ctx, PP.t('CLIENT SAYS:'), 72, ry + 96, P.tealL);
    const reviewLines = PP.font.wrap(ctx, '"' + (sc.payment ? sc.payment.review : '...') + '"', 340, 1);
    reviewLines.slice(0, 3).forEach((ln, i) => PP.font.draw(ctx, ln, 72, ry + 106 + i * 8, P.cream));
    // buttons
    if (sc.state === 'score') {
      PP.ui.button(ctx, 120, 228, 110, 14, PP.t('BEAUTY PHOTO'), { style: 'primary' }, () => { sc.state = 'photo'; });
      PP.ui.button(ctx, 250, 228, 110, 14, PP.t('SKIP & PAY'), {}, () => { toPayment(); });
    }
  }

  // ---------- photo ----------
  function drawPhoto(ctx) {
    const d = D(); const P = PP.pal;
    d.rect(ctx, 60, 24, 360, 222, d.rgba('#2e2029', 0.92));
    d.rectO(ctx, 60, 24, 360, 222, P.goldD);
    PP.font.draw(ctx, PP.t('BEAUTY PHOTO'), 240, 32, P.goldL, { align: 'c', scale: 2 });
    // preview: face snapshot with frame/light
    const img = getImgLocal(sc.session.photoURL || (sc.session.photoURL = PP.faceArt.snapshot(sc.face)));
    const px2 = 90, py2 = 52, pw2 = 130, ph2 = 148;
    d.rect(ctx, px2 - 4, py2 - 4, pw2 + 8, ph2 + 8, sc.photo.frame === 'GOLD' ? P.goldD : sc.photo.frame === 'POLAROID' ? P.white : sc.photo.frame === 'HEARTS' ? P.roseL : P.cocoa);
    d.rectO(ctx, px2 - 4, py2 - 4, pw2 + 8, ph2 + 8, P.ink);
    if (img) {
      const crop = sc.photo.angle === 'CLOSE' ? [30, 40, 90, 100] : sc.photo.angle === 'DETAIL' ? [40, 60, 70, 80] : [0, 0, 150, 170];
      ctx.drawImage(img, crop[0], crop[1], crop[2], crop[3], px2, py2, pw2, ph2);
      if (sc.photo.light === 'WARM') { ctx.fillStyle = d.rgba('#e8b85c', 0.12); ctx.fillRect(px2, py2, pw2, ph2); }
      if (sc.photo.light === 'COOL') { ctx.fillStyle = d.rgba('#6fa8e8', 0.12); ctx.fillRect(px2, py2, pw2, ph2); }
    }
    if (sc.photo.frame === 'HEARTS') { d.heart(ctx, px2 + 10, py2 + 10, 3, P.rose); d.heart(ctx, px2 + pw2 - 12, py2 + ph2 - 12, 3, P.rose); }
    // options
    let oy = 56;
    const optRow = (label, key, opts) => {
      PP.font.draw(ctx, PP.t(label), 240, oy, P.creamD); oy += 10;
      opts.forEach((o, i) => {
        PP.ui.button(ctx, 240 + i * 52, oy, 48, 12, PP.t(o), { small: true, selected: sc.photo[key] === o }, () => { sc.photo[key] = o; PP.audio.play('pop'); });
      });
      oy += 16;
    };
    optRow('FRAME', 'frame', ['NONE', 'HEARTS', 'POLAROID', 'GOLD']);
    optRow('LIGHT', 'light', ['NATURAL', 'WARM', 'COOL']);
    optRow('ANGLE', 'angle', ['FULL', 'CLOSE', 'DETAIL']);
    PP.font.draw(ctx, PP.t('Match the style vibe for bonus rep!'), 240, oy + 4, d.rgba('#f6e7d3', 0.6), { align: 'c' });
    PP.ui.button(ctx, 180, 224, 120, 16, PP.t('CAPTURE'), { style: 'primary' }, () => { doPhoto(); });
  }

  // ---------- paid ----------
  function drawPaid(ctx) {
    const d = D(); const P = PP.pal;
    d.rect(ctx, 90, 40, 300, 190, d.rgba('#2e2029', 0.94));
    d.rectO(ctx, 90, 40, 300, 190, P.goldD);
    PP.font.draw(ctx, PP.t('PAYMENT RECEIVED'), 240, 50, P.goldL, { align: 'c', scale: 2 });
    const p = sc.payment;
    let ry = 82;
    const row = (l, v, c) => {
      PP.font.draw(ctx, PP.t(l), 110, ry, P.cream);
      PP.font.draw(ctx, v, 370, ry, c || P.goldL, { align: 'r' });
      ry += 13;
    };
    row('Service', p.price + 'c');
    if (p.tip) row('Tip!', '+' + p.tip + 'c', '#9fc97b');
    row('Cash total', p.cash + 'c');
    ry += 4;
    row('Reputation', (p.repGain >= 0 ? '+' : '') + p.repGain, p.repGain >= 0 ? '#9fc97b' : '#e8735f');
    row('Brand XP', '+' + p.xp + 'xp', P.tealL);
    if (p.levelUps.length) {
      PP.font.draw(ctx, PP.t('BRAND LEVEL UP! LV') + p.levelUps[p.levelUps.length - 1], 240, ry, P.goldL, { align: 'c' });
      ry += 14;
    }
    if (p.referral) { PP.font.draw(ctx, PP.t('A friend will visit today!'), 240, ry, '#9fc97b', { align: 'c' }); ry += 12; }
    const rv = PP.font.wrap(ctx, '"' + p.review + '"', 260, 1);
    rv.slice(0, 2).forEach(ln => { PP.font.draw(ctx, ln, 240, ry, P.creamD, { align: 'c' }); ry += 8; });
    PP.font.draw(ctx, PP.t('Look saved to gallery!'), 240, ry + 4, P.tealL, { align: 'c' });
    PP.ui.button(ctx, 180, 210, 120, 16, PP.t('BACK TO SHOP'), { style: 'primary' }, backToShop);
  }

  // ---------- menu ----------
  function drawMenu(ctx) {
    const d = D(); const P = PP.pal;
    PP.ui.dim(ctx, 0.5);
    d.rect(ctx, 150, 70, 180, 130, P.panelBg);
    d.rectO(ctx, 150, 70, 180, 130, P.ink);
    d.rect(ctx, 150, 70, 180, 14, P.cocoa);
    d.rectO(ctx, 150, 70, 180, 14, P.ink);
    PP.font.draw(ctx, PP.t('PAUSED'), 240, 74, P.goldL, { align: 'c' });
    PP.ui.button(ctx, 165, 92, 150, 15, PP.t('RESUME'), { style: 'primary' }, () => { sc.menuOpen = false; });
    PP.ui.button(ctx, 165, 112, 150, 15, PP.t('SAVE & EXIT'), {}, () => {
      snapshotService();
      PP.audio.play('confirm');
      PP.engine.setScene('shop');
    });
    PP.ui.button(ctx, 165, 132, 150, 15, PP.t('ABANDON SERVICE'), { style: 'danger' }, () => {
      PP.service.abandon(PP.G, sc.session);
      toastMsg('The client left disappointed.');
      PP.engine.setScene('shop');
    });
    // language quick-toggle
    const setLangM = (l) => {
      PP.i18n.setLang(l);
      PP.G.settings.lang = l;
      PP.audio.play('click');
      PP.save.save(PP.G);
    };
    PP.ui.button(ctx, 165, 152, 72, 12, 'TIẾNG ANH', { small: true, selected: PP.i18n.lang === 'en' }, () => setLangM('en'));
    PP.ui.button(ctx, 243, 152, 72, 12, 'TIẾNG VIỆT', { small: true, selected: PP.i18n.lang === 'vi' }, () => setLangM('vi'));
    PP.font.draw(ctx, PP.t('Client stays seated while paused.'), 240, 170, P.cocoa, { align: 'c' });
    PP.font.draw(ctx, PP.t('Autosaves each step.'), 240, 179, P.cocoa, { align: 'c' });
    PP.font.draw(ctx, `${PP.t('DAY')} ${PP.G.day} - ${PP.state.fmtClock(PP.G)} (${PP.t('PAUSED')})`, 240, 190, P.textTeal, { align: 'c' });
  }

  PP.SCENES.makeup = {
    enter, exit, update, draw, onDown, onMove, onUp,
    onKey(key) {
      if (key === 'Escape') {
        if (sc.menuOpen) sc.menuOpen = false;
        else if (sc.state === 'work' || sc.state === 'inspect') sc.menuOpen = true;
      }
    },
    // test hooks (used by test/boot.test.js; harmless in production)
    _test: {
      sc, stepId, stepReady, onDoneStep, completeStep, initStep, finishService,
      applyGloss, attachLashes, doPhoto: () => {},
      jumpToStep, snapshotService,
    },
  };
})();