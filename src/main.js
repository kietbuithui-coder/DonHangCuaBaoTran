/* Boot */
(() => {
  const PP = (globalThis.PP ||= {});
  function boot() {
    const canvas = document.getElementById('game');
    PP.engine.init(canvas);
    PP.engine.setScene('title');
    // first-gesture audio unlock
    const unlock = () => { PP.audio.init(); window.removeEventListener('pointerdown', unlock); };
    window.addEventListener('pointerdown', unlock);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();