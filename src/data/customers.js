/* 28 base customer profiles + procedural variant generator */
(() => {
  const PP = (globalThis.PP ||= {});

  const FURS = [
    ['#e8a355', '#c77f3a', 'tabby'],   ['#f2ede4', '#d8cfc0', 'solid'],
    ['#4a4448', '#332e33', 'solid'],   ['#f2ede4', '#3a3438', 'tuxedo'],
    ['#e8a355', '#4a4448', 'calico'],  ['#b8b4bc', '#8a868f', 'solid'],
    ['#8a6248', '#6b4a35', 'tabby'],   ['#f7d9b8', '#e8b88f', 'pointed'],
    ['#d8d4cc', '#b8b0a4', 'tuxedo'],  ['#5a4a52', '#42343c', 'pointed'],
    ['#e8c8a0', '#c9a37a', 'bicolor'], ['#9b8a7f', '#7a6a60', 'tabby'],
  ];
  const EYES = ['#6fa8a0', '#8ab4e8', '#a8c96f', '#e8b85c', '#9682bd', '#c98b6b', '#5f8a5a', '#b98a9b'];

  const PERSONALITIES = {
    picky:   { name: 'Picky',    tol: 8,  patience: 0.9, tipMul: 1.4, desc: 'Exacting eye. Hard to impress, generous when amazed.' },
    sweet:   { name: 'Sweet',    tol: -6, patience: 1.2, tipMul: 1.0, desc: 'Easy to please, loves gentle advice.' },
    trendy:  { name: 'Trendy',   tol: 3,  patience: 1.0, tipMul: 1.1, desc: 'Wants the newest colors. Bonus for bold palettes.' },
    frugal:  { name: 'Frugal',   tol: 0,  patience: 1.0, tipMul: 0.6, desc: 'Watches every coin. Loves good deals.' },
    vip:     { name: 'VIP',      tol: 6,  patience: 0.8, tipMul: 2.0, desc: 'Expects luxury service and flawless results.' },
    shy:     { name: 'Shy',      tol: -3, patience: 1.3, tipMul: 1.0, desc: 'Nervous. Handle suggestions with care.' },
    regular: { name: 'Regular',  tol: 2,  patience: 1.1, tipMul: 1.2, desc: 'Comes back for favorite looks. Remembers everything.' },
    hasty:   { name: 'Hurried',  tol: 4,  patience: 0.55,tipMul: 1.0, desc: 'Nowhere to be. Patience runs fast.' },
  };

  const NAMES = ['Mocha','Luna','Miso','Caramel','Pixel','Nori','Tofu','Sage','Biscuit','Olive',
    'Pepper','Mochi','Ginger','Smoke','Candy','Pickles','Bean','Marshmallow','Clover','Cocoa',
    'Sunny','Domino','Pudding','Waffles','Nutmeg','Poppy','Juno','Basil','Truffle','Meatball'];

  const EVENTS = ['Date Night','Office Day','Photo Shoot','Wedding Guest','Festival','Brunch with Friends',
    'Stage Performance','Art Gallery Opening','Birthday Party','Job Interview','Reunion','Concert'];

  // 24 handcrafted base profiles
  const BASE = [
    ['Mocha', 0, 0, 'sweet', 3, 'natural', 1], ['Luna', 2, 4, 'picky', 4, 'elegant', 2],
    ['Miso', 6, 2, 'frugal', 2, 'cute', 1], ['Caramel', 7, 3, 'regular', 3, 'softglam', 1],
    ['Pixel', 3, 1, 'trendy', 4, 'creative', 3], ['Nori', 5, 6, 'hasty', 2, 'natural', 1],
    ['Tofu', 1, 0, 'shy', 2, 'natural', 1], ['Sage', 11, 5, 'sweet', 3, 'romantic', 2],
    ['Biscuit', 4, 1, 'regular', 4, 'seasonal', 3], ['Olive', 8, 6, 'frugal', 2, 'softglam', 1],
    ['Pepper', 2, 7, 'picky', 5, 'vintage', 4], ['Mochi', 10, 3, 'sweet', 3, 'cute', 1],
    ['Ginger', 0, 2, 'trendy', 3, 'party', 3], ['Smoke', 9, 4, 'vip', 5, 'luxury', 5],
    ['Candy', 3, 0, 'sweet', 2, 'romantic', 2], ['Pickles', 6, 5, 'hasty', 3, 'softglam', 2],
    ['Bean', 1, 7, 'shy', 3, 'natural', 1], ['Marshmallow', 8, 1, 'regular', 4, 'elegant', 2],
    ['Clover', 7, 6, 'frugal', 2, 'cute', 1], ['Cocoa', 4, 3, 'trendy', 4, 'party', 3],
    ['Sunny', 0, 4, 'sweet', 3, 'seasonal', 2], ['Domino', 3, 2, 'picky', 5, 'vintage', 4],
    ['Pudding', 10, 0, 'hasty', 2, 'natural', 1], ['Waffles', 5, 3, 'vip', 5, 'luxury', 5],
    ['Sushi', 9, 6, 'frugal', 2, 'natural', 1], ['Tempura', 0, 3, 'trendy', 4, 'party', 3],
    ['Wasabi', 6, 7, 'picky', 5, 'vintage', 4], ['Bento', 10, 1, 'sweet', 3, 'seasonal', 2],
  ].map((row, i) => {
    const f = FURS[row[1]];
    return {
      id: 'c' + (i + 1), name: row[0], fur: f[0], fur2: f[1], pattern: f[2],
      eye: EYES[row[2]], personality: row[3], budget: row[4], stylePref: row[5], baseLvl: row[6],
    };
  });

  // luminance -> skin/fur tone index 1..6 (for foundation matching)
  function toneOf(hex) {
    const [r, g, b] = PP.draw.hex2rgb(hex);
    const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (l > 0.88) return 1; if (l > 0.78) return 2; if (l > 0.64) return 3;
    if (l > 0.5) return 4; if (l > 0.36) return 5; return 6;
  }

  // Build a full visit-ready customer object
  function make(rng, opts = {}) {
    const lvl = opts.level || 1;
    let prof;
    if (opts.profileId) prof = BASE.find(b => b.id === opts.profileId);
    else {
      const pool = BASE.filter(b => b.baseLvl <= lvl + 1 && !(opts.exclude || []).includes(b.id));
      prof = pool.length ? rng.pick(pool) : rng.pick(BASE);
    }
    const variant = !!opts.profileId && rng.chance(0.0); // base ids used directly
    const p = PERSONALITIES[prof.personality];
    // variant mixing: sometimes reroll looks to create distinct individuals
    if (opts.variant && opts.variant !== prof.id) {
      const f = rng.pick(FURS);
      prof = { ...prof, fur: f[0], fur2: f[1], pattern: f[2], eye: rng.pick(EYES) };
    }
    const tone = toneOf(prof.fur);
    const unlockedStyles = PP.styles.filter(s => s.lvl <= lvl);
    const styleId = (opts.styleId) || (rng.chance(0.6) ? prof.stylePref : rng.pick(unlockedStyles).id);
    const style = PP.styles.byId[styleId] || PP.styles[0];
    const budget = Math.max(1, Math.min(5, prof.budget + (rng.chance(0.3) ? (rng.chance(0.5) ? 1 : -1) : 0)));
    const tier = budget >= 5 ? 'luxury' : budget >= 3 ? (rng.chance(0.5) ? 'premium' : 'basic') : (rng.chance(0.6) ? 'basic' : 'premium');
    const favColors = rng.shuffle(style.shadow.concat(style.blush)).slice(0, 2);
    const dislikesPool = ['heavy glitter', 'harsh lines', 'too much contour', 'pale lips', 'cool-toned blush', 'thick foundation'];
    const dislikes = rng.shuffle(dislikesPool).slice(0, rng.int(2));
    const event = rng.pick(style.event.length ? style.event : EVENTS);
    return {
      uid: 'u' + Date.now().toString(36) + rng.int(999),
      profileId: prof.id, name: prof.name,
      fur: prof.fur, fur2: prof.fur2, pattern: prof.pattern, eye: prof.eye,
      tone, personality: prof.personality, personalityName: p.name, personalityDesc: p.desc,
      tol: p.tol, patienceMul: p.patience, tipMul: p.tipMul,
      budget, tier, styleId, event, favColors, dislikes,
      patienceMin: Math.round((35 + rng.int(25)) * p.patience),
      vip: prof.personality === 'vip',
      requestRepeat: false, // set by customersys for regulars
    };
  }

  function randomVariant(rng, level, excludeIds) {
    const prof = rng.pick(BASE.filter(b => b.baseLvl <= level + 1));
    const f = rng.pick(FURS);
    const p = rng.pick(Object.keys(PERSONALITIES));
    const tone = toneOf(f[0]);
    const unlocked = PP.styles.filter(s => s.lvl <= level);
    const style = rng.pick(unlocked);
    return {
      id: prof.id, name: rng.pick(NAMES), fur: f[0], fur2: f[1], pattern: f[2],
      eye: rng.pick(EYES), personality: p, budget: 1 + rng.int(4 + Math.min(1, level / 3)),
      stylePref: style.id, baseLvl: prof.baseLvl, tone,
    };
  }

  PP.customers = {
    BASE, FURS, EYES, NAMES, EVENTS, PERSONALITIES,
    toneOf, make, randomVariant,
    count: BASE.length,
  };
})();