/* 3x5 bitmap pixel font — crisp at integer scales. Each glyph: 5 rows of 3 bits.
   Vietnamese support: precomposed chars render as base glyph + diacritic marks.
   Marks use the free rows around the cell: vowel hats at y-1/y-2, tone marks at
   y-3/y-4, the nặng dot below at y+5. Line spacing (>=9px) keeps them clear. */
(() => {
  const PP = (globalThis.PP ||= {});
  const G = {
    'A': [2,5,7,5,5], 'B': [6,5,6,5,6], 'C': [3,4,4,4,3], 'D': [6,5,5,5,6],
    'E': [7,4,6,4,7], 'F': [7,4,6,4,4], 'G': [3,4,5,5,3], 'H': [5,5,7,5,5],
    'I': [7,2,2,2,7], 'J': [1,1,1,5,2], 'K': [5,5,6,5,5], 'L': [4,4,4,4,7],
    'M': [5,7,7,5,5], 'N': [6,5,5,5,5], 'O': [2,5,5,5,2], 'P': [6,5,6,4,4],
    'Q': [2,5,5,3,1], 'R': [6,5,6,5,5], 'S': [3,4,2,1,6], 'T': [7,2,2,2,2],
    'U': [5,5,5,5,7], 'V': [5,5,5,5,2], 'W': [5,5,7,7,5], 'X': [5,5,2,5,5],
    'Y': [5,5,2,2,2], 'Z': [7,1,2,4,7],
    '0': [7,5,5,5,7], '1': [2,6,2,2,7], '2': [7,1,7,4,7], '3': [7,1,3,1,7],
    '4': [5,5,7,1,1], '5': [7,4,7,1,7], '6': [7,4,7,5,7], '7': [7,1,2,2,2],
    '8': [7,5,7,5,7], '9': [7,5,7,1,7],
    ' ': [0,0,0,0,0], '.': [0,0,0,0,2], ',': [0,0,0,2,4], '!': [2,2,2,0,2],
    '?': [7,1,2,0,2], "'": [2,2,0,0,0], '-': [0,0,7,0,0], '+': [0,2,7,2,0],
    ':': [0,2,0,2,0], '/': [1,1,2,4,4], ';': [0,2,0,2,4], '=': [0,7,0,7,0],
    '>': [4,2,1,2,4], '<': [1,2,4,2,1], '(': [3,4,4,4,3], ')': [6,1,1,1,6],
    '%': [5,1,2,4,5], '*': [0,5,2,5,0], '_': [0,0,0,0,7], '"': [5,5,0,0,0],
    '♥': [5,7,7,2,0], '•': [0,0,2,0,0], '✓': [0,1,2,5,2], '#': [5,7,5,7,5],
    '&': [2,5,6,5,3], '@': [3,5,7,4,3], '~': [0,0,2,5,0], '$': [3,6,3,6,6],
  };
  const CW = 4; // char cell width (3px + 1 spacing)

  // ---- Vietnamese diacritics --------------------------------------------
  // Combining marks used to synthesize precomposed keys (NFC), so the table
  // never depends on hand-typed accented literals.
  const COMB = { circ: '\u0302', breve: '\u0306', horn: '\u031B', sac: '\u0301', huyen: '\u0300', hoi: '\u0309', nga: '\u0303', nang: '\u0323' };
  function pre(base, hat, tone) {
    return (base + (hat ? COMB[hat] : '') + (tone ? COMB[tone] : '')).normalize('NFC');
  }
  // char -> [base glyph, hat|null, tone|null]
  const VI = {};
  const HATVOWELS = [['Â', 'A', 'circ'], ['Ê', 'E', 'circ'], ['Ô', 'O', 'circ'], ['Ơ', 'O', 'horn'], ['Ư', 'U', 'horn'], ['Ă', 'A', 'breve']];
  const TONES = ['sac', 'huyen', 'hoi', 'nga', 'nang'];
  for (const [ch, base, hat] of HATVOWELS) VI[ch] = [base, hat, null];
  VI['Đ'] = ['D', null, null, 'bar']; // bar = crossbar through the bowl
  for (const v of ['A', 'E', 'I', 'O', 'U', 'Y']) {
    for (const tn of TONES) VI[pre(v, null, tn)] = [v, null, tn];
  }
  for (const [, base, hat] of HATVOWELS) {
    for (const tn of TONES) VI[pre(base, hat, tn)] = [base, hat, tn];
  }
  // mark pixel offsets (col, row) relative to the glyph cell origin
  const HAT_PX = {
    circ: [[0, -1], [1, -2], [2, -1]],
    breve: [[0, -2], [1, -1], [2, -2]],
    horn: [[2, -1], [2, -2]],
  };
  // tone pixels are defined relative to the glyph top; when a hat occupies the
  // first two rows above, tones shift up by 2 so they always sit adjacent
  const TONE_PX = {
    sac: [[1, -1], [2, -2]],
    huyen: [[1, -1], [0, -2]],
    hoi: [[1, -1], [1, -2]],
    nga: [[0, -2], [1, -1], [2, -2]],
    nang: [[1, 5]],
  };

  function draw(ctx, str, x, y, color, opts = {}) {
    const scale = opts.scale || 1;
    const align = opts.align || 'l';
    const shadow = opts.shadow; // color or true
    str = String(str).toUpperCase();
    const w = str.length * CW * scale - scale;
    if (align === 'c') x -= Math.floor(w / 2);
    else if (align === 'r') x -= w;
    ctx.save();
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    const px = (cx, ry) => {
      if (shadow) {
        ctx.fillStyle = shadow === true ? 'rgba(43,29,38,0.55)' : shadow;
        ctx.fillRect(cx + scale, y + ry * scale + scale, scale, scale);
      }
      ctx.fillStyle = color;
      ctx.fillRect(cx, y + ry * scale, scale, scale);
    };
    let cx = x;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      const vi = VI[ch];
      let g = null;
      if (vi) g = G[vi[0]];
      else g = G[ch] || G['?'];
      if (g) {
        for (let ry = 0; ry < 5; ry++) {
          const row = g[ry];
          if (!row) continue;
          for (let rx = 0; rx < 3; rx++) {
            if (row & (4 >> rx)) px(cx + rx * scale, ry);
          }
        }
      }
      if (vi) {
        if (vi[1]) for (const [mx, my] of HAT_PX[vi[1]]) px(cx + mx * scale, my);
        if (vi[2]) {
          const shift = (vi[1] && vi[2] !== 'nang') ? -2 : 0;
          for (const [mx, my] of TONE_PX[vi[2]]) px(cx + mx * scale, my + shift);
        }
        if (vi[3] === 'bar') { px(cx, 2); px(cx + scale, 2); px(cx + 2 * scale, 2); }
      }
      cx += CW * scale;
    }
    ctx.restore();
    return w;
  }

  function measure(str, scale = 1) {
    return String(str).length * CW * scale - scale;
  }

  // fits(str, maxW, scale) — width check with a small pad
  function fits(str, maxW, scale = 1) {
    return measure(str, scale) + 2 <= maxW;
  }

  // true when every char of str has a glyph (or VI decomposition)
  function supports(str) {
    return String(str).toUpperCase().split('').every(ch => !!G[ch] || !!VI[ch]);
  }

  function wrap(ctx, str, maxW, scale = 1) {
    const words = String(str).split(' ');
    const lines = [];
    let cur = '';
    for (const wd of words) {
      const test = cur ? cur + ' ' + wd : wd;
      if (measure(test, scale) > maxW && cur) { lines.push(cur); cur = wd; }
      else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // wrapped paragraph, returns height used
  function paragraph(ctx, str, x, y, maxW, color, opts = {}) {
    const scale = opts.scale || 1;
    const lh = opts.lh || (6 * scale);
    const lines = wrap(ctx, str, maxW, scale);
    lines.forEach((ln, i) => draw(ctx, ln, x, y + i * lh, color, opts));
    return lines.length * lh;
  }

  PP.font = { draw, measure, fits, wrap, paragraph, supports, glyphCount: Object.keys(G).length, viCount: Object.keys(VI).length };
})();