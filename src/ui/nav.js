import { input } from '../core/input.js';

const SELECTOR = 'button:not([disabled]), a[href], [role="slider"], textarea, [data-focus]';
const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const NAMES = ['left', 'right', 'up', 'down'];
const holdUntil = { left: 0, right: 0, up: 0, down: 0 };
const sliders = new WeakMap();

export function registerSlider(node, step) {
  sliders.set(node, step);
}

export function focusables(root) {
  const out = [];
  const all = root.querySelectorAll(SELECTOR);
  for (let i = 0; i < all.length; i++) {
    const n = all[i];
    if (n.getClientRects().length > 0 && !n.closest('[hidden]')) out.push(n);
  }
  return out;
}

export function focusNode(n) {
  if (!n) return;
  try { n.focus({ preventScroll: true }); } catch { n.focus(); }
  if (n.scrollIntoView) n.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function moveFocus(root, dir) {
  const list = focusables(root);
  if (!list.length) return;
  const cur = document.activeElement;
  if (!cur || !list.includes(cur)) { focusNode(list[0]); return; }
  const d = DIRS[dir];
  const cr = cur.getBoundingClientRect();
  const cx = cr.left + cr.width / 2;
  const cy = cr.top + cr.height / 2;
  let best = null;
  let bestScore = Infinity;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === cur) continue;
    const r = c.getBoundingClientRect();
    const dx = r.left + r.width / 2 - cx;
    const dy = r.top + r.height / 2 - cy;
    if (dx * d[0] + dy * d[1] < 2) continue;
    let along;
    let gap;
    let off;
    if (d[0] !== 0) {
      along = d[0] > 0 ? r.left - cr.right : cr.left - r.right;
      gap = Math.max(0, r.top - cr.bottom, cr.top - r.bottom);
      off = Math.abs(dy);
    } else {
      along = d[1] > 0 ? r.top - cr.bottom : cr.top - r.bottom;
      gap = Math.max(0, r.left - cr.right, cr.left - r.right);
      off = Math.abs(dx);
    }
    const score = Math.max(0, along) + gap * 4 + off * 0.35;
    if (score < bestScore) { bestScore = score; best = c; }
  }
  if (best) focusNode(best);
}

function fires(name, now) {
  if (!input.state[name]) { holdUntil[name] = 0; return false; }
  if (input.pressed(name)) { holdUntil[name] = now + 380; return true; }
  if (holdUntil[name] && now >= holdUntil[name]) { holdUntil[name] = now + 110; return true; }
  return false;
}

export function navTick(root, now) {
  const cur = document.activeElement;
  const typing = cur && (cur.tagName === 'TEXTAREA' || cur.tagName === 'INPUT');
  if (typing) {
    if (input.pressed('back') && input.device === 'gamepad') cur.blur();
    return;
  }
  for (let i = 0; i < NAMES.length; i++) {
    const name = NAMES[i];
    if (!fires(name, now)) continue;
    const step = cur && sliders.get(cur);
    if (step && (name === 'left' || name === 'right')) step(name === 'left' ? -1 : 1);
    else moveFocus(root, name);
  }
  if (input.device === 'gamepad' && input.pressed('confirm')) {
    if (cur && cur !== document.body && root.contains(cur) && cur.click) cur.click();
    else { const list = focusables(root); if (list.length) focusNode(list[0]); }
  }
}
