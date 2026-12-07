import { sv } from './dom.js';

const FACE = {
  xbox: { confirm: 'A', back: 'B', jump: 'A', slide: 'B', drop: 'X' },
  switch: { confirm: 'B', back: 'A', jump: 'B', slide: 'A', drop: 'Y' },
  generic: { confirm: 'A', back: 'B', jump: 'A', slide: 'B', drop: 'X' },
  ps: { confirm: 'cross', back: 'circle', jump: 'cross', slide: 'circle', drop: 'square' },
};
const KEYS = { confirm: 'Enter', back: 'Esc', jump: 'Space', slide: 'S', drop: 'E', pause: 'Esc', move: '← ↑ ↓ →' };

function pill(label) {
  const w = Math.max(26, label.length * 9 + 12);
  const svg = sv('svg', { viewBox: '0 0 ' + w + ' 26', width: w, height: 26, class: 'glyph glyph-key', 'aria-hidden': 'true', focusable: 'false' });
  sv('rect', { x: 1, y: 1, width: w - 2, height: 24, rx: 6, class: 'g-bg' }, svg);
  const tx = sv('text', { x: w / 2, y: 17.5, 'text-anchor': 'middle', class: 'g-tx' }, svg);
  tx.textContent = label;
  return svg;
}

function face(kind, pad) {
  const svg = sv('svg', { viewBox: '0 0 26 26', width: 26, height: 26, class: 'glyph glyph-pad g-' + pad, 'aria-hidden': 'true', focusable: 'false' });
  sv('circle', { cx: 13, cy: 13, r: 12, class: 'g-bg g-f-' + (kind.length === 1 ? kind.toLowerCase() : kind) }, svg);
  if (kind === 'cross') sv('path', { d: 'M8.5 8.5l9 9M17.5 8.5l-9 9', class: 'g-sym' }, svg);
  else if (kind === 'circle') sv('circle', { cx: 13, cy: 13, r: 5.2, class: 'g-sym' }, svg);
  else if (kind === 'square') sv('rect', { x: 8.2, y: 8.2, width: 9.6, height: 9.6, class: 'g-sym' }, svg);
  else if (kind === 'triangle') sv('path', { d: 'M13 7.5l5.2 9H7.8z', class: 'g-sym' }, svg);
  else if (kind === 'dpad') sv('path', { d: 'M11 6h4v5h5v4h-5v5h-4v-5H6v-4h5z', class: 'g-sym g-fill' }, svg);
  else {
    const tx = sv('text', { x: 13, y: 18, 'text-anchor': 'middle', class: 'g-tx' }, svg);
    tx.textContent = kind;
  }
  return svg;
}

function menuPad() {
  const svg = sv('svg', { viewBox: '0 0 26 26', width: 26, height: 26, class: 'glyph glyph-pad', 'aria-hidden': 'true', focusable: 'false' });
  sv('circle', { cx: 13, cy: 13, r: 12, class: 'g-bg' }, svg);
  sv('path', { d: 'M8 9h10M8 13h10M8 17h10', class: 'g-sym' }, svg);
  return svg;
}

export function glyph(action, device, pad) {
  if (device === 'touch') return null;
  if (device === 'gamepad') {
    if (action === 'pause') return menuPad();
    if (action === 'move') return face('dpad', 'generic');
    const map = FACE[pad] || FACE.generic;
    const k = map[action];
    return k ? face(k, FACE[pad] ? pad : 'generic') : null;
  }
  const label = KEYS[action];
  return label ? pill(label) : null;
}
