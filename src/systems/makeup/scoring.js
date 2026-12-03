/* Weighted scoring (brief §13): fit 30 / technique 30 / harmony 15 / hygiene 10 / experience 10 / budget 5 */
(() => {
  const PP = (globalThis.PP ||= {});
  const D = () => PP.draw;

  function grade(v) {
    if (v >= 85) return { label: 'EXCELLENT', cls: 2 };
    if (v >= 70) return { label: 'GOOD', cls: 1 };
    if (v >= 50) return { label: 'FAIR', cls: 0 };
    return { label: 'POOR', cls: -1 };
  }

  // hue match of a chosen color against a style palette
  function colorMatch(colorHex, paletteHexes) {
    if (!colorHex || !paletteHexes || !paletteHexes.length) return 60;
    const hues = paletteHexes.map(h => D().hexHue(h)).filter(h => h >= 0);
    const ch = D().hexHue(colorHex);
    if (ch < 0 || !hues.length) return 70; // neutrals always okay-ish
    let best = 180;
    for (const h of hues) best = Math.min(best, D().hueDist(ch, h));
    if (best <= 30) return 100;
    if (best <= 60) return 80;
    if (best <= 95) return 55;
    return 30;
  }

  function symmetryOf(a, b) {
    if (a === undefined || b === undefined) return 70;
    const d = Math.abs(a - b);
    return Math.max(0, 100 - d * 2.2);
  }

  function overall(S, session, extra) {
    const R = session.results;
    const style = PP.styles.byId[session.styleId];
    const cust = session.cust;
    const stepsDone = PP.steps.filter(s => s.id !== 'inspect');

    // ---- technique: average of per-step technique scores ----
    let techSum = 0, techN = 0;
    for (const st of stepsDone) {
      const r = R[st.id];
      if (r && r.tech !== undefined) { techSum += r.tech; techN++; }
    }
    let technique = techN ? techSum / techN : 0;
    technique = Math.min(100, technique * PP.state.techMul(S));

    // ---- fit: style palette match + required elements + shade match ----
    const cols = session.colors || {};
    let paletteScores = [];
    if (cols.lip) paletteScores.push(colorMatch(cols.lip, style.lip));
    if (cols.blush) paletteScores.push(colorMatch(cols.blush, style.blush));
    if (cols.shadow && cols.shadow.length) {
      for (const c of cols.shadow.slice(0, 3)) paletteScores.push(colorMatch(c, style.shadow));
    }
    let colorScore = paletteScores.length ? paletteScores.reduce((a, b) => a + b, 0) / paletteScores.length : 50;
    // required elements
    let needScore = 100, needMiss = 0;
    const nd = style.need;
    const insp = R.inspect ? R.inspect.data : {};
    if (nd.liner && !(insp.linerDone)) { needScore -= 25; needMiss++; }
    if (nd.wing && !(insp.wingDone)) { needScore -= 20; needMiss++; }
    if (nd.lashes >= 2 && insp.lashLevel < 2) { needScore -= 15; needMiss++; }
    if (nd.lashes >= 1 && insp.lashLevel < 1 && !(insp.mascaraDone)) { needScore -= 10; needMiss++; }
    if (nd.gloss && !insp.glossDone) { needScore -= 10; needMiss++; }
    // shade match (foundation tone vs client tone)
    const fTone = session.shade ? session.shade.tone : null;
    let shadeScore = 70;
    if (fTone !== null) {
      const diff = Math.abs(fTone - cust.tone);
      shadeScore = Math.max(0, 100 - diff * 22);
    }
    const fit = Math.round(colorScore * 0.45 + needScore * 0.30 + shadeScore * 0.25);

    // ---- harmony: symmetry + blend quality ----
    const symData = insp.symmetry || { shadow: 70, blush: 70, liner: 70 };
    let harmSum = 0, harmN = 0;
    for (const k of ['shadow', 'blush', 'liner']) {
      if (symData[k] !== undefined) { harmSum += symData[k]; harmN++; }
    }
    const blendQ = insp.blendAvg !== undefined ? insp.blendAvg : 70;
    const harmony = Math.round((harmN ? harmSum / harmN : 70) * 0.6 + blendQ * 0.4);

    // ---- hygiene ----
    let hygiene = 0;
    if (session.hygiene) hygiene += 50;
    if (R.cleanse && R.cleanse.done) hygiene += 25;
    if (R.prep && R.prep.done) hygiene += 25;

    // ---- experience: patience left + service speed ----
    const patienceFrac = Math.max(0, Math.min(1, extra.patienceFrac));
    const experience = Math.round(patienceFrac * 100 * 0.7 + (extra.servedSameDayBonus ? 30 : 0));

    // ---- budget ----
    const cap = PP.cust.budgetCap(session.tierId);
    let budget = 100;
    if (session.price > cap) budget = Math.max(20, 100 - ((session.price - cap) / cap) * 100);
    // frugal personality weighs budget more (already via tier choice)

    const tol = cust.tol || 0; // picky clients: harsher
    let total = fit * 0.30 + technique * 0.30 + harmony * 0.15 + hygiene * 0.10 + experience * 0.10 + budget * 0.05;
    total = Math.round(total - tol * (total > 50 ? 1 : 0));
    total = Math.max(0, Math.min(100, total));

    // tip
    let tip = 0;
    if (total >= 95) tip = Math.round(session.price * 0.2 * cust.tipMul * PP.state.tipMul(S));
    else if (total >= 85) tip = Math.round(session.price * 0.15 * cust.tipMul * PP.state.tipMul(S));

    return {
      fit, technique: Math.round(technique), harmony, hygiene, experience, budget,
      total, grade: grade(total), tip,
      shadeScore, colorScore,
    };
  }

  PP.score = { grade, colorMatch, symmetryOf, overall };
})();