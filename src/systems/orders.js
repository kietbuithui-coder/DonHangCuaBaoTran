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
    for (const pid in cart) t += lineCost(S, sup, pid, cart[pid]);
    return Math.round(t);
  }

  function placeOrder(S, supId, cart) {
    const sup = PP.suppliers.byId[supId];
    if (!sup) return { ok: false, msg: 'Unknown supplier.' };
    if (S.level < sup.lvl) return { ok: false, msg: `${sup.name} unlocks at brand level ${sup.lvl}.` };
    let units = 0, valid = true;
    for (const pid in cart) {
      if (!cart[pid] || cart[pid] <= 0) continue;
      if (!PP.products.get(pid)) { valid = false; }
      units += cart[pid];
    }
    if (!valid) return { ok: false, msg: 'Cart contains invalid items.' };
    if (units < sup.min) return { ok: false, msg: `Minimum order is ${sup.min} units.` };
    const cost = cartTotal(S, supId, cart);
    if (cost > S.cash) return { ok: false, msg: `Not enough cash (need ${cost}c).` };
    // capacity check
    if (PP.state.stockUnits(S) + units > PP.state.capacity(S)) {
      return { ok: false, msg: 'Storage full. Sell or use items first.' };
    }
    const items = [];
    for (const pid in cart) if (cart[pid] > 0) items.push({ pid, qty: cart[pid] });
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

  /* counted: {pid: qtyActuallyReceived}. Refund for shortfalls the player reports honestly. */
  function receive(S, orderId, counted) {
    const o = S.orders.find(x => x.id === orderId);
    if (!o || o.status !== 'ready') return { ok: false, msg: 'Order not ready.' };
    let added = 0, refund = 0;
    for (const it of o.items) {
      const want = counted[it.pid] !== undefined ? Math.min(counted[it.pid], it.qty) : it.qty;
      const got = PP.inv.add(S, it.pid, want);
      added += got;
      const shortfall = it.qty - want;
      if (shortfall > 0) {
        // verify against hidden truth: only refund if actually short
        const truthShort = o._short && o._short.pid === it.pid ? o._short.n : 0;
        const refundable = Math.min(shortfall, truthShort);
        const unit = PP.products.get(it.pid).buy;
        refund += Math.round(refundable * unit * 0.9) + (shortfall > refundable ? 0 : 0);
      }
    }
    if (refund > 0) PP.econ.transact(S, refund, `Refund - short shipment #${o.id}`, 'refund');
    o.status = 'received';
    o.counted = counted;
    o.refund = refund;
    return { ok: true, msg: `Received ${added} units${refund ? ` + ${refund}c refund` : ''}.`, added, refund };
  }

  PP.orders = { placeOrder, cartTotal, lineCost, tick, readyOrders, receive };
})();