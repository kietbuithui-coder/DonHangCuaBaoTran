// All sound is synthesised with WebAudio, so there are no asset files to ship.
// A voice pack can later be added by mapping event names to decoded buffers in `this.samples`.
const MOODS = {
  calm: { root: 55, chord: [1, 1.5, 2.4], gap: 6.5, lead: [4, 4.8, 6], wave: 'sine' },
  night: { root: 46.25, chord: [1, 1.2, 1.8], gap: 9, lead: [4.8, 4], wave: 'sine' },
  tense: { root: 49, chord: [1, 1.06, 1.5], gap: 3.2, lead: [2.12, 2], wave: 'sawtooth' },
  fight: { root: 43.65, chord: [1, 1.06, 2], gap: 1.6, lead: [4.24, 4, 6], wave: 'sawtooth' },
  cage: { root: 61.7, chord: [1, 1.5, 1.78], gap: 3.8, lead: [6, 7.1, 8], wave: 'triangle' },
};

export class Audio {
  constructor() {
    this.ctx = null;
    this.mood = 'calm';
    this.volume = { master: 0.8, music: 0.6, sfx: 0.9 };
    this.samples = new Map();
    this.nextChord = 0;
    this.nextAmbient = 0;
    this.stepClock = 0;
  }

  // Must be called from a user gesture (browser autoplay rules).
  unlock() {
    if (this.ctx) return this.ctx.state === 'suspended' && this.ctx.resume();
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.music = this.ctx.createGain();
    this.sfx = this.ctx.createGain();
    this.music.connect(this.master);
    this.sfx.connect(this.master);
    this.noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.setVolume(this.volume);
    this.startVentilation();
  }

  setVolume(v) {
    this.volume = { master: v.master, music: v.music, sfx: v.sfx };
    if (!this.ctx) return;
    this.master.gain.value = v.master;
    this.music.gain.value = v.music;
    this.sfx.gain.value = v.sfx;
  }

  startVentilation() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const g = this.ctx.createGain();
    g.gain.value = 0.09;
    src.connect(lp).connect(g).connect(this.sfx);
    src.start();
    const hum = this.ctx.createOscillator();
    hum.frequency.value = 100;
    const hg = this.ctx.createGain();
    hg.gain.value = 0.008;
    hum.connect(hg).connect(this.sfx);
    hum.start();
  }

  tone(freq, dur, { type = 'sine', gain = 0.2, to = null, when = 0, bus = this.sfx, attack = 0.005 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  noise(dur, { freq = 1000, q = 1, gain = 0.2, when = 0, type = 'bandpass', to = null } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  clang(freq, gain, when = 0) {
    for (const [m, k] of [[1, 1], [2.76, 0.5], [5.4, 0.25]]) this.tone(freq * m, 1.1 / m + 0.25, { gain: gain * k, when, type: 'triangle' });
    this.noise(0.08, { freq: 2500, gain: gain * 0.8, when });
  }

  play(name) {
    switch (name) {
      case 'step': this.noise(0.07, { freq: 320 + Math.random() * 120, q: 1.5, gain: 0.16 }); break;
      case 'stepWet': this.noise(0.12, { freq: 1500, q: 0.8, gain: 0.1 }); break;
      case 'pickup': this.tone(520, 0.09, { to: 820, gain: 0.12, type: 'triangle' }); this.noise(0.05, { freq: 3000, gain: 0.07 }); break;
      case 'drop': this.noise(0.12, { freq: 250, gain: 0.3 }); break;
      case 'eat': for (let i = 0; i < 4; i++) this.noise(0.09, { freq: 1200 + Math.random() * 900, q: 2, gain: 0.22, when: i * 0.3 }); break;
      case 'drink': for (let i = 0; i < 3; i++) this.tone(260, 0.13, { to: 120, gain: 0.2, when: i * 0.28 }); break;
      case 'fill': for (let i = 0; i < 9; i++) this.tone(700 + i * 90, 0.08, { to: 400, gain: 0.07, when: i * 0.2 }); break;
      case 'cook': this.noise(3.8, { freq: 4200, q: 0.6, gain: 0.07 }); break;
      case 'search': for (let i = 0; i < 4; i++) this.noise(0.14, { freq: 600 + Math.random() * 900, gain: 0.14, when: i * 0.35 }); break;
      case 'pry': this.tone(90, 1.6, { to: 240, gain: 0.08, type: 'sawtooth' }); this.clang(310, 0.09, 1.7); break;
      case 'bell': for (let i = 0; i < 3; i++) this.clang(660, 0.16, i * 0.55); break;
      case 'liftArriving': this.tone(48, 2.8, { gain: 0.25, type: 'sawtooth', attack: 0.4 }); for (let i = 0; i < 12; i++) this.noise(0.05, { freq: 2200, q: 5, gain: 0.16, when: i * 0.21 }); break;
      case 'liftDocked': this.clang(120, 0.3); break;
      case 'liftLeaving': this.clang(95, 0.22); this.tone(55, 2.6, { to: 30, gain: 0.2, type: 'sawtooth' }); break;
      case 'door': this.clang(140, 0.16); break;
      case 'pin': this.tone(1500, 0.05, { gain: 0.09, type: 'square' }); this.noise(0.03, { freq: 3500, q: 6, gain: 0.12, when: 0.05 }); break;
      case 'slip': for (let i = 0; i < 4; i++) this.noise(0.04, { freq: 2600 - i * 400, q: 8, gain: 0.2, when: i * 0.05 }); this.tone(130, 0.18, { to: 70, gain: 0.14, type: 'square', when: 0.2 }); break;
      case 'snap': this.noise(0.06, { freq: 2000, q: 2, gain: 0.45 }); this.clang(430, 0.08, 0.03); break;
      case 'keys': for (let i = 0; i < 7; i++) this.tone(2100 + Math.random() * 1400, 0.09, { gain: 0.05, type: 'triangle', when: i * 0.11 }); this.clang(160, 0.2, 0.9); for (let i = 0; i < 6; i++) this.noise(0.1, { freq: 180, gain: 0.3, when: 1.5 + i * 0.75 }); break;
      case 'craft': for (let i = 0; i < 3; i++) this.noise(0.07, { freq: 1400 + i * 500, q: 3, gain: 0.18, when: i * 0.14 }); this.clang(520, 0.05, 0.42); break;
      case 'stash': this.noise(0.22, { freq: 220, q: 1.2, gain: 0.3 }); this.noise(0.08, { freq: 900, gain: 0.12, when: 0.2 }); break;
      case 'knock': for (let i = 0; i < 3; i++) this.tone(130, 0.09, { to: 60, gain: 0.4, when: i * 0.28 }); break;
      case 'gas': this.noise(2.4, { freq: 5200, q: 0.5, gain: 0.12 }); this.tone(60, 3, { to: 38, gain: 0.18, type: 'sawtooth', attack: 0.8 }); break;
      case 'voice': for (let i = 0; i < 7; i++) this.tone(105 + Math.random() * 60, 0.17, { to: 90, gain: 0.05, type: 'sawtooth', when: 0.4 + i * 0.16 }); break;
      case 'swing': this.noise(0.13, { freq: 500, to: 1600, q: 2, gain: 0.14 }); break;
      case 'hit': this.noise(0.1, { freq: 300, gain: 0.55 }); this.tone(110, 0.16, { to: 55, gain: 0.3 }); break;
      case 'blocked': this.noise(0.06, { freq: 900, gain: 0.3 }); this.tone(180, 0.1, { to: 120, gain: 0.2, type: 'triangle' }); break;
      case 'parry': this.clang(520, 0.2); break;
      case 'slam': this.noise(0.28, { freq: 120, gain: 0.7 }); this.clang(85, 0.14); break;
      case 'broke': this.noise(0.15, { freq: 1800, gain: 0.4 }); this.clang(240, 0.1); break;
      case 'dodge': this.noise(0.2, { freq: 260, to: 800, gain: 0.2 }); break;
      case 'shove': this.noise(0.18, { freq: 180, gain: 0.6 }); this.tone(90, 0.25, { to: 45, gain: 0.3, type: 'square' }); break;
      case 'sick': this.tone(140, 0.7, { to: 70, gain: 0.18, type: 'square' }); break;
      case 'deny': this.tone(150, 0.14, { gain: 0.1, type: 'square' }); break;
      case 'death': this.tone(80, 4, { to: 28, gain: 0.3, type: 'sawtooth', attack: 0.3 }); break;
      case 'ui': this.tone(900, 0.04, { gain: 0.05, type: 'triangle' }); break;
    }
  }

  // A wordless murmur shaped by who is speaking.
  speak({ pitch, rate, wave }, tune = 1, length = 24) {
    const syllables = Math.max(2, Math.min(11, Math.round(length / 4)));
    for (let i = 0; i < syllables; i++) {
      const f = pitch * tune * (0.9 + Math.random() * 0.25);
      this.tone(f, rate * 0.9, { to: f * 0.86, gain: wave === 'sine' || wave === 'triangle' ? 0.11 : 0.045, type: wave, when: i * rate, attack: 0.02 });
    }
  }

  setMood(mood) {
    if (mood !== this.mood) {
      this.mood = mood;
      this.nextChord = 0;
    }
  }

  update(dt, { moving, running, wet }) {
    if (!this.ctx) return;
    if (moving) {
      this.stepClock -= dt;
      if (this.stepClock <= 0) {
        this.play(wet ? 'stepWet' : 'step');
        this.stepClock = running ? 0.24 : 0.36;
      }
    } else this.stepClock = 0;

    const now = this.ctx.currentTime;
    if (now >= this.nextChord) {
      const m = MOODS[this.mood];
      this.nextChord = now + m.gap;
      for (const r of m.chord) this.tone(m.root * r * 2, m.gap * 1.3, { gain: m.wave === 'sawtooth' ? 0.022 : 0.05, type: m.wave, bus: this.music, attack: m.gap * 0.45 });
      this.tone(m.root * m.lead[Math.floor(Math.random() * m.lead.length)], 2.4, { gain: 0.035, when: m.gap * 0.4, bus: this.music, attack: 0.08 });
      if (this.mood === 'fight') for (let i = 0; i < 4; i++) this.tone(i % 2 ? 46 : 62, 0.18, { gain: 0.26, when: i * 0.4, bus: this.music });
      if (this.mood === 'tense') for (let i = 0; i < 2; i++) this.tone(52, 0.25, { gain: 0.2, when: i * 0.32, bus: this.music });
    }
    if (now >= this.nextAmbient) {
      this.nextAmbient = now + 2 + Math.random() * 6;
      const roll = Math.random();
      if (roll < 0.55) this.tone(1300 + Math.random() * 500, 0.12, { to: 600, gain: 0.05 });
      else if (roll < 0.75) this.clang(70 + Math.random() * 90, 0.035);
      else if (roll < 0.87) this.tone(60, 2.2, { to: 45, gain: 0.07, type: 'triangle', attack: 0.5 });
      else this.play('voice');
    }
  }
}
