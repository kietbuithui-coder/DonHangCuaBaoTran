// Translates keyboard, mouse and touch into device-independent intents.
const AXES = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

export class Input {
  constructor(el, handlers) {
    this.held = new Set();
    this.doubleTap = false;
    this.block = false; // held by the on-screen guard button
    let lastTap = { t: 0, x: 0, y: 0 };

    addEventListener('keydown', (e) => {
      handlers.unlock();
      if (e.target.matches('input, select') && e.code !== 'Escape') return;
      if (e.code in AXES) {
        e.preventDefault();
        if (!handlers.blocked()) this.held.add(e.code);
      } else if (e.code.startsWith('Shift')) this.held.add('Shift');
      else if (e.code === 'KeyL') this.held.add('KeyL');
      else if (e.code === 'Space' && e.target.matches('button')) {
        // Space would also press a focused button; it means dodge.
        e.preventDefault();
        if (!e.repeat) handlers.key(e.code);
      }
      else if (!e.repeat) handlers.key(e.code);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code.startsWith('Shift') ? 'Shift' : e.code));
    addEventListener('blur', () => {
      this.held.clear();
      this.block = false;
    });
    addEventListener('pointerdown', () => handlers.unlock(), { capture: true });

    el.addEventListener('pointerdown', (e) => {
      if (handlers.blocked() || e.button > 0) return;
      // Double tap / double click runs.
      this.doubleTap = e.timeStamp - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40;
      lastTap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
      handlers.point(e.clientX, e.clientY);
      if (e.pointerType !== 'mouse') handlers.hover(null, null);
    });
    el.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && handlers.hover(e.clientX, e.clientY));
    el.addEventListener('pointerleave', () => handlers.hover(null, null));
  }

  vector() {
    let dx = 0;
    let dy = 0;
    for (const code of this.held) {
      const axis = AXES[code];
      if (axis) {
        dx += axis[0];
        dy += axis[1];
      }
    }
    // Double-tap running belongs to that tap's walk; keyboard movement ends it.
    if (dx || dy) this.doubleTap = false;
    return { dx, dy, run: this.held.has('Shift') || this.doubleTap, block: this.block || this.held.has('KeyL') };
  }
}
