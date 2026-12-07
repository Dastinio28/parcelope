const ROWS = [
  [1, 'port', 260, 60, 2.5, 0, 0, 0, 0, 0, false, 0, false, false],
  [2, 'port', 320, 60, 3.5, 0, 0, 0, 0, 0, false, 0, false, false],
  [3, 'port', 380, 65, 3.5, 1, 3, 0, 0, 0, false, 0, false, false],
  [4, 'port', 420, 70, 4, 2, 3, 3, 0, 0, false, 0, false, false],
  [5, 'port', 460, 70, 4, 3, 3, 3, 2, 0, false, 0, false, false],
  [6, 'port', 520, 75, 4.5, 5, 3, 3, 2, 0, false, 0, true, false],
  [7, 'old', 520, 75, 4, 3, 3, 3, 2, 0, false, 0, false, false],
  [8, 'old', 560, 80, 4.5, 4, 4, 3, 2, 0, false, 0, false, false],
  [9, 'old', 580, 80, 4.5, 4, 4, 4, 2, 0, true, 0, false, false],
  [10, 'old', 600, 80, 5, 4, 4, 4, 3, 0, false, 0, false, true],
  [11, 'old', 620, 85, 5, 5, 4, 4, 3, 0.5, false, 0, false, false],
  [12, 'old', 660, 85, 5, 7, 4, 4, 3, 0.5, false, 0, true, false],
  [13, 'lighthouse', 640, 85, 5.5, 4, 4, 4, 3, 0.3, false, 0, false, false],
  [14, 'lighthouse', 700, 90, 5.5, 5, 6, 4, 3, 0.3, false, 0, false, false],
  [15, 'lighthouse', 700, 90, 5.5, 6, 5, 4, 3, 1, false, 0, false, false],
  [16, 'lighthouse', 740, 95, 6, 6, 5, 4, 3, 0.4, false, 0.8, false, false],
  [17, 'lighthouse', 800, 100, 6, 7, 5, 5, 4, 0.3, false, 0, false, false],
  [18, 'lighthouse', 900, 110, 6, 9, 6, 5, 4, 0.6, false, 0, false, false],
];

function build(r) {
  const [id, district, len, time0, gap, drones, cables, awnings, bonus, wind, night, fog, boss, rival] = r;
  // Vitesse de course 10 m/s (src/game/world.js PHYS.run) : chrono = 1,3 × parcours idéal + 5 s au minimum.
  const time = Math.round(Math.max(time0, (len / 10) * 1.3 + 5));
  const slack = time - len / 10;
  return Object.freeze({
    id, district, nameKey: 'level.' + id + '.name', len, time, gap, drones, cables, awnings, bonus,
    wind, night, fog, stops: id === 17 ? 3 : 1, s2: Math.round(slack * (id <= 3 ? 0.6 : 0.45)), s3: Math.round(slack * (id <= 3 ? 0.9 : 0.75)), boss, rival,
  });
}

export const LEVELS = Object.freeze(ROWS.map(build));
export const LEVEL_COUNT = LEVELS.length;
export const STAR_GATES = Object.freeze({ 7: 10, 13: 24 });
