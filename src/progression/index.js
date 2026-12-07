import { emit } from '../core/events.js';
import { dailyKey, dailySeed, makeRng, hashString } from '../core/rng.js';
import { safeGet, safeSet, clampInt, clampNum, pickEnum } from '../core/storage.js';
import { LEVELS, LEVEL_COUNT, STAR_GATES } from './levels.js';
import { SHOP, SHOP_BY_ID, DEFAULTS } from './shop.js';
import { ACHIEVEMENTS } from './achievements.js';
import { POOL_BY_ID, fillMissions, describeMission, missionReward } from './missions.js';
import {
  SAVE_KEY, BACKUP_KEY, GHOST_PREFIX, MAX_LEVEL, STAT_MAX, needFor, sanitize, sanitizeSettings, freshState,
  parseSave, strictParse, encodeCode, decodeCode,
} from './save.js';

export { LEVELS, SHOP, ACHIEVEMENTS };

const DAILY_MODIFIERS = ['wind', 'night', 'fastdrones', 'lowgrav', 'fog'];
const STREAK_COINS = [50, 75, 100, 125, 150, 200];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86400000;
const GHOST_MAX = 6000;
const MODES = ['level', 'endless', 'daily'];

let state = null;
let frozen = null;
let clock = () => new Date();

export function setClock(fn) { clock = typeof fn === 'function' ? fn : () => new Date(); }

function today() { return dailyKey(clock()); }
function yesterday() { return dailyKey(new Date(clock().getTime() - DAY_MS)); }

function ensure() { if (!state) initProgression(); }

function commit() {
  state = sanitize(state);
  frozen = null;
  safeSet(SAVE_KEY, JSON.stringify(state));
  emit('progress:change');
}

export function initProgression() {
  const raw = safeGet(SAVE_KEY);
  const parsed = raw === null ? null : parseSave(raw);
  state = parsed || freshState();
  frozen = null;
  if (raw !== null && parsed === null) {
    safeSet(BACKUP_KEY, raw.slice(0, 200000));
    safeSet(SAVE_KEY, JSON.stringify(state));
  }
}

function deepFreeze(o) {
  for (const k of Object.keys(o)) if (o[k] !== null && typeof o[k] === 'object') deepFreeze(o[k]);
  return Object.freeze(o);
}

export function getSave() {
  ensure();
  if (!frozen) frozen = deepFreeze(JSON.parse(JSON.stringify(state)));
  return frozen;
}

function totalStars(s) {
  let n = 0;
  for (const k in s.levels) n += s.levels[k].stars;
  return n;
}

function levelDone(s, id) { return !!s.levels[id] && s.levels[id].stars >= 1; }

function unlockedIn(s, id) {
  if (!Number.isInteger(id) || id < 1 || id > LEVEL_COUNT) return false;
  if (id === 1) return true;
  if (!levelDone(s, id - 1)) return false;
  const gate = STAR_GATES[id];
  return !gate || totalStars(s) >= gate;
}

export function isLevelUnlocked(id) { ensure(); return unlockedIn(state, id); }

function derive(s) {
  let stars = 0, done = 0, stamps = 0, port = 0, old = 0, lh = 0;
  for (const lv of LEVELS) {
    const r = s.levels[lv.id];
    if (!r) continue;
    stars += r.stars;
    if (r.stamp) stamps++;
    if (r.stars >= 1) {
      done++;
      if (lv.district === 'port') port++; else if (lv.district === 'old') old++; else lh++;
    }
  }
  return {
    ...s.stats, level: s.level, coins: s.coins, totalStars: stars, levelsDone: done, stamps,
    portDone: port === 6, oldDone: old === 6, lighthouseDone: lh === 6, owned: s.owned.length,
  };
}

function cleanResult(raw) {
  const mode = pickEnum(raw.mode, MODES, null);
  if (!mode) return null;
  const levelId = clampInt(raw.levelId, 0, LEVEL_COUNT, 0);
  if (mode === 'level' && !unlockedIn(state, levelId)) return null;
  const success = raw.success === true;
  const r = {
    mode, levelId: mode === 'level' ? levelId : 0, seed: clampInt(raw.seed, 0, 4294967295, 0), success,
    timeLeft: clampNum(raw.timeLeft, 0, 600, 0), timeUsed: clampNum(raw.timeUsed, 0, 3600, 0),
    distance: clampInt(raw.distance, 0, 100000, 0), coins: clampInt(raw.coins, 0, 2000, 0),
    bonusDelivered: clampInt(raw.bonusDelivered, 0, 50, 0), stamp: raw.stamp === true,
    bestCombo: clampInt(raw.bestCombo, 0, 500, 0), nearMisses: clampInt(raw.nearMisses, 0, 500, 0),
    falls: clampInt(raw.falls, 0, 500, 0), score: clampInt(raw.score, 0, 1000000, 0),
    almost: raw.almost === true, stars: 0,
  };
  if (mode === 'level' && success) {
    const lv = LEVELS[levelId - 1];
    const derived = 1 + (r.timeLeft >= lv.s2 ? 1 : 0) + (r.timeLeft >= lv.s3 ? 1 : 0);
    r.stars = Math.min(derived, clampInt(raw.stars, 0, 3, derived));
  }
  return r;
}

function dailyKeyForSeed(seed) {
  const base = clock().getTime();
  for (let off = 0; off < 3; off++) {
    const d = new Date(base + [0, -1, 1][off] * DAY_MS);
    if (dailySeed(d) === seed) return dailyKey(d);
  }
  return null;
}

function updateStreak(s) {
  const t = today();
  if (s.streak.last === t) return;
  s.streak.days = s.streak.last === yesterday() ? s.streak.days + 1 : 1;
  s.streak.last = t;
  s.stats.streakMax = Math.max(s.stats.streakMax, s.streak.days);
}

function advanceMissions(s, r, out) {
  const finished = new Set();
  const kept = [];
  for (const m of s.missions) {
    const d = POOL_BY_ID.get(m.id);
    const v = d.val(r);
    const progress = Math.min(m.goal, d.type === 'sum' ? m.progress + v : Math.max(m.progress, v));
    const next = { id: m.id, goal: m.goal, progress };
    if (progress >= m.goal) {
      const reward = missionReward(next);
      s.coins += reward;
      out.coinsGained += reward;
      finished.add(m.id);
      const info = describeMission(next);
      out.missions.push(info);
    } else kept.push(next);
  }
  if (finished.size) {
    const seed = 'mr:' + s.stats.runs + ':' + s.coins + ':' + s.xp;
    s.missions = fillMissions(kept, makeRng(hashString(seed)), finished);
  } else s.missions = kept;
}

function awardAchievements(s, out) {
  const d = derive(s);
  for (const a of ACHIEVEMENTS) {
    if (!s.achievements.includes(a.id) && a.check(d)) {
      s.achievements.push(a.id);
      out.achievements.push({ id: a.id, nameKey: a.nameKey, descKey: a.descKey });
    }
  }
}

export function applyRunResult(raw) {
  ensure();
  const out = { xpGained: 0, coinsGained: 0, levelUps: [], unlocks: [], achievements: [], missions: [], crates: 0, newBest: false };
  if (!raw || typeof raw !== 'object' || raw.test === true) return out;
  const r = cleanResult(raw);
  if (!r) return out;
  const s = state;
  const before = LEVELS.map((lv) => unlockedIn(s, lv.id));
  const firstRun = s.stats.runs === 0;

  updateStreak(s);
  const st = s.stats;
  st.runs++;
  if (r.success && r.mode !== 'endless') st.wins++;
  st.coinsCollected += r.coins;
  st.bonusDelivered += r.bonusDelivered;
  if (r.stamp) st.stampsFound++;
  st.bestCombo = Math.max(st.bestCombo, r.bestCombo);
  st.nearMisses += r.nearMisses;
  st.falls += r.falls;
  if (r.stars === 3) st.stars3Runs++;
  if (r.success && r.falls === 0) st.flawless++;
  st.totalDistance += r.distance;
  st.timePlayed += Math.floor(r.timeUsed);
  st.bestScore = Math.max(st.bestScore, r.score);
  for (const k in STAT_MAX) st[k] = Math.min(st[k], STAT_MAX[k]);

  let coins = r.coins * (!r.success && r.almost ? 2 : 1) + 20 * r.stars + 50 * r.bonusDelivered;
  if (r.mode === 'level') {
    const key = String(r.levelId);
    const prev = s.levels[key] || { stars: 0, best: 0, bestScore: 0, stamp: false };
    const rec = { stars: Math.max(prev.stars, r.stars), best: prev.best, bestScore: Math.max(prev.bestScore, r.score), stamp: prev.stamp || r.stamp };
    if (r.success) {
      const used = Math.max(0.01, r.timeUsed);
      if (prev.best === 0 || used < prev.best) rec.best = Math.round(used * 100) / 100;
      out.newBest = prev.best === 0 || used < prev.best || r.score > prev.bestScore;
      if (prev.stars < 3 && rec.stars === 3) out.crates++;
    }
    s.levels[key] = rec;
  } else if (r.mode === 'endless') {
    out.newBest = r.score > st.endlessBestScore;
    st.endlessBestScore = Math.min(STAT_MAX.endlessBestScore, Math.max(st.endlessBestScore, r.score));
    st.endlessBest = Math.max(st.endlessBest, r.distance);
  } else {
    const key = dailyKeyForSeed(r.seed);
    st.dailyPlays++;
    if (key) {
      if (s.daily.key !== key) s.daily = { key, best: 0, attempts: 0 };
      s.daily.attempts++;
      out.newBest = r.score > s.daily.best;
      s.daily.best = Math.max(s.daily.best, r.score);
    }
  }

  out.xpGained = Math.floor(r.score / 10);
  if (firstRun && s.level === 1) out.xpGained = Math.max(out.xpGained, needFor(1));
  s.xp += out.xpGained;
  while (s.level < MAX_LEVEL && s.xp >= needFor(s.level)) {
    s.xp -= needFor(s.level);
    s.level++;
    const crate = s.level % 2 === 0;
    if (crate) out.crates++;
    out.levelUps.push({ level: s.level, crate });
  }
  if (s.level >= MAX_LEVEL) s.xp = 0;

  s.coins += coins;
  out.coinsGained = coins;
  advanceMissions(s, r, out);
  awardAchievements(s, out);
  s.crates += out.crates;
  for (let i = 0; i < LEVELS.length; i++) {
    if (!before[i] && unlockedIn(s, LEVELS[i].id)) out.unlocks.push({ kind: 'level', id: LEVELS[i].id, district: LEVELS[i].district });
  }

  commit();
  for (const lu of out.levelUps) emit('progress:levelup', lu);
  for (const u of out.unlocks) emit('progress:unlock', u);
  for (const a of out.achievements) emit('progress:achievement', a);
  for (const m of out.missions) emit('progress:mission', m);
  return out;
}

export function getMissions() {
  ensure();
  return state.missions.map(describeMission);
}

function parseDate(date) {
  if (date instanceof Date && Number.isFinite(date.getTime())) return date;
  if (typeof date === 'string' && DATE_RE.test(date)) {
    const d = new Date(date + 'T00:00:00Z');
    if (Number.isFinite(d.getTime())) return d;
  }
  return clock();
}

export function getDaily(date) {
  ensure();
  const d = parseDate(date);
  const key = dailyKey(d);
  const seed = dailySeed(d);
  const modifier = DAILY_MODIFIERS[Math.floor(makeRng(seed)() * DAILY_MODIFIERS.length)];
  const same = state.daily.key === key;
  return { key, seed, modifier, best: same ? state.daily.best : 0, attempts: same ? state.daily.attempts : 0 };
}

function streakDay(days) { return ((Math.max(1, days) - 1) % 7) + 1; }

function streakReward(day) {
  return day === 7 ? { day, coins: 0, item: 'shoes_dawn', crate: 1 } : { day, coins: STREAK_COINS[day - 1], item: null, crate: 0 };
}

export function getStreak() {
  ensure();
  const sk = state.streak;
  const t = today();
  const alive = sk.last === t || sk.last === yesterday();
  const claimedToday = sk.claimed === t;
  const canClaim = sk.last === t && !claimedToday;
  const days = alive ? sk.days : 0;
  const next = canClaim ? days : days + 1;
  return { days, claimedToday, canClaim, nextReward: streakReward(streakDay(next)) };
}

export function claimStreak() {
  ensure();
  const info = getStreak();
  if (!info.canClaim) return null;
  const rw = streakReward(streakDay(info.days));
  const s = state;
  if (rw.item && !s.owned.includes(rw.item)) {
    s.owned.push(rw.item);
  } else if (rw.item) {
    rw.coins = STREAK_COINS[5];
    rw.item = null;
  }
  s.coins += rw.coins;
  s.crates += rw.crate;
  s.streak.claimed = today();
  commit();
  if (rw.item) emit('progress:unlock', { kind: 'item', id: rw.item });
  return rw;
}

export function nextUnlock() {
  ensure();
  const s = state;
  const stars = totalStars(s);
  const cands = [];
  if (s.level < MAX_LEVEL) cands.push({ labelKey: 'unlock.xp', vars: { level: s.level + 1, left: needFor(s.level) - s.xp }, progress: s.xp / needFor(s.level) });
  const locked = LEVELS.find((lv) => !unlockedIn(s, lv.id));
  if (locked) {
    const gate = STAR_GATES[locked.id];
    if (!levelDone(s, locked.id - 1)) cands.push({ labelKey: 'unlock.level', vars: { n: locked.id }, progress: 0 });
    else cands.push({ labelKey: 'unlock.stars', vars: { n: locked.id, left: gate - stars }, progress: stars / gate });
  }
  const buyable = SHOP.filter((it) => !it.exclusive && !s.owned.includes(it.id)).sort((a, b) => a.price - b.price)[0];
  if (buyable) cands.push({ labelKey: 'unlock.item', vars: { id: buyable.id, nameKey: buyable.nameKey, price: buyable.price, left: Math.max(0, buyable.price - s.coins) }, progress: Math.min(1, s.coins / buyable.price) });
  let best = null;
  for (const c of cands) if (c.progress < 1 && (!best || c.progress > best.progress)) best = c;
  return best || { labelKey: 'unlock.done', vars: {}, progress: 1 };
}

export function buy(id) {
  ensure();
  const it = SHOP_BY_ID.get(id);
  if (!it) return { ok: false, reason: 'unknown' };
  if (state.owned.includes(id)) return { ok: false, reason: 'owned' };
  if (it.exclusive) return { ok: false, reason: 'exclusive' };
  if (state.coins < it.price) return { ok: false, reason: 'funds' };
  state.coins -= it.price;
  state.owned.push(id);
  commit();
  return { ok: true };
}

export function equip(id) {
  ensure();
  const it = SHOP_BY_ID.get(id);
  if (!it || !state.owned.includes(id)) return false;
  state.equipped[it.kind] = id;
  commit();
  return true;
}

export function openCrate() {
  ensure();
  if (state.crates <= 0) return null;
  const rng = makeRng(hashString('crate:' + state.stats.cratesOpened + ':' + state.coins + ':' + clock().getTime() + ':' + Math.random()));
  const pool = SHOP.filter((it) => !it.exclusive && !state.owned.includes(it.id));
  state.crates--;
  state.stats.cratesOpened++;
  let reward;
  if (pool.length && rng() < 0.5) {
    const it = pool[Math.floor(rng() * pool.length)];
    state.owned.push(it.id);
    reward = { coins: 0, item: it.id, kind: it.kind };
  } else {
    const gain = 50 + Math.floor(rng() * 251);
    state.coins += gain;
    reward = { coins: gain, item: null, kind: null };
  }
  commit();
  if (reward.item) emit('progress:unlock', { kind: 'item', id: reward.item });
  return reward;
}

export function getEquipped() {
  ensure();
  return { shoes: state.equipped.shoes, outfit: state.equipped.outfit, bag: state.equipped.bag, trail: state.equipped.trail };
}

export function getStats() {
  ensure();
  const out = { jumpMul: 1, slideMul: 1, magnet: 0, sprintMul: 1, weightPenaltyMul: 1 };
  for (const kind in state.equipped) {
    const st = SHOP_BY_ID.get(state.equipped[kind] || DEFAULTS[kind]).stats;
    if (st.jumpMul) out.jumpMul *= st.jumpMul;
    if (st.slideMul) out.slideMul *= st.slideMul;
    if (st.magnet) out.magnet = Math.max(out.magnet, st.magnet);
    if (st.sprintMul) out.sprintMul *= st.sprintMul;
    if (st.weightPenaltyMul) out.weightPenaltyMul *= st.weightPenaltyMul;
  }
  return out;
}

export function getCollection() {
  ensure();
  const stamps = LEVELS.reduce((n, lv) => n + (state.levels[lv.id] && state.levels[lv.id].stamp ? 1 : 0), 0);
  const total = SHOP.length;
  return {
    owned: state.owned.length, total, stamps, stampsTotal: LEVEL_COUNT,
    pct: Math.round((100 * (state.owned.length + stamps)) / (total + LEVEL_COUNT)),
  };
}

export function getSettings() {
  ensure();
  return { ...state.settings };
}

export function setSettings(partial) {
  ensure();
  if (!partial || typeof partial !== 'object') return getSettings();
  state.settings = sanitizeSettings({ ...state.settings, ...partial });
  commit();
  return getSettings();
}

export function exportCode() {
  ensure();
  return encodeCode(state);
}

export function importCode(code) {
  ensure();
  const next = decodeCode(code);
  if (!next) return { ok: false };
  state = next;
  commit();
  return { ok: true };
}

function ghostKey(levelId) {
  return Number.isInteger(levelId) && levelId >= 1 && levelId <= LEVEL_COUNT ? GHOST_PREFIX + levelId : null;
}

export function getGhost(levelId) {
  const key = ghostKey(levelId);
  if (!key) return null;
  const arr = strictParse(safeGet(key));
  if (!Array.isArray(arr) || arr.length > GHOST_MAX || arr.length % 3 !== 0) return null;
  for (let i = 0; i < arr.length; i++) {
    if (typeof arr[i] !== 'number' || !Number.isFinite(arr[i]) || Math.abs(arr[i]) > 100000) return null;
  }
  return arr;
}

export function setGhost(levelId, samples) {
  const key = ghostKey(levelId);
  if (!key || !samples || typeof samples.length !== 'number') return false;
  let n = Math.min(samples.length, GHOST_MAX);
  n -= n % 3;
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.round(clampNum(Number(samples[i]), -100000, 100000, 0) * 1000) / 1000;
  return safeSet(key, JSON.stringify(out));
}
