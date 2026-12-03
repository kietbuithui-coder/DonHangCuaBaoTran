/* Service session lifecycle: start -> steps (validated consumption) -> payment -> result */
(() => {
  const PP = (globalThis.PP ||= {});

  function start(S, arrival, styleId, tierId) {
    const price = PP.cust.priceFor(S, styleId, tierId);
    const session = {
      cust: arrival.cust,
      arrivalUid: arrival.uid,
      styleId, tierId,
      price,
      stepIdx: 0,
      results: {},        // stepId -> {done, tech, data}
      colors: {},         // lip/blush/shadow:[..]/liner chosen colors
      selected: {},       // cat -> productId
      shade: null,        // foundation shade {tone,name,hex}
      hygiene: S.hygiene.toolsClean,
      startedMin: S.clock,
      done: false,
      photo: null,
      waitMin: 0,
    };
    S.service = session;
    return session;
  }

  function selectedProduct(session, cat) {
    const pid = session.selected[cat];
    return pid ? PP.products.get(pid) : null;
  }

  // check a step can be completed: required products exist & selected
  function validateStep(S, session, stepId) {
    const st = PP.steps.byId[stepId];
    if (!st) return { ok: true };
    const missing = [];
    const inStock = (cat) => PP.products.list.some(p => p.cat === cat && (S.inv[p.id] || 0) > 0);
    // alternative groups: any one satisfies
    const groups = st.id === 'lips'
      ? [['lip liner'], ['lipstick', 'tint']]
      : st.cats.map(c => [c]);
    for (const grp of groups) {
      if (!grp.some(inStock)) {
        missing.push({ cat: grp[0], name: PP.products.CATS.find(c => c.id === grp[0])?.name || grp[0] });
      }
    }
    return { ok: missing.length === 0, missing };
  }

  // consume real inventory when a step is DONE (returns false if something is missing)
  function consumeStep(S, session, stepId) {
    const list = PP.steps.consumeList(stepId, session);
    // verify all first
    for (const c of list) {
      if ((S.inv[c.pid] || 0) < c.n) return { ok: false, missing: [PP.products.get(c.pid).name] };
    }
    for (const c of list) {
      PP.inv.consume(S, c.pid, c.n);
      session.consumed = session.consumed || {};
      session.consumed[c.pid] = (session.consumed[c.pid] || 0) + c.n;
    }
    return { ok: true };
  }

  function finish(S, session, extra) {
    const score = PP.score.overall(S, session, extra);
    PP.econ.serviceRevenue(S, session.price, score.tip);
    PP.prog.trackQuest(S, 'earn', 0); // earn quest tracked elsewhere via dayLog
    const applied = PP.cust.applyResult(S, session, {
      total: score.total, grade: score.grade.label,
      price: session.price, tip: score.tip,
      patienceFrac: extra.patienceFrac,
      steps: session.results,
    });
    // used tools get dirty — unless the shop auto-cleans (UV box / staff duty)
    const autoClean = PP.state.hasUpgrade(S, 'uv_box')
      || PP.state.staffHasTask(S, 'assistant', 'tools')
      || PP.state.staffHasTask(S, 'cleaner', 'hygiene');
    S.hygiene.toolsClean = autoClean;
    session.done = true;
    S.service = null;
    return { score, applied };
  }

  function abandon(S, session) {
    PP.cust.abandon(S, session);
    S.service = null;
  }

  PP.service = { start, validateStep, consumeStep, finish, abandon, selectedProduct };
})();