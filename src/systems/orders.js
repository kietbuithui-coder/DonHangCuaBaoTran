/* Supplier orders: placement (real cash deduction), delivery ticks, receiving with discrepancy claims */
(() => {
  const PP = (globalThis.PP ||= {});

  function lineCost(S, sup, pid, qty) {
    const p = PP.products.get(pid);
    let unit = p.buy;
    if (qty >= sup.bulkQty) unit *= (1 - sup.discount);
    unit *= PP.state.orderDiscountMul(S);
    return Math.round(unit * qty * 100) / 100;
  }

  function cartTotal(S, supId, cart) {
    const sup = PP.suppliers.byId[supId];
    if (!sup) return 0;
    let t = 0;
    for (const pid in cart) {
      const p = PP.products.get(pid);
      if (!p || p.brand !== supId) continue; // cart may hold other suppliers' items
      t += lineCost(S, sup, pid, cart[pid]);
    }
    return Math.round(t);
  }

  function cartUnits(supId, cart) {
    let u = 0;
    for (const pid in cart) {
      const p = PP.products.get(pid);
      if (p && p.brand === supId) u += cart[pid];
    }
    return u;
  }

  function placeOrder(S, supId, cart) {
    const sup = PP.suppliers.byId[supId];
    if (!sup) return { ok: false, msg: 'Unknown supplier.' };
    if (S.level < sup.lvl) return { ok: false, msg: `${sup.name} unlocks at brand level ${sup.lvl}.` };
    let units = 0, valid = true;
    for (const pid in cart) {
      if (!cart[pid] || cart[pid] <= 0) continue;
      const p = PP.products.get(pid);
      if (!p || p.brand !== supId) { valid = false; } // cart polluted with another supplier
      units += cart[pid];
    }
    if (!valid) return { ok: false, msg: 'Remove items from other suppliers first.' };
    if (units < sup.min) return { ok: false, msg: `Minimum order is ${sup.min} units.` };
    const cost = cartTotal(S, supId, cart);
    if (cost > S.cash) return { ok: false, msg: `Not enough cash (need ${cost}c).` };
    // capacity check
    if (PP.state.stockUnits(S) + units > PP.state.capacity(S)) {
      return { ok: false, msg: 'Storage full. Sell or use items first.' };
    }
    const items = [];
    for (const pid in cart) if (cart[pid] > 0 && PP.products.get(pid).brand === supId) items.push({ pid, qty: cart[pid] });
    const id = 'o' + (S.nextOrder++);
    const order = {
      id, sup: supId, items, cost,
      day: S.day, arrive: S.day + sup.lead,
      status: 'transit',
    };
    // hidden shipment discrepancy (seeded, deterministic, persisted): 12% chance a line is short
    const rng = PP.makeRng(PP.hashStr(id) ^ S.rngSeed);
    if (rng.chance(0.12) && items.length) {
      const it = rng.pick(items);
      order._short = { pid: it.pid, n: Math.min(it.qty, 1 + rng.int(2)) };
    }
    // hidden damaged units (seeded): 15% chance, 1-2 units of a line with >=2 physical units
    if (rng.chance(0.15) && items.length) {
      const cand = items.filter(it => physOf(order, it) >= 2);
      if (cand.length) {
        const it = rng.pick(cand);
        order._dmg = { pid: it.pid, n: Math.min(physOf(order, it) - 1, 1 + rng.int(2)) };
      }
    }
    S.orders.push(order);
    PP.econ.transact(S, -cost, `Order #${id} - ${sup.name}`, 'stock');
    return { ok: true, msg: `Order placed! Arrives day ${order.arrive}.`, order };
  }

  // called at end of day
  function tick(S) {
    for (const o of S.orders) {
      if (o.status === 'transit' && o.arrive <= S.day) o.status = 'ready';
    }
  }

  function readyOrders(S) { return S.orders.filter(o => o.status === 'ready'); }

  // physical units that actually arrived in the box for a line
  function physOf(o, it) {
    const shortN = o._short && o._short.pid === it.pid ? o._short.n : 0;
    return Math.max(0, it.qty - shortN);
  }
  // damaged units among the physical ones (must be <= phys - 1 so a line is never all-damaged)
  function dmgOf(o, it) {
    if (!o._dmg || o._dmg.pid !== it.pid) return 0;
    return Math.min(o._dmg.n, Math.max(0, physOf(o, it) - 1));
  }

  /* counted: {pid: goodUnitsFound} (what the player physically counted).
     damaged: {pid: damagedUnitsFlagged}. Refunds are honest: only reported
     shortfalls that are truly short, and only flagged damaged units. */
  function receive(S, orderId, counted, damaged) {
    const o = S.orders.find(x => x.id === orderId);
    if (!o || o.status !== 'ready') return { ok: false, msg: 'Order not ready.' };
    let added = 0, refund = 0;
    for (const it of o.items) {
      const phys = physOf(o, it);
      const dmg = dmgOf(o, it);
      const dmgClaim = damaged && damaged[it.pid] !== undefined
        ? Math.max(0, Math.min(damaged[it.pid], dmg)) : 0;
      const inspected = counted && counted[it.pid] !== undefined;
      const declared = inspected ? Math.max(0, Math.min(counted[it.pid], it.qty)) : it.qty;
      const good = Math.min(declared, phys - dmgClaim); // cannot shelve what never arrived
      added += PP.inv.add(S, it.pid, good);
      const unit = PP.products.get(it.pid).buy;
      if (inspected) {
        // refund only the shortfall the player reported AND that was truly short
        const shortfall = it.qty - declared;
        const truthShort = o._short && o._short.pid === it.pid ? o._short.n : 0;
        refund += Math.round(Math.min(shortfall, truthShort) * unit * 0.9);
      }
      // flagged damaged units go back to the supplier
      refund += Math.round(dmgClaim * unit * 0.9);
    }
    if (refund > 0) PP.econ.transact(S, refund, `Refund - shipment claim #${o.id}`, 'refund');
    o.status = 'received';
    o.counted = counted || null;
    o.damagedClaim = damaged || null;
    o.refund = refund;
    return { ok: true, msg: `Received ${added} units${refund ? ` + ${refund}c refund` : ''}.`, added, refund };
  }

  PP.orders = { placeOrder, cartTotal, cartUnits, lineCost, tick, readyOrders, receive, physOf, dmgOf };
})();