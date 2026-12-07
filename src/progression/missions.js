import { clampInt } from '../core/storage.js';

function def(id, type, goals, rewards, val) {
  return Object.freeze({ id, type, goals, rewards, val });
}

export const POOL = Object.freeze([
  def('bonus', 'sum', [2, 3, 4], [70, 100, 130], (r) => r.bonusDelivered),
  def('combo', 'max', [6, 8, 10], [70, 100, 140], (r) => r.bestCombo),
  def('coins', 'sum', [80, 110, 150], [60, 90, 120], (r) => r.coins),
  def('wins', 'sum', [2, 3, 5], [60, 90, 130], (r) => (r.success && r.mode !== 'endless' ? 1 : 0)),
  def('near', 'sum', [3, 5, 8], [70, 100, 140], (r) => r.nearMisses),
  def('stamp', 'sum', [1, 2], [90, 150], (r) => (r.stamp ? 1 : 0)),
  def('clean', 'sum', [1, 2, 3], [70, 100, 130], (r) => (r.success && r.falls === 0 ? 1 : 0)),
  def('fast', 'max', [15, 20, 25], [80, 110, 150], (r) => (r.success ? r.timeLeft : 0)),
  def('distance', 'sum', [1500, 2500, 4000], [60, 90, 130], (r) => r.distance),
  def('stars3', 'sum', [1, 2], [100, 150], (r) => (r.mode === 'level' && r.stars === 3 ? 1 : 0)),
  def('endless', 'max', [300, 500, 800], [70, 100, 150], (r) => (r.mode === 'endless' ? r.distance : 0)),
  def('daily', 'sum', [1], [80], (r) => (r.mode === 'daily' ? 1 : 0)),
  def('score', 'max', [2500, 4000, 6000], [70, 100, 140], (r) => r.score),
  def('multi', 'max', [2, 3], [80, 130], (r) => r.bonusDelivered),
  def('runs', 'sum', [3, 5, 8], [60, 90, 130], () => 1),
]);

export const POOL_BY_ID = new Map(POOL.map((d) => [d.id, d]));
export const MISSION_SLOTS = 3;

export function missionReward(m) {
  const d = POOL_BY_ID.get(m.id);
  return d ? d.rewards[d.goals.indexOf(m.goal)] : 0;
}

export function makeMission(id, rng) {
  const d = POOL_BY_ID.get(id);
  return { id, goal: d.goals[Math.floor(rng() * d.goals.length)], progress: 0 };
}

export function fillMissions(list, rng, avoid) {
  const out = list.slice(0, MISSION_SLOTS);
  const taken = new Set(out.map((m) => m.id));
  let free = POOL.filter((d) => !taken.has(d.id));
  const preferred = avoid ? free.filter((d) => !avoid.has(d.id)) : free;
  if (preferred.length >= MISSION_SLOTS - out.length) free = preferred;
  while (out.length < MISSION_SLOTS && free.length) {
    const i = Math.floor(rng() * free.length);
    out.push(makeMission(free[i].id, rng));
    free.splice(i, 1);
  }
  return out;
}

export function describeMission(m) {
  return {
    id: m.id, textKey: 'mission.' + m.id, vars: { n: m.goal },
    progress: clampInt(m.progress, 0, m.goal), goal: m.goal, reward: missionReward(m),
  };
}
