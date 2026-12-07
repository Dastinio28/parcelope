import { A, toneSine, toneTri, noiseBand, noiseLow, midiToHz } from './engine.js';

const PENT = [0, 2, 4, 7, 9];
const C4 = 261.63;
const MAX_NOTE = 14;
const last = new Float64Array(8);

export function pentHz(i) {
  if (i < 0) i = 0;
  if (i > MAX_NOTE) i = MAX_NOTE;
  i |= 0;
  const semi = PENT[i % 5] + 12 * ((i / 5) | 0);
  return C4 * Math.pow(2, semi / 12);
}

function gate(id, gap) {
  const n = A.ctx.currentTime;
  if (n - last[id] < gap) return false;
  last[id] = n;
  return true;
}

function marimba(t, i, peak) {
  const f = pentHz(i);
  toneSine(t, f, 0, 0.5, peak, 0.003);
  toneTri(t, f * 4, 0, 0.1, peak * 0.22, 0.002);
}

function arp(t, midis, step, peak, len) {
  for (let i = 0; i < midis.length; i++) {
    const f = midiToHz(midis[i]);
    if (i & 1) toneTri(t + i * step, f, 0, len, peak * 0.8, 0.004);
    else toneSine(t + i * step, f, 0, len, peak, 0.004);
  }
}

const ARP_STAMP = [72, 76, 79, 84];
const ARP_CATCH = [72, 76, 79, 84, 88];
const ARP_BRIGHT = [72, 76, 79, 84, 88, 91];
const ARP_DELIVER = [67, 72, 76, 79, 84];
const ARP_DELIVER_LAST = [67, 72, 76, 81, 88];

export function jump(dbl, combo) {
  const t = A.ctx.currentTime + 0.003;
  if (dbl) {
    marimba(t, combo + 2, 0.26);
    noiseLow(t, 0.14, 1800, 500, 0.1);
  } else {
    marimba(t, combo, 0.3);
  }
}

export function land(combo, edge, fall) {
  if (!gate(1, 0.03)) return;
  const t = A.ctx.currentTime + 0.003;
  const p = Math.min(0.5, 0.2 + (fall || 0) * 0.02);
  toneSine(t, 120, 46, 0.18, p, 0.002);
  noiseLow(t, 0.09, 700, 200, 0.18);
  if (combo >= 2) {
    marimba(t + 0.05, combo - 1, 0.2);
    marimba(t + 0.12, combo, 0.24);
  }
  if (edge) toneTri(t + 0.04, 2093, 0, 0.1, 0.12, 0.002);
}

export function slide() {
  noiseBand(A.ctx.currentTime + 0.003, 0.3, 2400, 600, 1.2, 0.2, 0.02);
}

export function sprint(on) {
  if (!on || !gate(2, 0.2)) return;
  noiseBand(A.ctx.currentTime + 0.003, 0.25, 500, 2600, 1, 0.14, 0.05);
}

export function bounce(combo) {
  const t = A.ctx.currentTime + 0.003;
  toneSine(t, 170, 520, 0.09, 0.34, 0.004);
  toneSine(t + 0.085, 520, 240, 0.32, 0.3, 0.004);
  toneTri(t + 0.02, 340, 1040, 0.09, 0.08, 0.004);
  marimba(t + 0.04, combo + 1, 0.16);
}

export function zip() {
  const t = A.ctx.currentTime + 0.003;
  A.sfxNoise[0].hold(t, 900, 2800, 5, 2.5, 0.16, 0.06);
  toneTri(t, 700, 1700, 0.14, 0.12, 0.004);
}

export function unzip() {
  const t = A.ctx.currentTime + 0.003;
  A.sfxNoise[0].release(t, 0.05);
  toneSine(t + 0.02, 600, 900, 0.1, 0.14, 0.003);
}

export function fall() {
  const t = A.ctx.currentTime + 0.003;
  toneSine(t, 1700, 190, 0.9, 0.2, 0.01);
  toneTri(t, 1730, 200, 0.9, 0.08, 0.01);
  toneSine(t + 0.88, 100, 38, 0.3, 0.4, 0.002);
  noiseLow(t + 0.88, 0.2, 900, 150, 0.26);
}

export function coin(total) {
  if (!gate(3, 0.035)) return;
  const t = A.ctx.currentTime + 0.003;
  const f = 880 * Math.pow(2, PENT[(total | 0) % 5] / 12);
  toneSine(t, f, 0, 0.45, 0.2, 0.002);
  toneTri(t + 0.045, f * 2.005, 0, 0.35, 0.09, 0.002);
}

export function bonus() {
  const t = A.ctx.currentTime + 0.003;
  toneSine(t, 196, 0, 0.8, 0.34, 0.004);
  toneTri(t, 392, 0, 0.5, 0.12, 0.004);
  toneSine(t + 0.09, 294, 0, 0.7, 0.2, 0.004);
}

export function stamp() { arp(A.ctx.currentTime + 0.003, ARP_STAMP, 0.07, 0.24, 0.45); }

export function droneNear() {
  if (!gate(4, 0.4)) return;
  const t = A.ctx.currentTime;
  const g = A.drone.g.gain;
  const fr = A.drone.o.frequency;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(0.16, t, 0.04);
  g.setTargetAtTime(0, t + 0.2, 0.12);
  fr.cancelScheduledValues(t);
  fr.setValueAtTime(110, t);
  fr.exponentialRampToValueAtTime(78, t + 0.55);
}

export function droneHit() {
  const t = A.ctx.currentTime + 0.003;
  toneTri(t, 240, 55, 0.3, 0.3, 0.002);
  noiseBand(t, 0.22, 1600, 300, 0.9, 0.3);
  toneSine(t, 90, 35, 0.25, 0.4, 0.002);
}

export function droneProximity(x) {
  if (!A.ready) return;
  if (!(x > 0)) x = 0; else if (x > 1) x = 1;
  const t = A.ctx.currentTime;
  A.drone.g.gain.setTargetAtTime(x * 0.12, t, 0.1);
  A.drone.o.frequency.setTargetAtTime(88 + x * 24, t, 0.1);
}

export function catchParcel() { arp(A.ctx.currentTime + 0.003, ARP_CATCH, 0.065, 0.26, 0.4); }

export function lostParcel() {
  const t = A.ctx.currentTime + 0.003;
  toneTri(t, 392, 0, 0.25, 0.22, 0.004);
  toneTri(t + 0.16, 294, 0, 0.45, 0.22, 0.004);
  toneSine(t + 0.16, 147, 0, 0.5, 0.2, 0.004);
}

export function comboBank() {
  const t = A.ctx.currentTime + 0.003;
  toneSine(t, midiToHz(60), 0, 0.7, 0.22, 0.004);
  toneSine(t + 0.015, midiToHz(64), 0, 0.7, 0.2, 0.004);
  toneSine(t + 0.03, midiToHz(67), 0, 0.7, 0.2, 0.004);
  toneTri(t + 0.045, midiToHz(72), 0, 0.6, 0.12, 0.004);
}

export function deliver(index, total) {
  const fin = (index | 0) >= (total | 0) - 1;
  arp(A.ctx.currentTime + 0.003, fin ? ARP_DELIVER_LAST : ARP_DELIVER, 0.085, 0.26, 0.5);
}

export function timerLow(left) {
  const t = A.ctx.currentTime + 0.003;
  toneTri(t, left <= 3 ? 1760 : 1320, 0, 0.06, 0.2, 0.002);
  noiseBand(t, 0.03, 4000, 0, 1, 0.1, 0.001);
}

export function bright() { arp(A.ctx.currentTime + 0.003, ARP_BRIGHT, 0.06, 0.24, 0.55); }

export function bigMoment() {
  const t = A.ctx.currentTime + 0.003;
  toneSine(t, 260, 70, 0.5, 0.26, 0.01);
  noiseLow(t, 0.45, 2200, 300, 0.18, 0.03);
}

export function drop() {
  const t = A.ctx.currentTime + 0.003;
  toneTri(t, 620, 300, 0.16, 0.16, 0.004);
  noiseBand(t, 0.18, 2000, 500, 1, 0.14);
}

export function runFail() {
  const t = A.ctx.currentTime + 0.003;
  toneTri(t, 349, 0, 0.35, 0.22, 0.004);
  toneTri(t + 0.2, 311, 0, 0.35, 0.22, 0.004);
  toneSine(t + 0.4, 262, 0, 0.8, 0.26, 0.004);
}

export function runStars(stars) {
  const t = A.ctx.currentTime + 0.5;
  const n = stars | 0;
  for (let i = 0; i < n; i++) {
    toneSine(t + i * 0.16, midiToHz(84 + i * 4), 0, 0.5, 0.2, 0.003);
    toneTri(t + i * 0.16, midiToHz(96 + i * 4), 0, 0.25, 0.06, 0.003);
  }
}

export function click(kind) {
  if (!gate(5, 0.03)) return;
  const t = A.ctx.currentTime + 0.002;
  const k = kind === 1 ? 1.26 : kind === 2 ? 0.84 : 1;
  toneSine(t, 520 * k, 820 * k, 0.07, 0.2, 0.002);
  noiseBand(t, 0.03, 3500, 0, 1, 0.07, 0.001);
}
