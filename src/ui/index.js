import './base.css';
import './ui.css';
import * as progression from '../progression/index.js';
import { t, getLang, setLang } from '../core/i18n.js';
import { on, emit } from '../core/events.js';
import { input } from '../core/input.js';
import { safeGet, safeSet } from '../core/storage.js';
import { el, clear } from './dom.js';
import { icon } from './icons.js';
import { createHud } from './hud.js';
import { refreshGlyphs, btn } from './components.js';
import { navTick, focusables, focusNode } from './nav.js';
import * as S from './screens.js';
import { shop, shopCleanup } from './shop.js';
import { settings as settingsScreen } from './settings.js';
import { results } from './results.js';

const DEFAULT_SETTINGS = { lang: null, volMaster: 0.8, volMusic: 0.6, volSfx: 0.9, quality: 'auto', sensitivity: 1, invertY: false, hudScale: 1, subtitles: true, reducedMotion: null, vibration: true };
const BUILDERS = {
  home: S.home, levels: S.levels, endless: S.endless, daily: S.daily, shop, collection: S.collection,
  achievements: S.achievements, settings: settingsScreen, pause: S.pause, results,
};
const A2HS_KEY = 'parcelope.a2hs';

let P = progression;
let game = null;
let root = null;
let host = null;
let modalHost = null;
let rotateTx = null;
let a2hsCard = null;
let feedback = null;
let current = { name: 'none', data: null };
let device = 'kb';
let pad = 'xbox';
let lastRunEnd = -1e9;
let a2hsDone = false;
let mq = null;
let ready = false;

const ctx = {
  get P() { return P; },
  get game() { return game; },
  get modalHost() { return modalHost; },
  lang: () => getLang(),
  go: (name, data) => showScreen(name, data),
  refresh: () => showScreen(current.name, current.data, true),
  announce: (key, vars, kind) => announce(key, vars, kind),
  settings: readSettings,
  setSettings,
  applySettings,
  reduced: () => !!readSettings().reducedMotion,
};

export const hud = {
  show() { if (feedback) feedback.hud.show(); },
  hide() { if (feedback) feedback.hud.hide(); },
  update(h) { if (feedback) feedback.hud.update(h); },
};

function readSettings() {
  const s = Object.assign({}, DEFAULT_SETTINGS, P.getSettings());
  if (typeof s.reducedMotion !== 'boolean') s.reducedMotion = !!(mq && mq.matches);
  return s;
}

function applySettings() {
  const raw = P.getSettings();
  if (raw.lang && raw.lang !== getLang()) setLang(raw.lang);
  const s = readSettings();
  root.style.setProperty('--hud-scale', String(s.hudScale));
  document.documentElement.classList.toggle('reduce', !!s.reducedMotion);
  if (feedback) feedback.hud.setSubtitles(s.subtitles);
}

function setSettings(partial) {
  P.setSettings(partial);
  applySettings();
  emit('ui:settings', P.getSettings());
}

export function announce(textKey, vars, kind) {
  if (!feedback) return;
  feedback.announce(t(textKey, vars), kind || 'banner');
}

export function setDeviceIcons(d, p) {
  if (d) device = d;
  if (p) pad = p;
  document.body.dataset.device = device;
  if (host) refreshGlyphs(host, device, pad);
  if (modalHost) refreshGlyphs(modalHost, device, pad);
}

function navRoot() {
  if (modalHost && !modalHost.hidden) return modalHost;
  return host && host.firstChild;
}

export function showScreen(name, data, keep) {
  if (!ready) return;
  let idx = -1;
  if (keep && host.firstChild) {
    const list = focusables(host.firstChild);
    idx = list.indexOf(document.activeElement);
  }
  shopCleanup();
  modalHost.hidden = true;
  clear(modalHost);
  clear(host);
  const builder = BUILDERS[name];
  current = { name: builder ? name : 'none', data: data || null };
  document.body.dataset.screen = current.name;
  if (!builder) return;
  if (name !== 'pause' && feedback.hud.visible) feedback.hud.hide();
  const sec = el('section', 'screen s-' + name);
  builder(ctx, sec, data);
  host.appendChild(sec);
  refreshGlyphs(sec, device, pad);
  if (device !== 'touch') {
    const list = focusables(sec);
    let target = null;
    if (idx >= 0 && list[idx]) target = list[idx];
    else target = sec.querySelector('[data-autofocus]') || list[0];
    focusNode(target);
  }
  if (name === 'home') scheduleA2hs();
}

function back() {
  if (modalHost && !modalHost.hidden) {
    const b = modalHost.querySelector('button');
    if (b) b.click();
    return;
  }
  const n = current.name;
  if (n === 'pause') emit('ui:resume');
  else if (n === 'results') emit('ui:menu', current.data && current.data.result ? { mode: current.data.result.mode, levelId: current.data.result.levelId } : {});
  else if (n !== 'home' && n !== 'none') showScreen('home');
}

export function uiTick() {
  if (!ready || current.name === 'none') return;
  const now = performance.now();
  const r = navRoot();
  if (!r) return;
  const isBack = input.pressed('back');
  const isEsc = input.pressed('pause') && current.name !== 'pause';
  if (isBack || isEsc) {
    if (isEsc) input.consume('pause');
    back();
    return;
  }
  navTick(r, now);
}

function isIOS() {
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function scheduleA2hs() {
  if (a2hsDone || !isIOS()) return;
  if (navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)) { a2hsDone = true; return; }
  if (safeGet(A2HS_KEY)) { a2hsDone = true; return; }
  a2hsDone = true;
  setTimeout(() => {
    if (current.name !== 'home') { a2hsDone = false; return; }
    safeSet(A2HS_KEY, '1');
    clear(a2hsCard);
    a2hsCard.appendChild(icon('share', 'a2hs-ic'));
    a2hsCard.appendChild(el('p', 'a2hs-tx', t('a2hs.text')));
    a2hsCard.appendChild(btn('mini', t('a2hs.ok'), () => { a2hsCard.hidden = true; }));
    a2hsCard.hidden = false;
  }, 4000);
}

function buildRotate() {
  const r = el('div', 'rotate');
  r.setAttribute('aria-hidden', 'true');
  r.appendChild(icon('rotate', 'rotate-ic'));
  rotateTx = el('span', null, t('rotate.title'));
  r.appendChild(rotateTx);
  return r;
}

function entryName(x) {
  if (x == null) return '';
  if (typeof x === 'string') return x;
  if (x.kind === 'level') return t('levels.delivery', { n: x.id });
  const key = x.nameKey || x.labelKey || x.textKey;
  if (key) return t(key, x.vars);
  if (x.id) return t('shop.' + x.id) !== 'shop.' + x.id ? t('shop.' + x.id) : x.id;
  return '';
}

function progressBanner(kind, o) {
  if (current.name === 'results' || performance.now() - lastRunEnd < 3000) return;
  if (kind === 'levelup') announce('announce.levelup', { n: typeof o === 'number' ? o : (o && (o.level || o.n)) || '' });
  else if (kind === 'unlock') announce('announce.unlock', { name: entryName(o) });
  else if (kind === 'achievement') announce('announce.achievement', { name: entryName(o) });
  else if (kind === 'mission') {
    const txt = o && o.textKey ? t(o.textKey, Object.assign({ n: o.goal }, o.vars)) : entryName(o);
    announce('announce.mission', { name: txt });
  }
}

function toastFor(key, vars, kind) {
  if (!feedback || !feedback.hud.visible) return;
  announce(key, vars, kind || 'toast');
}

function bindEvents() {
  on('run:start', () => { showScreen('none'); feedback.hud.show(); });
  on('run:end', () => { feedback.hud.hide(); lastRunEnd = performance.now(); });
  on('run:pause', () => { if (current.name !== 'pause') showScreen('pause'); });
  on('run:resume', () => { if (current.name === 'pause') showScreen('none'); });
  on('input:device', (d, p) => setDeviceIcons(d, p));
  on('i18n:change', (l) => {
    feedback.hud.setLang(l);
    if (rotateTx) rotateTx.textContent = t('rotate.title');
    if (current.name !== 'none') showScreen(current.name, current.data, true);
  });
  on('drone:near', () => { toastFor('toast.near'); toastFor('sub.drone', null, 'subtitle'); });
  on('player:land', (o) => { if (o && o.edge) toastFor('toast.edge'); });
  on('player:bounce', () => toastFor('sub.bounce', null, 'subtitle'));
  on('player:fall', (o) => toastFor(o && o.gentle ? 'toast.fallFree' : 'toast.fall'));
  on('drone:hit', () => toastFor('toast.drone'));
  on('parcel:catch', () => toastFor('toast.catch'));
  on('parcel:lost', () => toastFor('toast.lost'));
  on('combo:bank', (o) => { if (o && o.combo >= 3) toastFor('toast.bank', { points: o.points }); });
  on('deliver', (o) => { if (o) { toastFor('toast.deliver', { index: o.index, total: o.total }); toastFor('sub.deliver', null, 'subtitle'); } });
  on('timer:low', () => toastFor('toast.low'));
  on('progress:levelup', (o) => progressBanner('levelup', o));
  on('progress:unlock', (o) => progressBanner('unlock', o));
  on('progress:achievement', (o) => progressBanner('achievement', o));
  on('progress:mission', (o) => progressBanner('mission', o));
  addEventListener('keydown', (e) => {
    if (current.name === 'none' || !ready) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'TEXTAREA' || tag === 'INPUT') return;
    if (e.key.startsWith('Arrow')) e.preventDefault();
  });
}

export function initUI(opts) {
  if (ready) return;
  const o = opts || {};
  if (o.getProgress) {
    if (typeof o.getProgress === 'function') { const g = o.getProgress(); if (g && g.getSave) P = g; } else if (o.getProgress.getSave) P = o.getProgress;
  }
  game = o.game || null;
  root = document.getElementById('ui');
  mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  clear(root);
  host = el('div', 'screen-host');
  const hudLayer = el('div', 'hud-layer');
  modalHost = el('div', 'modal-host');
  modalHost.hidden = true;
  a2hsCard = el('div', 'a2hs');
  a2hsCard.hidden = true;
  root.appendChild(hudLayer);
  root.appendChild(host);
  root.appendChild(modalHost);
  root.appendChild(buildRotate());
  root.appendChild(a2hsCard);
  feedback = createHud(hudLayer);
  ready = true;
  device = input.device || 'kb';
  pad = input.padType || 'xbox';
  document.body.dataset.device = device;
  document.body.dataset.screen = 'none';
  applySettings();
  bindEvents();
  emit('ui:settings', P.getSettings());
}
