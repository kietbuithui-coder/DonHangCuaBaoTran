/* Mini engine: canvas scaling, game loop, input, scene manager, UI hotspots */
(() => {
  const PP = (globalThis.PP ||= {});
  const E = {
    canvas: null, ctx: null, scale: 1,
    mouse: { x: 240, y: 135, down: false, pressed: false, released: false },
    keys: {},
    scene: null, sceneName: '',
    time: 0, dt: 0,
    _acc: 0,
  };

  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const s = Math.max(1, Math.floor(Math.min(vw / PP.W, vh / PP.H)));
    E.scale = s;
    E.canvas.style.width = (PP.W * s) + 'px';
    E.canvas.style.height = (PP.H * s) + 'px';
  }

  function toLocal(clientX, clientY) {
    const r = E.canvas.getBoundingClientRect();
    return {
      x: (clientX - r.left) / (r.width / PP.W),
      y: (clientY - r.top) / (r.height / PP.H),
    };
  }

  function onPointerMove(e) {
    const p = toLocal(e.clientX, e.clientY);
    E.mouse.x = p.x; E.mouse.y = p.y;
  }
  function onPointerDown(e) {
    PP.audio.init();
    const p = toLocal(e.clientX, e.clientY);
    E.mouse.x = p.x; E.mouse.y = p.y;
    E.mouse.down = true; E.mouse.pressed = true;
    if (e.cancelable) e.preventDefault();
  }
  function onPointerUp(e) {
    const p = toLocal(e.clientX, e.clientY);
    E.mouse.x = p.x; E.mouse.y = p.y;
    E.mouse.down = false; E.mouse.released = true;
  }
  function onKeyDown(e) {
    E.keys[e.key] = true;
    if (E.scene && E.scene.onKey) E.scene.onKey(e.key, e);
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
  }
  function onKeyUp(e) { E.keys[e.key] = false; }

  E.setScene = function (name, params) {
    if (E.scene && E.scene.exit) E.scene.exit();
    E.sceneName = name; PP.CURRENT = name;
    E.scene = PP.SCENES[name];
    if (E.scene.enter) E.scene.enter(params || {});
  };

  function clickDispatch() {
    // UI hotspots first (immediate mode, reverse order = topmost)
    const hot = PP.ui && PP.ui.hot ? PP.ui.hot : [];
    for (let i = hot.length - 1; i >= 0; i--) {
      const h = hot[i];
      if (h.disabled) continue;
      const m = E.mouse;
      if (m.x >= h.x && m.x < h.x + h.w && m.y >= h.y && m.y < h.y + h.h) {
        if (h.cb) { PP.audio.play('click'); h.cb(h); }
        return true;
      }
    }
    return false;
  }

  let last = 0;
  function frame(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts;
    E.time += dt; E.dt = dt;

    const ctx = E.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, PP.W, PP.H);

    PP.ui.begin();
    if (E.scene) {
      if (E.scene.update) E.scene.update(dt);
      E.scene.draw(ctx);
    }
    // tooltip (after draw, ui.hot filled)
    if (PP.ui.drawTooltip) PP.ui.drawTooltip(ctx);
    // global cursor (scenes can set PP.cursorKind: 'arrow'|'paw'|'none'|'hand')
    if (PP.ui.cursor) PP.ui.cursor(ctx, PP.cursorKind === undefined ? 'arrow' : PP.cursorKind);

    // input dispatch happens on pressed flag set by events; process once per frame
    if (E.mouse.pressed) {
      const handled = clickDispatch();
      if (!handled && E.scene && E.scene.onDown) E.scene.onDown(E.mouse.x, E.mouse.y);
      if (E.scene && E.scene.onPressUI) E.scene.onPressUI();
      E.mouse.pressed = false;
    }
    if (E.mouse.released) {
      if (E.scene && E.scene.onUp) E.scene.onUp(E.mouse.x, E.mouse.y);
      if (PP.ui.onRelease) PP.ui.onRelease();
      E.mouse.released = false;
    }
    if (E.scene && E.scene.onMove) E.scene.onMove(E.mouse.x, E.mouse.y);

    requestAnimationFrame(frame);
  }

  E.init = function (canvasEl) {
    E.canvas = canvasEl;
    E.ctx = canvasEl.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    canvasEl.addEventListener('pointermove', onPointerMove);
    canvasEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    // touch -> pointer events cover it; also prevent scroll
    canvasEl.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    canvasEl.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    requestAnimationFrame(frame);
  };

  PP.engine = E;
})();