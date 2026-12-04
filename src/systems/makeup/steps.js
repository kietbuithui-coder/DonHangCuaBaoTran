/* The 15-step makeup pipeline definition (metadata + consumption rules) */
(() => {
  const PP = (globalThis.PP ||= {});

  PP.steps = [
    { id: 'cleanse', name: 'CLEANSE', mech: 'wipe', cats: ['cleanser'], optionalCats: ['cleaning'],
      consume: { cleanser: 1, 'cleaning:pads': 2 },
      tip: 'Pick a cleanser and cotton pads. Wipe away dust and old makeup - every region.' },
    { id: 'prep', name: 'SKIN PREP', mech: 'zones', cats: ['toner', 'serum', 'moisturizer', 'primer'],
      consume: { toner: 1, serum: 1, moisturizer: 1, primer: 1 },
      tip: 'Toner, then serum, moisturizer, primer. Click each face zone with the product selected.' },
    { id: 'foundation', name: 'FOUNDATION', mech: 'paint', cats: ['foundation'], toolCats: ['brushes', 'sponges'],
      consume: { foundation: 1, 'sponges:brush': 1 },
      tip: 'Match the shade to the client tone. Paint, blend edges, fix missed patches.' },
    { id: 'concealer', name: 'CONCEALER', mech: 'paint', cats: ['concealer'],
      zones: ['underL', 'underR', 'nose', 'chin'],
      consume: { concealer: 1 },
      tip: 'Dab under-eyes, nose and chin. Blend so no patches stay visible.' },
    { id: 'powder', name: 'POWDER', mech: 'press', cats: ['powder'], toolCats: ['sponges'],
      consume: { powder: 1, 'sponges:puff': 1 },
      tip: 'Press the puff zone by zone. Keep coverage in the sweet spot - cakey is bad.' },
    { id: 'brows', name: 'EYEBROWS', mech: 'trace', cats: ['brow'],
      consume: { brow: 1 },
      tip: 'Choose a shape, then trace the guide with steady strokes. Both sides, balanced.' },
    { id: 'eyeshadow', name: 'EYESHADOW', mech: 'paint', cats: ['eyeshadow'],
      consume: { eyeshadow: 1 },
      tip: 'Build base, crease and accent colors on the lids. Blend harsh lines with a fluffy brush.' },
    { id: 'eyeliner', name: 'EYELINER', mech: 'trace', cats: ['eyeliner'],
      consume: { eyeliner: 1 },
      tip: 'Trace the lash line from inner to outer corner. Add the wing if the style needs it.' },
    { id: 'mascara', name: 'MASCARA', mech: 'stroke', cats: ['mascara'], optionalCats: ['lashes'],
      consume: { mascara: 1 },
      tip: 'Wiggle the wand up-down over the lashes. Attach false lashes if the style wants them.' },
    { id: 'blush', name: 'BLUSH', mech: 'paint', cats: ['blush'],
      consume: { blush: 1 },
      tip: 'Pick a shade that suits the style. Paint the apples, blend outward, keep both cheeks even.' },
    { id: 'contour', name: 'CONTOUR', mech: 'paint', cats: ['contour'],
      consume: { contour: 1 },
      tip: 'Sculpt cheek hollows and hairline. Blend well - no harsh stripes.' },
    { id: 'highlight', name: 'HIGHLIGHT', mech: 'paint', cats: ['highlighter'],
      consume: { highlighter: 1 },
      tip: 'Catch the light: nose bridge, cheekbone tops, cupid bow. Shine, not grease.' },
    { id: 'lips', name: 'LIPS', mech: 'lip', cats: ['lip liner', 'lipstick', 'tint'], optionalCats: ['gloss'],
      consume: { 'lip liner': 1, 'lipcolor:1': 1, 'gloss:1': 1 },
      tip: 'Balm first, then liner outline, fill with color, finish with gloss if wanted.' },
    { id: 'spray', name: 'SETTING SPRAY', mech: 'spray', cats: ['setting'],
      consume: { setting: 1 },
      tip: 'Mist each zone with even bursts. Too close in one spot = damp patches.' },
    { id: 'inspect', name: 'INSPECT', mech: 'inspect', cats: [],
      consume: {},
      tip: 'Compare before/after, fix any step, then present to the mirror.' },
  ];

  PP.steps.byId = Object.fromEntries(PP.steps.map(s => [s.id, s]));
  PP.steps.index = (id) => PP.steps.findIndex(s => s.id === id);

  // products consumed per service for a step given the session's selections
  PP.steps.consumeList = function (stepId, session) {
    const st = this.byId[stepId];
    const out = [];
    if (!st) return out;
    const C = st.consume || {};
    const push = (cat, n) => {
      const pid = session.selected && session.selected[cat];
      if (pid) out.push({ pid, n: n || 1 });
    };
    if (C.cleanser) push('cleanser', C.cleanser);
    if (C.toner) push('toner', C.toner);
    if (C.serum) push('serum', C.serum);
    if (C.moisturizer) push('moisturizer', C.moisturizer);
    if (C.primer) push('primer', C.primer);
    if (C.foundation) push('foundation', C.foundation);
    if (C.concealer) push('concealer', C.concealer);
    if (C.powder) push('powder', C.powder);
    if (C.brow) push('brow', C.brow);
    if (C.eyeshadow) push('eyeshadow', C.eyeshadow);
    if (C.eyeliner) push('eyeliner', C.eyeliner);
    if (C.mascara) push('mascara', C.mascara);
    if (C.blush) push('blush', C.blush);
    if (C.contour) push('contour', C.contour);
    if (C.highlighter) push('highlighter', C.highlighter);
    if (C['lip liner']) push('lip liner', C['lip liner']);
    if (C.setting) push('setting', C.setting);
    // special: pads / sponge / puff / lip color / gloss chosen in session
    if (C['cleaning:pads']) { const pid = session.selected['cleaning']; if (pid) out.push({ pid, n: C['cleaning:pads'] }); }
    // foundation tool: brush (selected under 'brushes') or sponge
    if (C['sponges:brush']) { const pid = session.selected['brushes'] || session.selected['sponges']; if (pid) out.push({ pid, n: 1 }); }
    if (C['sponges:puff']) { const pid = session.selected['sponges']; if (pid) out.push({ pid, n: 1 }); }
    if (C['lipcolor:1']) { const pid = session.selected['lipcolor']; if (pid) out.push({ pid, n: 1 }); }
    if (C['gloss:1']) { const pid = session.selected['gloss']; if (pid) out.push({ pid, n: 1 }); }
    return out;
  };
})();