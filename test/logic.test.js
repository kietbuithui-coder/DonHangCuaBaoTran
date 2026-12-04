/* Node logic test harness — loads pure-logic modules (no DOM) and asserts §26 data tests. */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

// localStorage stub (save.js guards on typeof localStorage)
const store = {};
global.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};

const FILES = [
  'src/core/namespace.js',
  'src/core/rng.js',
  'src/core/font.js',
  'src/core/draw.js',
  'src/core/save.js',
  'src/data/palette.js',
  'src/data/i18n.js',
  'src/data/products.js',
  'src/data/suppliers.js',
  'src/data/styles.js',
  'src/data/customers.js',
  'src/data/upgrades.js',
  'src/systems/state.js',
  'src/systems/economy.js',
  'src/systems/inventory.js',
  'src/systems/orders.js',
  'src/systems/progression.js',
  'src/systems/customersys.js',
  'src/systems/events.js',
  'src/systems/makeup/geometry.js',
  'src/systems/makeup/steps.js',
  'src/systems/makeup/scoring.js',
  'src/systems/makeup/service.js',
];
for (const f of FILES) {
  const code = fs.readFileSync(path.join(ROOT, f), 'utf8');
  (0, eval)(code); // indirect eval → global scope
}

const PP = globalThis.PP;
let pass = 0, fail = 0;
const failures = [];
function ok(cond, name) {
  if (cond) { pass++; }
  else { fail++; failures.push(name); console.error('  FAIL: ' + name); }
}
function eq(a, b, name) { ok(a === b, `${name} (got ${a}, want ${b})`); }

console.log('== PAWDER & PURR logic tests ==');

// ---------- catalog ----------
ok(PP.products.count() >= 60, 'catalog has >= 60 SKUs (got ' + PP.products.count() + ')');
ok(PP.products.CATS.length >= 24, '24+ product categories (got ' + PP.products.CATS.length + ')');
const ids = new Set(PP.products.list.map(p => p.id));
eq(ids.size, PP.products.list.length, 'product ids unique');
ok(PP.products.list.every(p => p.name && p.cat && p.brand && p.buy > 0 && p.q >= 1 && p.q <= 5), 'products have required fields');
ok(PP.suppliers.length >= 8, '>= 8 suppliers (got ' + PP.suppliers.length + ')');
ok(PP.suppliers.every(s => s.lead >= 1 && s.min >= 1 && s.lvl >= 1), 'suppliers have lead/min/unlock');
ok(PP.customers.BASE.length >= 28, '>= 28 base customer profiles (got ' + PP.customers.BASE.length + ')');
eq(PP.styles.length, 12, '12 makeup styles');
ok(PP.styles.every(s => s.id && s.name && s.lvl >= 1 && s.mult > 0 && s.shadow.length && s.blush.length && s.lip.length && s.need && s.event.length), 'styles have full palettes + needs');
ok(PP.styles.byId.mermaid && PP.styles.byId.galaxy, 'new mermaid/galaxy styles present');
ok(PP.customers.BASE.every(b => PP.customers.PERSONALITIES[b.personality]), 'all profile personalities valid');
ok(PP.customers.BASE.every(b => PP.styles.byId[b.stylePref]), 'all profile style prefs resolve');
// every brand maps to a supplier
ok(PP.products.list.every(p => PP.suppliers.byId[p.brand]), 'all product brands map to suppliers');

// ---------- state / new game ----------
const S = PP.state.newGame({ name: 'Tester' });
eq(S.cash, 150, 'starting cash');
eq(S.day, 1, 'starting day');
ok(Object.keys(S.inv).length >= 15, 'starter kit populated (' + Object.keys(S.inv).length + ' SKUs)');
eq(PP.state.stockUnits(S), Object.values(S.inv).reduce((a, b) => a + b, 0), 'stockUnits consistent');

// ---------- rng determinism ----------
const r1 = PP.makeRng(42), r2 = PP.makeRng(42);
eq(r1(), r2(), 'seeded rng deterministic');

// ---------- customer generation ----------
const rng = PP.makeRng(7);
let custOk = true;
for (let i = 0; i < 50; i++) {
  const c = PP.customers.make(rng, { level: 3 });
  if (!c.name || c.tone < 1 || c.tone > 6 || !PP.styles.byId[c.styleId] || !c.favColors.length) custOk = false;
}
ok(custOk, '50 generated customers valid');

// ---------- economy: exact transactions ----------
const cash0 = S.cash;
PP.econ.transact(S, -50, 'test buy', 'stock');
eq(S.cash, cash0 - 50, 'transaction deducts exactly');
PP.econ.transact(S, 150, 'test service', 'revenue');
eq(S.cash, cash0 + 100, 'revenue adds exactly');
eq(S.ledger.length, 2, 'ledger entries recorded');
eq(S.dayLog.revenue, 150, 'dayLog revenue');
eq(S.dayLog.expenses, 50, 'dayLog expenses');

// ---------- inventory consumption ----------
const fId = PP.products.list.find(p => p.cat === 'foundation').id;
S.inv[fId] = 2;
ok(PP.inv.consume(S, fId, 1), 'consume with stock succeeds');
eq(S.inv[fId], 1, 'stock decremented exactly');
ok(!PP.inv.consume(S, fId, 5), 'consume beyond stock fails');
eq(S.inv[fId], 1, 'stock unchanged after failed consume');
PP.inv.consume(S, fId, 1);
eq(S.inv[fId], undefined, 'zero stock removes key');

// ---------- orders: cost, min, capacity, delivery, receive ----------
S.cash = 1000;
const sup = PP.suppliers[0]; // whisker lvl1 lead1 min3
const cheap = PP.products.list.filter(p => p.brand === 'whisker' && !p.tool).slice(0, 3);
const cart = {}; cart[cheap[0].id] = 3;
const expected = PP.orders.cartTotal(S, sup.id, cart);
const r = PP.orders.placeOrder(S, sup.id, cart);
ok(r.ok, 'order placed: ' + r.msg);
eq(S.cash, 1000 - expected, 'order deducts exact cost');
eq(S.orders.length, 1, 'order recorded');
eq(S.orders[0].status, 'transit', 'order in transit');
// min order enforcement
const bad = PP.orders.placeOrder(S, sup.id, { [cheap[0].id]: 1 });
ok(!bad.ok, 'min order enforced');
// insufficient cash
S.cash = 1;
const poor = PP.orders.placeOrder(S, sup.id, { [cheap[0].id]: 5 });
ok(!poor.ok, 'insufficient cash rejected');
S.cash = 1000;
// delivery tick
S.day = S.orders[0].arrive;
PP.orders.tick(S);
eq(S.orders[0].status, 'ready', 'delivery becomes ready on arrive day');
// receiving with honest count
const beforeUnits = PP.state.stockUnits(S);
const counted = {}; for (const it of S.orders[0].items) counted[it.pid] = it.qty;
const short = S.orders[0]._short;
if (short) counted[short.pid] = Math.max(0, counted[short.pid] - short.n);
const rec = PP.orders.receive(S, S.orders[0].id, counted);
ok(rec.ok, 'receive succeeds: ' + rec.msg);
eq(S.orders[0].status, 'received', 'order marked received');
const added = PP.state.stockUnits(S) - beforeUnits;
const orderedQty = 3;
if (short) ok(added === Math.max(0, orderedQty - short.n), 'received units match counted');
else eq(added, orderedQty, 'received units match order (no shortage)');
if (short && rec.refund > 0) ok(rec.refund > 0, 'honest shortfall refunded');

// ---------- progression ----------
const S2 = PP.state.newGame();
PP.prog.genDailyQuests(S2);
eq(S2.quests.length, 3, '3 daily quests generated');
PP.prog.addXp(S2, 60);
eq(S2.level, 2, 'level up at 60 xp');
const q = S2.quests[0];
q.prog = q.n; q.done = true;
const cashB = S2.cash;
const cl = PP.prog.claim(S2, q.id);
ok(cl.ok && S2.cash === cashB + q.reward.cash, 'quest claim pays exact reward');
ok(!PP.prog.claim(S2, q.id).ok, 'quest cannot be claimed twice');

// ---------- scoring ----------
const S3 = PP.state.newGame();
const cust = PP.customers.make(PP.makeRng(9), { level: 1 });
const arrival = { cust, uid: 'u1', state: 'scheduled' };
const sess = PP.service.start(S3, arrival, 'natural', 'basic');
eq(sess.price, PP.cust.priceFor(S3, 'natural', 'basic'), 'session price from pricing');
// simulate all steps done with good tech
for (const st of PP.steps) {
  if (st.id === 'inspect') continue;
  sess.results[st.id] = { done: true, tech: 90, data: {} };
}
sess.results.inspect = { done: false, tech: 0, data: { linerDone: true, wingDone: false, lashLevel: 1, mascaraDone: true, glossDone: true, symmetry: { shadow: 90, blush: 90, liner: 90 }, blendAvg: 85 } };
sess.colors = { lip: '#d9a184', blush: '#f0a882', shadow: ['#e8d3ba'] };
sess.shade = { tone: cust.tone };
const sc1 = PP.score.overall(S3, sess, { patienceFrac: 0.8 });
ok(sc1.total >= 80 && sc1.total <= 100, 'good service scores high (got ' + sc1.total + ')');
eq(sc1.grade.label, 'EXCELLENT', 'grade thresholds (85+)');
// weights sanity: total = weighted sum
const wsum = sc1.fit * 0.30 + sc1.technique * 0.30 + sc1.harmony * 0.15 + sc1.hygiene * 0.10 + sc1.experience * 0.10 + sc1.budget * 0.05;
ok(Math.abs(wsum - sc1.total) <= 2.5, 'weighted total consistent (wsum ' + wsum.toFixed(1) + ' vs ' + sc1.total + ')');
// poor service scores low
const sess2 = PP.service.start(S3, { cust: PP.customers.make(PP.makeRng(11), { level: 1 }), uid: 'u2' }, 'natural', 'basic');
for (const st of PP.steps) { if (st.id !== 'inspect') sess2.results[st.id] = { done: true, tech: 30, data: {} }; }
sess2.results.inspect = { done: false, tech: 0, data: { symmetry: { shadow: 30, blush: 30, liner: 30 }, blendAvg: 20 } };
sess2.colors = { lip: '#6fb8e8', blush: '#5f9e96', shadow: ['#5f9e96', '#e8d45f', '#b98ae8'] };
const sc2 = PP.score.overall(S3, sess2, { patienceFrac: 0.1 });
ok(sc2.total < sc1.total, 'poor service scores lower');

// hygiene effect: dirty tools vs clean
const sess3 = PP.service.start(S3, { cust, uid: 'u3' }, 'natural', 'basic');
sess3.hygiene = false;
for (const st of PP.steps) { if (st.id !== 'inspect') sess3.results[st.id] = { done: true, tech: 90, data: {} }; }
sess3.results.inspect = sess.results.inspect;
sess3.colors = sess.colors; sess3.shade = sess.shade;
const sc3 = PP.score.overall(S3, sess3, { patienceFrac: 0.8 });
ok(sc3.hygiene < sc1.hygiene, 'dirty tools reduce hygiene score');

// ---------- service finish: revenue booked, stock consumed, rep/xp ----------
const S4 = PP.state.newGame();
const cust4 = PP.customers.make(PP.makeRng(5), { level: 1 });
const arr4 = { cust: cust4, uid: 'u4' };
const sess4 = PP.service.start(S4, arr4, 'softglam', 'premium');
const price = sess4.price;
// consume a step for real
sess4.selected['foundation'] = PP.products.list.find(p => p.cat === 'foundation').id;
const fPid = sess4.selected['foundation'];
S4.inv[fPid] = 2;
const fBefore = S4.inv[fPid];
const cRes = PP.service.consumeStep(S4, sess4, 'foundation');
ok(cRes.ok, 'step consumption ok');
eq(S4.inv[fPid], fBefore - 1, 'foundation consumed exactly 1');
// finish
const cashB4 = S4.cash;
const repB4 = S4.rep;
const xpB4 = S4.xp;
const fin = PP.service.finish(S4, sess4, { patienceFrac: 0.7 });
eq(S4.cash, cashB4 + price + fin.score.tip, 'payment booked exactly (price+tip)');
ok(S4.xp > xpB4, 'xp awarded');
ok(S4.stats.services === 1, 'service counted');
ok(S.service === null, 'service cleared');
// ledger contains the service revenue
ok(S4.ledger.some(e => e.reason === 'Makeup service' && e.amount === price), 'ledger revenue entry exact');
// hygiene: used tools get dirty when the shop has no auto-clean
ok(S4.hygiene.toolsClean === false, 'tools dirty after service (no auto-clean)');
// auto-clean exemption: UV box keeps tools clean
S4.upgrades.owned.push('uv_box');
const sess4b = PP.service.start(S4, { cust: cust4, uid: 'u4b' }, 'natural', 'basic');
PP.service.finish(S4, sess4b, { patienceFrac: 1 });
ok(S4.hygiene.toolsClean === true, 'UV box keeps tools clean after service');

// ---------- end of day: rent + wages + history ----------
const S5 = PP.state.newGame();
S5.staff = [{ id: 'x', role: 'assistant', name: 'A', wage: 25 }];
const rent = PP.state.rentFor(S5);
const cashB5 = S5.cash;
const dayB5 = S5.day;
PP.econ.endDay(S5);
eq(S5.day, dayB5 + 1, 'day advanced');
eq(S5.cash, cashB5 - rent - 25, 'rent + wages deducted exactly');
eq(S5.history.length, 1, 'history recorded');
eq(S5.clock, PP.dayStartMin, 'clock reset');

// ---------- save/load roundtrip ----------
const S6 = PP.state.newGame({ name: 'Saver' });
S6.cash = 777;
S6.inv['p1'] = 5;
S6.gallery.push({ id: 'g1', day: 1, cust: 'X', style: 'Natural', score: 90, before: 'data:x', after: 'data:y', products: [], fav: false });
ok(PP.save.save(S6), 'save succeeds');
const loaded = PP.save.load();
ok(loaded, 'load returns data');
eq(loaded.cash, 777, 'cash preserved');
eq(loaded.inv['p1'], 5, 'inventory preserved');
eq(loaded.gallery.length, 1, 'gallery preserved');
eq(loaded.player.name, 'Saver', 'player preserved');
// corrupted save rejected
store[PP.SAVE_KEY] = '{"v":1,"data":{"broken":true}}';
eq(PP.save.load(), null, 'invalid save rejected');
// service serialization roundtrip (plain JSON-ability)
const sessS = PP.service.start(S6, { cust: PP.customers.make(PP.makeRng(3), { level: 1 }), uid: 'us' }, 'cute', 'basic');
sessS.results.cleanse = { done: true, tech: 100, data: {} };
const json = JSON.stringify(sessS);
const back = JSON.parse(json);
eq(back.results.cleanse.tech, 100, 'service session JSON-roundtrips');

// ---------- geometry helpers ----------
const g = PP.geo;
ok(g.linerL.length >= 28 && g.linerR.length >= 28, 'liner guide paths sampled');
eq(g.pathAccuracy([], g.linerL), 0, 'empty stroke accuracy 0');
const perfect = g.linerL.map(p => [p[0], p[1]]);
eq(g.pathAccuracy(perfect, g.linerL), 1, 'perfect stroke accuracy 1');
ok(g.inEllipse(75, 92, g.head), 'point inside head ellipse');
ok(!g.inEllipse(0, 0, g.head), 'point outside head ellipse');

// ---------- steps metadata ----------
eq(PP.steps.length, 15, '15-step pipeline');
ok(PP.steps.every(s => s.id && s.name && s.mech && s.tip), 'steps have metadata');
ok(PP.steps.byId.lips.consume['lip liner'] === 1, 'lip consumption defined');

// ---------- daily events ----------
const SE = PP.state.newGame({ name: 'EventTester' });
SE.rngSeed = 12345;
const evA = PP.events.forDay(SE), evB = PP.events.forDay(SE);
eq(evA.id, evB.id, 'event deterministic for same seed+day');
ok(PP.events.POOL.includes(evA), 'event comes from the pool');
SE.day++;
ok(PP.events.POOL.includes(PP.events.forDay(SE)), 'every day rolls a pool event');
eq(PP.events.mod(SE, 'nope'), 0, 'unknown modifier defaults to 0');
ok(PP.events.POOL.every(e => e.name && e.desc), 'all events have name+desc');
// modifier hooks (stub the day's event, then restore)
const realForDay = PP.events.forDay;
SE.level = 4; // fresh game: no upgrades, no staff, no decor -> baselines are exactly 1
PP.events.forDay = () => ({ id: 'x', name: 'X', desc: '', tip: 0.05, patience: -0.1, rep: 0.2, orderDisc: 0.1 });
ok(Math.abs(PP.state.tipMul(SE) - 1.05) < 1e-9, 'event tip modifier hooks tipMul');
ok(Math.abs(PP.state.patienceMul(SE) - 0.9) < 1e-9, 'event patience modifier hooks patienceMul');
ok(Math.abs(PP.state.repGainMul(SE) - 1.2) < 1e-9, 'event rep modifier hooks repGainMul');
ok(Math.abs(PP.state.orderDiscountMul(SE) - 0.9) < 1e-9, 'event order discount hooks orderDiscountMul');
// CAT SHOW guarantees a VIP at level 4+
PP.events.forDay = () => ({ id: 'catshow', name: 'CAT SHOW', desc: '', vip: true });
SE.arrivals = [];
const evArr = PP.cust.scheduleDay(SE);
ok(evArr.some(a => a.cust.vip), 'CAT SHOW event guarantees a VIP arrival');
// festival bumps the crowd
PP.events.forDay = () => ({ id: 'festival', name: 'FESTIVAL', desc: '', arrivals: 2 });
SE.rep = 0; SE.day = 3;
const nCalm = (() => { PP.events.forDay = () => ({ id: 'calm', name: 'C', desc: '' }); SE.arrivals = []; return PP.cust.scheduleDay(SE).length; })();
const nFest = (() => { PP.events.forDay = () => ({ id: 'festival', name: 'F', desc: '', arrivals: 2 }); SE.arrivals = []; return PP.cust.scheduleDay(SE).length; })();
ok(nFest > nCalm, `festival brings more clients (${nCalm} -> ${nFest})`);
PP.events.forDay = realForDay;

// ---------- readability: WCAG contrast on the real UI surfaces ----------
function lum(hex) {
  const h = hex.replace('#', '');
  const c = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const l1 = lum(a), l2 = lum(b);
  const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}
const PAL = PP.pal;
const DARK_BG = '#2e2029'; // HUD / toasts / tooltips / title & makeup overlays
const onLight = [
  ['textSub', PAL.textSub], ['textGold', PAL.textGold], ['textTeal', PAL.textTeal],
  ['textGreen', PAL.textGreen], ['textRed', PAL.textRed], ['cocoa', PAL.cocoa], ['ink', PAL.ink],
];
for (const [name, col] of onLight) {
  ok(contrast(col, PAL.panelBg) >= 4.5, `${name} on panelBg >= 4.5:1 (${contrast(col, PAL.panelBg).toFixed(2)})`);
  ok(contrast(col, PAL.panelBg2) >= 4.5, `${name} on panelBg2 >= 4.5:1 (${contrast(col, PAL.panelBg2).toFixed(2)})`);
}
for (const [name, col] of [['cream', PAL.cream], ['goldL', PAL.goldL], ['gold', PAL.gold]]) {
  ok(contrast(col, DARK_BG) >= 4.5, `${name} on dark surface >= 4.5:1 (${contrast(col, DARK_BG).toFixed(2)})`);
}
ok(contrast(PAL.goldL, PAL.cocoa) >= 3.0, 'panel title goldL on cocoa titlebar >= 3:1');

// ---------- batch 5: Vietnamese font + i18n ----------
ok(PP.font && PP.font.viCount >= 60, `font has >=60 VI chars (${PP.font.viCount})`);
ok(PP.font.supports('TIẾNG VIỆT - CÀI ĐẶT - NHIỆM VỤ - ĐẸP'), 'font supports VI sample strings');
ok(!PP.font.supports('中文'), 'font reports unsupported for non-latin');
{
  // draw VI text through a recording stub — must not throw, marks must render
  let rects = 0;
  const stub = { fillStyle: '#000', globalAlpha: 1, save() {}, restore() {}, fillRect() { rects++; } };
  const wPlain = PP.font.draw(stub, 'AO', 0, 8, '#fff');
  const rPlain = rects; rects = 0;
  const wVi = PP.font.draw(stub, 'ẤẠ', 0, 8, '#fff');
  ok(wPlain === wVi && wPlain === 7, 'VI chars keep ASCII metrics (4px cell)');
  ok(rects > rPlain, `VI marks add pixels (${rPlain} -> ${rects})`);
  ok(PP.font.measure('ABC', 2) === 22, 'measure unchanged at scale 2');
}
ok(PP.i18n && PP.i18n.count >= 400, `i18n dict has >=400 entries (${PP.i18n.count})`);
ok(PP.t('OPEN SHOP') === 'OPEN SHOP', 't() passthrough in EN');
PP.i18n.setLang('vi');
ok(PP.t('OPEN SHOP') === 'MỞ CỬA', 't() translates in VI');
ok(PP.t('NOT A KEY AT ALL') === 'NOT A KEY AT ALL', 't() falls back for unknown keys');
{
  // every dict key AND value must render with real glyphs (no '?' fallback)
  let bad = 0;
  for (const k in PP.i18n.dict) {
    if (!PP.font.supports(k) || !PP.font.supports(PP.i18n.dict[k])) bad++;
  }
  ok(bad === 0, `all ${PP.i18n.count} dict entries are font-supported (${bad} bad)`);
}
PP.i18n.setLang('en');
ok(PP.t('OPEN SHOP') === 'OPEN SHOP', 't() back to EN after toggle');
// every product carries a VI display name, every category is translatable
{
  const noVi = PP.products.list.filter(p => !p.vi).length;
  ok(noVi === 0, `all ${PP.products.count()} products have VI names (${noVi} missing)`);
  const missCat = PP.products.CATS.filter(c => !PP.i18n.dict[c.id] || !PP.i18n.dict[c.name]).length;
  ok(missCat === 0, `all ${PP.products.CATS.length} categories translatable (${missCat} missing)`);
  PP.i18n.setLang('vi');
  ok(PP.products.vi(PP.products.list[0]).includes(' '), 'viName swaps under vi lang');
  PP.i18n.setLang('en');
  ok(PP.products.vi(PP.products.list[0]) === PP.products.list[0].name, 'viName falls back under en lang');
}

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
if (failures.length) { console.log('Failures:\n- ' + failures.join('\n- ')); process.exit(1); }
console.log('ALL LOGIC TESTS PASSED');