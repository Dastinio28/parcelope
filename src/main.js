// Amorçage et machine d'états : accueil → partie → pause → résultats.
import './ui/base.css';
import { createLoop } from './core/loop.js';
import { initInput, pollInput, pressed, input, setTouchEnabled, setInputSettings, injectInput, rumble as rumbleRaw } from './core/input.js';
import { on, emit } from './core/events.js';
import { setLang, getLang } from './core/i18n.js';
import { hashString, dailyKey } from './core/rng.js';
import { PRESETS, detectQuality } from './core/quality.js';
import { generateLevel, createEndless, PHYS } from './game/world.js';
import { createRun, stepRun, runResult } from './game/run.js';
import { createView } from './game/view.js';
import { createTutorial } from './game/tutorial.js';
import * as progression from './progression/index.js';
import * as ui from './ui/index.js';
import * as audio from './audio/index.js';

const params = new URLSearchParams(location.search);
const TEST_HOST = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.hostname.includes('--qa-');
const TEST = TEST_HOST && /^1$/.test(params.get('test') || '');
const canvas = document.getElementById('game');

progression.initProgression();
let settings = progression.getSettings();
if (settings.lang === 'en' || settings.lang === 'fr') setLang(settings.lang);
let qualityName = settings.quality && settings.quality !== 'auto' && PRESETS[settings.quality] ? settings.quality : detectQuality();
const view = createView(canvas, PRESETS[qualityName]);
initInput(canvas);
audio.initAudio();
applySettings(settings);

const tutorial = createTutorial((k, v, kind) => ui.announce(k, v, kind), getLang);
const game = { state: 'menu', mode: 'level', levelId: 1, run: null, level: null };
let ghostRec = null, ghostPlay = null, slowT = 0, hudTick = 0, pausedBy = '', holdT = 0;
const portraitTouch = matchMedia('(orientation: portrait) and (pointer: coarse)');

ui.initUI({ getProgress: progression, game });
ui.setDeviceIcons(input.device, input.padType);
ui.showScreen('home');
const sharedDay = params.get('d');
if (sharedDay && /^\d{4}-\d{2}-\d{2}$/.test(sharedDay)) {
  const t0 = Date.parse(sharedDay + 'T12:00:00Z');
  if (Number.isFinite(t0) && Math.abs(t0 - Date.now()) < 36 * 3600 * 1000) ui.showScreen('daily', { date: sharedDay });
}
audio.musicState('menu');
document.body.classList.add('menu');

// Déverrouillage audio au premier geste (iOS)
const unlock = () => { audio.unlockAudio(); };
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, unlock, { capture: true, passive: true });
on('input:device', (d, pad) => { ui.setDeviceIcons(d, pad); if (game.state === 'playing') setTouchEnabled(true); });
on('input:padconnected', () => audio.unlockAudio());

// --- Demandes de l'interface ---
on('ui:play', (o) => startRun(o || {}));
on('ui:replay', () => startRun({ mode: game.mode, levelId: game.levelId }));
on('ui:next', () => {
  const next = Math.min(progression.LEVELS.length, (game.levelId || 0) + 1);
  startRun({ mode: 'level', levelId: progression.isLevelUnlocked(next) ? next : game.levelId });
});
on('ui:menu', () => toMenu());
on('ui:quit', () => toMenu());
on('ui:resume', () => resume());
on('ui:settings', (s) => { settings = progression.getSettings(); applySettings(settings, s); });
on('input:pausetap', () => { if (game.state === 'playing') pause('tap'); });
on('input:paddisconnected', () => { if (game.state === 'playing') pause('pad'); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') pause('hidden');
  audio.setPaused(document.hidden || game.state === 'paused');
});

// --- Retours : ralenti, secousse, vibration ---
on('fx:big', () => { if (!reducedMotion()) slowT = 0.35; rumble(0.7, 160); });
on('drone:hit', () => { view.shake(0.6); rumble(0.9, 200); });
on('player:bonk', () => { view.shake(0.35); rumble(0.5, 90); });
on('player:fall', () => { view.shake(0.4); });
on('player:land', (o) => { if (o && o.fall > 2.5) { view.shake(Math.min(0.3, o.fall * 0.05)); rumble(0.25, 60); } });
on('deliver', (o) => { view.burst('deliver', o); rumble(0.6, 140); });
on('pickup:coin', (o) => view.burst('coin', o));
on('pickup:bonus', () => rumble(0.3, 50));
on('drone:near', () => rumble(0.2, 40));

function rumble(a, ms) { if (settings.vibration !== false) rumbleRaw(a, ms); }
function reducedMotion() {
  if (settings.reducedMotion === true) return true;
  if (settings.reducedMotion === false) return false;
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function applySettings(s, partial) {
  setInputSettings({ sensitivity: s.sensitivity || 1, invertY: !!s.invertY });
  if (partial && (partial.lang === 'en' || partial.lang === 'fr') && partial.lang !== getLang()) setLang(partial.lang);
  const q = s.quality && s.quality !== 'auto' && PRESETS[s.quality] ? s.quality : detectQuality();
  if (q !== qualityName) { qualityName = q; view.setQuality(PRESETS[q]); }
  audio.setVolumes({ master: num(s.volMaster, 0.8), music: num(s.volMusic, 0.6), sfx: num(s.volSfx, 0.9) });
  view.setReducedMotion(reducedMotion());
}
function num(v, d) { return typeof v === 'number' && Number.isFinite(v) ? v : d; }

// --- Course ---
const MODS = {
  wind: { wind: 4 }, night: { night: true }, fastdrones: { fastdrones: true, dronesAdd: 2 }, lowgrav: { lowgrav: true }, fog: { fog: true },
};
function levelParams(L) {
  return {
    len: L.len, gap: L.gap, drones: L.drones, cables: L.cables, awnings: L.awnings, bonus: L.bonus,
    wind: (+L.wind || 0) * 4, night: !!L.night, fog: !!L.fog,
    stops: L.stops || 1, district: L.district || 'port', boss: !!L.boss, seed: hashString('parcelope:level:' + L.id),
  };
}
function startRun(o) {
  const mode = o.mode === 'endless' || o.mode === 'daily' ? o.mode : 'level';
  let world, time, level = null, modifier = null, levelId = 0;
  if (mode === 'level') {
    levelId = clampLevel(o.levelId);
    if (!TEST && !progression.isLevelUnlocked(levelId)) levelId = 1;
    level = progression.LEVELS[levelId - 1];
    const p = levelParams(level);
    world = generateLevel(p);
    time = level.time;
  } else if (mode === 'daily') {
    const d = progression.getDaily(dailyDate(o.date));
    modifier = d.modifier;
    const m = MODS[modifier] || {};
    const p = { len: 600, gap: 4.2, drones: 3 + (m.dronesAdd || 0), cables: 3, awnings: 3, bonus: 3, wind: m.wind || 0, night: !!m.night, fog: !!m.fog, lowgrav: !!m.lowgrav, fastdrones: !!m.fastdrones, stops: 1, district: 'old', seed: d.seed >>> 0 };
    world = generateLevel(p);
    time = Math.round((p.len / PHYS.run) * 1.3 + 5);
    level = { id: 0, time, s2: Math.round(time - (p.len / PHYS.run) * 1.12), s3: Math.round(time - (p.len / PHYS.run) * 1.0) };
  } else {
    world = createEndless(hashString('endless:' + Date.now()));
    time = 30;
  }
  const stats = progression.getStats();
  const sv0 = progression.getSave();
  const firstTime = !(sv0 && sv0.levels && sv0.levels[levelId] && sv0.levels[levelId].stars >= 1);
  const gentle = mode === 'level' && levelId <= 2;
  game.run = createRun(world, { mode, levelId, time, stats, modifier, test: TEST, now: Date.now(), gentle, holdClock: gentle && levelId === 1 && firstTime });
  game.mode = mode; game.levelId = levelId; game.level = level;
  view.buildWorld(world, { night: !!world.params.night, fog: !!world.params.fog, district: world.params.district });
  view.setLopi(progression.getEquipped());
  const g = mode === 'level' && !TEST ? progression.getGhost(levelId) : null;
  ghostPlay = g && g.length >= 30 ? g : null;
  if (mode === 'level' && level.rival) ghostPlay = makeRival(world, (level.len / PHYS.run) * 1.08);
  view.setGhost(ghostPlay);
  ghostRec = [];
  hudTick = 0; slowT = 0; holdT = portraitTouch.matches ? 0.8 : 0;
  setState('playing');
  ui.showScreen('none');
  ui.hud.show();
  audio.musicState('run');
  emit('run:start', { mode, levelId, seed: world.params.seed, modifier });
  tutorial.start(game.run, levelId, firstTime);
  tryFullscreen();
}
// Coursier rival : trajectoire idéale le long des toits, à vitesse constante.
function makeRival(world, duration) {
  const out = [], stops = world.stops, endZ = stops.length ? stops[stops.length - 1].z : world.end;
  const v = endZ / duration, roofs = world.roofs;
  for (let t = 0; t <= duration + 2; t += 0.1) {
    const z = Math.min(endZ, 2 + v * t);
    let r = null, prev = null, next = null;
    for (const q of roofs) { if (z >= q.z0 && z <= q.z1) r = q; if (q.z1 < z) prev = q; if (!next && q.z0 > z) next = q; }
    let x, y;
    if (r) { x = r.x; y = r.h; }
    else if (prev && next) { const k = (z - prev.z1) / (next.z0 - prev.z1); x = prev.x + (next.x - prev.x) * k; y = prev.h + (next.h - prev.h) * k + Math.sin(k * Math.PI) * 2.2; }
    else { x = 0; y = 12; }
    out.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(z * 10) / 10);
  }
  return out;
}
function clampLevel(id) { const n = Math.floor(+id || 1); return Math.max(1, Math.min(progression.LEVELS.length, n)); }
function dailyDate(fromUi) {
  const d = typeof fromUi === 'string' ? fromUi : params.get('d');
  if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const t = Date.parse(d + 'T12:00:00Z');
    if (Number.isFinite(t) && Math.abs(t - Date.now()) < 36 * 3600 * 1000) return new Date(t);
  }
  return new Date();
}
function tryFullscreen() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const el = document.documentElement;
  if (!coarse || document.fullscreenElement || !el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: 'hide' }).then(() => {
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
  }).catch(() => {});
}

function setState(s) {
  game.state = s;
  document.body.classList.toggle('playing', s === 'playing');
  document.body.classList.toggle('menu', s !== 'playing');
  setTouchEnabled(s === 'playing');
}
function pause(by) {
  if (game.state !== 'playing') return;
  pausedBy = by;
  setState('paused');
  audio.setPaused(true);
  ui.showScreen('pause');
  emit('run:pause');
}
function resume() {
  if (game.state !== 'paused') return;
  setState('playing');
  audio.setPaused(false);
  ui.showScreen('none');
  ui.hud.show();
  emit('run:resume');
}
function toMenu() {
  tutorial.stop();
  if (game.state === 'playing' || game.state === 'paused') game.run = null;
  setState('menu');
  ui.hud.hide();
  audio.setPaused(false);
  audio.musicState('menu');
  ui.showScreen('home');
  view.menuScene();
}
function endRun() {
  const st = game.run;
  tutorial.stop();
  const result = runResult(st, game.level, Date.now());
  let rewards = null;
  if (!TEST) {
    rewards = progression.applyRunResult(result);
    if (rewards && rewards.newBest && game.mode === 'level' && result.success && ghostRec && ghostRec.length > 30) progression.setGhost(game.levelId, ghostRec);
  }
  emit('run:end', result);
  setState('results');
  ui.hud.hide();
  audio.musicState('results');
  ui.showScreen('results', rewards ? { result, summary: rewards, level: game.level } : result);
}

// --- Boucle ---
const tmpInp = { moveX: 0, sprint: false, pressedJump: false, jumpHeld: false, pressedSlide: false, pressedLighten: false };
let frame = 0;
const loop = createLoop({
  update(dt) {
    pollInput();
    if (game.state === 'playing') {
      if (pressed('pause')) { pause('key'); return; }
      if (portraitTouch.matches) { holdT = 0.8; return; }
      if (holdT > 0) { holdT -= dt; return; }
      const s = input.state;
      tmpInp.moveX = s.moveX; tmpInp.sprint = s.sprint;
      tmpInp.pressedJump = pressed('primary'); tmpInp.jumpHeld = s.primary;
      tmpInp.pressedSlide = pressed('secondary'); tmpInp.pressedLighten = pressed('tertiary');
      const st = game.run;
      stepRun(st, tmpInp, dt);
      tutorial.step(dt);
      if (frame++ % 6 === 0 && ghostRec && ghostRec.length < 6000) ghostRec.push(r1(st.x), r1(st.y), r1(st.z));
      if (st.over) endRun();
    } else if (game.state === 'paused') {
      if (pressed('pause')) resume(); else if (ui.uiTick) ui.uiTick();
    } else if (ui.uiTick) {
      ui.uiTick();
    }
  },
  render(alpha, realDt) {
    if (slowT > 0) { slowT -= realDt; loop.setTimeScale(slowT > 0 ? 0.4 : 1); }
    const st = game.run;
    if (st && (game.state === 'playing' || game.state === 'paused' || game.state === 'results')) {
      view.update(st, alpha, realDt, game.state === 'playing');
      if (game.state === 'playing') { audio.setIntensity(Math.min(1, st.combo / 6 + (st.time < 10 ? 0.5 : 0) + (st.sprinting ? 0.2 : 0))); if (audio.setDroneProximity) audio.setDroneProximity(view.droneProximity()); }
      if (game.state === 'playing' && ++hudTick % 3 === 0) ui.hud.update(hudData(st));
    } else {
      view.menuUpdate(realDt);
    }
    view.render(realDt);
  },
});
function r1(v) { return Math.round(v * 10) / 10; }
const hudObj = { time: 0, score: 0, coins: 0, combo: 0, carried: 0, sprint: 1, distance: 0, total: 0, toast: null, mode: 'level', delivered: 0, parcelLoose: false };
function hudData(st) {
  hudObj.time = st.time; hudObj.score = Math.round(st.score); hudObj.coins = st.coins; hudObj.combo = st.combo;
  hudObj.carried = st.carried; hudObj.sprint = st.sprint; hudObj.distance = st.z; hudObj.mode = st.mode; hudObj.delivered = st.delivered;
  const stops = st.world.stops;
  hudObj.total = st.mode === 'endless' ? (stops[st.stopIndex] ? stops[st.stopIndex].z : st.z) : (stops.length ? stops[stops.length - 1].z : st.world.end);
  hudObj.toast = st.toast; st.toast = null; hudObj.parcelLoose = st.parcel.loose;
  return hudObj;
}
view.menuScene();
loop.start();

// --- Mode test (?test=1) : inspection et injection d'entrées, sans avantage ni soumission ---
if (TEST) {
  const badge = document.createElement('div');
  badge.className = 'test-badge';
  badge.textContent = 'TEST · rien n’est enregistré';
  document.body.appendChild(badge);
  window.__PARCELOPE_TEST__ = Object.freeze({
    info: () => view.info(),
    inject: (o) => injectInput(o),
    state: () => (game.run ? { state: game.state, mode: game.mode, x: game.run.x, vy: game.run.vy, jumps: game.run.jumps, zip: !!game.run.zip, z: game.run.z, y: game.run.y, time: game.run.time, over: game.run.over, success: game.run.success, ground: game.run.ground, falls: game.run.falls } : { state: game.state }),
    world: () => (game.run ? game.run.world.roofs.map((r) => [r.x, r.z0, r.z1, r.w, r.h]) : []),
    start: (levelId) => startRun({ mode: 'level', levelId: clampLevel(levelId) }),
    fps: () => view.fps(),
  });
}

// --- PWA ---
if ('serviceWorker' in navigator && !import.meta.env.DEV && !TEST) {
  addEventListener('load', () => {
    // Trusted Types : seule l'URL du service worker passe par la politique « parcelope ».
    const tt = window.trustedTypes && window.trustedTypes.createPolicy
      ? window.trustedTypes.createPolicy('parcelope', { createScriptURL: (u) => { if (u !== '/sw.js') throw new TypeError('URL de script refusée'); return u; } })
      : null;
    navigator.serviceWorker.register(tt ? tt.createScriptURL('/sw.js') : '/sw.js', { scope: '/' }).then((reg) => {
      const promote = () => { if (reg.waiting && game.state !== 'playing') reg.waiting.postMessage('skipWaiting'); };
      reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') promote(); }); });
      promote();
    }).catch(() => {});
  });
}
