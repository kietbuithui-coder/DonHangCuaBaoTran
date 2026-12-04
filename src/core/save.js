/* Versioned localStorage save system with validation & migration */
(() => {
  const PP = (globalThis.PP ||= {});

  function storage() {
    try {
      if (typeof localStorage === 'undefined') return null;
      const t = '__pp_test__';
      localStorage.setItem(t, '1'); localStorage.removeItem(t);
      return localStorage;
    } catch (e) { return null; }
  }

  const REQUIRED = ['v', 'day', 'cash', 'inv', 'player', 'ledger', 'gallery'];

  function validate(data) {
    if (!data || typeof data !== 'object') return false;
    for (const k of REQUIRED) if (!(k in data)) return false;
    if (typeof data.day !== 'number' || typeof data.cash !== 'number') return false;
    return true;
  }

  // migration chain: bump PP.SAVE_VERSION and add steps here
  function migrate(data) {
    let d = data;
    // v0 -> v1 example: (none yet)
    d.v = PP.SAVE_VERSION;
    return d;
  }

  PP.save = {
    available: () => !!storage(),
    save(S) {
      const st = storage(); if (!st) return false;
      try {
        const payload = { v: PP.SAVE_VERSION, t: Date.now(), data: JSON.parse(JSON.stringify(S)) };
        st.setItem(PP.SAVE_KEY, JSON.stringify(payload));
        return true;
      } catch (e) { console.warn('save failed', e); return false; }
    },
    load() {
      const st = storage(); if (!st) return null;
      try {
        const raw = st.getItem(PP.SAVE_KEY);
        if (!raw) return null;
        const payload = JSON.parse(raw);
        if (!payload || !validate(payload.data)) { console.warn('save invalid'); return null; }
        return migrate(payload.data);
      } catch (e) { console.warn('load failed', e); return null; }
    },
    has: () => { const st = storage(); return !!(st && st.getItem(PP.SAVE_KEY)); },
    meta() {
      const st = storage(); if (!st) return null;
      try { const p = JSON.parse(st.getItem(PP.SAVE_KEY)); return p ? { t: p.t, day: p.data.day } : null; }
      catch (e) { return null; }
    },
    clear() { const st = storage(); if (st) st.removeItem(PP.SAVE_KEY); },
  };
})();