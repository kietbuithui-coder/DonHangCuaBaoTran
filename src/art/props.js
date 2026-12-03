/* Deterministic unique sprites for every product SKU + furniture/tool props */
(() => {
  const PP = (globalThis.PP ||= {});

  function hash(s) { return PP.hashStr(s); }

  /* Product icon at (x,y) top-left, ~10x16 base size. Unique per SKU via id hash + category shape. */
  function productIcon(ctx, x, y, prod, s = 1) {
    const D = PP.draw;
    const h = hash(prod.id);
    const col = prod.color || PP.pal.rose;
    const dark = D.shade(col, -0.3), lite = D.shade(col, 0.35);
    const ink = PP.pal.ink;
    const capCol = [PP.pal.gold, PP.pal.cocoa, PP.pal.tealD, PP.pal.roseD, PP.pal.lavD][h % 5];
    const labelStyle = (h >> 3) % 4;
    x = Math.round(x); y = Math.round(y);
    const W = Math.round(10 * s), H = Math.round(15 * s);
    const cat = prod.cat;

    function body(bx, by, bw, bh) {
      D.rect(ctx, bx, by, bw, bh, col);
      D.rect(ctx, bx, by, 1, bh, lite);           // light edge
      D.rect(ctx, bx + bw - 1, by, 1, bh, dark);  // shade edge
      D.rectO(ctx, bx, by, bw, bh, ink);
    }
    function label(lx, ly, lw, lh) {
      D.rect(ctx, lx, ly, lw, lh, PP.pal.white);
      D.rectO(ctx, lx, ly, lw, lh, D.shade(PP.pal.white, -0.35));
      if (labelStyle === 0) { D.px(ctx, lx + 1, ly + 1, col); D.px(ctx, lx + lw - 2, ly + lh - 2, col); }
      else if (labelStyle === 1) D.rect(ctx, lx + 1, ly + Math.floor(lh / 2), lw - 2, 1, col);
      else if (labelStyle === 2) { D.px(ctx, lx + Math.floor(lw / 2), ly + 1, col); D.px(ctx, lx + Math.floor(lw / 2) - 1, ly + lh - 2, col); }
      else D.rect(ctx, lx + 1, ly + 1, lw - 2, 1, D.shade(col, 0.1));
    }

    switch (cat) {
      case 'foundation': case 'concealer': case 'setting': case 'serum': case 'toner': {
        const bw = cat === 'serum' ? 6 : 8, bh = cat === 'setting' ? 11 : 9;
        const bx = x + Math.floor((W - bw) / 2), by = y + H - bh;
        if (cat === 'serum' || cat === 'setting') { // dropper / spray bottle
          D.rect(ctx, bx + Math.floor(bw / 2) - 1, by - 3 * s, 2, 3 * s, capCol);
          D.rectO(ctx, bx + Math.floor(bw / 2) - 1, by - 3 * s, 2, 3 * s, ink);
        } else { // pump cap
          D.rect(ctx, bx + 2, by - 2 * s, bw - 4, 2 * s, capCol);
          D.rectO(ctx, bx + 2, by - 2 * s, bw - 4, 2 * s, ink);
        }
        body(bx, by, bw, bh);
        label(bx + 1, by + 2 * s, bw - 2, 3 * s);
        break;
      }
      case 'powder': case 'moisturizer': case 'cleanser': case 'cleaning': {
        const bw = 10, bh = cat === 'cleaning' ? 8 : 7;
        const bx = x + 1, by = y + H - bh;
        D.rect(ctx, bx + 1, by - 2 * s, bw - 2, 2 * s, capCol); // lid
        D.rectO(ctx, bx + 1, by - 2 * s, bw - 2, 2 * s, ink);
        body(bx, by, bw, bh);
        if (cat === 'cleaning') label(bx + 1, by + 1, bw - 2, 4);
        else D.rect(ctx, bx + 2, by + 2, bw - 4, 2, PP.pal.white);
        break;
      }
      case 'primer': case 'tint': case 'gloss': {
        // squeeze tube
        const bw = 5, bh = 10;
        const bx = x + Math.floor((W - bw) / 2), by = y + H - bh;
        D.rect(ctx, bx + 1, by - 2 * s, bw - 2, 2 * s, capCol);
        D.rectO(ctx, bx + 1, by - 2 * s, bw - 2, 2 * s, ink);
        body(bx, by + 1, bw, bh - 1);
        D.rect(ctx, bx + 1, by + 3, bw - 2, 3, PP.pal.white);
        D.px(ctx, bx + 2, by + 4, col);
        break;
      }
      case 'blush': case 'contour': case 'highlighter': case 'brow': {
        // compact
        const bx = x + 1, by = y + H - 9;
        D.rect(ctx, bx, by, 9, 9, dark);
        D.rectO(ctx, bx, by, 9, 9, ink);
        D.rect(ctx, bx + 1, by + 1, 7, 7, col);
        D.rect(ctx, bx + 1, by + 1, 7, 1, lite);
        if (labelStyle === 0) { D.px(ctx, bx + 4, by + 4, D.shade(col, -0.2)); }
        // lid hint
        D.rect(ctx, bx, by, 9, 1, D.shade(dark, 0.25));
        break;
      }
      case 'eyeshadow': {
        // palette with real colors
        const bx = x + 1, by = y + H - 8;
        D.rect(ctx, bx, by, 10, 8, PP.pal.cocoaD);
        D.rectO(ctx, bx, by, 10, 8, ink);
        const cols = prod.colors || [col];
        const n = Math.min(cols.length, 6);
        for (let i = 0; i < n; i++) {
          const px2 = bx + 1 + (i % 3) * 3, py2 = by + 1 + Math.floor(i / 3) * 3;
          D.rect(ctx, px2, py2, 2, 2, cols[i]);
        }
        break;
      }
      case 'eyeliner': case 'mascara': case 'lip liner': {
        // slim pen/tube
        const bw = 4, bh = 12;
        const bx = x + Math.floor((W - bw) / 2), by = y + H - bh;
        D.rect(ctx, bx, by, bw, bh, cat === 'mascara' ? PP.pal.cocoaD : col);
        D.rectO(ctx, bx, by, bw, bh, ink);
        D.rect(ctx, bx + 1, by - 2 * s, bw - 2, 2 * s, capCol);
        D.rectO(ctx, bx + 1, by - 2 * s, bw - 2, 2 * s, ink);
        D.rect(ctx, bx + 1, by + 3, bw - 2, 4, PP.pal.white);
        D.px(ctx, bx + 1, by + 4, col);
        break;
      }
      case 'lashes': {
        // lash tray
        const bx = x + 1, by = y + H - 6;
        D.rect(ctx, bx, by, 9, 6, PP.pal.lavL);
        D.rectO(ctx, bx, by, 9, 6, ink);
        const pts = D.quad([bx + 2, by + 4], [bx + 4.5, by + 1], [bx + 7, by + 4], 6);
        for (const p of pts) D.px(ctx, p[0], p[1], ink);
        const pts2 = D.quad([bx + 2, by + 5], [bx + 4.5, by + 2.5], [bx + 7, by + 5], 6);
        for (const p of pts2) D.px(ctx, p[0], p[1], D.shade(ink, 0.3));
        break;
      }
      case 'lipstick': {
        // tube + bullet
        const bx = x + 2, by = y + H - 10;
        D.rect(ctx, bx, by + 4, 6, 6, PP.pal.cocoaD);
        D.rectO(ctx, bx, by + 4, 6, 6, ink);
        D.rect(ctx, bx + 1, by + 2, 4, 2, PP.pal.gold);
        D.rectO(ctx, bx + 1, by + 2, 4, 2, ink);
        // angled bullet
        D.poly(ctx, [[bx + 1, by + 2], [bx + 1, by - 2], [bx + 4, by], [bx + 4, by + 2]], col);
        D.polyO(ctx, [[bx + 1, by + 2], [bx + 1, by - 2], [bx + 4, by], [bx + 4, by + 2]], ink);
        D.px(ctx, bx + 2, by - 1, lite);
        break;
      }
      case 'brushes': {
        // brush: handle + ferrule + bristles
        const bx = x + 4;
        D.line(ctx, bx + 1, y + H - 1, bx + 1, y + 5 * s, PP.pal.cocoaD, 2);
        D.rect(ctx, bx, y + 3 * s, 3, 3 * s, PP.pal.gold);
        D.rectO(ctx, bx, y + 3 * s, 3, 3 * s, ink);
        const bw2 = (h >> 5) % 2 ? 4 : 3;
        D.poly(ctx, [[bx + 1 - bw2 / 2 + 1, y + 3 * s], [bx + 1 + bw2 / 2 + 1, y + 3 * s], [bx + 2, y]], D.shade('#d8c0a0', ((h >> 2) % 3) * 0.08));
        D.px(ctx, bx + 2, y, ink);
        break;
      }
      case 'sponges': {
        // teardrop sponge(s)
        const bx = x + 2, by = y + H - 8;
        for (let i = 0; i < 2; i++) {
          const ox = bx + i * 4, oy = by + (i % 2);
          D.poly(ctx, [[ox + 1, oy], [ox + 3, oy + 3], [ox + 2, oy + 6], [ox, oy + 5], [ox - 0.5, oy + 2.5]], col);
          D.polyO(ctx, [[ox + 1, oy], [ox + 3, oy + 3], [ox + 2, oy + 6], [ox, oy + 5], [ox - 0.5, oy + 2.5]], ink);
        }
        break;
      }
      case 'storage': {
        const bx = x + 1, by = y + H - 9;
        D.rect(ctx, bx, by, 9, 9, D.shade(col, -0.1));
        D.rectO(ctx, bx, by, 9, 9, ink);
        D.rect(ctx, bx + 1, by + 2, 7, 2, PP.pal.white);
        D.rect(ctx, bx + 1, by + 6, 7, 2, PP.pal.cream);
        D.px(ctx, bx + 4, by + 2, ink);
        break;
      }
      default: {
        body(x + 2, y + H - 9, 7, 9);
        label(x + 3, y + H - 7, 5, 4);
      }
    }
  }

  // brush tool held at cursor (tip at x,y)
  function brushCursor(ctx, x, y, kind, t) {
    const D = PP.draw;
    x = Math.round(x); y = Math.round(y);
    if (kind === 'sponge' || kind === 'puff') {
      D.ellipse(ctx, x + 3, y + 3, 3, 3, kind === 'puff' ? PP.pal.lavL : PP.pal.peach);
      D.ellipseO(ctx, x + 3, y + 3, 3, 3, PP.pal.ink);
    } else if (kind === 'cotton') {
      D.ellipse(ctx, x + 2, y + 2, 3, 3, '#fdf8f0');
      D.ellipseO(ctx, x + 2, y + 2, 3, 3, D.shade('#fdf8f0', -0.4));
    } else if (kind === 'spray') {
      D.rect(ctx, x + 2, y, 4, 8, PP.pal.tealL);
      D.rectO(ctx, x + 2, y, 4, 8, PP.pal.ink);
      D.rect(ctx, x + 3, y - 2, 2, 2, PP.pal.cocoa);
    } else if (kind === 'pencil') {
      D.line(ctx, x + 1, y + 1, x + 7, y - 7, PP.pal.cocoaD);
      D.px(ctx, x, y, PP.pal.ink);
    } else if (kind === 'wand') {
      D.line(ctx, x + 1, y + 1, x + 6, y - 6, PP.pal.cocoa);
      D.ellipse(ctx, x + 6.5, y - 6.5, 1.5, 1.5, PP.pal.ink);
    } else {
      // brush at angle, tip at (x,y)
      D.line(ctx, x + 1, y + 1, x + 6, y - 6, PP.pal.cocoaD);
      D.rect(ctx, x, y - 1, 2, 2, PP.pal.gold);
      D.px(ctx, x, y, kind === 'detail' ? PP.pal.roseL : '#e0c8a8');
      D.px(ctx, x - 1, y + 1, '#e0c8a8');
    }
  }

  function boxSprite(ctx, x, y, opened, w = 22, h = 16) {
    const D = PP.draw;
    const card = '#c9a377', cardD = '#a5805a', ink = PP.pal.ink;
    D.rect(ctx, x, y, w, h, card);
    D.rect(ctx, x, y, w, 2, D.shade(card, 0.15));
    D.rectO(ctx, x, y, w, h, ink);
    D.rect(ctx, x + Math.floor(w / 2) - 1, y, 2, h, D.shade(card, -0.15)); // tape
    if (opened) {
      D.poly(ctx, [[x, y], [x - 4, y - 5], [x + 4, y - 3]], cardD);
      D.polyO(ctx, [[x, y], [x - 4, y - 5], [x + 4, y - 3]], ink);
      D.poly(ctx, [[x + w, y], [x + w + 4, y - 5], [x + w - 4, y - 3]], cardD);
      D.polyO(ctx, [[x + w, y], [x + w + 4, y - 5], [x + w - 4, y - 3]], ink);
      D.rect(ctx, x + 3, y + 1, w - 6, 2, '#6b5540'); // dark inside
    } else {
      D.line(ctx, x + 2, y + 4, x + w - 3, y + 4, D.shade(card, -0.25));
    }
    // paw stamp
    D.px(ctx, x + 3, y + h - 4, roseC());
    function roseC() { return PP.pal.rose; }
  }

  function coinIcon(ctx, x, y) {
    const D = PP.draw;
    D.ellipse(ctx, x, y, 3, 3, PP.pal.gold);
    D.ellipseO(ctx, x, y, 3, 3, PP.pal.ink);
    D.px(ctx, x, y - 1, PP.pal.goldL); D.px(ctx, x, y + 1, PP.pal.goldD);
  }

  function stars(ctx, x, y, n, max = 5, s = 1) {
    for (let i = 0; i < max; i++) {
      const c = i < n ? PP.pal.gold : D2().shade(PP.pal.gold, -0.55);
      PP.draw.heart(ctx, x + i * 6 * s, y, Math.max(2, s), c);
    }
  }
  function D2() { return PP.draw; }

  function plant(ctx, x, y, variant = 0, t = 0) {
    const D = PP.draw;
    const pot = variant === 1 ? PP.pal.tealD : PP.pal.roseD;
    D.poly(ctx, [[x - 5, y - 8], [x + 5, y - 8], [x + 4, y], [x - 4, y]], pot);
    D.rectO(ctx, x - 5, y - 8, 10, 8, PP.pal.ink);
    D.rect(ctx, x - 6, y - 9, 12, 2, D.shade(pot, 0.2));
    D.rectO(ctx, x - 6, y - 9, 12, 2, PP.pal.ink);
    const sway = Math.sin(t * 1.5) * 1;
    const leaf = '#6f9e5a', leafD = '#4f7a42';
    if (variant === 1) { // tall fern
      for (const dx of [-4, -1.5, 1.5, 4]) {
        D.quad([x, y - 9], [x + dx * 2 + sway, y - 20], [x + dx * 3 + sway * 2, y - 26 - Math.abs(dx)], 8)
          .forEach(p => D.px(ctx, p[0], p[1], leaf));
      }
    } else { // round bush
      D.ellipse(ctx, x + sway * 0.5, y - 14, 7, 6, leaf);
      D.ellipse(ctx, x - 3 + sway, y - 17, 4, 4, leafD);
      D.ellipse(ctx, x + 3 + sway, y - 16, 4, 3.5, D.shade(leaf, 0.15));
    }
  }

  function hangingLamp(ctx, x, t, warm = true) {
    const D = PP.draw;
    const sw = Math.sin(t * 1.2 + x) * 1;
    D.line(ctx, x, 0, x + sw, 16, PP.pal.cocoaD);
    D.poly(ctx, [[x - 6 + sw, 24], [x + 6 + sw, 24], [x + 3 + sw, 17], [x - 3 + sw, 17]], warm ? PP.pal.gold : PP.pal.tealD);
    D.polyO(ctx, [[x - 6 + sw, 24], [x + 6 + sw, 24], [x + 3 + sw, 17], [x - 3 + sw, 17]], PP.pal.ink);
    const glow = 0.25 + Math.sin(t * 3 + x * 2) * 0.05;
    ctx.fillStyle = PP.draw.rgba('#f3d491', glow);
    D.poly(ctx, [[x - 6 + sw, 24], [x + 6 + sw, 24], [x + 12 + sw, 44], [x - 12 + sw, 44]], PP.draw.rgba('#f3d491', glow));
  }

  function painting(ctx, x, y, w, h, variant) {
    const D = PP.draw;
    D.rect(ctx, x, y, w, h, PP.pal.goldD);
    D.rectO(ctx, x, y, w, h, PP.pal.ink);
    D.rect(ctx, x + 1, y + 1, w - 2, h - 2, PP.pal.cream);
    if (variant === 0) { // cat portrait
      D.ellipse(ctx, x + w / 2, y + h / 2 + 1, w / 3.2, h / 3.2, PP.pal.peachD);
      D.poly(ctx, [[x + w / 2 - 4, y + h / 2 - 3], [x + w / 2 - 2, y + h / 2 - 7], [x + w / 2, y + h / 2 - 4]], PP.pal.peachD);
      D.poly(ctx, [[x + w / 2 + 4, y + h / 2 - 3], [x + w / 2 + 2, y + h / 2 - 7], [x + w / 2, y + h / 2 - 4]], PP.pal.peachD);
      D.px(ctx, x + w / 2 - 2, y + h / 2, PP.pal.ink); D.px(ctx, x + w / 2 + 2, y + h / 2, PP.pal.ink);
    } else { // abstract
      D.rect(ctx, x + 2, y + 2, w - 4, h - 4, PP.pal.lavL);
      D.ellipse(ctx, x + w / 2 - 2, y + h / 2, 3, 3, PP.pal.rose);
      D.ellipse(ctx, x + w / 2 + 3, y + h / 2 + 2, 2, 2, PP.pal.gold);
    }
  }

  function rug(ctx, x, y, w, h) {
    const D = PP.draw;
    D.ellipse(ctx, x + w / 2, y + h / 2, w / 2, h / 2, PP.pal.rose);
    D.ellipseO(ctx, x + w / 2, y + h / 2, w / 2, h / 2, PP.pal.roseD);
    D.ellipse(ctx, x + w / 2, y + h / 2, w / 2 - 4, h / 2 - 3, PP.pal.roseL);
    for (let i = 0; i < 5; i++) D.px(ctx, x + 8 + i * ((w - 16) / 4), y + h / 2, PP.pal.white);
  }

  function register(ctx, x, y) {
    const D = PP.draw;
    D.rect(ctx, x, y, 16, 10, PP.pal.tealD);
    D.rectO(ctx, x, y, 16, 10, PP.pal.ink);
    D.rect(ctx, x + 2, y + 1, 12, 4, '#2e3a35');
    D.px(ctx, x + 4, y + 2, PP.pal.tealL); D.px(ctx, x + 6, y + 3, PP.pal.tealL);
    D.rect(ctx, x + 2, y + 6, 12, 3, PP.pal.cream);
    for (let i = 0; i < 4; i++) D.px(ctx, x + 3 + i * 3, y + 7, PP.pal.cocoa);
    D.rect(ctx, x + 5, y - 3, 6, 3, PP.pal.cocoaD); // receipt slot
    D.rect(ctx, x + 6, y - 5, 4, 2, PP.pal.white);
  }

  function sofaSprite(ctx, x, y, deluxe) {
    const D = PP.draw;
    const base = deluxe ? PP.pal.lavD : PP.pal.tealD;
    const cush = deluxe ? PP.pal.lavL : PP.pal.tealL;
    D.rect(ctx, x, y - 14, 62, 14, base);           // back
    D.rectO(ctx, x, y - 14, 62, 14, PP.pal.ink);
    D.rect(ctx, x - 4, y - 10, 6, 10, base);        // arms
    D.rectO(ctx, x - 4, y - 10, 6, 10, PP.pal.ink);
    D.rect(ctx, x + 60, y - 10, 6, 10, base);
    D.rectO(ctx, x + 60, y - 10, 6, 10, PP.pal.ink);
    D.rect(ctx, x + 2, y - 10, 28, 7, cush);        // cushions
    D.rect(ctx, x + 32, y - 10, 28, 7, cush);
    D.rectO(ctx, x + 2, y - 10, 28, 7, D.shade(base, -0.25));
    D.rectO(ctx, x + 32, y - 10, 28, 7, D.shade(base, -0.25));
    D.rect(ctx, x + 4, y, 4, 4, PP.pal.cocoaD);     // legs
    D.rect(ctx, x + 54, y, 4, 4, PP.pal.cocoaD);
  }

  function tableSprite(ctx, x, y, w, pro) {
    const D = PP.draw;
    const top = pro ? PP.pal.cream : PP.pal.beige;
    const wood = pro ? PP.pal.cocoa : PP.pal.cocoaL;
    D.rect(ctx, x, y, w, 5, top);
    D.rect(ctx, x, y + 5, w, 3, D.shade(top, -0.2));
    D.rectO(ctx, x, y, w, 8, PP.pal.ink);
    D.rect(ctx, x + 3, y + 8, 4, 14, wood);
    D.rect(ctx, x + w - 7, y + 8, 4, 14, wood);
    D.rectO(ctx, x + 3, y + 8, 4, 14, PP.pal.ink);
    D.rectO(ctx, x + w - 7, y + 8, 4, 14, PP.pal.ink);
  }

  function deskSprite(ctx, x, y, w) {
    const D = PP.draw;
    D.rect(ctx, x, y, w, 6, PP.pal.cream);
    D.rectO(ctx, x, y, w, 6, PP.pal.ink);
    D.rect(ctx, x + 2, y + 6, w - 4, 22, PP.pal.cocoa);
    D.rectO(ctx, x + 2, y + 6, w - 4, 22, PP.pal.ink);
    D.rect(ctx, x + 6, y + 10, w - 12, 6, PP.pal.cocoaL); // drawer
    D.rectO(ctx, x + 6, y + 10, w - 12, 6, PP.pal.ink);
    D.px(ctx, x + w / 2, y + 13, PP.pal.gold);
    D.rect(ctx, x + 6, y + 19, w - 12, 6, PP.pal.cocoaL);
    D.rectO(ctx, x + 6, y + 19, w - 12, 6, PP.pal.ink);
    D.px(ctx, x + w / 2, y + 22, PP.pal.gold);
  }

  PP.props = { productIcon, brushCursor, boxSprite, coinIcon, stars, plant, hangingLamp, painting, rug, register, sofaSprite, tableSprite, deskSprite };
})();