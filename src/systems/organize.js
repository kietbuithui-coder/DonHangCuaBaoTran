/* Shelf Organization mini-game logic (mini-game H).
   Pure data/logic — the panel UI lives in screens/panels.js. */
(() => {
  const PP = (globalThis.PP ||= {});

  // Storage bays: product categories grouped by shelf.
  const BAYS = [
    { id: 'base',  name: 'BASE',  tint: 'peach',  cats: ['foundation', 'concealer', 'powder'] },
    { id: 'eyes',  name: 'EYES',  tint: 'lavender', cats: ['brow', 'eyeshadow', 'eyeliner', 'mascara', 'lashes'] },
    { id: 'lips',  name: 'LIPS',  tint: 'rose',   cats: ['lipstick', 'gloss', 'tint', 'lip liner'] },
    { id: 'care',  name: 'CARE',  tint: 'teal',   cats: ['toner', 'serum', 'moisturizer', 'primer', 'cleanser', 'cleaning', 'setting'] },
    { id: 'tools', name: 'TOOLS', tint: 'beige',  cats: ['brushes', 'sponges', 'storage'] },
  ];

  function bayFor(cat) {
    const b = BAYS.find(b => b.cats.indexOf(cat) >= 0);
    return b ? b.id : 'care';
  }

  /* Build a sorting round from the shop's actual stock: up to n units,
     each tied to a real product the player owns. */
  function makeRound(S, n = 12) {
    const rng = PP.rngNow();
    const pool = [];
    for (const pid in S.inv) {
      const qty = S.inv[pid] || 0;
      if (qty < 1) continue;
      const p = PP.products.get(pid);
      if (!p) continue;
      const copies = Math.min(qty, 3); // max 3 of the same SKU per round
      for (let i = 0; i < copies; i++) pool.push({ pid, cat: p.cat, bay: bayFor(p.cat) });
    }
    rng.shuffle(pool);
    return pool.slice(0, n);
  }

  /* Reward: XP scaled by accuracy. No free cash — tidying is labor, not income.
     Persists personal-best accuracy in stats. */
  function reward(S, correct, misses) {
    const total = correct + misses;
    const acc = total ? correct / total : 0;
    const xp = Math.round(correct * 3 * (0.5 + acc * 0.5));
    if (xp > 0) PP.prog.addXp(S, xp);
    S.stats.tidyRounds = (S.stats.tidyRounds || 0) + 1;
    if (acc > (S.stats.tidyBest || 0)) S.stats.tidyBest = acc;
    return { xp, acc };
  }

  PP.organize = { BAYS, bayFor, makeRound, reward };
})();