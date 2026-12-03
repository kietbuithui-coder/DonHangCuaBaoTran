/* 8 suppliers — catalogs, lead times, min orders, unlocks, bulk discount */
(() => {
  const PP = (globalThis.PP ||= {});
  PP.suppliers = [
    { id: 'whisker', name: 'Whisker & Bloom', lvl: 1, lead: 1, min: 3,
      blurb: 'Friendly neighborhood wholesaler. Cheap basics, fast delivery.',
      discount: 0.10, bulkQty: 10 },
    { id: 'velvet', name: 'Velvet Paw Cosmetics', lvl: 1, lead: 2, min: 2,
      blurb: 'Reliable mid-range color cosmetics for everyday glam.',
      discount: 0.08, bulkQty: 12 },
    { id: 'cocoa', name: 'Cocoa & Cream Co.', lvl: 1, lead: 2, min: 3,
      blurb: 'Warm-toned comfort cosmetics and rich butters.',
      discount: 0.10, bulkQty: 10 },
    { id: 'teal', name: 'Teal Tide Labs', lvl: 2, lead: 1, min: 2,
      blurb: 'Skincare-forward lab. Cleansers, toners, primers.',
      discount: 0.12, bulkQty: 8 },
    { id: 'moonlit', name: 'Moonlit Petals', lvl: 2, lead: 3, min: 2,
      blurb: 'Premium rose-scented formulas for special occasions.',
      discount: 0.08, bulkQty: 12 },
    { id: 'kitty', name: 'Kitty Color Club', lvl: 3, lead: 2, min: 2,
      blurb: 'Bold artistic colors. The avant-garde pick.',
      discount: 0.10, bulkQty: 10 },
    { id: 'golden', name: 'Golden Hour Beauty', lvl: 4, lead: 4, min: 1,
      blurb: 'Luxury house. Top quality, luxury prices, slow shipping.',
      discount: 0.05, bulkQty: 15 },
    { id: 'rose', name: 'Rosewater Apothecary', lvl: 5, lead: 3, min: 2,
      blurb: 'Natural, gentle, apothecary-style skincare.',
      discount: 0.10, bulkQty: 10 },
  ];
  PP.suppliers.byId = Object.fromEntries(PP.suppliers.map(s => [s.id, s]));
  // category preference tags used for catalog filtering display
  PP.suppliers.pref = {
    whisker: ['foundation','powder','brushes','sponges','cleaning','mascara','lipstick','storage'],
    velvet:  ['foundation','concealer','eyeliner','contour','highlighter','lipstick','lip liner','brow'],
    cocoa:   ['contour','blush','eyeshadow','mascara','serum','cleanser'],
    teal:    ['primer','toner','serum','moisturizer','cleanser','cleaning','setting','storage'],
    moonlit: ['concealer','primer','blush','highlighter','lashes','gloss','setting','eyeshadow'],
    kitty:   ['eyeshadow','eyeliner','mascara','blush','highlighter','lipstick','brow'],
    golden:  ['foundation','serum','powder','contour','lashes','lipstick','eyeliner','brushes'],
    rose:    ['toner','moisturizer','cleanser','blush','tint','gloss'],
  };
})();