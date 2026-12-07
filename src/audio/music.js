import { A, pluckTone, noiseHigh, midiToHz, curve } from './engine.js';

const BPM = 112;
const STEP = 60 / BPM / 4;
const LOOK = 0.2;
const TICK_MS = 40;

const CHORDS = [
  { bass: 36, notes: [60, 64, 67] },
  { bass: 43, notes: [59, 62, 67] },
  { bass: 45, notes: [60, 64, 69] },
  { bass: 41, notes: [60, 65, 69] },
];
const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79];
const MEL = [
  [2, -1, -1, 3, -1, 4, -1, -1, 3, -1, 2, -1, 0, -1, -1, -1],
  [3, -1, -1, 2, -1, 1, -1, -1, 2, -1, 3, -1, 1, -1, -1, -1],
  [4, -1, -1, 5, -1, 4, -1, -1, 3, -1, 2, -1, 4, -1, -1, -1],
  [5, -1, 4, -1, 3, -1, -1, 2, 3, -1, -1, -1, 2, -1, 0, -1],
];
const STRUM = {
  menu: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
  run: [1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0],
  results: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
};
const LEVEL = { menu: 0.55, run: 0.85, results: 0.65, off: 0 };

let state = 'off';
let paused = false;
let intensity = 0;
let timer = 0;
let nextTime = 0;
let step = 0;
let live = false;

function musicTarget() {
  return paused ? 0 : LEVEL[state] * curve(A.vol.music) * 1.4;
}

export function updateLevel(tc) {
  if (!A.ready) return;
  A.musicBus.gain.setTargetAtTime(musicTarget(), A.ctx.currentTime, tc === undefined ? 0.2 : tc);
}

function strum(t, chord, hard, n, up) {
  for (let i = 0; i < n; i++) {
    const k = up ? n - 1 - i : i;
    pluckTone(t + i * 0.012, midiToHz(chord.notes[k]), 0.24, hard ? 0.13 : 0.08);
  }
}

function schedule(s, t) {
  const bar = (s >> 4) & 3;
  const st = s & 15;
  const chord = CHORDS[bar];
  const run = state === 'run';
  const menu = state === 'menu';
  const pat = STRUM[state];
  const it = intensity;

  if (pat && pat[st]) {
    const hard = (st & 3) === 0;
    strum(t, chord, hard, menu ? 2 : hard ? 3 : 2, !hard);
  }

  if (st === 0 || (run && st === 8) || (state === 'results' && st === 8)) {
    A.bass.play(t, midiToHz(chord.bass), 0, 0.42, 0.24, 0.006);
  } else if (run && it > 0.6 && (st === 6 || st === 14)) {
    A.bass.play(t, midiToHz(chord.bass + (st === 14 ? 7 : 12)), 0, 0.22, 0.17, 0.006);
  }

  if (run) {
    if (it > 0.45 && ((st & 7) === 0 || (it > 0.7 && (st & 3) === 0))) {
      A.kick.play(t, 130, 46, 0.14, 0.34, 0.002);
    }
    if (it > 0.25) {
      if ((st & 3) === 2) noiseHigh(t, 0.05, 7000, 0.05);
      else if (it > 0.6 && (st & 1) === 0) noiseHigh(t, 0.03, 8000, 0.025);
    }
    if (it > 0.55 && (st === 4 || st === 12)) noiseHigh(t, 0.13, 2400, 0.06);
  }

  const m = MEL[bar][st];
  if (m >= 0) {
    let on = false;
    let peak = 0.09;
    if (run) { on = it > 0.7; }
    else if (state === 'results') { on = true; peak = 0.08; }
    else if (menu) { on = (st & 7) === 0; peak = 0.06; }
    if (on) A.lead.play(t, midiToHz(SCALE[m]), 0, 0.34, peak, 0.004);
  }
}

function tick() {
  if (!live || !A.ready) return;
  const now = A.ctx.currentTime;
  if (nextTime < now) nextTime = now + 0.02;
  while (nextTime < now + LOOK) {
    schedule(step, nextTime);
    nextTime += STEP;
    step = (step + 1) & 63;
  }
}

function sync() {
  if (!A.ready) return;
  const want = state !== 'off' && !paused && A.ctx.state === 'running';
  if (want && !live) {
    live = true;
    step = 0;
    nextTime = A.ctx.currentTime + 0.06;
    timer = setInterval(tick, TICK_MS);
    tick();
  } else if (!want && live) {
    live = false;
    clearInterval(timer);
    timer = 0;
  }
  updateLevel(paused ? 0.08 : 0.3);
}

export function setState(name) {
  if (name !== 'menu' && name !== 'run' && name !== 'results' && name !== 'off') return;
  if (name === state) return;
  const was = state;
  state = name;
  if (live && (was === 'off' || name === 'run' || name === 'menu')) {
    step = 0;
    nextTime = A.ctx.currentTime + 0.06;
  }
  sync();
}

export function setIntensity(x) {
  x = +x;
  intensity = x > 0 ? (x < 1 ? x : 1) : 0;
}

export function setPaused(p) {
  p = !!p;
  if (p === paused) return;
  paused = p;
  sync();
}

export function refresh() { sync(); }
