// Tutoriel fondu dans les premières livraisons : indications contextuelles, une fois chacune.
import { on } from '../core/events.js';
import { input } from '../core/input.js';

const KEYS = {
  kb: { jump: 'Espace / ↑', slide: 'S / ↓', sprint: 'Shift', lighten: 'E' },
  touch: { jump: '↑', slide: '↓', sprint: '↑ stick', lighten: '−' },
  xbox: { jump: 'A', slide: 'B', sprint: 'RB', lighten: 'X' },
  ps: { jump: '✕', slide: '○', sprint: 'R1', lighten: '□' },
  switch: { jump: 'B', slide: 'A', sprint: 'R', lighten: 'Y' },
  generic: { jump: 'A', slide: 'B', sprint: 'RB', lighten: 'X' },
};
const KB_EN = { jump: 'Space / ↑', slide: 'S / ↓', sprint: 'Shift', lighten: 'E' };

export function createTutorial(announce, getLang) {
  let st = null, active = false, seen = new Set(), queue = [], cooldown = 0, levelId = 0;
  const keys = () => {
    const d = input.device;
    if (d === 'gamepad') return KEYS[input.padType] || KEYS.generic;
    if (d === 'touch') return KEYS.touch;
    return getLang() === 'fr' ? KEYS.kb : KB_EN;
  };
  const say = (id, act) => {
    if (!active || seen.has(id)) return;
    seen.add(id);
    queue.push({ id, act });
  };
  on('player:jump', (o) => { if (o && !o.double && levelId <= 2) say('double', 'jump'); });
  on('drone:hit', () => { if (active) { seen.delete('catch'); say('catch'); } });
  on('pickup:bonus', () => { if (levelId === 5) say('lighten', 'lighten'); });
  on('player:fall', () => { if (active && levelId <= 2 && st && !st.firstJump) { seen.delete('jump'); say('jump', 'jump'); } });

  return {
    start(run, lvId, firstTime) {
      st = run; levelId = lvId; active = run.mode === 'level' && firstTime && lvId <= 6 || (run.mode === 'level' && (lvId === 6 || lvId === 10 || lvId === 12));
      seen = new Set(); queue = []; cooldown = 0.6;
      if (!active) return;
      if (lvId === 1) say('jump', 'jump');
      if (lvId === 2) { say('sprint', 'sprint'); }
      if (lvId === 6 || lvId === 12) say('boss');
      if (lvId === 10) say('rival');
    },
    stop() { active = false; queue = []; },
    step(dt) {
      if (!active || !st) return;
      cooldown -= dt;
      const w = st.world;
      // déclencheurs de proximité
      if (levelId === 2 && st.z > 40) say('slide', 'slide');
      if (levelId === 2 && st.z > 90) say('dive', 'slide');
      if (levelId >= 3) for (const c of w.cables) { if (c.z0 - st.z < 14 && c.z0 > st.z) { say('cable'); break; } }
      if (levelId >= 3) for (const d of w.drones) { if (d.homeZ - st.z < 24 && d.homeZ > st.z && !d.boss) { say('drone'); break; } }
      if (levelId >= 4) for (const a of w.awnings) { if (a.z - st.z < 12 && a.z > st.z) { say('awning'); break; } }
      if (levelId >= 5) for (const b of w.bonuses) { if (b.z - st.z < 14 && b.z > st.z) { say('bonus'); break; } }
      const stop = w.stops[w.stops.length - 1];
      if (stop && stop.z - st.z < 30 && levelId <= 2) say('deliver');
      if (cooldown <= 0 && queue.length) {
        const q = queue.shift();
        const k = keys();
        announce('tut.' + q.id, q.act ? { k: k[q.act] } : null, 'banner');
        cooldown = 2.2;
      }
    },
  };
}
