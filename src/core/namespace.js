/* PAWDER & PURR — global namespace & constants */
(() => {
  const PP = (globalThis.PP ||= {});
  PP.VERSION = '0.1.0';
  PP.W = 480;            // internal resolution
  PP.H = 270;
  PP.SAVE_KEY = 'pawderpurr_save';
  PP.SAVE_VERSION = 1;
  PP.SCENES = {};        // name -> scene object
  PP.CURRENT = null;     // current scene name
  PP.G = null;           // game state (set by main/state system)
  PP.dayStartMin = 9 * 60;    // 09:00
  PP.dayEndMin = 18 * 60;     // 18:00
  PP.MIN_PER_SEC = 1.6;       // real-time seconds->game minutes (shop)
  PP.tier = {
    basic:   { id: 'basic',   name: 'BASIC',   base: 35,  mult: 1.0 },
    premium: { id: 'premium', name: 'PREMIUM', base: 65,  mult: 1.3 },
    luxury:  { id: 'luxury',  name: 'LUXURY',  base: 110, mult: 1.7 },
  };
})();