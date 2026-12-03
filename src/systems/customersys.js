/* Customer visits: scheduling, pricing, results, reviews, repeat/referral logic */
(() => {
  const PP = (globalThis.PP ||= {});

  function dayRng(S) { return PP.makeRng((S.rngSeed ^ (S.day * 2654435761)) >>> 0); }

  function scheduleDay(S) {
    const rng = dayRng(S);
    const ev = PP.events.forDay(S);
    const decor = PP.state.decorScore(S);
    let n = 2 + Math.floor(S.rep / 18) + Math.floor(decor / 120);
    n += ev.arrivals || 0;
    n = Math.max(2, Math.min(PP.state.maxArrivals(S) + 3, n));
    const start = PP.dayStartMin + 30;
    const end = PP.dayEndMin - 90;
    const arrivals = [];
    const exclude = [];
    for (let i = 0; i < n; i++) {
      const t = Math.round(start + (end - start) * (i / Math.max(1, n - 1)) + rng.range(-12, 12));
      // regulars who visited recently may come back with a repeat request
      let cust = null;
      const regulars = Object.keys(S.custRec).filter(pid => {
        const r = S.custRec[pid];
        return r.visits > 0 && (S.day - r.lastDay) <= 3 && rng.chance(0.5);
      });
      if (regulars.length && rng.chance(0.35)) {
        const pid = rng.pick(regulars);
        const base = PP.customers.BASE.find(b => b.id === pid);
        if (base) {
          cust = PP.customers.make(rng, { profileId: pid, exclude });
          cust.requestRepeat = true;
          cust.styleId = S.custRec[pid].lastStyle || cust.styleId;
        }
      }
      if (!cust) cust = PP.customers.make(rng, { level: S.level, exclude });
      exclude.push(cust.profileId);
      // VIP gate
      if (cust.vip && S.level < 4) {
        cust.vip = false;
        cust.personality = 'sweet'; cust.personalityName = 'Sweet';
      }
      // daily-event tweaks: bigger budgets, style bias
      if (ev.budget) cust.budget = Math.max(1, Math.min(5, cust.budget + ev.budget));
      if (ev.styleBias) {
        const bs = PP.styles.byId[ev.styleBias];
        if (bs && bs.lvl <= S.level) { cust.styleId = bs.id; cust.stylePref = bs.id; }
      }
      cust.patienceMin = Math.round(cust.patienceMin * PP.state.patienceMul(S));
      arrivals.push({ time: Math.max(PP.dayStartMin + 20, t), cust, state: 'scheduled', served: false });
    }
    // CAT SHOW: guarantee a VIP visit when the shop is eligible
    if (ev.vip && S.level >= 4 && !arrivals.some(a => a.cust.vip)) {
      const vipCust = PP.customers.make(rng, { profileId: (S.day % 2 === 0) ? 'c24' : 'c14' });
      vipCust.patienceMin = Math.round(vipCust.patienceMin * PP.state.patienceMul(S));
      arrivals.push({
        time: Math.round((PP.dayStartMin + PP.dayEndMin) / 2),
        cust: vipCust, state: 'scheduled', served: false,
      });
    }
    arrivals.sort((a, b) => a.time - b.time);
    S.arrivals = arrivals;
    return arrivals;
  }

  function nextArrival(S) {
    return S.arrivals.find(a => a.state === 'scheduled' && a.time <= S.clock);
  }

  function priceFor(S, styleId, tierId) {
    const style = PP.styles.byId[styleId];
    const tier = PP.tier[tierId];
    const base = Math.round(tier.base * (style ? style.mult : 1) * (1 + (S.level - 1) * 0.05));
    return base;
  }

  function budgetCap(tierId) {
    return { basic: 50, premium: 90, luxury: 170 }[tierId] || 50;
  }

  function rec(S, cust) {
    const pid = cust.profileId;
    if (!S.custRec[pid]) S.custRec[pid] = { visits: 0, sat: 0, lastStyle: null, lastDay: 0 };
    return S.custRec[pid];
  }

  const REVIEWS_GOOD = [
    'Flawless! I looked like a movie star. Back next week!',
    'My whiskers are tingling with joy. Best studio in town!',
    'Everyone at the {event} stopped to stare. Thank you!',
    'Exactly what I dreamed of. Five gold stars!',
  ];
  const REVIEWS_OK = [
    'Lovely work! A couple of rough edges but still cute.',
    'Good look for the {event}. We can refine next time!',
    'Pretty happy! The color choice was spot on.',
    'Solid service. My fur feels fabulous.',
  ];
  const REVIEWS_BAD = [
    'Hmm... it did not suit me. I expect more from this studio.',
    'The look faded by noon. Kindly redo my booking?',
    'I have seen better at home with a fish scaler.',
    'Not my style at all. Maybe next time will be better.',
  ];

  function applyResult(S, session, result) {
    // result: {total, grade, tech, hygiene, patienceFrac, price, tip, products:[names], steps}
    const cust = session.cust;
    const r = rec(S, cust);
    r.visits++;
    r.lastStyle = session.styleId;
    r.lastDay = S.day;
    r.sat = Math.round((r.sat * (r.visits - 1) + result.total) / r.visits);

    let repGain = 0;
    if (result.total >= 85) repGain = 4;
    else if (result.total >= 70) repGain = 3;
    else if (result.total >= 55) repGain = 1;
    else if (result.total >= 40) repGain = -1;
    else repGain = -2;
    repGain = Math.round(repGain * PP.state.repGainMul(S));
    S.rep = Math.max(0, S.rep + repGain);

    let xp = Math.round((8 + result.total / 8) * (session.tier === 'luxury' ? 1.4 : session.tier === 'premium' ? 1.2 : 1));
    if (PP.state.staffHasTask(S, 'assistant', 'prep')) xp += 15; // PREP HELP duty
    const ups = PP.prog.addXp(S, xp);

    PP.prog.trackQuest(S, 'serve', 1);
    if (result.total >= 70) PP.prog.trackQuest(S, 'score', 1);

    const pool = result.total >= 75 ? REVIEWS_GOOD : result.total >= 50 ? REVIEWS_OK : REVIEWS_BAD;
    const rng = dayRng(S);
    const review = rng.pick(pool).replace('{event}', cust.event);

    // referral: excellent service brings a friend later today
    let referral = false;
    if (result.total >= 85 && rng.chance(0.35)) {
      const friend = PP.customers.make(rng, { level: S.level });
      friend.patienceMin = Math.round(friend.patienceMin * PP.state.patienceMul(S));
      S.arrivals.push({ time: Math.min(PP.dayEndMin - 60, Math.round(S.clock) + 40), cust: friend, state: 'scheduled', served: false });
      S.arrivals.sort((a, b) => a.time - b.time);
      referral = true;
    }

    S.stats.services++;
    if (result.total >= 85) S.stats.excellent++;
    S.stats.bestScore = Math.max(S.stats.bestScore, result.total);
    S.dayLog.revenue += 0; // revenue already booked by caller

    return { repGain, xp, levelUps: ups, review, referral, rec: r };
  }

  function abandon(S, session) {
    S.rep = Math.max(0, S.rep - 2);
    const r = rec(S, session.cust);
    r.visits++; r.lastDay = S.day;
  }

  PP.cust = { scheduleDay, nextArrival, priceFor, budgetCap, applyResult, abandon, rec, REVIEWS_GOOD };
})();