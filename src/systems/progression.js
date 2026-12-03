/* Brand level, XP, unlocks, daily quests */
(() => {
  const PP = (globalThis.PP ||= {});
  const XP_FOR = [0, 60, 150, 280, 450, 660, 920, 1230, 1600, 2030]; // to reach level i+2

  function level(S) { return S.level; }
  function xpInto(S) {
    const l = S.level;
    const prev = XP_FOR[l - 1] || 0;
    const next = XP_FOR[l] !== undefined ? XP_FOR[l] : null;
    return { xp: S.xp - prev, need: next === null ? null : next - prev, pct: next === null ? 1 : (S.xp - prev) / (next - prev) };
  }
  function addXp(S, n) {
    S.xp += n;
    let ups = [];
    while (S.level < 10 && XP_FOR[S.level] !== undefined && S.xp >= XP_FOR[S.level]) {
      S.level++;
      ups.push(S.level);
    }
    return ups;
  }

  function unlockedSuppliers(S) { return PP.suppliers.filter(s => S.level >= s.lvl); }
  function unlockedStyles(S) { return PP.styles.filter(s => S.level >= s.lvl); }
  function canHire(S, role) { return S.level >= role.lvl; }

  // ---- daily quests ----
  const QUEST_POOL = [
    { type: 'serve',  mk: (rng, l) => ({ n: 2 + Math.min(3, l), text: `${PP.t('Serve')} ${2 + Math.min(3, l)} ${PP.t('clients today')}` }) },
    { type: 'earn',   mk: (rng, l) => ({ n: 60 + l * 25, text: `${PP.t('Earn')} ${60 + l * 25}c ${PP.t('c in revenue today')}` }) },
    { type: 'score',  mk: (rng, l) => ({ n: 70, text: 'Finish a service with 70+ score' }) },
    { type: 'order',  mk: (rng, l) => ({ n: 1, text: 'Place a supply order' }) },
    { type: 'receive', mk: (rng, l) => ({ n: 1, text: 'Receive a supply box' }) },
    { type: 'tidy',   mk: (rng, l) => ({ n: 1, text: 'Finish a shelf organization round' }) },
    { type: 'excellent', mk: (rng, l) => ({ n: 1, text: 'Earn an EXCELLENT step grade' }) },
    { type: 'clean',  mk: (rng, l) => ({ n: 1, text: 'Wash your tools before a service' }) },
  ];

  function genDailyQuests(S) {
    const rng = PP.makeRng((S.rngSeed + S.day * 7919) >>> 0);
    const pool = rng.shuffle(QUEST_POOL).slice(0, 3);
    S.quests = pool.map((q, i) => {
      const d = q.mk(rng, S.level);
      return { id: 'q' + S.day + '_' + i, type: q.type, n: d.n, text: d.text, prog: 0, done: false, claimed: false,
        reward: { cash: 10 + S.level * 4, xp: 12 + S.level * 3 } };
    });
  }

  function trackQuest(S, type, amount = 1) {
    let changed = false;
    for (const q of S.quests) {
      if (q.type !== type || q.claimed) continue;
      q.prog = Math.min(q.n, q.prog + amount);
      if (q.prog >= q.n) q.done = true;
      changed = true;
    }
    return changed;
  }

  function claim(S, questId) {
    const q = S.quests.find(x => x.id === questId);
    if (!q || !q.done || q.claimed) return { ok: false };
    q.claimed = true;
    PP.econ.transact(S, q.reward.cash, `Quest: ${q.text}`, 'quest');
    const ups = addXp(S, q.reward.xp);
    return { ok: true, reward: q.reward, levelUps: ups };
  }

  PP.prog = {
    XP_FOR, level, xpInto, addXp,
    unlockedSuppliers, unlockedStyles, canHire,
    genDailyQuests, trackQuest, claim,
  };
})();