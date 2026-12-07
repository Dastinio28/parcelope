// Lecture/écriture localStorage défensives + assainissement d'objets.
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);

export function safeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
export function safeSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}
export function safeRemove(key) {
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}
// JSON.parse avec reviver qui rejette les clés dangereuses.
export function safeParse(text) {
  if (typeof text !== 'string' || text.length > 200000) return null;
  try {
    return JSON.parse(text, (k, v) => (FORBIDDEN.has(k) ? undefined : v));
  } catch { return null; }
}
export function hasForbiddenKeys(obj, depth = 0) {
  if (depth > 8 || obj === null || typeof obj !== 'object') return false;
  for (const k of Object.keys(obj)) {
    if (FORBIDDEN.has(k)) return true;
    if (hasForbiddenKeys(obj[k], depth + 1)) return true;
  }
  return false;
}
export function clampInt(v, min, max, def = min) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return def;
  return Math.max(min, Math.min(max, Math.floor(v)));
}
export function clampNum(v, min, max, def = min) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return def;
  return Math.max(min, Math.min(max, v));
}
export function pickBool(v, def) { return typeof v === 'boolean' ? v : def; }
export function pickEnum(v, allowed, def) { return allowed.includes(v) ? v : def; }
export function pickStr(v, re, def) { return typeof v === 'string' && re.test(v) ? v : def; }
