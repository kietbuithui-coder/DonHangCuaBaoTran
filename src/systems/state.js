/* Core game state: shape, new game, clock helpers, derived stats */
(() => {
  const PP = (globalThis.PP ||= {});

  function newGame(opts = {}) {
    const player = {
      name: opts.name || 'Mocha',
      fur: opts.fur || '#e8a355',
      fur2: opts.fur2 || '#c77f3a',
      pattern: opts.pattern || 'tabby',
      eye: opts.eye || '#6fa8a0',
      acc: opts.acc || 'bow',       // bow | ribbon | flower | none
      outfit: opts.outfit || 'apron', // apron | vest | blouse
    };
    return {
      v: PP.SAVE_VERSION,
      day: 1,
      clock: PP.dayStartMin,        // minutes since midnight
      open: false,                  // shop open for business today
      cash: 150,
      rep: 10,                      // reputation points
      xp: 0,
      level: 1,
      player,
      inv: PP.products.starterKit(),
      toolsOwned: {},               // legacy (kept for migration safety)
      orders: [], nextOrder: 1,
      custRec: {},                  // profileId -> {visits, sat, lastStyle, favStyle, lastDay}
      arrivals: [],                 // today's scheduled visits
      gallery: [],                  // finished looks
      ledger: [],                   // {day,min,amount,reason,cat}
      upgrades: { owned: [], placed: {} }, // placed: spotId -> upgradeId
      staff: [],                    // {id, role, name, wage}
      quests: [],
      hygiene: { toolsClean: true },
      stats: { services: 0, excellent: 0, revenueTotal: 0, expenseTotal: 0, bestScore: 0 },
      settings: { music: 0.45, sfx: 0.7, lang: (globalThis.PP && PP.i18n) ? PP.i18n.lang : 'en' },
      dayLog: { revenue: 0, expenses: 0, tips: 0, services: 0 },
      history: [],                  // per-day summaries
      service: null,                // serialized in-progress makeup session (nullable)
      flags: { seenIntro: false, receivedTutorial: false },
      rngSeed: (Math.random() * 1e9) >>> 0,
    };
  }

  // ---- clock ----
  function fmtClock(S) {
    const m = Math.floor(S.clock);
    const h = Math.floor(m / 60), mm = m % 60;
    return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }
  function advanceClock(S, min) { S.clock = Math.min(PP.dayEndMin + 60, S.clock + min); }
  function dayProgress(S) {
    return Math.max(0, Math.min(1, (S.clock - PP.dayStartMin) / (PP.dayEndMin - PP.dayStartMin)));
  }

  // ---- derived stats (effects must be REAL) ----
  function hasStaff(S, role) { return S.staff.some(st => st.role === role); }
  function hasUpgrade(S, id) { return S.upgrades.owned.includes(id); }
  function decorScore(S) {
    let d = 0;
    for (const spot in S.upgrades.placed) {
      const u = PP.upgrades.byId[S.upgrades.placed[spot]];
      if (u && u.decor) d += u.decor;
    }
    return d;
  }
  function capacity(S) {
    let cap = 120;
    if (hasUpgrade(S, 'storage_sys')) cap += 40;
    if (staffHasTask(S, 'inventory', 'audit')) cap += 8;
    for (const id in S.inv) {
      const p = PP.products.get(id);
      if (p && p.effect === 'capacity') cap += p.amount * S.inv[id];
    }
    return cap;
  }
  // ---- staff duty assignment ----
  // Each hired staff member works one of their role's tasks; effects below key off
  // the ACTIVE task, so the player trades one bonus for another per role.
  function staffTask(S, roleId) {
    const st = S.staff.find(x => x.role === roleId);
    if (!st) return null;
    const role = PP.staffRoles.find(r => r.id === roleId);
    return st.task || (role && role.tasks && role.tasks[0].id) || null;
  }
  function staffHasTask(S, roleId, taskId) { return staffTask(S, roleId) === taskId; }
  function stockUnits(S) {
    let n = 0; for (const id in S.inv) n += S.inv[id]; return n;
  }
  function repStars(S) { return Math.max(1, Math.min(5, Math.round(S.rep / 20))); }
  function patienceMul(S) {
    let m = 1;
    if (hasUpgrade(S, 'chair_t2')) m += 0.15;
    if (hasUpgrade(S, 'sofa_t2')) m += 0.20;
    if (hasUpgrade(S, 'curtain')) m += 0.10;
    m += PP.events.mod(S, 'patience');
    return m;
  }
  function repGainMul(S) {
    let m = 1;
    if (hasUpgrade(S, 'mirror_t2')) m += 0.08;
    if (hasUpgrade(S, 'floor_wood')) m += 0.06;
    m += decorScore(S) / 2000;
    m += PP.events.mod(S, 'rep');
    return m;
  }
  function techMul(S) {
    let m = 1;
    if (hasUpgrade(S, 'table_t2')) m += 0.04;
    if (hasUpgrade(S, 'lamp_pro')) m += 0.05;
    return m;
  }
  function tipMul(S) {
    let m = 1;
    if (hasUpgrade(S, 'warm_light')) m += 0.10;
    if (staffHasTask(S, 'cleaner', 'tips')) m += 0.05;
    m += PP.events.mod(S, 'tip');
    return m;
  }
  function orderDiscountMul(S) {
    let m = 1;
    if (hasUpgrade(S, 'computer')) m -= 0.05;
    if (staffHasTask(S, 'inventory', 'orders')) m -= 0.05;
    m -= PP.events.mod(S, 'orderDisc');
    return Math.max(0.75, m);
  }
  function maxArrivals(S) {
    let n = 5;
    if (staffHasTask(S, 'receptionist', 'book')) n += 1;
    if (hasUpgrade(S, 'wall_paper')) n += 1;
    return n;
  }
  function rentFor(S) { return 12 + S.level * 3; }

  PP.state = {
    newGame, fmtClock, advanceClock, dayProgress,
    hasStaff, hasUpgrade, decorScore, capacity, stockUnits, repStars,
    staffTask, staffHasTask,
    patienceMul, repGainMul, techMul, tipMul, orderDiscountMul, maxArrivals, rentFor,
  };
})();