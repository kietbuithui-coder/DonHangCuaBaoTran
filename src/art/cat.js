/* Parameterized cat character renderer: full-body poses + head portraits with expressions */
(() => {
  const PP = (globalThis.PP ||= {});

  function hex2rgb(h) { return PP.draw.hex2rgb(h); }

  // ---------- full body (side/3-4 view, feet baseline at y) ----------
  function drawCat(ctx, x, y, prof, t, opts = {}) {
    const D = PP.draw;
    const pose = opts.pose || 'idle';
    const dir = opts.dir || 1;
    const walk = opts.walkPhase || 0;
    const expr = opts.expr || 'neutral';
    const sc = opts.scale || 1;
    const fur = prof.fur, fur2 = prof.fur2 || D.shade(prof.fur, -0.25), ink = PP.pal.ink;
    const light = D.mix(fur, '#ffffff', 0.5);
    x = Math.round(x); y = Math.round(y);

    const bob = pose === 'walk' ? Math.round(Math.sin(walk * 2) * 1) : Math.round(Math.sin(t * 2.2) * 0.6);
    const bodyY = y - 14 + bob;
    const headY = y - 27 + bob;

    ctx.save();
    if (dir < 0) { ctx.translate(x * 2, 0); ctx.scale(-1, 1); x = 0; }

    // tail
    const tailSway = Math.sin(t * 2.6 + (prof.seed || 0)) * 4;
    const tailC = prof.pattern === 'pointed' ? fur2 : fur;
    for (let i = 0; i < 10; i++) {
      const px = x - 8 - i * 1.1 * 1;
      const py = bodyY + 2 - Math.sin(i / 9 * Math.PI * 0.9) * 10 + tailSway * (i / 9);
      D.ellipse(ctx, px, py, 2 - i * 0.12, 2 - i * 0.12, i > 7 ? light : tailC);
    }
    D.ellipse(ctx, x - 18, bodyY - 6 + tailSway, 1.6, 1.6, light);

    // legs
    const legSwing = pose === 'walk' ? Math.sin(walk * 2) * 3 : 0;
    const legY = y - 6;
    if (pose !== 'sit') {
      D.rect(ctx, x - 5 + legSwing, legY, 3, 6 - Math.abs(legSwing) * 0.4, D.shade(fur, -0.12));
      D.rect(ctx, x + 3 - legSwing, legY, 3, 6 - Math.abs(legSwing) * 0.4, D.shade(fur, -0.12));
      D.rect(ctx, x - 5 + legSwing, y - 1, 3, 1, ink);
      D.rect(ctx, x + 3 - legSwing, y - 1, 3, 1, ink);
    }

    // body
    D.ellipse(ctx, x, bodyY + 3, 8, 10, fur);
    D.ellipse(ctx, x, bodyY + 5, 6, 7, light); // belly
    // pattern patches on body
    if (prof.pattern === 'tabby') {
      D.line(ctx, x - 6, bodyY - 2, x - 2, bodyY - 3, fur2, 2);
      D.line(ctx, x + 2, bodyY, x + 6, bodyY - 1, fur2, 2);
    } else if (prof.pattern === 'calico') {
      D.ellipse(ctx, x - 4, bodyY - 1, 3.5, 3, '#e8a355');
      D.ellipse(ctx, x + 4, bodyY + 4, 3, 2.5, fur2);
    } else if (prof.pattern === 'tuxedo') {
      D.ellipse(ctx, x, bodyY + 6, 5, 6, light);
    }

    // outfit: apron / vest
    if (opts.apron !== false && prof.outfit) {
      if (prof.outfit === 'apron') {
        D.poly(ctx, [[x - 6, bodyY - 2], [x + 6, bodyY - 2], [x + 7, bodyY + 10], [x - 7, bodyY + 10]], PP.pal.cream);
        D.rect(ctx, x - 6, bodyY - 2, 12, 1, PP.pal.rose);
        D.rect(ctx, x - 3, bodyY + 3, 6, 4, D.shade(PP.pal.cream, -0.1));
        D.rectO(ctx, x - 7, bodyY - 2, 14, 13, D.shade(PP.pal.cream, -0.35));
      } else if (prof.outfit === 'vest') {
        D.poly(ctx, [[x - 7, bodyY - 3], [x + 7, bodyY - 3], [x + 6, bodyY + 8], [x - 6, bodyY + 8]], PP.pal.tealD);
        D.line(ctx, x, bodyY - 3, x, bodyY + 8, PP.pal.teal, 1);
      } else if (prof.outfit === 'blouse') {
        D.poly(ctx, [[x - 7, bodyY - 3], [x + 7, bodyY - 3], [x + 6, bodyY + 6], [x - 6, bodyY + 6]], PP.pal.lavL);
        D.px(ctx, x - 2, bodyY, PP.pal.gold); D.px(ctx, x + 2, bodyY + 3, PP.pal.gold);
      }
    }

    // head
    const hx = x + (pose === 'walk' ? 1 : 0);
    D.ellipse(ctx, hx, headY, 9, 8, fur);
    // ears
    D.poly(ctx, [[hx - 8, headY - 3], [hx - 6, headY - 11], [hx - 1, headY - 6]], fur);
    D.poly(ctx, [[hx + 8, headY - 3], [hx + 6, headY - 11], [hx + 1, headY - 6]], fur);
    D.poly(ctx, [[hx - 6.5, headY - 4], [hx - 5.8, headY - 9], [hx - 2.5, headY - 6]], D.mix(fur, '#e89aa8', 0.65));
    D.poly(ctx, [[hx + 6.5, headY - 4], [hx + 5.8, headY - 9], [hx + 2.5, headY - 6]], D.mix(fur, '#e89aa8', 0.65));
    D.polyO(ctx, [[hx - 8, headY - 3], [hx - 6, headY - 11], [hx - 1, headY - 6]], ink);
    D.polyO(ctx, [[hx + 8, headY - 3], [hx + 6, headY - 11], [hx + 1, headY - 6]], ink);
    // head pattern
    if (prof.pattern === 'tabby') {
      D.line(ctx, hx - 3, headY - 7, hx - 2, headY - 4, fur2, 1);
      D.line(ctx, hx, headY - 8, hx, headY - 4, fur2, 1);
      D.line(ctx, hx + 3, headY - 7, hx + 2, headY - 4, fur2, 1);
    } else if (prof.pattern === 'tuxedo') {
      D.ellipse(ctx, hx, headY + 3, 6, 4.5, light);
    }
    // muzzle
    D.ellipse(ctx, hx + 1, headY + 3, 5, 3.6, light);
    // eyes (blink cycle)
    const seed = (prof.name || 'x').length * 37 + (prof.seed || 3);
    const blink = ((t * 1000 + seed * 137) % 4200) < 130;
    const closed = blink || expr === 'happy';
    for (const s of [-1, 1]) {
      const ex = hx + s * 3.5 + 1;
      if (closed) {
        D.line(ctx, ex - 1.5, headY, ex + 1.5, headY, ink, 1);
      } else if (expr === 'surprised') {
        D.ellipse(ctx, ex, headY - 1, 2, 2.4, '#fff8ee');
        D.ellipse(ctx, ex, headY - 1, 1, 1.4, ink);
      } else {
        D.ellipse(ctx, ex, headY - 1, 1.8, 2.2, prof.eye);
        D.ellipse(ctx, ex, headY - 1, 0.8, 1.2, ink);
        D.px(ctx, ex - 1, headY - 2, '#ffffff');
      }
    }
    // nose + mouth
    D.px(ctx, hx + 1, headY + 2, '#d98a94');
    if (expr === 'happy') { D.px(ctx, hx, headY + 3.5, ink); D.px(ctx, hx + 2, headY + 3.5, ink); D.px(ctx, hx + 1, headY + 4, ink); }
    else D.line(ctx, hx, headY + 3, hx + 2, headY + 3, D.shade(fur, -0.4));
    // whiskers
    D.line(ctx, hx - 5, headY + 2, hx - 10, headY + 1, 'rgba(255,252,244,0.8)');
    D.line(ctx, hx + 6, headY + 2, hx + 11, headY + 1, 'rgba(255,252,244,0.8)');

    // accessory
    if (prof.acc === 'bow') {
      D.px(ctx, hx + 5, headY - 7, PP.pal.rose); D.px(ctx, hx + 7, headY - 8, PP.pal.rose);
      D.px(ctx, hx + 5, headY - 9, PP.pal.rose); D.px(ctx, hx + 7, headY - 10, PP.pal.rose);
      D.px(ctx, hx + 6, headY - 8.5, PP.pal.roseD);
    } else if (prof.acc === 'flower') {
      D.ellipse(ctx, hx + 6, headY - 8, 2, 2, PP.pal.goldL);
      D.px(ctx, hx + 6, headY - 8, PP.pal.gold);
      D.px(ctx, hx + 4, headY - 9, PP.pal.white); D.px(ctx, hx + 8, headY - 7, PP.pal.white);
    } else if (prof.acc === 'ribbon') {
      D.line(ctx, hx - 4, headY - 8, hx + 5, headY - 9, PP.pal.lavD, 1);
    }

    // tool in paw
    if (opts.tool === 'brush') {
      D.line(ctx, x + 7, bodyY + 2, x + 12, bodyY - 4, D.shade(fur, -0.1), 2);
      D.line(ctx, x + 12, bodyY - 4, x + 15, bodyY - 9, PP.pal.cocoaD, 1);
      D.px(ctx, x + 15, bodyY - 10, PP.pal.rose); D.px(ctx, x + 16, bodyY - 10, PP.pal.rose);
    }

    ctx.restore();
  }

  // ---------- head portrait for UI (centered at x,y; size ~ s*30 px) ----------
  function drawHead(ctx, cx, cy, s, prof, t, expr = 'neutral') {
    const D = PP.draw;
    const fur = prof.fur, fur2 = prof.fur2 || D.shade(prof.fur, -0.25), ink = PP.pal.ink;
    const light = D.mix(fur, '#ffffff', 0.5);
    const r = 11 * s; // head radius
    cx = Math.round(cx); cy = Math.round(cy);

    // ears
    D.poly(ctx, [[cx - r + 1, cy - r * 0.35], [cx - r * 0.72, cy - r * 1.5], [cx - r * 0.12, cy - r * 0.82]], fur);
    D.poly(ctx, [[cx + r - 1, cy - r * 0.35], [cx + r * 0.72, cy - r * 1.5], [cx + r * 0.12, cy - r * 0.82]], fur);
    D.poly(ctx, [[cx - r * 0.78, cy - r * 0.5], [cx - r * 0.68, cy - r * 1.2], [cx - r * 0.3, cy - r * 0.8]], D.mix(fur, '#e89aa8', 0.65));
    D.poly(ctx, [[cx + r * 0.78, cy - r * 0.5], [cx + r * 0.68, cy - r * 1.2], [cx + r * 0.3, cy - r * 0.8]], D.mix(fur, '#e89aa8', 0.65));
    D.polyO(ctx, [[cx - r + 1, cy - r * 0.35], [cx - r * 0.72, cy - r * 1.5], [cx - r * 0.12, cy - r * 0.82]], ink);
    D.polyO(ctx, [[cx + r - 1, cy - r * 0.35], [cx + r * 0.72, cy - r * 1.5], [cx + r * 0.12, cy - r * 0.82]], ink);

    // head
    D.ellipse(ctx, cx, cy, r, r * 0.92, fur);
    D.ellipseO(ctx, cx, cy, r, r * 0.92, ink);
    // pattern
    if (prof.pattern === 'tabby') {
      for (const dx of [-0.3, 0, 0.3]) D.line(ctx, cx + dx * r, cy - r * 0.85, cx + dx * r * 0.6, cy - r * 0.45, fur2, Math.max(1, s));
    } else if (prof.pattern === 'tuxedo' || prof.pattern === 'bicolor') {
      D.ellipse(ctx, cx, cy + r * 0.35, r * 0.72, r * 0.55, light);
    } else if (prof.pattern === 'calico') {
      D.ellipse(ctx, cx - r * 0.45, cy - r * 0.3, r * 0.3, r * 0.25, '#e8a355');
      D.ellipse(ctx, cx + r * 0.4, cy + r * 0.15, r * 0.25, r * 0.2, fur2);
    } else if (prof.pattern === 'pointed') {
      D.ellipse(ctx, cx, cy + r * 0.4, r * 0.6, r * 0.4, fur2);
    }
    // muzzle
    D.ellipse(ctx, cx, cy + r * 0.38, r * 0.62, r * 0.42, light);

    // eyes
    const seed = (prof.name || 'x').length * 37 + (prof.seed || 3);
    const blink = ((t * 1000 + seed * 137) % 4200) < 130 && expr === 'neutral';
    const eo = r * 0.42; // eye offset x
    for (const side of [-1, 1]) {
      const ex = cx + side * eo, ey = cy - r * 0.08;
      const closedEye = blink || expr === 'happy' || (expr === 'wink' && side === 1);
      if (closedEye) {
        const arc = D.quad([ex - r * 0.24, ey], [ex, ey - r * 0.22], [ex + r * 0.24, ey], 6);
        for (const p of arc) D.px(ctx, p[0], p[1], ink);
      } else if (expr === 'surprised') {
        D.ellipse(ctx, ex, ey, r * 0.2, r * 0.26, '#fff8ee');
        D.ellipseO(ctx, ex, ey, r * 0.2, r * 0.26, ink);
        D.ellipse(ctx, ex, ey, r * 0.07, r * 0.1, ink);
      } else if (expr === 'sad') {
        D.ellipse(ctx, ex, ey, r * 0.18, r * 0.16, prof.eye);
        D.ellipse(ctx, ex, ey + r * 0.04, r * 0.08, r * 0.08, ink);
        D.line(ctx, ex - r * 0.22, ey - r * 0.3 - side * r * 0.08, ex + r * 0.22, ey - r * 0.3 + side * r * 0.08, ink, 1);
      } else {
        D.ellipse(ctx, ex, ey, r * 0.19, r * 0.24, prof.eye);
        D.ellipseO(ctx, ex, ey, r * 0.19, r * 0.24, D.shade(prof.eye, -0.4));
        D.ellipse(ctx, ex, ey, r * 0.07, r * 0.12, ink);
        D.px(ctx, ex - r * 0.08, ey - r * 0.12, '#ffffff');
        if (s > 1) D.px(ctx, ex + r * 0.06, ey + r * 0.08, 'rgba(255,255,255,0.7)');
      }
    }
    // nose + mouth
    D.poly(ctx, [[cx - r * 0.09, cy + r * 0.18], [cx + r * 0.09, cy + r * 0.18], [cx, cy + r * 0.3]], '#d98a94');
    if (expr === 'happy') {
      const sm = D.quad([cx - r * 0.22, cy + r * 0.36], [cx, cy + r * 0.56], [cx + r * 0.22, cy + r * 0.36], 8);
      for (const p of sm) D.px(ctx, p[0], p[1], ink);
    } else if (expr === 'surprised') {
      D.ellipse(ctx, cx, cy + r * 0.44, r * 0.09, r * 0.12, ink);
    } else if (expr === 'sad') {
      const sm = D.quad([cx - r * 0.2, cy + r * 0.5], [cx, cy + r * 0.36], [cx + r * 0.2, cy + r * 0.5], 8);
      for (const p of sm) D.px(ctx, p[0], p[1], ink);
    } else if (expr === 'talk') {
      const open = Math.sin(t * 14) > 0;
      D.ellipse(ctx, cx, cy + r * 0.42, r * 0.1, open ? r * 0.14 : r * 0.05, ink);
    } else {
      D.line(ctx, cx - r * 0.1, cy + r * 0.4, cx + r * 0.1, cy + r * 0.4, ink, 1);
    }
    // whiskers
    for (const side of [-1, 1]) {
      D.line(ctx, cx + side * r * 0.5, cy + r * 0.3, cx + side * r * 1.05, cy + r * 0.2, 'rgba(255,252,244,0.85)');
      D.line(ctx, cx + side * r * 0.5, cy + r * 0.44, cx + side * r * 1.05, cy + r * 0.5, 'rgba(255,252,244,0.85)');
    }
    // accessory
    if (prof.acc === 'bow') {
      const bx = cx + r * 0.55, by = cy - r * 0.75;
      D.px(ctx, bx - 1, by, PP.pal.rose); D.px(ctx, bx + 1, by, PP.pal.rose);
      D.px(ctx, bx - 1, by - 1, PP.pal.rose); D.px(ctx, bx + 1, by - 1, PP.pal.rose);
      D.px(ctx, bx, by - 0.5, PP.pal.roseD);
    }
  }

  PP.cat = { drawCat, drawHead };
})();