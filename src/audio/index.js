import { on } from '../core/events.js';
import { A, createEngine, applyVolumes } from './engine.js';
import * as fx from './sfx.js';
import * as music from './music.js';

let inited = false;
let unlocked = false;
let wantState = 'off';
let wantPaused = false;
let wantIntensity = 0;

function ok() { return A.ready && A.ctx.state === 'running'; }

function ensure() {
  if (A.ctx) return A.ready;
  const r = createEngine();
  if (r) {
    A.onVolumes = music.refresh;
    A.ctx.onstatechange = onState;
    music.setIntensity(wantIntensity);
    music.setPaused(wantPaused);
    music.setState(wantState);
  }
  return r;
}

function onState() {
  music.refresh();
}

function onVisibility() {
  if (!A.ready) return;
  try {
    if (document.hidden) A.ctx.suspend();
    else if (unlocked) A.ctx.resume();
  } catch (e) { /* aucun effet */ }
}

export function unlockAudio() {
  if (!ensure()) return;
  const ctx = A.ctx;
  if (ctx.state !== 'running') {
    try {
      const p = ctx.resume();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* aucun effet */ }
    try {
      const b = ctx.createBuffer(1, 1, 22050);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      s.start(0);
    } catch (e) { /* aucun effet */ }
  }
  unlocked = true;
  applyVolumes();
}

export function setVolumes(v) {
  if (!v) return;
  if (v.master !== undefined) A.vol.master = +v.master;
  if (v.music !== undefined) A.vol.music = +v.music;
  if (v.sfx !== undefined) A.vol.sfx = +v.sfx;
  applyVolumes();
}

export function musicState(name) {
  wantState = name;
  if (A.ready) music.setState(name);
}

export function setIntensity(x) {
  wantIntensity = x;
  music.setIntensity(x);
}

export function setPaused(p) {
  wantPaused = !!p;
  music.setPaused(p);
}

export function uiClick(kind) {
  if (ok()) fx.click(kind);
}

export function setDroneProximity(x) {
  if (ok()) fx.droneProximity(x);
}

function sfx(fn) {
  return function (a, b, c) {
    if (ok()) fn(a, b, c);
  };
}

export function initAudio() {
  if (inited) return;
  inited = true;
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);

  on('run:start', () => { music.setIntensity(0); wantIntensity = 0; musicState('run'); music.setPaused(false); wantPaused = false; });
  on('run:end', (r) => {
    musicState('results');
    if (!ok() || !r) return;
    if (r.success) fx.runStars(r.stars);
    else fx.runFail();
  });
  on('run:pause', () => setPaused(true));
  on('run:resume', () => setPaused(false));

  on('player:jump', sfx((o) => fx.jump(!!(o && o.double), (o && o.combo) | 0)));
  on('player:land', sfx((o) => fx.land(o ? o.combo | 0 : 0, !!(o && o.edge), o ? +o.fall || 0 : 0)));
  on('player:slide', sfx(() => fx.slide()));
  on('player:bounce', sfx((o) => fx.bounce(o ? o.combo | 0 : 0)));
  on('player:zip', sfx(() => fx.zip()));
  on('player:unzip', sfx(() => fx.unzip()));
  on('player:fall', sfx(() => fx.fall()));
  on('player:sprint', sfx((o) => fx.sprint(!!(o && o.on))));
  on('pickup:coin', sfx((o) => fx.coin(o ? o.total | 0 : 0)));
  on('pickup:bonus', sfx(() => fx.bonus()));
  on('pickup:stamp', sfx(() => fx.stamp()));
  on('bonus:drop', sfx(() => fx.drop()));
  on('drone:hit', sfx(() => fx.droneHit()));
  on('drone:near', sfx(() => fx.droneNear()));
  on('parcel:catch', sfx(() => fx.catchParcel()));
  on('parcel:lost', sfx(() => fx.lostParcel()));
  on('combo:bank', sfx(() => fx.comboBank()));
  on('deliver', sfx((o) => fx.deliver(o ? o.index : 0, o ? o.total : 1)));
  on('timer:low', sfx((o) => fx.timerLow(o ? +o.left || 0 : 0)));
  on('fx:big', sfx(() => fx.bigMoment()));
  on('progress:levelup', sfx(() => fx.bright()));
  on('progress:unlock', sfx(() => fx.bright()));
  on('progress:achievement', sfx(() => fx.bright()));
  on('progress:mission', sfx(() => fx.stamp()));

  on('ui:play', () => { uiClick(0); });
  on('ui:replay', () => { uiClick(0); });
  on('ui:next', () => { uiClick(1); });
  on('ui:menu', () => { uiClick(2); musicState('menu'); });
  on('ui:quit', () => { uiClick(2); musicState('menu'); });
  on('ui:settings', (s) => {
    if (!s) return;
    setVolumes({ master: s.volMaster, music: s.volMusic, sfx: s.volSfx });
  });
}
