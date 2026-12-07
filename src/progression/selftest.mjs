import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
};

const P = await import('./index.js');
const { EN, FR } = await import('./texts.js');
const { SAVE_KEY } = await import('./save.js');
const { dailySeed } = await import('../core/rng.js');
const { on } = await import('../core/events.js');

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok  ' + name); }

function run(over = {}) {
  return {
    mode: 'level', levelId: 1, seed: 1, modifier: null, success: true, timeLeft: 40, timeUsed: 20, distance: 260,
    coins: 30, bonusDelivered: 0, stamp: false, bestCombo: 3, nearMisses: 1, falls: 0, score: 900, stars: 3,
    almost: false, startedAt: 0, durationMs: 20000, ...over,
  };
}

test('levels table', () => {
  assert.equal(P.LEVELS.length, 18);
  assert.equal(P.LEVELS[16].stops, 3);
  assert.equal(P.LEVELS.filter((l) => l.stops === 3).length, 1);
  assert.deepEqual(P.LEVELS.filter((l) => l.boss).map((l) => l.id), [6, 12]);
  assert.deepEqual(P.LEVELS.filter((l) => l.rival).map((l) => l.id), [10]);
  for (const l of P.LEVELS) assert.ok(l.s3 > l.s2 && l.s2 > 0 && l.s3 < l.time, 'seuils niveau ' + l.id);
  assert.equal(P.ACHIEVEMENTS.length, 30);
  assert.equal(P.SHOP.length, 22);
});

test('texts cover every key', () => {
  const keys = [];
  for (const l of P.LEVELS) keys.push(l.nameKey);
  for (const a of P.ACHIEVEMENTS) keys.push(a.nameKey, a.descKey);
  for (const s of P.SHOP) keys.push(s.nameKey);
  P.initProgression();
  for (const k of keys) { assert.ok(EN[k], 'EN ' + k); assert.ok(FR[k], 'FR ' + k); }
  for (const m of ['bonus', 'combo', 'coins', 'wins', 'near', 'stamp', 'clean', 'fast', 'distance', 'stars3', 'endless', 'daily', 'score', 'multi', 'runs']) {
    assert.ok(EN['mission.' + m] && FR['mission.' + m], m);
  }
  assert.equal(Object.keys(EN).length, Object.keys(FR).length);
});

test('corrupted save -> fresh state', () => {
  for (const bad of ['{not json', '[]', '"x"', '{"v":99}', '{"v":"1"}', 'null', '']) {
    store.set(SAVE_KEY, bad);
    P.initProgression();
    const s = P.getSave();
    assert.equal(s.level, 1);
    assert.equal(s.coins, 0);
    assert.equal(s.missions.length, 3);
    assert.deepEqual(s.owned.length, 4);
  }
});

test('__proto__ rejected', () => {
  store.set(SAVE_KEY, '{"v":1,"coins":500,"__proto__":{"polluted":true}}');
  P.initProgression();
  assert.equal(P.getSave().coins, 0);
  assert.equal({}.polluted, undefined);
  store.set(SAVE_KEY, '{"v":1,"coins":500,"stats":{"constructor":{"x":1}}}');
  P.initProgression();
  assert.equal(P.getSave().coins, 0);
  assert.equal(P.importCode('PCL1.' + 'AAAA' + '.00000000').ok, false);
});

test('numbers clamped', () => {
  store.set(SAVE_KEY, JSON.stringify({
    v: 1, xp: 1e12, level: 999, coins: -50, crates: 1e9, owned: ['shoes_rocket', 'hack', 42],
    equipped: { shoes: 'bag_star', outfit: 'outfit_navy' },
    levels: { 1: { stars: 99, best: -3, bestScore: 1e15, stamp: 'yes' }, 99: { stars: 3 } },
    stats: { runs: 1e30, bestCombo: -1, wins: 'a' }, achievements: ['first_parcel', 'nope', 'first_parcel'],
    missions: [{ id: 'bonus', goal: 9999, progress: 5 }, { id: 'combo', goal: 8, progress: 99 }],
    settings: { volMaster: 50, quality: 'ultra', sensitivity: -4, hudScale: 'big', lang: 'xx', reducedMotion: 'yes' },
    streak: { last: 'bad', days: 1e9 }, daily: { key: '2026-01-01', best: -1, attempts: 1e12 },
  }));
  P.initProgression();
  const s = P.getSave();
  assert.equal(s.level, 30);
  assert.equal(s.xp, 0);
  assert.equal(s.coins, 0);
  assert.equal(s.crates, 999);
  assert.deepEqual([...s.owned].sort(), ['bag_canvas', 'outfit_coral', 'shoes_rocket', 'shoes_spring', 'trail_none']);
  assert.equal(s.equipped.shoes, 'shoes_spring');
  assert.equal(s.equipped.outfit, 'outfit_coral');
  assert.equal(s.levels['1'].stars, 3);
  assert.equal(s.levels['1'].best, 0);
  assert.equal(s.levels['1'].bestScore, 1e7);
  assert.equal(s.levels['1'].stamp, false);
  assert.equal(s.levels['99'], undefined);
  assert.equal(s.stats.runs, 1e6);
  assert.equal(s.stats.bestCombo, 0);
  assert.deepEqual(s.achievements, ['first_parcel']);
  assert.equal(s.missions.length, 3);
  assert.ok(!s.missions.some((m) => m.goal === 9999));
  assert.equal(s.missions.find((m) => m.id === 'combo').progress, 8);
  assert.equal(s.settings.volMaster, 1);
  assert.equal(s.settings.quality, 'auto');
  assert.equal(s.settings.sensitivity, 0.3);
  assert.equal(s.settings.hudScale, 1);
  assert.equal(s.settings.lang, null);
  assert.equal(s.settings.reducedMotion, null);
  assert.equal(s.streak.last, '');
  assert.equal(s.streak.days, 9999);
  assert.equal(s.daily.attempts, 1e5);
  assert.ok(Object.isFrozen(s) && Object.isFrozen(s.stats));
});

test('default settings', () => {
  store.clear();
  P.initProgression();
  assert.deepEqual(P.getSettings(), {
    lang: null, volMaster: 0.8, volMusic: 0.6, volSfx: 0.9, quality: 'auto', sensitivity: 1,
    invertY: false, hudScale: 1, subtitles: true, reducedMotion: null, vibration: true,
  });
  P.setSettings({ volMusic: 7, lang: 'fr', bogus: 1 });
  assert.equal(P.getSettings().volMusic, 1);
  assert.equal(P.getSettings().lang, 'fr');
  assert.equal(P.getSettings().bogus, undefined);
});

test('applyRunResult coherent', () => {
  store.clear();
  P.initProgression();
  const seen = [];
  const offs = ['progress:levelup', 'progress:unlock', 'progress:achievement', 'progress:mission'].map((n) => on(n, (e) => seen.push([n, e])));
  assert.equal(P.isLevelUnlocked(1), true);
  assert.equal(P.isLevelUnlocked(2), false);
  const before = JSON.stringify(P.getSave());
  const t = P.applyRunResult(run({ test: true }));
  assert.equal(t.xpGained, 0);
  assert.equal(JSON.stringify(P.getSave()), before);
  assert.equal(P.applyRunResult(run({ levelId: 5 })).xpGained, 0);
  assert.equal(JSON.stringify(P.getSave()), before);

  const r = P.applyRunResult(run({ bonusDelivered: 2, stamp: true }));
  const s = P.getSave();
  const lv = P.LEVELS[0];
  assert.equal(s.levels['1'].stars, 1 + (40 >= lv.s2 ? 1 : 0) + (40 >= lv.s3 ? 1 : 0));
  assert.equal(s.levels['1'].stamp, true);
  assert.equal(r.coinsGained >= 30 + 20 * s.levels['1'].stars + 100, true);
  assert.equal(s.coins, r.coinsGained);
  assert.equal(r.xpGained, 100);
  assert.equal(s.level, 2);
  assert.equal(r.levelUps[0].level, 2);
  assert.equal(r.levelUps[0].crate, true);
  assert.ok(r.crates >= 1);
  assert.equal(r.newBest, true);
  assert.deepEqual(r.unlocks.map((u) => u.id), [2]);
  assert.ok(r.achievements.some((a) => a.id === 'first_parcel'));
  assert.equal(P.isLevelUnlocked(2), true);
  assert.equal(s.stats.runs, 1);
  assert.equal(s.stats.bonusDelivered, 2);
  assert.ok(seen.some((e) => e[0] === 'progress:levelup'));
  assert.ok(seen.some((e) => e[0] === 'progress:unlock'));
  assert.ok(seen.some((e) => e[0] === 'progress:achievement'));
  assert.equal(store.get(SAVE_KEY), JSON.stringify(JSON.parse(store.get(SAVE_KEY))));
  assert.equal(JSON.parse(store.get(SAVE_KEY)).coins, s.coins);

  const worse = P.applyRunResult(run({ timeUsed: 30, score: 100, timeLeft: 5 }));
  assert.equal(worse.newBest, false);
  assert.equal(P.getSave().levels['1'].best, 20);
  const fail = P.applyRunResult(run({ success: false, almost: true, coins: 10, score: 50, stars: 3 }));
  assert.equal(fail.coinsGained >= 20, true);
  assert.equal(P.getSave().levels['1'].stars >= 1, true);
  offs.forEach((f) => f());
});

test('missions complete and refill', () => {
  store.clear();
  P.initProgression();
  const ms = P.getMissions();
  assert.equal(ms.length, 3);
  for (const m of ms) assert.ok(m.textKey.startsWith('mission.') && m.goal > 0 && m.reward >= 60 && m.reward <= 150);
  assert.equal(new Set(ms.map((m) => m.id)).size, 3);
  let done = 0;
  for (let i = 0; i < 12; i++) {
    const r = P.applyRunResult(run({ coins: 400, bestCombo: 12, bonusDelivered: 4, nearMisses: 9, distance: 4000, score: 7000, stamp: true, timeLeft: 30 }));
    done += r.missions.length;
    assert.equal(P.getMissions().length, 3);
  }
  assert.ok(done >= 3);
});

test('shop, crates, stats', () => {
  store.clear();
  P.initProgression();
  assert.equal(P.buy('shoes_feather').reason, 'funds');
  assert.equal(P.buy('shoes_dawn').reason, 'exclusive');
  assert.equal(P.buy('nope').reason, 'unknown');
  assert.equal(P.equip('shoes_feather'), false);
  assert.equal(P.openCrate(), null);
  for (let i = 0; i < 3; i++) P.applyRunResult(run({ coins: 400, score: 3000 }));
  assert.equal(P.buy('shoes_feather').ok, true);
  assert.equal(P.buy('shoes_feather').reason, 'owned');
  assert.equal(P.equip('shoes_feather'), true);
  assert.equal(P.getEquipped().shoes, 'shoes_feather');
  assert.equal(P.getStats().jumpMul, 1.08);
  const c0 = P.getSave().crates;
  assert.ok(c0 > 0);
  const rw = P.openCrate();
  assert.ok(rw && (rw.coins > 0 || rw.item));
  assert.equal(P.getSave().crates, c0 - 1);
  const col = P.getCollection();
  assert.ok(col.pct > 0 && col.total === 22);
  assert.ok(P.nextUnlock().progress >= 0 && P.nextUnlock().labelKey.startsWith('unlock.'));
});

test('daily and streak', () => {
  store.clear();
  P.initProgression();
  const d = P.getDaily(new Date(Date.UTC(2026, 10, 21)));
  assert.equal(d.key, '2026-11-21');
  assert.equal(d.seed, dailySeed(new Date(Date.UTC(2026, 10, 21))));
  assert.ok(['wind', 'night', 'fastdrones', 'lowgrav', 'fog'].includes(d.modifier));
  assert.equal(P.getDaily(new Date(Date.UTC(2026, 10, 21))).modifier, d.modifier);
  const now = new Date();
  const g = P.getDaily(now);
  P.applyRunResult(run({ mode: 'daily', levelId: 0, seed: g.seed, score: 1234, success: true, stars: 0 }));
  P.applyRunResult(run({ mode: 'daily', levelId: 0, seed: g.seed, score: 800, success: true, stars: 0 }));
  const g2 = P.getDaily(now);
  assert.equal(g2.best, 1234);
  assert.equal(g2.attempts, 2);
  let st = P.getStreak();
  assert.equal(st.days, 1);
  assert.equal(st.canClaim, true);
  const rw = P.claimStreak();
  assert.equal(rw.coins, 50);
  assert.equal(P.claimStreak(), null);
  st = P.getStreak();
  assert.equal(st.claimedToday, true);
  assert.equal(st.nextReward.day, 2);
  const base = Date.now();
  P.setClock(() => new Date(base + 86400000));
  P.applyRunResult(run({ mode: 'endless', levelId: 0, success: false, stars: 0, distance: 600, score: 500 }));
  assert.equal(P.getStreak().days, 2);
  P.setClock(() => new Date(base + 86400000 * 5));
  assert.equal(P.getStreak().days, 0);
  P.setClock(null);
});

test('streak day 7 gives the dawn sneakers', () => {
  store.clear();
  P.initProgression();
  const base = Date.now();
  let reward = null;
  for (let i = 0; i < 7; i++) {
    P.setClock(() => new Date(base + 86400000 * i));
    P.applyRunResult(run({ levelId: 1, score: 100 }));
    reward = P.claimStreak();
  }
  assert.equal(reward.item, 'shoes_dawn');
  assert.ok(P.getSave().owned.includes('shoes_dawn'));
  assert.ok(P.getSave().achievements.includes('streak_7'));
  P.setClock(null);
});

test('export / import round trip', () => {
  store.clear();
  P.initProgression();
  P.applyRunResult(run({ coins: 200, score: 2500, stamp: true }));
  P.setSettings({ lang: 'fr', sensitivity: 1.5 });
  const code = P.exportCode();
  assert.ok(code.startsWith('PCL1.'));
  assert.ok(code.length < 20 * 1024);
  assert.match(code, /^PCL1\.[A-Za-z0-9_-]+\.[0-9a-f]{8}$/);
  const snapshot = JSON.stringify(P.getSave());
  store.clear();
  P.initProgression();
  assert.notEqual(JSON.stringify(P.getSave()), snapshot);
  assert.equal(P.importCode(code).ok, true);
  assert.equal(JSON.stringify(P.getSave()), snapshot);
  assert.equal(JSON.parse(store.get(SAVE_KEY)).settings.lang, 'fr');
  assert.equal(P.importCode(code.slice(0, -1) + (code.endsWith('0') ? '1' : '0')).ok, false);
  assert.equal(P.importCode(code.replace('PCL1.', 'PCL2.')).ok, false);
  assert.equal(P.importCode('PCL1.' + 'A'.repeat(30000) + '.00000000').ok, false);
  assert.equal(P.importCode(null).ok, false);
  assert.equal(P.importCode('PCL1.%%%.00000000').ok, false);
  assert.equal(JSON.stringify(P.getSave()), snapshot);
});

test('import rejects forged payloads', () => {
  const b64 = (s) => Buffer.from(s).toString('base64url');
  const fnv = (s) => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); };
  const forge = (json) => 'PCL1.' + b64(json) + '.' + fnv(json);
  assert.equal(P.importCode(forge('{"v":1,"coins":5,"__proto__":{"a":1}}')).ok, false);
  assert.equal(P.importCode(forge('{"v":2}')).ok, false);
  assert.equal(P.importCode(forge('not json')).ok, false);
  const ok = P.importCode(forge('{"v":1,"coins":99999999999,"level":3}'));
  assert.equal(ok.ok, true);
  assert.equal(P.getSave().coins, 9999999);
  assert.equal(P.getSave().level, 3);
});

test('ghost storage', () => {
  assert.equal(P.getGhost(3), null);
  assert.equal(P.setGhost(3, new Float32Array([1, 2.5, 3.123456])), true);
  assert.deepEqual(P.getGhost(3), [1, 2.5, 3.123]);
  assert.equal(P.setGhost(99, [1]), false);
  store.set('parcelope.ghost.4', '[1,"a"]');
  assert.equal(P.getGhost(4), null);
  P.setGhost(5, new Array(5000).fill(1));
  assert.equal(P.getGhost(5).length, 4998);
  P.setGhost(6, new Array(9000).fill(1));
  assert.equal(P.getGhost(6).length, 6000);
  store.set('parcelope.ghost.7', '[1,2]');
  assert.equal(P.getGhost(7), null);
  store.set('parcelope.ghost.8', '[1,2,1e300]');
  assert.equal(P.getGhost(8), null);
});

console.log('\n' + passed + ' groups passed');
