const SVGNS = 'http://www.w3.org/2000/svg';

export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

export function sv(tag, attrs, parent) {
  const n = document.createElementNS(SVGNS, tag);
  if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}

export function clear(n) {
  while (n.firstChild) n.removeChild(n.firstChild);
}

export function setAttrs(n, attrs) {
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
}

const HEX = /^#[0-9a-f]{3,8}$/i;
export function cssColor(c, fallback = '#c6b5ef') {
  if (typeof c === 'number' && Number.isFinite(c)) return '#' + (c & 0xffffff).toString(16).padStart(6, '0');
  if (typeof c === 'string' && HEX.test(c)) return c;
  return fallback;
}

export function readableInk(hex) {
  const h = hex.length === 4 ? '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3] : hex;
  const r = parseInt(h.slice(1, 3), 16);
  const g = parseInt(h.slice(3, 5), 16);
  const b = parseInt(h.slice(5, 7), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#0b2a33' : '#ffffff';
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = (s / 60) | 0;
  const r = s - m * 60;
  return m + ':' + (r < 10 ? '0' : '') + r;
}

const nfCache = new Map();
export function fmtNum(n, lang) {
  let nf = nfCache.get(lang);
  if (!nf) { nf = new Intl.NumberFormat(lang); nfCache.set(lang, nf); }
  return nf.format(n);
}

export function utcDate() {
  return new Date().toISOString().slice(0, 10);
}
