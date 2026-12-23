// Fitting the controls to the device: full screen and how big the buttons are.
const doc = globalThis.document;
const root = () => doc.documentElement;

export const canFullscreen = () => !!(root().requestFullscreen || root().webkitRequestFullscreen)
  && !matchMedia('(display-mode: standalone), (display-mode: fullscreen) and (max-width: 0px)').matches;

export function toggleFullscreen() {
  const on = doc.fullscreenElement || doc.webkitFullscreenElement;
  const done = on ? (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc)
    : (root().requestFullscreen || root().webkitRequestFullscreen).call(root());
  done?.catch?.(() => {}); // refused (an embedded page): nothing to do
}

// The buttons take the chosen size; the bag takes as much of it as the screen is wide enough for.
export function fit(buttonSize, textScale) {
  const short = innerHeight <= 500;
  const columns = innerWidth <= 640 && !short ? 4 : 8;
  const slot = short || innerWidth <= 400 ? 60 : 75; // a slot and its gap, as styled
  const bag = Math.min(buttonSize, (innerWidth - 10) / (columns * slot * textScale));
  // Fight buttons never outgrow the screen; the corner buttons grow less, to leave the room in view.
  const pad = Math.min(buttonSize, (innerWidth - 16) / 212, Math.max(1, (innerHeight * 0.24) / 115));
  root().style.setProperty('--btn', buttonSize);
  root().style.setProperty('--pad', pad.toFixed(3));
  root().style.setProperty('--chip', Math.min(buttonSize, innerWidth < 360 ? 1 : 1.25));
  root().style.setProperty('--bag', bag.toFixed(3));
}

// Things that float above the bag need to know how tall it has become.
export function watchBottom(el) {
  if (!globalThis.ResizeObserver) return;
  new ResizeObserver(() => root().style.setProperty('--bottom', `${el.getBoundingClientRect().height}px`)).observe(el);
}
