// All the sound is made here, from noise and maths: no samples. The same class runs live in the page and offline in tools/listen.py.
// Engine: four recordings-like loops at different revs, each one a train of uneven cylinder pulses through exhaust resonances.
class Sound {
  constructor(c, dest) {
    this.c = c; const g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    this.master = g(0.9, dest); const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.18; lim.connect(this.master);
    this.bus = g(0.72, lim); this.seed = 7;
    this.air = g(1, this.bus); // everything that echoes goes through here
    this.cont = g(1, this.air); this.dry = g(1, this.bus); // the constant sounds, which step back when something happens
    this.open = c.createConvolver(); this.open.buffer = this.space(1.5, 2600, 0.045); this.wet = g(0.16, this.bus); this.air.connect(this.open); this.open.connect(this.wet);
    this.tun = c.createConvolver(); this.tun.buffer = this.space(1.1, 5200, 0.012); this.tunnel = g(0, this.bus); this.air.connect(this.tun); this.tun.connect(this.tunnel);
    this.nb = this.buffer(3, () => this.r() * 2 - 1);
    // Engine.
    this.eq = c.createBiquadFilter(); this.eq.type = 'lowpass'; this.eq.Q.value = 0.8; this.eng = g(0, this.cont); this.eq.connect(this.eng);
    this.loops = [46, 82, 134, 205].map((hz) => { const s = c.createBufferSource(); s.buffer = this.cylinders(hz); s.loop = true; const k = g(0, this.eq); s.connect(k); s.start(); return { s, k: k.gain, hz }; });
    // Beds: each one is filtered noise with its own gain.
    const bed = (f, q, type, to = this.cont) => { const s = c.createBufferSource(); s.buffer = this.nb; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const k = g(0, to); s.connect(b); b.connect(k); s.start(0, this.r() * 2); return { f: b.frequency, g: k.gain }; };
    this.wind = bed(500, 0.5, 'bandpass', this.dry); this.road = bed(170, 0.6, 'lowpass'); this.wetroad = bed(3400, 0.5, 'bandpass'); this.rain = bed(6200, 0.4, 'highpass', this.dry); this.city = bed(120, 0.7, 'lowpass', this.dry);
    this.jet = bed(1900, 0.6, 'bandpass'); this.jetlow = bed(110, 0.9, 'lowpass'); this.tyre = [bed(840, 11, 'bandpass'), bed(1260, 14, 'bandpass'), bed(2600, 1.2, 'bandpass')];
    // Siren.
    this.si = c.createOscillator(); this.si.type = 'sawtooth'; this.sf = c.createBiquadFilter(); this.sf.type = 'bandpass'; this.sf.frequency.value = 1100; this.sf.Q.value = 0.7; this.sg = g(0, this.cont); this.sp = c.createStereoPanner(); this.si.connect(this.sf); this.sf.connect(this.sp); this.sp.connect(this.sg); this.si.start();
    this.gear = 0; this.boost = 0; this.passed = -1;
  }
  r() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  buffer(sec, f) { const n = Math.round(sec * this.c.sampleRate), b = this.c.createBuffer(1, n, this.c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = f(i / this.c.sampleRate, i); return b; }
  space(sec, bright, gap) { let y = 0; const k = 1 - Math.exp(-6.28 * bright / this.c.sampleRate), b = this.buffer(sec, (t) => { y += ((this.r() * 2 - 1) - y) * k; return t < gap ? 0 : y * Math.exp(-(t - gap) * 5.5 / sec) * (this.r() < 0.004 ? 5 : 1); }); return b; }
  cylinders(hz) {
    const sr = this.c.sampleRate, per = sr / hz, count = 8 * Math.max(3, Math.round(hz * 0.9 / 8)), n = Math.round(per * count), d = new Float32Array(n), amp = [1, 0.78, 0.94, 0.7, 1.04, 0.82, 0.9, 0.74];
    const modes = [[95, 26, 1], [188, 34, 0.75], [410, 70, 0.42], [890, 150, 0.2], [1900, 380, 0.1]].map(([f, k, a]) => [f * (0.8 + hz / 400), k, a]);
    for (let p = 0; p < count; p++) {
      const at = Math.round(p * per + (this.r() - 0.5) * per * 0.05), a = amp[p % 8] * (0.93 + this.r() * 0.14), len = Math.min(Math.round(sr * 0.07), n);
      for (let i = 0; i < len; i++) { const t = i / sr; let v = (this.r() * 2 - 1) * 0.35 * Math.exp(-t * 420); for (const [f, k, g] of modes) v += Math.sin(6.2832 * f * t) * g * Math.exp(-t * k); d[(at + i + n) % n] += v * a * Math.min(i / 12, 1); }
    }
    let sum = 0; for (const x of d) sum += x * x; const k = 0.3 / Math.sqrt(sum / n), b = this.c.createBuffer(1, n, sr), o = b.getChannelData(0); for (let i = 0; i < n; i++) o[i] = Math.tanh(d[i] * k * 2.1) * 0.62; return b;
  }
  duck(t, to, hold, back) { for (const k of [this.cont.gain, this.dry.gain]) { k.setTargetAtTime(to, t, 0.012); k.setTargetAtTime(1, t + hold, back); } }
  // One-shots. `side` places them left or right.
  hiss(t, f0, f1, len, g, { type = 'bandpass', q = 1, rise = 0.004, side = 0, to = this.air } = {}) {
    const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), k = c.createGain(), p = c.createStereoPanner(), j = 0.8 + this.r() * 0.4;
    s.buffer = this.nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0 * j, t); b.frequency.exponentialRampToValueAtTime(f1 * j, t + len);
    k.gain.setValueAtTime(0.0001, t); k.gain.linearRampToValueAtTime(g, t + rise); k.gain.exponentialRampToValueAtTime(0.0005, t + len);
    if (Array.isArray(side)) { p.pan.setValueAtTime(side[0], t); p.pan.linearRampToValueAtTime(side[1], t + len); } else p.pan.value = side;
    s.connect(b); b.connect(k); k.connect(p); p.connect(to); s.start(t, this.r() * 1.5); s.stop(t + len + 0.02);
  }
  tone(t, f0, f1, len, g, { type = 'sine', side = 0, rise = 0.003, vary = 0.2 } = {}) {
    const c = this.c, s = c.createOscillator(), k = c.createGain(), p = c.createStereoPanner(), j = 1 + (this.r() - 0.5) * vary; s.type = type; s.frequency.setValueAtTime(f0 * j, t); s.frequency.exponentialRampToValueAtTime(f1 * j, t + len);
    k.gain.setValueAtTime(0.0001, t); k.gain.linearRampToValueAtTime(g, t + rise); k.gain.exponentialRampToValueAtTime(0.0005, t + len); p.pan.value = side; s.connect(k); k.connect(p); p.connect(this.air); s.start(t); s.stop(t + len + 0.02);
  }
  near(t, side, hard) { // a car sliding past the window: slap of air, tyres on water, its engine dropping in pitch
    const s = side || 1, g = 0.8 + 0.5 * hard; this.duck(t, 0.5, 0.16, 0.12);
    this.hiss(t, 520, 150, 0.38, 0.95 * g, { q: 0.7, rise: 0.05, side: [s * 0.9, s * 0.25], type: 'bandpass' });
    this.hiss(t, 3800, 1100, 0.3, 0.34 * g, { q: 0.8, rise: 0.04, side: s * 0.8 });
    const f = 105 + this.r() * 60; this.tone(t, f * 1.22, f * 0.74, 0.42, 0.26 * g, { type: 'sawtooth', side: s * 0.7, rise: 0.05 }); this.tone(t, 74, 40, 0.24, 0.55 * g, { side: s * 0.3, rise: 0.02 });
  }
  passBy(t, side) { this.hiss(t, 900, 320, 0.3, 0.3, { q: 0.6, rise: 0.07, side: [side * 0.7, side * 0.2] }); }
  crash(t) {
    this.duck(t, 0.12, 0.45, 0.35);
    this.hiss(t, 5200, 1800, 0.05, 1.3, { type: 'highpass', q: 0.5, rise: 0.001 }); this.hiss(t, 1500, 90, 0.6, 3.2, { type: 'lowpass', q: 0.8 }); this.tone(t, 96, 27, 0.85, 3); this.tone(t, 180, 52, 0.22, 0.9, { type: 'triangle' });
    for (let i = 0; i < 7; i++) { const f = 320 + this.r() * 1900; this.tone(t + this.r() * 0.03, f, f * 0.97, 0.16 + this.r() * 0.4, 0.2, { type: 'triangle', side: this.r() * 1.4 - 0.7 }); }
    for (let i = 0; i < 16; i++) { const f = 3600 + this.r() * 5200; this.tone(t + 0.05 + this.r() * this.r() * 0.9, f, f * 0.99, 0.05 + this.r() * 0.1, 0.075, { side: this.r() * 1.8 - 0.9 }); }
    this.hiss(t + 0.08, 2600, 700, 0.8, 0.4, { q: 0.7, rise: 0.05 });
  }
  bump(t) { this.hiss(t, 900, 120, 0.22, 0.95, { type: 'lowpass' }); this.tone(t, 130, 48, 0.2, 0.85); this.hiss(t, 3000, 1400, 0.06, 0.4); }
  scrape(t, side) { this.hiss(t, 2300, 1500, 0.13, 0.26, { q: 2.2, side: side * 0.7 }); this.tone(t, 900 + this.r() * 700, 700, 0.07, 0.07, { type: 'sawtooth', side: side * 0.7 }); }
  shift(t) { this.hiss(t, 1500, 500, 0.09, 0.2, { q: 1.4 }); this.tone(t + 0.015, 95, 60, 0.09, 0.32); if (this.r() < 0.5) this.hiss(t + 0.06 + this.r() * 0.05, 700, 260, 0.06, 0.42, { type: 'lowpass' }); }
  ignite(t) { this.tone(t, 85, 38, 0.4, 0.8); this.hiss(t, 400, 3800, 0.34, 0.5, { q: 0.6, rise: 0.08 }); }
  check(t) { [[587, 0], [880, 0.09], [1175, 0.18]].forEach(([f, d]) => { this.tone(t + d, f, f, 0.5, 0.17, { vary: 0 }); this.tone(t + d, f * 2, f * 2, 0.22, 0.05, { type: 'triangle', vary: 0 }); }); }
  copOut(t) { this.duck(t, 0.45, 0.25, 0.2); this.bump(t); this.hiss(t + 0.03, 1200, 80, 0.7, 0.6, { type: 'lowpass' }); this.tone(t + 0.02, 80, 30, 0.5, 0.5); }
  over(t) { this.tone(t, 220, 60, 1.1, 0.42, { type: 'triangle' }); this.hiss(t, 1600, 120, 1, 0.3, { type: 'lowpass' }); }
  // Reads the same numbers as the picture, every frame.
  update(o, t, load, run) {
    const set = (p, v, k = 0.04) => p.setTargetAtTime(v, t, k), v = o[48] / 300, rev = o[57], hz = 40 + rev * 178, ev = run || o[54] & 64 ? o[54] : 0, side = o[47] < 0 ? -1 : 1;
    const L = this.loops; for (let i = 0; i < 4; i++) { const lo = i ? L[i - 1].hz : 1, h = L[i].hz, hi = i < 3 ? L[i + 1].hz : 9999, w = hz < h ? (hz - lo) / (h - lo) : (hi - hz) / (hi - h), k = Math.sin(Math.min(Math.max(i === 0 && hz < h || i === 3 && hz > h ? 1 : w, 0), 1) * 1.5708); set(L[i].k, k, 0.03); set(L[i].s.playbackRate, hz / h, 0.025); }
    set(this.eq.frequency, 500 + rev * rev * 5200 * (0.25 + 0.75 * load) + o[44] * 1500); set(this.eng.gain, run ? 0.2 + 0.2 * load * (0.4 + 0.6 * rev) : 0.09, 0.05);
    if (run && this.gear && o[56] !== this.gear) { this.eng.gain.setTargetAtTime(0.07, t, 0.008); this.eng.gain.setTargetAtTime(0.32, t + 0.07, 0.04); if (o[56] > this.gear) this.shift(t); } this.gear = o[56];
    set(this.wind.g, run ? Math.min(v * v * 0.3, 0.45) : 0.02); set(this.wind.f, 340 + v * 900); set(this.road.g, run ? Math.min(v * 0.5, 0.42) : 0.05); set(this.wetroad.g, run ? Math.min(v * 0.13, 0.13) : 0.01); set(this.rain.g, 0.022); set(this.city.g, 0.16);
    set(this.jet.g, o[44] * 0.34); set(this.jetlow.g, o[44] * 0.7); if (run && o[44] > 0.12 && this.boost <= 0.12) this.ignite(t); this.boost = o[44];
    const sl = run ? Math.min(Math.max(Math.abs(o[46]) * 9 - 0.4, 0), 1) : 0, wob = 1 + 0.05 * Math.sin(t * 31) + 0.03 * Math.sin(t * 53); set(this.tyre[0].g, sl * 0.5, 0.05); set(this.tyre[1].g, sl * 0.32, 0.05); set(this.tyre[2].g, sl * 0.1, 0.08); set(this.tyre[0].f, 800 * wob + sl * 130); set(this.tyre[1].f, 1210 * wob + sl * 180);
    const d = o[58], cop = o[102] > 0.5 ? 0 : 1; set(this.sg.gain, run && d >= 0 && d < 260 ? 0.17 * Math.pow(1 - d / 260, 1.6) : 0, 0.1); set(this.si.frequency, 860 + 380 * Math.sin(t * 3.4), 0.02); set(this.sf.frequency, 2100 - Math.min(Math.max(d, 0), 200) * 7, 0.1); set(this.sp.pan, Math.max(-0.8, Math.min(0.8, (o[100 + cop * 4] - o[96]) / 8)), 0.1);
    const under = run && o[42] > 296 && o[42] < 326 ? 1 : 0; set(this.tunnel.gain, under * 0.6, 0.06); set(this.wet.gain, 0.16 * (1 - under), 0.06); // the overpass answers back
    if (ev & 1) this.crash(t); else if (ev & 2) this.bump(t);
    if (ev & 256 && !(t - (this.last || 0) < 0.07)) { this.last = t; this.scrape(t, o[96] < 0 ? -1 : 1); }
    if (ev & 4) this.near(t, side, Math.abs(o[47])); else if (run && this.passed >= 0 && o[61] > this.passed) this.passBy(t, this.r() < 0.5 ? -1 : 1); this.passed = o[61];
    if (ev & 8) this.check(t); if (ev & 32) this.copOut(t); if (ev & 64) this.over(t);
  }
}
