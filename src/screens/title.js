/* Title screen: menu, character customization, help, settings */
(() => {
  const PP = (globalThis.PP ||= {});
  const D = () => PP.draw;

  const COATS = [
    ['#e8a355', '#c77f3a', 'tabby'], ['#f2ede4', '#d8cfc0', 'solid'],
    ['#4a4448', '#332e33', 'solid'], ['#f2ede4', '#3a3438', 'tuxedo'],
    ['#e8a355', '#4a4448', 'calico'], ['#b8b4bc', '#8a868f', 'solid'],
    ['#8a6248', '#6b4a35', 'tabby'], ['#f7d9b8', '#e8b88f', 'pointed'],
    ['#d8d4cc', '#b8b0a4', 'tuxedo'], ['#5a4a52', '#42343c', 'pointed'],
    ['#e8c8a0', '#c9a37a', 'bicolor'], ['#9b8a7f', '#7a6a60', 'tabby'],
  ];
  const EYES = ['#6fa8a0', '#8ab4e8', '#a8c96f', '#e8b85c', '#9682bd', '#c98b6b', '#5f8a5a', '#b98a9b'];
  const ACCS = ['bow', 'ribbon', 'flower', 'none'];
  const OUTFITS = ['apron', 'vest', 'blouse'];
  const NAME_POOL = ['Mocha', 'Clove', 'Saffron', 'Willow', 'Juniper', 'Hazel', 'Cinnamon', 'Poppy', 'Maple', 'Olive'];

  const sc = {
    state: 'menu',
    cust: null,
    nameIdx: 0,
    sparkles: [],
    t: 0,
  };

  function rndCust() {
    const rng = PP.rngNow();
    const c = rng.pick(COATS);
    return {
      name: rng.pick(NAME_POOL), fur: c[0], fur2: c[1], pattern: c[2],
      eye: rng.pick(EYES), acc: rng.pick(ACCS), outfit: rng.pick(OUTFITS),
    };
  }

  PP.SCENES.title = {
    enter() {
      PP.cursorKind = 'arrow';
      sc.state = 'menu';
      sc.cust = sc.cust || rndCust();
      PP.audio.startMusic();
      for (let i = 0; i < 14; i++) {
        sc.sparkles.push({ x: Math.random() * 480, y: Math.random() * 270, s: 0.2 + Math.random() * 0.5, p: Math.random() * 6 });
      }
    },
    update(dt) {
      sc.t += dt;
      for (const sp of sc.sparkles) {
        sp.y -= sp.s * dt * 8;
        if (sp.y < -4) { sp.y = 274; sp.x = Math.random() * 480; }
      }
    },
    onKey(key) {
      if (sc.state === 'new') {
        if (key === 'Backspace') sc.cust.name = sc.cust.name.slice(0, -1);
        else if (key === 'Escape') sc.state = 'menu';
        else if (/^[a-zA-Z]$/.test(key) && sc.cust.name.length < 10) sc.cust.name += key;
        else if (key === 'Enter') startGame();
      } else if (key === 'Escape' && sc.state !== 'menu') sc.state = 'menu';
    },
    onDown(x, y) {
      if (sc.state === 'new') {
        // click outside buttons does nothing
      }
    },
    draw(ctx) {
      const d = D(); const pal = PP.pal;
      // background: warm gradient + bokeh
      d.gradRect(ctx, 0, 0, 480, 270, '#3a2a3e', '#6b4a5a', 6);
      d.gradRect(ctx, 0, 180, 480, 90, '#6b4a5a', '#8a6670', 4);
      for (const sp of sc.sparkles) {
        const a = 0.25 + Math.sin(sc.t * 2 + sp.p) * 0.2;
        d.px(ctx, sp.x, sp.y, d.rgba('#f3d491', a));
        if (sp.s > 0.5) { d.px(ctx, sp.x - 1, sp.y, d.rgba('#f3d491', a * 0.6)); d.px(ctx, sp.x + 1, sp.y, d.rgba('#f3d491', a * 0.6)); }
      }
      // hanging banner
      d.rect(ctx, 0, 0, 480, 4, pal.cocoaD);

      if (sc.state === 'menu') drawMenu(ctx);
      else if (sc.state === 'new') drawNew(ctx);
      else if (sc.state === 'help') drawHelp(ctx);
      else if (sc.state === 'settings') drawSettings(ctx);
    },
  };

  function drawMenu(ctx) {
    const d = D(); const pal = PP.pal;
    // logo plaque
    d.rect(ctx, 90, 26, 300, 58, d.rgba('#2e2029', 0.55));
    d.rectO(ctx, 90, 26, 300, 58, pal.goldD);
    d.rectO(ctx, 92, 28, 296, 54, d.rgba('#e8b85c', 0.35));
    PP.font.draw(ctx, 'PAWDER & PURR', 240, 36, pal.goldL, { align: 'c', scale: 3, shadow: '#4a3229' });
    PP.font.draw(ctx, PP.t('THE FELINE BEAUTY STUDIO'), 240, 62, pal.cream, { align: 'c', scale: 1 });
    d.heart(ctx, 104, 55, 3, pal.rose); d.heart(ctx, 376, 55, 3, pal.rose);

    // mascot
    const t = sc.t;
    PP.cat.drawHead(ctx, 240, 132, 1.6, { ...sc.cust, name: sc.cust.name }, t, Math.sin(t * 0.7) > 0.86 ? 'happy' : 'neutral');
    // floating cosmetics around mascot
    const items = PP.products.list.filter(p => ['lipstick', 'blush', 'brushes', 'eyeshadow', 'gloss'].includes(p.cat));
    for (let i = 0; i < 5; i++) {
      const p = items[(i * 17 + 3) % items.length];
      const ang = t * 0.5 + i * 1.256;
      const ix = 240 + Math.cos(ang) * 86, iy = 132 + Math.sin(ang) * 34;
      PP.props.productIcon(ctx, ix - 5, iy - 8, p, 1);
    }

    const bw = 150, bx = 240 - bw / 2;
    let by = 186;
    PP.ui.button(ctx, bx, by, bw, 14, PP.t('NEW GAME'), { style: 'primary' }, () => { sc.state = 'new'; sc.cust = rndCust(); });
    by += 18;
    const meta = PP.save.meta();
    PP.ui.button(ctx, bx, by, bw, 14, meta ? `${PP.t('CONTINUE')} - ${PP.t('DAY')} ${meta.day}` : PP.t('CONTINUE'), { disabled: !meta }, () => {
      const S = PP.save.load();
      if (S) {
        PP.G = S;
        applySettings(S);
        if (S.service) PP.engine.setScene('makeup', { restore: true });
        else PP.engine.setScene('shop');
      }
    });
    by += 18;
    PP.ui.button(ctx, bx, by, 72, 13, PP.t('HOW TO PLAY'), {}, () => { sc.state = 'help'; });
    PP.ui.button(ctx, bx + 78, by, 72, 13, PP.t('SETTINGS'), {}, () => { sc.state = 'settings'; });

    PP.font.draw(ctx, `v${PP.VERSION}`, 476, 262, d.rgba('#f6e7d3', 0.4), { align: 'r' });
    PP.font.draw(ctx, PP.t('A COZY PIXEL-ART SHOP SIM'), 4, 262, d.rgba('#f6e7d3', 0.4));
  }

  function drawNew(ctx) {
    const d = D(); const pal = PP.pal;
    const c = sc.cust;
    d.rect(ctx, 30, 14, 420, 242, d.rgba('#2e2029', 0.75));
    d.rectO(ctx, 30, 14, 420, 242, pal.goldD);
    PP.font.draw(ctx, PP.t('CREATE YOUR ARTIST'), 240, 22, pal.goldL, { align: 'c', scale: 2, shadow: true });

    // preview
    PP.cat.drawHead(ctx, 90, 70, 1.7, c, sc.t, 'neutral');
    PP.cat.drawCat(ctx, 90, 140, c, sc.t, { pose: 'idle', dir: 1, tool: 'brush' });

    // name
    PP.font.draw(ctx, PP.t('NAME'), 170, 40, pal.cream);
    d.rect(ctx, 170, 48, 110, 12, pal.panelBg); d.rectO(ctx, 170, 48, 110, 12, pal.ink);
    PP.font.draw(ctx, c.name + (Math.sin(sc.t * 6) > 0 ? '_' : ''), 174, 51, pal.ink);
    PP.ui.button(ctx, 284, 48, 16, 12, '<', { small: true }, () => { c.name = PP.rngNow().pick(NAME_POOL); });

    // coats
    PP.font.draw(ctx, PP.t('COAT'), 320, 40, pal.cream);
    COATS.forEach((cc, i) => {
      const bx = 320 + (i % 6) * 20, by = 48 + Math.floor(i / 6) * 14;
      d.rect(ctx, bx, by, 16, 11, cc[0]);
      d.rect(ctx, bx + 4, by + 3, 8, 5, cc[1]);
      d.rectO(ctx, bx, by, 16, 11, pal.ink);
      if (c.fur === cc[0] && c.pattern === cc[2]) d.rectO(ctx, bx - 1, by - 1, 18, 13, pal.gold);
      PP.ui.addHot({ x: bx, y: by, w: 16, h: 11, cb: () => { c.fur = cc[0]; c.fur2 = cc[1]; c.pattern = cc[2]; } });
    });

    // eyes
    PP.font.draw(ctx, PP.t('EYES'), 170, 68, pal.cream);
    EYES.forEach((e, i) => {
      const bx = 170 + i * 17;
      d.ellipse(ctx, bx + 6, 82, 5, 5, e); d.ellipseO(ctx, bx + 6, 82, 5, 5, pal.ink);
      d.px(ctx, bx + 4, 80, '#fff');
      if (c.eye === e) d.ellipseO(ctx, bx + 6, 82, 7, 7, pal.gold);
      PP.ui.addHot({ x: bx, y: 76, w: 13, h: 13, cb: () => { c.eye = e; } });
    });

    // accessory
    PP.font.draw(ctx, PP.t('ACCESSORY'), 170, 96, pal.cream);
    ACCS.forEach((a, i) => {
      PP.ui.button(ctx, 170 + i * 40, 104, 36, 12, a.toUpperCase(), { small: true, selected: c.acc === a }, () => { c.acc = a; });
    });
    // outfit
    PP.font.draw(ctx, PP.t('OUTFIT'), 170, 122, pal.cream);
    OUTFITS.forEach((o, i) => {
      PP.ui.button(ctx, 170 + i * 50, 130, 46, 12, o.toUpperCase(), { small: true, selected: c.outfit === o }, () => { c.outfit = o; });
    });

    PP.font.draw(ctx, PP.t('PATTERN'), 320, 82, pal.cream);
    const pats = ['tabby', 'solid', 'tuxedo', 'calico', 'pointed', 'bicolor'];
    pats.forEach((p, i) => {
      PP.ui.button(ctx, 320 + (i % 3) * 42, 90 + Math.floor(i / 3) * 15, 38, 12, p.slice(0, 6).toUpperCase(), { small: true, selected: c.pattern === p }, () => { c.pattern = p; const cc = COATS.find(x => x[2] === p); if (cc && c.pattern === p) { c.fur = cc[0]; c.fur2 = cc[1]; } });
    });

    // start
    PP.ui.button(ctx, 150, 226, 90, 16, PP.t('START'), { style: 'primary' }, startGame);
    PP.ui.button(ctx, 250, 226, 80, 16, PP.t('BACK'), {}, () => { sc.state = 'menu'; });
    PP.font.draw(ctx, PP.t('TYPE NAME WITH KEYBOARD - ENTER TO START'), 240, 247, d.rgba('#f6e7d3', 0.55), { align: 'c' });
  }

  function startGame() {
    PP.audio.play('confirm');
    const S = PP.state.newGame({ ...sc.cust });
    PP.G = S;
    applySettings(S);
    PP.prog.genDailyQuests(S);
    PP.save.save(S);
    PP.engine.setScene('shop');
  }

  function applySettings(S) {
    PP.audio.setMusic(S.settings.music);
    PP.audio.setSfx(S.settings.sfx);
    if (S.settings.lang && S.settings.lang !== PP.i18n.lang) PP.i18n.lang = S.settings.lang;
    else if (!S.settings.lang) S.settings.lang = PP.i18n.lang;
  }

  function drawHelp(ctx) {
    const d = D(); const pal = PP.pal;
    PP.ui.panel(ctx, 40, 16, 400, 238, { title: PP.t('HOW TO PLAY'), closable: true, onClose: () => { sc.state = 'menu'; } });
    const lines = [
      PP.t('RUN YOUR FELINE BEAUTY STUDIO:'),
      '',
      PP.t('- MORNINGS: check stock, wash tools, open shop.'),
      PP.t('- CLIENTS arrive through the door. Click a waiting'),
      PP.t('  client to consult: pick style + service tier.'),
      PP.t('- MAKEUP is hands-on: cleanse, prep, foundation and'),
      PP.t('  12 more steps. Paint, blend, trace, press, spray.'),
      PP.t('  Match the client tone and the style palette!'),
      PP.t('- CHECK stock: products are consumed per service.'),
      PP.t('  Order from suppliers before shelves run dry.'),
      PP.t('- EVENINGS: pay rent + wages, review the ledger,' ),
      PP.t('  save, and open again the next day.'),
      '',
      PP.t('SCORE = FIT 30 / TECHNIQUE 30 / HARMONY 15 /'),
      PP.t('HYGIENE 10 / EXPERIENCE 10 / BUDGET 5'),
      '',
      PP.t('MOUSE: everything. ESC: back / menu.'),
    ];
    let y = 36;
    for (const ln of lines) {
      const hot = ln.startsWith('-') || ln.startsWith('SCORE') || ln.startsWith('MOUSE');
      // light panel surface: use the WCAG text tokens, not the dark-surface family
      PP.font.draw(ctx, ln, 52, y, hot ? pal.textGold : pal.cocoa, { scale: 1 });
      y += ln === '' ? 5 : 11;
    }
  }

  function drawSettings(ctx) {
    const d = D(); const pal = PP.pal;
    PP.ui.panel(ctx, 120, 46, 240, 182, { title: PP.t('SETTINGS'), closable: true, onClose: () => { sc.state = 'menu'; } });
    const S = PP.G;
    const music = S ? S.settings.music : 0.45;
    const sfx = S ? S.settings.sfx : 0.7;
    PP.font.draw(ctx, PP.t('MUSIC'), 136, 76, pal.cream);
    PP.ui.slider(ctx, 136, 88, 208, music, 0, 1, { id: 'music', onInput: (v) => { if (S) S.settings.music = v; PP.audio.setMusic(v); } });
    PP.font.draw(ctx, PP.t('SFX'), 136, 108, pal.cream);
    PP.ui.slider(ctx, 136, 120, 208, sfx, 0, 1, { id: 'sfx', onInput: (v) => { if (S) S.settings.sfx = v; PP.audio.setSfx(v); PP.audio.play('click'); } });
    // language toggle
    PP.font.draw(ctx, PP.t('LANGUAGE'), 136, 140, pal.cream);
    const setLang = (l) => {
      PP.i18n.setLang(l);
      if (S) S.settings.lang = PP.i18n.lang;
      PP.audio.play('click');
      if (S) PP.save.save(S);
    };
    // labels stay in their own language so the toggle is always findable
    PP.ui.button(ctx, 136, 152, 100, 14, 'TIẾNG ANH', { selected: PP.i18n.lang === 'en' }, () => setLang('en'));
    PP.ui.button(ctx, 244, 152, 100, 14, 'TIẾNG VIỆT', { selected: PP.i18n.lang === 'vi' }, () => setLang('vi'));
    PP.ui.button(ctx, 190, 200, 100, 14, PP.t('BACK'), {}, () => { sc.state = 'menu'; });
  }
})();