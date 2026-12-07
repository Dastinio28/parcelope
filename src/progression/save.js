import { hasForbiddenKeys, clampInt, clampNum, pickBool, pickEnum, pickStr } from '../core/storage.js';
import { makeRng, hashString } from '../core/rng.js';
import { LEVEL_COUNT } from './levels.js';
import { SHOP, SHOP_BY_ID, DEFAULTS, KINDS } from './shop.js';
import { POOL_BY_ID, fillMissions, MISSION_SLOTS } from './missions.js';
import { ACHIEVEMENT_IDS } from './achievements.js';

export const SAVE_KEY = 'parcelope.save';
export const BACKUP_KEY = 'parcelope.save.bak';
export const GHOST_PREFIX = 'parcelope.ghost.';
export const VERSION = 1;
export const MAX_LEVEL = 30;
export const MAX_CODE_LENGTH = 20 * 1024;
export const CODE_PREFIX = 'PCL1.';
const MAX_RAW = 200000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const STAT_MAX = Object.freeze({
  runs: 1e6, wins: 1e6, coinsCollected: 1e9, bonusDelivered: 1e6, stampsFound: 1e6, bestCombo: 500,
  nearMisses: 1e6, falls: 1e6, stars3Runs: 1e6, flawless: 1e6, totalDistance: 1e9, endlessBest: 1e5,
  endlessBestScore: 1e7, dailyPlays: 1e5, streakMax: 9999, cratesOpened: 1e5, purchases: 100,
  bestScore: 1e7, timePlayed: 1e9,
});

export const DEFAULT_SETTINGS = Object.freeze({
  lang: null, volMaster: 0.8, volMusic: 0.6, volSfx: 0.9, quality: 'auto', sensitivity: 1,
  invertY: false, hudScale: 1, subtitles: true, reducedMotion: null, vibration: true,
});

export function needFor(level) { return 60 + 40 * level; }

function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function round2(v) { return Math.round(v * 100) / 100; }

export function sanitizeSettings(src) {
  const s = isObj(src) ? src : {};
  const d = DEFAULT_SETTINGS;
  return {
    lang: s.lang === 'en' || s.lang === 'fr' ? s.lang : null,
    volMaster: round2(clampNum(s.volMaster, 0, 1, d.volMaster)),
    volMusic: round2(clampNum(s.volMusic, 0, 1, d.volMusic)),
    volSfx: round2(clampNum(s.volSfx, 0, 1, d.volSfx)),
    quality: pickEnum(s.quality, ['auto', 'low', 'medium', 'high'], d.quality),
    sensitivity: round2(clampNum(s.sensitivity, 0.3, 2.5, d.sensitivity)),
    invertY: pickBool(s.invertY, d.invertY),
    hudScale: round2(clampNum(s.hudScale, 0.8, 1.5, d.hudScale)),
    subtitles: pickBool(s.subtitles, d.subtitles),
    reducedMotion: typeof s.reducedMotion === 'boolean' ? s.reducedMotion : null,
    vibration: pickBool(s.vibration, d.vibration),
  };
}

function sanitizeLevels(src) {
  const out = {};
  if (!isObj(src)) return out;
  for (let id = 1; id <= LEVEL_COUNT; id++) {
    const r = src[String(id)];
    if (!isObj(r)) continue;
    const rec = {
      stars: clampInt(r.stars, 0, 3, 0),
      best: round2(clampNum(r.best, 0, 3600, 0)),
      bestScore: clampInt(r.bestScore, 0, 1e7, 0),
      stamp: pickBool(r.stamp, false),
    };
    if (rec.stars || rec.best || rec.bestScore || rec.stamp) out[String(id)] = rec;
  }
  return out;
}

function sanitizeOwned(src) {
  const set = new Set(Object.values(DEFAULTS));
  if (Array.isArray(src)) {
    for (let i = 0; i < src.length && i < 128; i++) {
      if (typeof src[i] === 'string' && SHOP_BY_ID.has(src[i])) set.add(src[i]);
    }
  }
  return SHOP.filter((s) => set.has(s.id)).map((s) => s.id);
}

function sanitizeEquipped(src, owned) {
  const s = isObj(src) ? src : {};
  const out = {};
  for (const kind of KINDS) {
    const it = typeof s[kind] === 'string' ? SHOP_BY_ID.get(s[kind]) : null;
    out[kind] = it && it.kind === kind && owned.includes(it.id) ? it.id : DEFAULTS[kind];
  }
  return out;
}

function sanitizeAchievements(src) {
  const out = [];
  if (Array.isArray(src)) {
    for (let i = 0; i < src.length && i < 128; i++) {
      const id = src[i];
      if (typeof id === 'string' && ACHIEVEMENT_IDS.has(id) && !out.includes(id)) out.push(id);
    }
  }
  return out;
}

function sanitizeMissions(src, seedText) {
  const list = [];
  if (Array.isArray(src)) {
    for (let i = 0; i < src.length && list.length < MISSION_SLOTS; i++) {
      const m = src[i];
      if (!isObj(m) || typeof m.id !== 'string') continue;
      const def = POOL_BY_ID.get(m.id);
      if (!def || list.some((x) => x.id === m.id) || !def.goals.includes(m.goal)) continue;
      list.push({ id: m.id, goal: m.goal, progress: clampInt(m.progress, 0, m.goal, 0) });
    }
  }
  return list.length === MISSION_SLOTS ? list : fillMissions(list, makeRng(hashString(seedText)));
}

export function sanitize(input) {
  const src = isObj(input) ? input : {};
  const level = clampInt(src.level, 1, MAX_LEVEL, 1);
  const xp = level >= MAX_LEVEL ? 0 : clampInt(src.xp, 0, needFor(level) - 1, 0);
  const coins = clampInt(src.coins, 0, 9999999, 0);
  const st = isObj(src.stats) ? src.stats : {};
  const stats = {};
  for (const k in STAT_MAX) stats[k] = clampInt(st[k], 0, STAT_MAX[k], 0);
  const owned = sanitizeOwned(src.owned);
  const dl = isObj(src.daily) ? src.daily : {};
  const sk = isObj(src.streak) ? src.streak : {};
  return {
    v: VERSION,
    xp,
    level,
    coins,
    crates: clampInt(src.crates, 0, 999, 0),
    levels: sanitizeLevels(src.levels),
    owned,
    equipped: sanitizeEquipped(src.equipped, owned),
    achievements: sanitizeAchievements(src.achievements),
    missions: sanitizeMissions(src.missions, 'm:' + stats.runs + ':' + xp + ':' + coins + ':' + level),
    daily: {
      key: pickStr(dl.key, DATE_RE, ''),
      best: clampInt(dl.best, 0, 1e7, 0),
      attempts: clampInt(dl.attempts, 0, 1e5, 0),
    },
    streak: {
      last: pickStr(sk.last, DATE_RE, ''),
      days: clampInt(sk.days, 0, 9999, 0),
      claimed: pickStr(sk.claimed, DATE_RE, ''),
    },
    stats,
    settings: sanitizeSettings(src.settings),
  };
}

export function freshState() { return sanitize(null); }

export function strictParse(text) {
  if (typeof text !== 'string' || text.length === 0 || text.length > MAX_RAW) return null;
  let obj;
  try { obj = JSON.parse(text); } catch { return null; }
  return hasForbiddenKeys(obj) ? null : obj;
}

const MIGRATIONS = {};

function migrate(obj) {
  let o = obj;
  let v = o.v;
  if (!Number.isInteger(v) || v < 1 || v > VERSION) return null;
  while (v < VERSION) {
    const step = MIGRATIONS[v];
    if (!step) return null;
    o = step(o);
    v++;
  }
  return o;
}

export function parseSave(text) {
  const obj = strictParse(text);
  if (!isObj(obj)) return null;
  const migrated = migrate(obj);
  return migrated ? sanitize(migrated) : null;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64_INDEX = new Map(Array.from(B64, (c, i) => [c, i]));

function b64Encode(str) {
  let out = '';
  for (let i = 0; i < str.length; i += 3) {
    const a = str.charCodeAt(i);
    const b = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
    const c = i + 2 < str.length ? str.charCodeAt(i + 2) : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    if (i + 1 < str.length) out += B64[(n >> 6) & 63];
    if (i + 2 < str.length) out += B64[n & 63];
  }
  return out;
}

function b64Decode(s) {
  if (s.length % 4 === 1) return null;
  let out = '';
  for (let i = 0; i < s.length; i += 4) {
    let n = 0;
    let count = 0;
    for (let j = 0; j < 4; j++) {
      n <<= 6;
      if (i + j < s.length) {
        const idx = B64_INDEX.get(s[i + j]);
        if (idx === undefined) return null;
        n |= idx;
        count++;
      }
    }
    out += String.fromCharCode((n >> 16) & 255);
    if (count > 2) out += String.fromCharCode((n >> 8) & 255);
    if (count > 3) out += String.fromCharCode(n & 255);
  }
  return out;
}

function checksum(text) { return hashString(text).toString(16).padStart(8, '0'); }

export function encodeCode(state) {
  const json = JSON.stringify(state);
  return CODE_PREFIX + b64Encode(json) + '.' + checksum(json);
}

export function decodeCode(code) {
  if (typeof code !== 'string') return null;
  const c = code.trim();
  if (c.length > MAX_CODE_LENGTH || !c.startsWith(CODE_PREFIX)) return null;
  const parts = c.slice(CODE_PREFIX.length).split('.');
  if (parts.length !== 2 || !/^[0-9a-f]{8}$/.test(parts[1])) return null;
  const json = b64Decode(parts[0]);
  if (json === null || checksum(json) !== parts[1]) return null;
  return parseSave(json);
}
