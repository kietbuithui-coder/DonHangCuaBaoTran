/* Daily shop events: deterministic per (rngSeed, day) — no new save state needed.
   Systems read modifiers via PP.events.mod(S, key); the morning panel and HUD
   show the event banner/chip. */
(() => {
  const PP = (globalThis.PP ||= {});

  const POOL = [
    { id: 'calm',     name: 'CALM DAY',        desc: 'A quiet day at the shop. Steady, easy tips.',
      tip: 0.02 },
    { id: 'festival', name: 'FESTIVAL',        desc: 'Crowds downtown! +2 arrivals, but everyone is in a hurry.',
      arrivals: 2, patience: -0.15, tip: 0.02 },
    { id: 'rain',     name: 'RAINY DAY',       desc: 'Slow walk-ins. Those who come in stay calm and linger.',
      arrivals: -1, patience: 0.15 },
    { id: 'wedding',  name: 'WEDDING SEASON',  desc: 'Formal bookings all day. Elegant looks earn big tips.',
      tip: 0.08, styleBias: 'elegant' },
    { id: 'photos',   name: 'PHOTO SHOOT',     desc: 'Cameras everywhere. Great looks earn bonus rep.',
      rep: 0.10, tip: 0.02 },
    { id: 'catshow',  name: 'CAT SHOW',        desc: 'A VIP judge is visiting the shop today!',
      vip: true },
    { id: 'market',   name: 'SUPPLY MARKET',   desc: 'Suppliers cut prices: all orders -10% today.',
      orderDisc: 0.10 },
    { id: 'gallery',  name: 'GALLERY OPENING', desc: 'Art crowd in town. Clients arrive with bigger budgets.',
      budget: 1, rep: 0.05 },
  ];

  const byId = Object.fromEntries(POOL.map(e => [e.id, e]));
  let _cacheKey = null, _cacheEv = null;

  // deterministic pick from the day's seed — same day always rolls the same event
  function forDay(S) {
    const key = ((S.rngSeed ^ (S.day * 40503)) >>> 0);
    if (_cacheKey === key && _cacheEv) return _cacheEv;
    const rng = PP.makeRng(key);
    _cacheEv = rng.pick(POOL);
    _cacheKey = key;
    return _cacheEv;
  }

  // numeric modifier for the current day (0 when the event has no such effect)
  // (calls through PP.events so tests can stub forDay)
  function mod(S, key) {
    const v = PP.events.forDay(S)[key];
    return typeof v === 'number' ? v : 0;
  }

  PP.events = { POOL, byId, forDay, mod };
})();