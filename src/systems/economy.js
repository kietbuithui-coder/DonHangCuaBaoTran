/* Money: real transactions, ledger, daily summary, end-of-day costs */
(() => {
  const PP = (globalThis.PP ||= {});

  function transact(S, amount, reason, cat) {
    S.cash += amount;
    S.ledger.push({ day: S.day, min: Math.floor(S.clock), amount, reason, cat: cat || (amount < 0 ? 'expense' : 'income') });
    if (S.ledger.length > 400) S.ledger.splice(0, S.ledger.length - 400);
    if (amount > 0) S.dayLog.revenue += amount; else S.dayLog.expenses += -amount;
    if (amount > 0) S.stats.revenueTotal += amount; else S.stats.expenseTotal += -amount;
    return S.cash;
  }

  function sellProduct(S, pid) {
    if ((S.inv[pid] || 0) < 1) return { ok: false, msg: 'Not in stock.' };
    const p = PP.products.get(pid);
    const price = Math.round(p.buy * 0.6);
    S.inv[pid]--;
    if (S.inv[pid] <= 0) delete S.inv[pid];
    transact(S, price, `Sold ${p.name}`, 'sales');
    return { ok: true, msg: `Sold for ${price}c` };
  }

  function serviceRevenue(S, price, tip) {
    transact(S, price, 'Makeup service', 'revenue');
    S.dayLog.services++;
    if (tip > 0) { transact(S, tip, 'Tip', 'tips'); S.dayLog.tips += tip; }
  }

  function summary(S) {
    const rent = PP.state.rentFor(S);
    const wages = S.staff.reduce((a, st) => a + st.wage, 0);
    return {
      revenue: S.dayLog.revenue - S.dayLog.tips,
      tips: S.dayLog.tips,
      expenses: S.dayLog.expenses,
      rent, wages,
      net: S.dayLog.revenue - S.dayLog.expenses - rent - wages,
      services: S.dayLog.services,
    };
  }

  function endDay(S) {
    const sum = summary(S);
    const rent = PP.state.rentFor(S);
    const wages = S.staff.reduce((a, st) => a + st.wage, 0);
    if (rent > 0) transact(S, -rent, 'Shop rent', 'rent');
    if (wages > 0) transact(S, -wages, 'Staff wages', 'wages');
    S.history.push({ day: S.day, ...sum });
    if (S.history.length > 60) S.history.shift();
    // advance day
    S.day++;
    S.clock = PP.dayStartMin;
    S.open = false;
    S.dayLog = { revenue: 0, expenses: 0, tips: 0, services: 0 };
    // deliveries arrive
    PP.orders.tick(S);
    // hygiene: UV box, assistant on TOOL DUTY, or cleaner on HYGIENE duty
    if (PP.state.hasUpgrade(S, 'uv_box') || PP.state.staffHasTask(S, 'assistant', 'tools') || PP.state.staffHasTask(S, 'cleaner', 'hygiene')) S.hygiene.toolsClean = true;
    // new quests
    PP.prog.genDailyQuests(S);
    return sum;
  }

  PP.econ = { transact, sellProduct, serviceRevenue, summary, endDay };
})();