/* Stock management: count / add / consume / low-stock / value */
(() => {
  const PP = (globalThis.PP ||= {});

  function count(S, id) { return S.inv[id] || 0; }

  function add(S, id, n) {
    const cap = PP.state.capacity(S);
    const cur = PP.state.stockUnits(S);
    if (cur + n > cap) n = Math.max(0, cap - cur); // capacity enforced
    if (n <= 0) return 0;
    S.inv[id] = (S.inv[id] || 0) + n;
    return n;
  }

  function consume(S, id, n = 1) {
    if (count(S, id) < n) return false;
    S.inv[id] -= n;
    if (S.inv[id] <= 0) delete S.inv[id];
    return true;
  }

  function lowStock(S) {
    // items owned with <= 2 units, plus essentials at 0
    const out = [];
    for (const id in S.inv) {
      if (S.inv[id] <= 2) {
        const p = PP.products.get(id);
        if (p) out.push({ id, name: p.name, n: S.inv[id], cat: p.cat });
      }
    }
    return out;
  }

  function value(S) {
    let v = 0;
    for (const id in S.inv) {
      const p = PP.products.get(id);
      if (p) v += p.buy * S.inv[id];
    }
    return v;
  }

  function missingEssentials(S) {
    // categories a service session needs; reports those at zero
    const need = ['foundation', 'blush', 'lipstick', 'eyeshadow'];
    const out = [];
    for (const cat of need) {
      const has = PP.products.list.some(p => p.cat === cat && count(S, p.id) > 0);
      if (!has) out.push(cat);
    }
    return out;
  }

  PP.inv = { count, add, consume, lowStock, value, missingEssentials };
})();