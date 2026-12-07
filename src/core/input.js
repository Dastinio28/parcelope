// Entrées unifiées : clavier/souris, tactile, manette (Gamepad API).
// Lecture par le jeu : input.state (axes -1..1, boutons booléens), pressed(name) (front montant).
import { emit } from './events.js';

const BUTTONS = ['primary', 'secondary', 'tertiary', 'sprint', 'pause', 'confirm', 'back', 'left', 'right', 'up', 'down'];
const state = { moveX: 0, moveY: 0, lookX: 0, lookY: 0 };
for (const b of BUTTONS) state[b] = false;
const prev = {}; for (const b of BUTTONS) prev[b] = false;
const edge = {}; for (const b of BUTTONS) edge[b] = false;
const bt = {}; for (const b of BUTTONS) bt[b] = false;

const keys = new Set();
let device = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'touch' : 'kb';
let padType = 'xbox';       // 'xbox' | 'ps' | 'switch' | 'generic'
let padIndex = -1;
let mouseDX = 0, mouseDY = 0;
let settings = { sensitivity: 1, invertY: false };
let enabledTouch = false;
let injected = null;        // mode test uniquement
const touch = { stickId: -1, sx: 0, sy: 0, x: 0, y: 0, btn: { primary: false, secondary: false, tertiary: false }, tap: { primary: false, secondary: false, tertiary: false } };

// Une touche peut porter plusieurs actions (menus + jeu).
const KEYMAP = {
  KeyW: ['up', 'primary'], ArrowUp: ['up', 'primary'], KeyZ: ['up', 'primary'], Space: ['primary', 'confirm'],
  KeyS: ['down', 'secondary'], ArrowDown: ['down', 'secondary'],
  KeyA: ['left'], ArrowLeft: ['left'], KeyQ: ['left'],
  KeyD: ['right'], ArrowRight: ['right'],
  ShiftLeft: ['sprint'], ShiftRight: ['sprint'], KeyE: ['tertiary'], KeyF: ['tertiary'],
  Escape: ['pause', 'back'], KeyP: ['pause'], Enter: ['confirm'], Backspace: ['back'],
};
let mouseL = false, mouseR = false;
let lastTouchT = -1e9;
const touchRecent = () => performance.now() - lastTouchT < 900;

function setDevice(d) {
  if (d !== device) { device = d; emit('input:device', device, padType); }
}

export function initInput(target) {
  addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    keys.add(e.code); setDevice('kb');
    if ((e.code === 'Space' || e.code.startsWith('Arrow')) && document.body.classList.contains('playing')) e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); mouseL = mouseR = false; });
  addEventListener('mousemove', (e) => {
    if (document.pointerLockElement) { mouseDX += e.movementX; mouseDY += e.movementY; }
  });
  addEventListener('mousedown', (e) => {
    if (!touchRecent()) setDevice('kb');
    if (!document.body.classList.contains('playing') || (e.target && e.target.closest && e.target.closest('#ui button, #ui a, #ui input, #ui select'))) return;
    if (e.button === 0) mouseL = true; else if (e.button === 2) mouseR = true;
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) mouseL = false; else if (e.button === 2) mouseR = false; });
  addEventListener('contextmenu', (e) => { if (document.body.classList.contains('playing')) e.preventDefault(); });
  addEventListener('gamepadconnected', (e) => { padIndex = e.gamepad.index; padType = detectPad(e.gamepad.id); setDevice('gamepad'); emit('input:padconnected'); });
  addEventListener('gamepaddisconnected', (e) => {
    if (e.gamepad.index === padIndex) { padIndex = -1; emit('input:paddisconnected'); }
  });
  initTouch(target);
}

function detectPad(id) {
  const s = (id || '').toLowerCase();
  if (/054c|playstation|dualsense|dualshock|wireless controller/.test(s)) return 'ps';
  if (/057e|nintendo|switch|pro controller/.test(s)) return 'switch';
  if (/xbox|045e|xinput|28de|steam/.test(s)) return 'xbox';
  return 'generic';
}

// --- Tactile : stick virtuel à gauche, boutons à droite (éléments créés dans #touch) ---
let touchRoot = null, stickKnob = null, stickBase = null;
function initTouch(target) {
  touchRoot = document.getElementById('touch');
  if (!touchRoot) return;
  stickBase = document.createElement('div'); stickBase.className = 'stick-base';
  stickKnob = document.createElement('div'); stickKnob.className = 'stick-knob';
  stickBase.appendChild(stickKnob);
  touchRoot.appendChild(stickBase);
  const mk = (name, cls, glyph) => {
    const b = document.createElement('div');
    b.className = 'tbtn ' + cls; b.dataset.btn = name;
    const lab = document.createElement('span'); lab.className = 'tbtn-label'; lab.textContent = glyph; b.appendChild(lab);
    touchRoot.appendChild(b); return b;
  };
  mk('primary', 'tb-a', '↑'); mk('secondary', 'tb-b', '↓'); mk('tertiary', 'tb-c', '−');
  const pauseBtn = document.createElement('button');
  pauseBtn.className = 'tpause'; pauseBtn.type = 'button'; pauseBtn.setAttribute('aria-label', 'Pause');
  pauseBtn.addEventListener('click', () => emit('input:pausetap'));
  touchRoot.appendChild(pauseBtn);

  const opts = { passive: false };
  document.addEventListener('touchstart', onTouch, opts);
  document.addEventListener('touchmove', onTouch, opts);
  document.addEventListener('touchend', onTouchEnd, opts);
  document.addEventListener('touchcancel', onTouchEnd, opts);
  addEventListener('touchstart', () => { lastTouchT = performance.now(); setDevice('touch'); }, { passive: true, capture: true });
  addEventListener('touchend', () => { lastTouchT = performance.now(); }, { passive: true, capture: true });
}
function onTouch(e) {
  if (!enabledTouch) return;
  if (e.target && e.target.closest && e.target.closest('.tpause, #ui button, #ui a, #ui input, #ui select')) return;
  e.preventDefault();
  setDevice('touch');
  const w = innerWidth;
  for (const t of e.changedTouches) {
    if (e.type === 'touchstart' && t.clientX < w * 0.45 && touch.stickId < 0) {
      touch.stickId = t.identifier; touch.sx = t.clientX; touch.sy = t.clientY;
      touch.x = t.clientX; touch.y = t.clientY;
      if (stickBase) { stickBase.style.left = t.clientX + 'px'; stickBase.style.top = t.clientY + 'px'; stickBase.classList.add('on'); }
    } else if (t.identifier === touch.stickId) {
      touch.x = t.clientX; touch.y = t.clientY;
    }
  }
  updateTouchButtons(e.touches);
}
function onTouchEnd(e) {
  if (!enabledTouch) return;
  for (const t of e.changedTouches) {
    if (t.identifier === touch.stickId) {
      touch.stickId = -1;
      if (stickBase) stickBase.classList.remove('on');
      if (stickKnob) stickKnob.style.transform = 'translate(0px, 0px)';
    }
  }
  updateTouchButtons(e.touches);
}
function updateTouchButtons(list) {
  touch.btn.primary = touch.btn.secondary = touch.btn.tertiary = false;
  if (!touchRoot) return;
  for (const t of list) {
    if (t.identifier === touch.stickId) continue;
    const el = document.elementFromPoint(t.clientX, t.clientY);
    const b = el && el.closest ? el.closest('.tbtn') : null;
    if (b && b.dataset.btn in touch.btn) { touch.btn[b.dataset.btn] = true; touch.tap[b.dataset.btn] = true; }
  }
  for (const b of touchRoot.querySelectorAll('.tbtn')) b.classList.toggle('down', !!touch.btn[b.dataset.btn]);
}
export function setTouchEnabled(on) {
  enabledTouch = on;
  if (touchRoot) touchRoot.classList.toggle('on', on && (device === 'touch' || matchMedia('(pointer: coarse)').matches));
  if (!on) { touch.stickId = -1; touch.btn.primary = touch.btn.secondary = touch.btn.tertiary = false; touch.tap.primary = touch.tap.secondary = touch.tap.tertiary = false; }
}

const dz = (v, d = 0.15) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));

// Appelé une fois par pas de simulation (et une fois par image dans les menus).
export function pollInput() {
  for (const b of BUTTONS) { prev[b] = state[b]; bt[b] = false; }
  let mx = 0, my = 0, lx = 0, ly = 0;
  for (const c of keys) { const a = KEYMAP[c]; if (a) for (let i = 0; i < a.length; i++) bt[a[i]] = true; }
  if (bt.left) mx -= 1; if (bt.right) mx += 1;
  if (mouseL) bt.primary = true; if (mouseR) bt.secondary = true;
  lx = mouseDX * 0.05; ly = mouseDY * 0.05; mouseDX = 0; mouseDY = 0;

  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = padIndex >= 0 ? pads[padIndex] : null;
  if (!gp) for (const p of pads) if (p && p.connected) { gp = p; padIndex = p.index; padType = detectPad(p.id); break; }
  if (gp) {
    const ax = gp.axes, gb = gp.buttons;
    const gx = dz(ax[0] || 0), gy = -dz(ax[1] || 0);
    const rx = dz(ax[2] || 0), ry = dz(ax[3] || 0);
    const B = (i) => !!(gb[i] && gb[i].pressed);
    const T = (i) => (gb[i] ? gb[i].value : 0);
    let anyBtn = false;
    for (let i = 0; i < gb.length; i++) if (gb[i] && gb[i].pressed) { anyBtn = true; break; }
    if (gx || gy || rx || ry || anyBtn) setDevice('gamepad');
    mx += gx; my += gy; lx += rx * 0.8; ly += ry * 0.8;
    bt.primary ||= B(0); bt.secondary ||= B(1); bt.tertiary ||= B(2) || B(3);
    bt.sprint ||= B(4) || B(5) || T(7) > 0.5 || T(6) > 0.5;
    bt.pause ||= B(9); bt.confirm ||= B(0); bt.back ||= B(1);
    bt.up ||= B(12); bt.down ||= B(13); bt.left ||= B(14); bt.right ||= B(15);
  }
  if (enabledTouch && touch.stickId >= 0) {
    const R = 55;
    let dx = (touch.x - touch.sx) / R, dy = (touch.y - touch.sy) / R;
    const len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len; }
    mx += dz(dx, 0.08); my -= dz(dy, 0.08);
    if (stickKnob) stickKnob.style.transform = `translate(${dx * R}px, ${dy * R}px)`;
  }
  bt.primary ||= touch.btn.primary || touch.tap.primary; bt.secondary ||= touch.btn.secondary || touch.tap.secondary; bt.tertiary ||= touch.btn.tertiary || touch.tap.tertiary;
  touch.tap.primary = touch.tap.secondary = touch.tap.tertiary = false;
  if (my > 0.6) bt.sprint = true;

  if (injected) {
    mx = +injected.moveX || 0; my = +injected.moveY || 0;
    for (const b of BUTTONS) if (b in injected) bt[b] = !!injected[b];
  }
  state.moveX = Math.max(-1, Math.min(1, mx));
  state.moveY = Math.max(-1, Math.min(1, my));
  const s = settings.sensitivity;
  state.lookX = lx * s; state.lookY = ly * s * (settings.invertY ? -1 : 1);
  for (const b of BUTTONS) { state[b] = bt[b]; edge[b] = state[b] && !prev[b]; }
}
export function pressed(name) { return edge[name]; }
export function consume(name) { edge[name] = false; }
export function rumble(strength = 0.5, ms = 120) {
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = padIndex >= 0 ? pads[padIndex] : null;
    if (device === 'gamepad' && gp && gp.vibrationActuator && gp.vibrationActuator.playEffect) {
      gp.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 });
    } else if (device === 'touch' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(Math.round(ms * strength));
    }
  } catch { /* ignore */ }
}
export function setInputSettings(s) { settings = { ...settings, ...s }; }
export function injectInput(obj) { injected = obj && typeof obj === 'object' ? obj : null; }
export const input = { state, pressed, consume, get device() { return device; }, get padType() { return padType; } };
