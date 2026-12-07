const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
const FLOOR = 0.0001;

export const A = {
  ctx: null, master: null, musicBus: null, sfxBus: null, ready: false,
  vol: { master: 0.8, music: 0.7, sfx: 0.9 },
  sine: [], tri: [], sfxNoise: [], musicNoise: null,
  lead: null, bass: null, kick: null, pluck: [], drone: null, noiseBuf: null,
  onVolumes: null,
};

class Tone {
  constructor(ctx, type, dest) {
    this.o = ctx.createOscillator();
    this.o.type = type;
    this.o.frequency.value = 440;
    this.g = ctx.createGain();
    this.g.gain.value = 0;
    this.o.connect(this.g);
    this.g.connect(dest);
    this.o.start();
    this.free = 0;
  }
  play(t, f0, f1, dur, peak, att) {
    const fr = this.o.frequency;
    const g = this.g.gain;
    if (this.free > t) {
      g.cancelScheduledValues(t);
      g.setTargetAtTime(FLOOR, t, 0.002);
      t += 0.012;
    }
    fr.cancelScheduledValues(t);
    fr.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) fr.exponentialRampToValueAtTime(f1, t + dur);
    g.cancelScheduledValues(t);
    g.setValueAtTime(FLOOR, t);
    g.linearRampToValueAtTime(peak, t + att);
    g.exponentialRampToValueAtTime(FLOOR, t + dur);
    this.free = t + dur;
  }
}

class Noise {
  constructor(ctx, filterType, dest, buf) {
    this.s = ctx.createBufferSource();
    this.s.buffer = buf;
    this.s.loop = true;
    this.f = ctx.createBiquadFilter();
    this.f.type = filterType;
    this.f.frequency.value = 1000;
    this.g = ctx.createGain();
    this.g.gain.value = 0;
    this.s.connect(this.f);
    this.f.connect(this.g);
    this.g.connect(dest);
    this.s.start();
    this.free = 0;
  }
  play(t, dur, f0, f1, q, peak, att) {
    const g = this.g.gain;
    const f = this.f.frequency;
    if (this.free > t) {
      g.cancelScheduledValues(t);
      g.setTargetAtTime(FLOOR, t, 0.002);
      t += 0.012;
    }
    f.cancelScheduledValues(t);
    f.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) f.exponentialRampToValueAtTime(f1, t + dur);
    this.f.Q.setValueAtTime(q, t);
    g.cancelScheduledValues(t);
    g.setValueAtTime(FLOOR, t);
    g.linearRampToValueAtTime(peak, t + att);
    g.exponentialRampToValueAtTime(FLOOR, t + dur);
    this.free = t + dur;
  }
  hold(t, f0, f1, ramp, q, peak, att) {
    const g = this.g.gain;
    const f = this.f.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(f0, t);
    f.exponentialRampToValueAtTime(f1, t + ramp);
    this.f.Q.setValueAtTime(q, t);
    g.cancelScheduledValues(t);
    g.setValueAtTime(FLOOR, t);
    g.linearRampToValueAtTime(peak, t + att);
    this.free = t + 3600;
  }
  release(t, rel) {
    const g = this.g.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(FLOOR, t, rel);
    this.free = t + rel * 4;
  }
}

function pick(pool, t) {
  let best = pool[0];
  for (let i = 0; i < pool.length; i++) {
    const v = pool[i];
    if (v.free <= t) return v;
    if (v.free < best.free) best = v;
  }
  return best;
}

export function toneSine(t, f0, f1, dur, peak, att) { pick(A.sine, t).play(t, f0, f1, dur, peak, att === undefined ? 0.004 : att); }
export function toneTri(t, f0, f1, dur, peak, att) { pick(A.tri, t).play(t, f0, f1, dur, peak, att === undefined ? 0.004 : att); }
export function pluckTone(t, f, dur, peak) { pick(A.pluck, t).play(t, f, 0, dur, peak, 0.003); }
export function noiseBand(t, dur, f0, f1, q, peak, att) { A.sfxNoise[0].play(t, dur, f0, f1, q, peak, att === undefined ? 0.004 : att); }
export function noiseLow(t, dur, f0, f1, peak, att) { A.sfxNoise[1].play(t, dur, f0, f1, 0.7, peak, att === undefined ? 0.004 : att); }
export function noiseHigh(t, dur, f0, peak) { A.musicNoise.play(t, dur, f0, 0, 0.7, peak, 0.002); }

export function midiToHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

export function curve(v) {
  v = +v;
  if (!(v >= 0)) return 0;
  if (v > 1) v = v > 100 ? 1 : v / 100;
  return v * v;
}

export function applyVolumes() {
  if (!A.ready) return;
  const t = A.ctx.currentTime;
  A.master.gain.setTargetAtTime(curve(A.vol.master), t, 0.03);
  A.sfxBus.gain.setTargetAtTime(curve(A.vol.sfx), t, 0.03);
  if (A.onVolumes) A.onVolumes();
}

export function createEngine() {
  if (A.ctx) return A.ready;
  if (!AC) return false;
  let ctx;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) {
    try { ctx = new AC(); } catch (e2) { return false; }
  }
  try {
    A.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    A.master = ctx.createGain();
    A.master.gain.value = curve(A.vol.master);
    A.master.connect(comp);
    comp.connect(ctx.destination);
    A.sfxBus = ctx.createGain();
    A.sfxBus.gain.value = curve(A.vol.sfx);
    A.sfxBus.connect(A.master);
    A.musicBus = ctx.createGain();
    A.musicBus.gain.value = 0;
    A.musicBus.connect(A.master);

    const n = Math.floor(ctx.sampleRate);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    A.noiseBuf = buf;

    for (let i = 0; i < 3; i++) A.sine.push(new Tone(ctx, 'sine', A.sfxBus));
    for (let i = 0; i < 2; i++) A.tri.push(new Tone(ctx, 'triangle', A.sfxBus));
    A.sfxNoise.push(new Noise(ctx, 'bandpass', A.sfxBus, buf));
    A.sfxNoise.push(new Noise(ctx, 'lowpass', A.sfxBus, buf));
    A.musicNoise = new Noise(ctx, 'highpass', A.musicBus, buf);
    for (let i = 0; i < 3; i++) A.pluck.push(new Tone(ctx, 'triangle', A.musicBus));
    A.lead = new Tone(ctx, 'sine', A.musicBus);
    A.bass = new Tone(ctx, 'triangle', A.musicBus);
    A.kick = new Tone(ctx, 'sine', A.musicBus);

    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 96;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.Q.value = 3;
    const g = ctx.createGain();
    g.gain.value = 0;
    o.connect(lp);
    lp.connect(g);
    g.connect(A.sfxBus);
    o.start();
    A.drone = { o, g };
    A.ready = true;
    return true;
  } catch (e) {
    A.ready = false;
    return false;
  }
}
