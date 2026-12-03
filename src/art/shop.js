/* SHOP SCENE renderer: side-view interior with depth planes, day-night light, live inventory shelves */
(() => {
  const PP = (globalThis.PP ||= {});
  const D = () => PP.draw;

  const L = {
    floorY: 196,
    door: { x: 8, y: 64, w: 46, h: 132 },
    window: { x: 70, y: 44, w: 72, h: 76 },
    shelf: { x: 152, y: 64, w: 88, h: 76 },
    mirror: { x: 254, y: 28, w: 88, h: 94 },
    table: { x: 250, y: 152, w: 94 },
    desk: { x: 362, y: 152, w: 106 },
    sofa: { x: 64, y: 212 },
    queue: [{ x: 152, y: 218 }, { x: 186, y: 218 }, { x: 220, y: 218 }, { x: 254, y: 218 }],
    counter: { x: 340, y: 220 },
    boxes: { x: 438, y: 232 },
    lamps: [120, 240, 360],
    artistX: 416, artistY: 168,
  };

  function skyColors(clock) {
    const h = clock / 60;
    if (h < 10) return { top: '#a8c8e8', bot: '#f0d8c0', sun: '#f7e3b0', name: 'morning' };
    if (h < 15) return { top: '#8ab8e8', bot: '#cfe4f0', sun: '#fff3c9', name: 'day' };
    if (h < 17) return { top: '#e8a870', bot: '#f7d8a8', sun: '#ffd9a0', name: 'afternoon' };
    return { top: '#9682bd', bot: '#e8a870', sun: '#f7c8b4', name: 'evening' };
  }

  function drawWall(ctx, S, t) {
    const d = D(); const pal = PP.pal;
    const wallpaper = PP.state.hasUpgrade(S, 'wall_paper');
    d.rect(ctx, 0, 0, 480, L.floorY, wallpaper ? '#f2d8d4' : pal.cream);
    // subtle stripes
    ctx.fillStyle = wallpaper ? d.rgba('#c98b8b', 0.10) : d.rgba('#e8d3b4', 0.5);
    for (let x = 6; x < 480; x += 16) ctx.fillRect(x, 0, 4, L.floorY - 8);
    if (wallpaper) { // little roses
      for (let x = 14; x < 480; x += 32) for (let y = 20; y < 150; y += 40) {
        d.px(ctx, x, y, '#c98b8b'); d.px(ctx, x + 1, y + 1, '#a76b6b'); d.px(ctx, x - 1, y + 1, '#e0b3b3');
      }
    }
    // wainscot
    d.rect(ctx, 0, 150, 480, 40, pal.beige);
    d.rect(ctx, 0, 150, 480, 2, pal.beigeD);
    for (let x = 10; x < 480; x += 26) {
      d.rectO(ctx, x, 156, 20, 28, d.shade(pal.beige, -0.12));
    }
    // baseboard
    d.rect(ctx, 0, 190, 480, 6, pal.cocoa);
    d.rect(ctx, 0, 190, 480, 1, d.shade(pal.cocoa, 0.2));
  }

  function drawFloor(ctx, S, t) {
    const d = D(); const pal = PP.pal;
    const herring = PP.state.hasUpgrade(S, 'floor_wood');
    d.rect(ctx, 0, L.floorY, 480, 270 - L.floorY, herring ? '#b98d63' : '#c9a377');
    // planks
    for (let y = L.floorY + 10; y < 270; y += 13) {
      d.line(ctx, 0, y, 480, y, d.shade('#c9a377', -0.18));
      const off = ((y / 13) | 0) % 2 ? 24 : 0;
      for (let x = off; x < 480; x += 48) d.line(ctx, x, y, x, y + 13, d.shade('#c9a377', -0.12));
    }
    d.rect(ctx, 0, L.floorY, 480, 2, d.shade('#c9a377', -0.3));
    if (herring) {
      ctx.fillStyle = d.rgba('#8a6248', 0.18);
      for (let x = 0; x < 480; x += 12) for (let y = L.floorY + 4; y < 270; y += 8) {
        if (((x / 12 + y / 8) | 0) % 2) ctx.fillRect(x, y, 6, 3);
      }
    }
  }

  function drawWindow(ctx, S, t, fx) {
    const d = D(); const pal = PP.pal; const w = L.window;
    const sky = skyColors(S.clock);
    // frame
    d.rect(ctx, w.x - 3, w.y - 3, w.w + 6, w.h + 6, pal.cocoa);
    d.rectO(ctx, w.x - 3, w.y - 3, w.w + 6, w.h + 6, pal.ink);
    // sky
    d.gradRect(ctx, w.x, w.y, w.w, w.h, sky.top, sky.bot, 5);
    // sun / clouds
    const sunY = w.y + 14 + Math.sin((S.clock - 540) / 480 * Math.PI) * -6 + 8;
    d.ellipse(ctx, w.x + 52, sunY, 6, 6, sky.sun);
    d.ellipse(ctx, w.x + 52, sunY, 8, 8, d.rgba('#fff3c9', 0.25));
    // rooftops
    const rc = d.shade(sky.top, -0.25);
    d.poly(ctx, [[w.x, w.y + w.h], [w.x, w.y + w.h - 18], [w.x + 14, w.y + w.h - 26], [w.x + 28, w.y + w.h - 16], [w.x + 28, w.y + w.h]], rc);
    d.poly(ctx, [[w.x + 34, w.y + w.h], [w.x + 34, w.y + w.h - 14], [w.x + 48, w.y + w.h - 22], [w.x + 62, w.y + w.h - 12], [w.x + 72, w.y + w.h - 18], [w.x + 72, w.y + w.h]], d.shade(rc, 0.12));
    // window cat silhouette (a neighbor!)
    if (Math.sin(t * 0.3) > 0.6) {
      d.ellipse(ctx, w.x + 16, w.y + w.h - 30, 3, 3.4, d.shade(rc, -0.3));
      d.poly(ctx, [[w.x + 13.5, w.y + w.h - 32], [w.x + 14.5, w.y + w.h - 36], [w.x + 16, w.y + w.h - 33]], d.shade(rc, -0.3));
      d.poly(ctx, [[w.x + 18.5, w.y + w.h - 32], [w.x + 17.5, w.y + w.h - 36], [w.x + 16, w.y + w.h - 33]], d.shade(rc, -0.3));
    }
    // bars
    d.rect(ctx, w.x + w.w / 2 - 1, w.y, 2, w.h, pal.cocoa);
    d.rect(ctx, w.x, w.y + w.h / 2 - 1, w.w, 2, pal.cocoa);
    d.rectO(ctx, w.x, w.y, w.w, w.h, pal.ink);
    // curtains
    const curt = PP.state.hasUpgrade(S, 'curtain');
    const cw = curt ? 14 : 9;
    const sway = Math.sin(t * 1.1) * 1;
    for (const side of [0, 1]) {
      const cx = side === 0 ? w.x - 4 : w.x + w.w + 4 - cw;
      d.poly(ctx, [[cx, w.y - 4], [cx + cw, w.y - 4], [cx + cw + sway, w.y + w.h + 6], [cx + sway, w.y + w.h + 6]], curt ? d.rgba('#fff8ee', 0.85) : pal.roseL);
      d.rectO(ctx, cx, w.y - 4, cw, 4, curt ? pal.lavL : pal.rose);
    }
    d.rect(ctx, w.x - 6, w.y - 6, w.w + 12, 3, pal.cocoaD);
    // sunbeam
    const beamA = sky.name === 'evening' ? 0.05 : sky.name === 'day' ? 0.10 : 0.08;
    const skew = sky.name === 'morning' ? 40 : sky.name === 'evening' ? -30 : 8;
    ctx.fillStyle = d.rgba('#f7e3b0', beamA);
    d.poly(ctx, [[w.x + 4, w.y + 6], [w.x + w.w - 4, w.y + 6], [w.x + w.w + 30 + skew, 250], [w.x - 10 + skew, 250]], ctx.fillStyle);
    // dust motes in beam
    for (let i = 0; i < 6; i++) {
      const px2 = w.x + 10 + ((i * 37 + Math.floor(t * 6)) % (w.w + 20)) + skew * ((t * 0.2 + i * 0.3) % 1);
      const py = w.y + 14 + ((i * 53 + Math.floor(t * 9)) % 120);
      d.px(ctx, px2, py, d.rgba('#fff3c9', 0.5));
    }
  }

  function drawDoor(ctx, S, t, fx) {
    const d = D(); const pal = PP.pal; const dr = L.door;
    d.rect(ctx, dr.x - 3, dr.y - 6, dr.w + 6, dr.h + 6, pal.cocoa);
    d.rectO(ctx, dr.x - 3, dr.y - 6, dr.w + 6, dr.h + 6, pal.ink);
    const open = fx.doorOpen;
    if (open) {
      // dark beyond + swinging panel
      d.rect(ctx, dr.x, dr.y, dr.w, dr.h, '#3a2c38');
      d.rect(ctx, dr.x, dr.y, dr.w, dr.h, d.rgba('#f7e3b0', 0.1));
      const swing = Math.min(1, fx.doorT * 3);
      const dw = Math.round(dr.w * (1 - swing * 0.75));
      d.rect(ctx, dr.x, dr.y, dw, dr.h, pal.beige);
      d.rectO(ctx, dr.x, dr.y, dw, dr.h, pal.ink);
      d.rect(ctx, dr.x + 4, dr.y + 6, dw - 8, 30, d.rgba('#a8c8e8', 0.7));
      d.rectO(ctx, dr.x + 4, dr.y + 6, dw - 8, 30, pal.ink);
    } else {
      d.rect(ctx, dr.x, dr.y, dr.w, dr.h, pal.beige);
      d.rectO(ctx, dr.x, dr.y, dr.w, dr.h, pal.ink);
      d.rect(ctx, dr.x + 6, dr.y + 8, dr.w - 12, 34, d.rgba('#a8c8e8', 0.75));
      d.rectO(ctx, dr.x + 6, dr.y + 8, dr.w - 12, 34, pal.ink);
      d.line(ctx, dr.x + 6, dr.y + 25, dr.x + dr.w - 6, dr.y + 25, pal.ink);
      d.line(ctx, dr.x + dr.w / 2, dr.y + 8, dr.x + dr.w / 2, dr.y + 42, pal.ink);
      d.ellipse(ctx, dr.x + dr.w - 7, dr.y + 70, 2, 2, pal.gold); // handle
      d.rect(ctx, dr.x + 10, dr.y + 52, dr.w - 20, 10, pal.cream); // sign
      d.rectO(ctx, dr.x + 10, dr.y + 52, dr.w - 20, 10, pal.ink);
      PP.font.draw(ctx, S.open ? 'OPEN' : 'SHUT', dr.x + dr.w / 2, dr.y + 54, pal.cocoaD, { align: 'c' });
    }
    // bell above door
    const bellSwing = fx.doorT > 0 ? Math.sin(fx.doorT * 22) * 2 * Math.max(0, 1 - fx.doorT) : 0;
    const bx = dr.x + dr.w / 2 + bellSwing;
    d.line(ctx, dr.x + dr.w / 2, dr.y - 6, bx, dr.y - 1, pal.cocoaD);
    d.ellipse(ctx, bx, dr.y + 1, 3.5, 3, pal.gold);
    d.ellipseO(ctx, bx, dr.y + 1, 3.5, 3, pal.ink);
    d.px(ctx, bx, dr.y + 4, pal.goldD);
    if (fx.doorT > 0 && fx.doorT < 0.8) {
      PP.font.draw(ctx, '♪', bx + 6, dr.y - 6, pal.gold, { alpha: 1 - fx.doorT });
    }
  }

  function drawShelfUnit(ctx, S, t) {
    const d = D(); const pal = PP.pal; const sh = L.shelf;
    // backboard
    d.rect(ctx, sh.x, sh.y, sh.w, sh.h, pal.cocoaL);
    d.rectO(ctx, sh.x, sh.y, sh.w, sh.h, pal.ink);
    d.rect(ctx, sh.x + 2, sh.y + 2, sh.w - 4, sh.h - 4, d.shade(pal.cocoaL, 0.12));
    // shelf boards
    const rows = 3;
    for (let r = 1; r <= rows; r++) {
      const sy = sh.y + Math.round(r * sh.h / (rows + 1));
      d.rect(ctx, sh.x + 2, sy, sh.w - 4, 3, pal.cocoa);
      d.rect(ctx, sh.x + 2, sy, sh.w - 4, 1, d.shade(pal.cocoa, 0.25));
    }
    // products on shelves = REAL owned inventory
    const owned = PP.products.list.filter(p => (S.inv[p.id] || 0) > 0 && !p.tool && p.cat !== 'storage')
      .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
    const perRow = 5;
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      const sy = sh.y + Math.round((r + 1) * sh.h / (rows + 1));
      for (let c = 0; c < perRow && idx < owned.length; c++, idx++) {
        const p = owned[idx];
        PP.props.productIcon(ctx, sh.x + 5 + c * 17, sy - 16, p, 1);
      }
      if (idx >= owned.length && r === 0) {
        PP.font.draw(ctx, 'STOCK', sh.x + sh.w / 2, sh.y + 12, d.rgba('#4a3229', 0.5), { align: 'c' });
      }
    }
    // little price tag & plant on top handled by decor
  }

  function drawMirror(ctx, S, t) {
    const d = D(); const pal = PP.pal; const m = L.mirror;
    const gilt = PP.state.hasUpgrade(S, 'mirror_t2');
    const frame = gilt ? pal.goldD : pal.cocoa;
    // frame
    d.rect(ctx, m.x - 4, m.y - 4, m.w + 8, m.h + 8, frame);
    d.rectO(ctx, m.x - 4, m.y - 4, m.w + 8, m.h + 8, pal.ink);
    if (gilt) {
      d.rect(ctx, m.x - 2, m.y - 2, m.w + 4, 2, pal.goldL);
      d.ellipse(ctx, m.x + m.w / 2, m.y - 6, 5, 4, pal.gold);
      d.ellipseO(ctx, m.x + m.w / 2, m.y - 6, 5, 4, pal.ink);
    }
    // glass
    d.gradRect(ctx, m.x, m.y, m.w, m.h, '#cfe0e4', '#9fb8c2', 4);
    // reflection sheen sweep
    const sweep = ((t * 12) % (m.w + 60)) - 30;
    ctx.fillStyle = d.rgba('#ffffff', 0.12);
    d.poly(ctx, [[m.x + sweep, m.y + m.h], [m.x + sweep + 16, m.y], [m.x + sweep + 26, m.y], [m.x + sweep + 10, m.y + m.h]], ctx.fillStyle);
    // faint artist reflection
    ctx.fillStyle = d.rgba('#6b8a94', 0.3);
    d.ellipse(ctx, m.x + m.w / 2, m.y + m.h - 26, 12, 13, ctx.fillStyle);
    d.poly(ctx, [[m.x + m.w / 2 - 10, m.y + m.h - 34], [m.x + m.w / 2 - 6, m.y + m.h - 44], [m.x + m.w / 2 - 1, m.y + m.h - 36]], ctx.fillStyle);
    d.poly(ctx, [[m.x + m.w / 2 + 10, m.y + m.h - 34], [m.x + m.w / 2 + 6, m.y + m.h - 44], [m.x + m.w / 2 + 1, m.y + m.h - 36]], ctx.fillStyle);
    d.rectO(ctx, m.x, m.y, m.w, m.h, pal.ink);
    // bulbs
    const n = 9;
    for (let i = 0; i < n; i++) {
      const bx = m.x + 4 + i * ((m.w - 8) / (n - 1));
      const on = 0.75 + Math.sin(t * 3 + i * 1.7) * 0.25;
      d.ellipse(ctx, bx, m.y - 8, 2.5, 2.5, d.rgba('#f7e3b0', on));
      d.ellipseO(ctx, bx, m.y - 8, 2.5, 2.5, pal.ink);
      ctx.fillStyle = d.rgba('#f3d491', 0.12 * on);
      d.ellipse(ctx, bx, m.y - 8, 5, 5, ctx.fillStyle);
    }
  }

  function drawStation(ctx, S, t) {
    const d = D(); const pal = PP.pal; const tb = L.table;
    const pro = PP.state.hasUpgrade(S, 'table_t2');
    PP.props.tableSprite(ctx, tb.x, tb.y, tb.w, pro);
    // props on table: palette, brush cup, bottles, towel
    d.rect(ctx, tb.x + 8, tb.y - 5, 14, 5, pal.cocoaD); // palette
    d.rectO(ctx, tb.x + 8, tb.y - 5, 14, 5, pal.ink);
    for (let i = 0; i < 4; i++) d.px(ctx, tb.x + 10 + i * 3, tb.y - 3, ['#e8d3ba', '#c98b8b', '#b9a7d6', '#e8b85c'][i]);
    // brush cup
    d.rect(ctx, tb.x + 28, tb.y - 9, 7, 9, pal.tealD);
    d.rectO(ctx, tb.x + 28, tb.y - 9, 7, 9, pal.ink);
    for (let i = 0; i < 3; i++) {
      d.line(ctx, tb.x + 29 + i * 2, tb.y - 9, tb.x + 28 + i * 2.5, tb.y - 15 - i, pal.cocoaD);
      d.px(ctx, tb.x + 28 + i * 2.5, tb.y - 16 - i, pal.rose);
    }
    // owned bottles
    const owned = PP.products.list.filter(p => (S.inv[p.id] || 0) > 0 && ['lipstick', 'blush', 'highlighter'].includes(p.cat)).slice(0, 2);
    owned.forEach((p, i) => PP.props.productIcon(ctx, tb.x + 44 + i * 12, tb.y - 14, p, 1));
    // towel
    d.rect(ctx, tb.x + tb.w - 22, tb.y - 4, 16, 4, pal.white);
    d.rectO(ctx, tb.x + tb.w - 22, tb.y - 4, 16, 4, d.shade(pal.white, -0.3));
    d.rect(ctx, tb.x + tb.w - 22, tb.y - 2, 16, 1, pal.lavL);
    // stool
    const sx = tb.x + tb.w / 2 - 8;
    d.ellipse(ctx, sx + 8, tb.y + 26, 9, 4, pal.roseD);
    d.ellipseO(ctx, sx + 8, tb.y + 26, 9, 4, pal.ink);
    d.rect(ctx, sx + 6, tb.y + 29, 4, 14, pal.cocoaD);
    d.rectO(ctx, sx + 6, tb.y + 29, 4, 14, pal.ink);
    d.line(ctx, sx + 2, tb.y + 40, sx + 14, tb.y + 40, pal.cocoaD, 2);
  }

  function drawReception(ctx, S, t, fx) {
    const d = D(); const pal = PP.pal; const dk = L.desk;
    // artist behind desk
    if (fx.artist) PP.cat.drawCat(ctx, L.artistX, L.artistY + 22, fx.artist, t, { pose: 'idle', dir: -1, tool: fx.artistTool ? 'brush' : null });
    PP.props.deskSprite(ctx, dk.x, dk.y, dk.w);
    // register
    PP.props.register(ctx, dk.x + 8, dk.y - 12);
    // ledger book
    d.rect(ctx, dk.x + 30, dk.y - 5, 12, 5, pal.roseD);
    d.rectO(ctx, dk.x + 30, dk.y - 5, 12, 5, pal.ink);
    d.rect(ctx, dk.x + 32, dk.y - 4, 8, 1, pal.white);
    // bell
    d.ellipse(ctx, dk.x + 50, dk.y - 2, 3, 2.5, pal.gold);
    d.ellipseO(ctx, dk.x + 50, dk.y - 2, 3, 2.5, pal.ink);
    // computer upgrade
    if (PP.state.hasUpgrade(S, 'computer')) {
      d.rect(ctx, dk.x + 62, dk.y - 16, 18, 12, pal.cocoaD);
      d.rectO(ctx, dk.x + 62, dk.y - 16, 18, 12, pal.ink);
      d.rect(ctx, dk.x + 64, dk.y - 14, 14, 8, '#2e4a44');
      const scan = Math.floor(t * 2) % 4;
      d.rect(ctx, dk.x + 65, dk.y - 13 + scan * 2, 12, 1, pal.tealL);
      d.rect(ctx, dk.x + 68, dk.y - 4, 12, 2, pal.cocoaD);
    }
    // vase decor
    const placed = S.upgrades.placed;
    for (const spot in placed) {
      if (placed[spot] === 'dec_vase') {
        const vx = dk.x + 92, vy = dk.y;
        d.poly(ctx, [[vx - 3, vy - 8], [vx + 3, vy - 8], [vx + 2, vy], [vx - 2, vy]], pal.lavL);
        d.rectO(ctx, vx - 3, vy - 8, 6, 8, pal.ink);
        for (const [dx, dy] of [[-3, -6], [0, -8], [3, -5]]) {
          d.px(ctx, vx + dx, vy + dy, pal.white);
          d.px(ctx, vx + dx, vy + dy - 1, pal.gold);
        }
      }
    }
  }

  function drawDecor(ctx, S, t) {
    const d = D(); const pal = PP.pal;
    const placed = S.upgrades.placed;
    for (const spot in placed) {
      const u = PP.upgrades.byId[placed[spot]];
      if (!u) continue;
      const sp = PP.decorSpots.find(x => x.id === spot);
      if (!sp) continue;
      const x = sp.x, y = sp.y;
      switch (u.id) {
        case 'dec_plant': PP.props.plant(ctx, x + 4, y + 8, 0, t); break;
        case 'dec_books':
          d.rect(ctx, x, y, 14, 8, pal.cocoaD); d.rectO(ctx, x, y, 14, 8, pal.ink);
          for (let i = 0; i < 4; i++) d.rect(ctx, x + 1 + i * 3, y + 1, 2, 6, [pal.rose, pal.teal, pal.gold, pal.lavD][i]);
          break;
        case 'dec_painting': PP.props.painting(ctx, x, y, 20, 16, 0); break;
        case 'dec_poster': PP.props.painting(ctx, x, y, 16, 22, 1); break;
        case 'dec_rug': PP.props.rug(ctx, x - 40, y - 8, 90, 26); break;
        case 'dec_lamp': {
          const glow = 0.3 + Math.sin(t * 2) * 0.08;
          d.ellipse(ctx, x, y - 6, 5, 6, pal.lavL);
          d.ellipseO(ctx, x, y - 6, 5, 6, pal.ink);
          d.rect(ctx, x - 1, y, 2, 6, pal.cocoaD);
          ctx.fillStyle = d.rgba('#b9a7d6', glow);
          d.ellipse(ctx, x, y - 6, 9, 10, ctx.fillStyle);
          break;
        }
        case 'dec_fairy': {
          for (let i = 0; i < 7; i++) {
            const fx2 = x - 10 + i * 8;
            const on = Math.sin(t * 2.4 + i * 1.3) > -0.2;
            d.px(ctx, fx2, y + (i % 2), on ? pal.goldL : pal.goldD);
          }
          break;
        }
      }
    }
  }

  function drawStaffAndClients(ctx, S, t, ents, fx) {
    const d = D();
    // staff
    for (const st of S.staff) {
      const pos = { assistant: { x: 268, y: 214 }, receptionist: { x: 386, y: 178 }, inventory: { x: 176, y: 214 }, cleaner: { x: 320, y: 236 } }[st.role];
      if (!pos) continue;
      if (st.role === 'receptionist') {
        PP.cat.drawCat(ctx, pos.x, pos.y, st.prof || S.player, t, { pose: 'behind', dir: 1, apron: false });
      } else {
        PP.cat.drawCat(ctx, pos.x, pos.y, st.prof || { fur: '#b8b4bc', fur2: '#8a868f', pattern: 'solid', eye: '#8ab4e8', name: st.name }, t, { pose: st.role === 'cleaner' ? 'walk' : 'idle', dir: st.role === 'inventory' ? 1 : -1, walkPhase: t * 4, apron: st.role !== 'assistant' });
      }
    }
    // customers (sorted by y for depth)
    const sorted = ents.slice().sort((a, b) => a.y - b.y);
    for (const ent of sorted) {
      PP.cat.drawCat(ctx, ent.x, ent.y, ent.prof, t, {
        pose: ent.pose || 'idle', dir: ent.dir || 1, walkPhase: ent.walkPhase || 0, expr: ent.expr || 'neutral',
      });
      // patience bubble for waiting clients
      if (ent.showPatience && ent.patience !== undefined) {
        const bw = 18;
        const frac = Math.max(0, ent.patience);
        d.rect(ctx, ent.x - bw / 2 - 1, ent.y - 44, bw + 2, 4, 'rgba(43,29,38,0.5)');
        const col = frac > 0.5 ? '#7ba05b' : frac > 0.25 ? '#e8b85c' : '#c9556b';
        d.rect(ctx, ent.x - bw / 2, ent.y - 43, Math.round(bw * frac), 2, col);
      }
      // request bubble
      if (ent.bubble) {
        const bx = ent.x + 10, by = ent.y - 52;
        d.rect(ctx, bx, by, 14, 12, '#fff8ee');
        d.rectO(ctx, bx, by, 14, 12, '#2b1d26');
        d.poly(ctx, [[bx + 2, by + 12], [bx + 5, by + 16], [bx + 6, by + 12]], '#fff8ee');
        PP.font.draw(ctx, ent.bubble, bx + 3, by + 3, '#6b4a3a');
        d.px(ctx, bx + 2, by + 12, '#2b1d26');
      }
    }
  }

  function drawBoxes(ctx, S, t) {
    const d = D();
    const ready = PP.orders.readyOrders(S);
    if (ready.length) {
      const bx = L.boxes.x, by = L.boxes.y;
      for (let i = 0; i < Math.min(3, ready.length); i++) {
        PP.props.boxSprite(ctx, bx + (i % 2) * 6, by - i * 10, false, 24, 16);
      }
      const pulse = Math.sin(t * 4) > 0;
      if (pulse) {
        d.rect(ctx, bx + 8, by - 34, 9, 11, '#c9556b');
        d.rectO(ctx, bx + 8, by - 34, 9, 11, '#2b1d26');
        PP.font.draw(ctx, '!', bx + 11, by - 32, '#fff8ee');
      }
    }
  }

  function drawAmbience(ctx, S, t, fx) {
    const d = D();
    // hanging lamps
    for (const lx of L.lamps) PP.props.hangingLamp(ctx, lx, t + lx);
    // evening warmth
    const h = S.clock / 60;
    if (h > 16.5) {
      ctx.fillStyle = d.rgba('#4a3260', Math.min(0.14, (h - 16.5) * 0.09));
      ctx.fillRect(0, 0, 480, 270);
    }
    // vignette
    ctx.fillStyle = d.rgba('#2b1d26', 0.05);
    ctx.fillRect(0, 0, 480, 3); ctx.fillRect(0, 267, 480, 3);
    ctx.fillRect(0, 0, 3, 270); ctx.fillRect(477, 0, 3, 270);
  }

  // full scene
  function drawScene(ctx, S, t, ents, fx) {
    fx = fx || {};
    drawWall(ctx, S, t);
    drawFloor(ctx, S, t);
    drawWindow(ctx, S, t, fx);
    drawDoor(ctx, S, t, fx);
    drawShelfUnit(ctx, S, t);
    drawMirror(ctx, S, t);
    drawDecor(ctx, S, t);
    drawStation(ctx, S, t);
    drawReception(ctx, S, t, fx);
    drawBoxes(ctx, S, t);
    drawStaffAndClients(ctx, S, t, ents || [], fx);
    drawAmbience(ctx, S, t, fx);
  }

  // hotspots for interaction
  function hotspots(S) {
    return [
      { id: 'mirror', x: 250, y: 28, w: 96, h: 124, label: 'Makeup Station - seat a client' },
      { id: 'shelf', x: 150, y: 62, w: 92, h: 82, label: 'Product Shelves - inventory' },
      { id: 'register', x: 366, y: 136, w: 40, h: 26, label: 'Register - finances' },
      { id: 'computer', x: PP.state.hasUpgrade(S, 'computer') ? 420 : 424, y: 132, w: 26, h: 24, label: 'Management Computer - suppliers & orders' },
      { id: 'boxes', x: L.boxes.x - 4, y: L.boxes.y - 36, w: 40, h: 44, label: 'Deliveries - receive boxes' },
      { id: 'sofa', x: 56, y: 168, w: 78, h: 50, label: 'Waiting Sofa' },
      { id: 'door', x: 4, y: 58, w: 54, h: 142, label: 'Front Door' },
      { id: 'table', x: 248, y: 146, w: 98, h: 40, label: 'Makeup Table - clean tools' },
    ];
  }

  PP.shop = { L, drawScene, hotspots, skyColors };
})();