/* WebAudio synthesized SFX + procedural BGM. No audio files. */
(() => {
  const PP = (globalThis.PP ||= {});
  let ac = null, master = null, sfxBus = null, musBus = null, noiseBuf = null;
  let musicVol = 0.45, sfxVol = 0.7;
  let musicOn = false, musicTimer = null, nextNoteTime = 0, step = 0;

  function ensure() {
    if (ac) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
      sfxBus = ac.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(master);
      musBus = ac.createGain(); musBus.gain.value = musicVol * 0.5; musBus.connect(master);
      // noise buffer
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 1, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { return false; }
  }

  function resume() { if (ac && ac.state === 'suspended') ac.resume(); }

  function tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, delay = 0, bus = null } = {}) {
    if (!ensure()) return;
    const t0 = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(bus || sfxBus);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noise(dur, { vol = 0.25, freq = 1000, type = 'lowpass', delay = 0, q = 1 } = {}) {
    if (!ensure()) return;
    const t0 = ac.currentTime + delay;
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  const sfx = {
    click:   () => tone(760, 0.05, { type: 'square', vol: 0.12, slide: -240 }),
    hover:   () => tone(1200, 0.03, { type: 'sine', vol: 0.05 }),
    confirm: () => { tone(660, 0.08, { type: 'triangle', vol: 0.25 }); tone(990, 0.12, { type: 'triangle', vol: 0.22, delay: 0.07 }); },
    cancel:  () => { tone(500, 0.09, { type: 'triangle', vol: 0.2 }); tone(330, 0.14, { type: 'triangle', vol: 0.18, delay: 0.08 }); },
    error:   () => tone(120, 0.22, { type: 'square', vol: 0.16, slide: -30 }),
    chime:   () => { tone(1318, 0.5, { type: 'triangle', vol: 0.22 }); tone(1760, 0.6, { type: 'triangle', vol: 0.16, delay: 0.02 }); tone(2637, 0.3, { type: 'sine', vol: 0.07, delay: 0.04 }); },
    pop:     () => tone(320, 0.07, { type: 'sine', vol: 0.28, slide: 340 }),
    puff:    () => noise(0.16, { vol: 0.16, freq: 750, type: 'lowpass' }),
    spray:   () => noise(0.34, { vol: 0.1, freq: 3400, type: 'highpass' }),
    swish:   () => noise(0.2, { vol: 0.09, freq: 1400, type: 'bandpass', q: 2 }),
    brush:   () => noise(0.12, { vol: 0.06, freq: 2200, type: 'bandpass', q: 1.4 }),
    ding:    () => { tone(1568, 0.4, { type: 'square', vol: 0.1 }); tone(2093, 0.5, { type: 'sine', vol: 0.14, delay: 0.01 }); },
    coin:    () => { tone(1046, 0.09, { type: 'square', vol: 0.12 }); tone(1568, 0.22, { type: 'square', vol: 0.12, delay: 0.08 }); },
    purr:    () => {
      if (!ensure()) return;
      const t0 = ac.currentTime;
      const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 52;
      f.type = 'lowpass'; f.frequency.value = 260;
      lfo.type = 'sine'; lfo.frequency.value = 24; lg.gain.value = 0.5;
      lfo.connect(lg); lg.connect(g.gain);
      g.gain.value = 0.16;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.3);
      o.connect(f); f.connect(g); g.connect(sfxBus);
      o.start(t0); lfo.start(t0); o.stop(t0 + 1.4); lfo.stop(t0 + 1.4);
    },
    meow:    () => {
      if (!ensure()) return;
      const t0 = ac.currentTime;
      const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(520, t0);
      o.frequency.exponentialRampToValueAtTime(880, t0 + 0.14);
      o.frequency.exponentialRampToValueAtTime(440, t0 + 0.42);
      f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.46);
      o.connect(f); f.connect(g); g.connect(sfxBus);
      o.start(t0); o.stop(t0 + 0.5);
    },
    step:    () => noise(0.05, { vol: 0.07, freq: 240, type: 'lowpass' }),
    box:     () => { noise(0.18, { vol: 0.14, freq: 400, type: 'lowpass' }); tone(180, 0.12, { type: 'triangle', vol: 0.1, slide: -60, delay: 0.05 }); },
    drawer:  () => noise(0.25, { vol: 0.08, freq: 600, type: 'bandpass', q: 3 }),
    sparkle: () => { [1568, 1976, 2349, 2793].forEach((f, i) => tone(f, 0.14, { type: 'sine', vol: 0.1, delay: i * 0.055 })); },
    unlock:  () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.14, delay: i * 0.09 })); },
    levelup: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.35, { type: 'square', vol: 0.08, delay: i * 0.1 })); },
    water:   () => noise(0.5, { vol: 0.1, freq: 900, type: 'bandpass', q: 0.8 }),
    scrub:   () => noise(0.2, { vol: 0.12, freq: 1800, type: 'bandpass', q: 1 }),
    fan:     () => noise(0.8, { vol: 0.06, freq: 500, type: 'lowpass' }),
  };

  // ---- BGM: gentle lofi loop, 4-bar chord progression ----
  const CHORDS = [
    { bass: 220.00, notes: [440, 523.25, 659.25, 523.25] }, // Am
    { bass: 174.61, notes: [349.23, 440, 523.25, 440] },    // F
    { bass: 130.81, notes: [329.63, 392, 523.25, 392] },    // C
    { bass: 196.00, notes: [392, 493.88, 587.33, 493.88] }, // G
  ];
  const TEMPO = 0.42; // sec per 8th

  function scheduleNote(time, chord, i) {
    // bass every bar
    if (i % 8 === 0) tone(chord.bass / 2, 0.9, { type: 'triangle', vol: 0.1, delay: time - ac.currentTime, bus: musBus });
    // arpeggio
    const n = chord.notes[i % 4];
    tone(n, 0.5, { type: 'sine', vol: 0.055, delay: time - ac.currentTime, bus: musBus });
    if (i % 4 === 2) tone(n * 2, 0.3, { type: 'sine', vol: 0.02, delay: time - ac.currentTime, bus: musBus });
  }

  function scheduler() {
    if (!musicOn || !ac) return;
    while (nextNoteTime < ac.currentTime + 0.3) {
      const chord = CHORDS[Math.floor(step / 8) % 4];
      scheduleNote(nextNoteTime, chord, step % 8);
      nextNoteTime += TEMPO;
      step++;
    }
    musicTimer = setTimeout(scheduler, 80);
  }

  PP.audio = {
    init() { ensure(); resume(); },
    play(name) { if (sfx[name]) { ensure(); resume(); sfx[name](); } },
    startMusic() {
      if (!ensure() || musicOn) return;
      musicOn = true; step = 0; nextNoteTime = ac.currentTime + 0.1;
      scheduler();
    },
    stopMusic() { musicOn = false; if (musicTimer) clearTimeout(musicTimer); },
    setMusic(v) { musicVol = v; if (musBus) musBus.gain.value = v * 0.5; },
    setSfx(v) { sfxVol = v; if (sfxBus) sfxBus.gain.value = v; },
    get ready() { return !!ac; },
  };
})();