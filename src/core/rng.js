/* Seeded RNG utilities (mulberry32) */
(() => {
  const PP = (globalThis.PP ||= {});
  PP.makeRng = function (seed) {
    let a = seed >>> 0;
    const rng = function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
    rng.int = (n) => Math.floor(rng() * n);
    rng.range = (a, b) => a + rng() * (b - a);
    rng.chance = (p) => rng() < p;
    rng.shuffle = (arr) => {
      const a2 = arr.slice();
      for (let i = a2.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a2[i], a2[j]] = [a2[j], a2[i]];
      }
      return a2;
    };
    return rng;
  };
  PP.hashStr = function (s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  // non-deterministic convenience
  PP.rngNow = () => PP.makeRng((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
})();