function ach(id, check) {
  return Object.freeze({ id, nameKey: 'ach.' + id + '.name', descKey: 'ach.' + id + '.desc', check });
}

export const ACHIEVEMENTS = Object.freeze([
  ach('first_parcel', (s) => s.wins >= 1),
  ach('parcels_10', (s) => s.wins >= 10),
  ach('parcels_50', (s) => s.wins >= 50),
  ach('stars_10', (s) => s.totalStars >= 10),
  ach('stars_30', (s) => s.totalStars >= 30),
  ach('stars_all', (s) => s.totalStars >= 54),
  ach('d_port', (s) => s.portDone),
  ach('d_old', (s) => s.oldDone),
  ach('d_lighthouse', (s) => s.lighthouseDone),
  ach('xplevel_5', (s) => s.level >= 5),
  ach('combo_5', (s) => s.bestCombo >= 5),
  ach('combo_10', (s) => s.bestCombo >= 10),
  ach('combo_20', (s) => s.bestCombo >= 20),
  ach('coins_500', (s) => s.coinsCollected >= 500),
  ach('coins_5000', (s) => s.coinsCollected >= 5000),
  ach('stamp_1', (s) => s.stampsFound >= 1),
  ach('stamps_18', (s) => s.stamps >= 18),
  ach('stamps_50', (s) => s.stampsFound >= 50),
  ach('bonus_10', (s) => s.bonusDelivered >= 10),
  ach('bonus_50', (s) => s.bonusDelivered >= 50),
  ach('near_10', (s) => s.nearMisses >= 10),
  ach('near_100', (s) => s.nearMisses >= 100),
  ach('endless_500', (s) => s.endlessBest >= 500),
  ach('endless_1500', (s) => s.endlessBest >= 1500),
  ach('daily_1', (s) => s.dailyPlays >= 1),
  ach('daily_7', (s) => s.dailyPlays >= 7),
  ach('streak_3', (s) => s.streakMax >= 3),
  ach('streak_7', (s) => s.streakMax >= 7),
  ach('xplevel_10', (s) => s.level >= 10),
  ach('flawless_1', (s) => s.flawless >= 1),
]);

export const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));
