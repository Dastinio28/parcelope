function item(id, kind, price, color, stats = {}, exclusive = false) {
  return Object.freeze({ id, kind, price, stats: Object.freeze(stats), color, nameKey: 'item.' + id, exclusive });
}

export const SHOP = Object.freeze([
  item('shoes_spring', 'shoes', 0, 0xf4a58a),
  item('shoes_feather', 'shoes', 400, 0xffffff, { jumpMul: 1.08 }),
  item('shoes_glide', 'shoes', 700, 0x3fc1c9, { slideMul: 1.4 }),
  item('shoes_magnet', 'shoes', 1000, 0xc6b5ef, { magnet: 3.5 }),
  item('shoes_rocket', 'shoes', 2500, 0xff6b4a, { sprintMul: 1.3 }),
  item('shoes_dawn', 'shoes', 0, 0xffc9a0, { jumpMul: 1.05, sprintMul: 1.1 }, true),
  item('outfit_coral', 'outfit', 0, 0xf4a58a),
  item('outfit_mint', 'outfit', 150, 0x9fe0c4),
  item('outfit_lemon', 'outfit', 200, 0xf6e27a),
  item('outfit_lilac', 'outfit', 300, 0xc6b5ef),
  item('outfit_navy', 'outfit', 450, 0x2f3e6b),
  item('outfit_sun', 'outfit', 600, 0xffb347),
  item('bag_canvas', 'bag', 0, 0xe8dcc0),
  item('bag_retro', 'bag', 200, 0xe07a5f),
  item('bag_strong', 'bag', 500, 0x7a8f5a, { weightPenaltyMul: 0.5 }),
  item('bag_star', 'bag', 900, 0xf6e27a),
  item('trail_none', 'trail', 0, 0),
  item('trail_steam', 'trail', 300, 0xffffff),
  item('trail_confetti', 'trail', 500, 0xff8fab),
  item('trail_bubbles', 'trail', 700, 0x8fe3ec),
  item('trail_sparks', 'trail', 900, 0xffd166),
  item('trail_rainbow', 'trail', 1200, 0xc6b5ef),
]);

export const SHOP_BY_ID = new Map(SHOP.map((s) => [s.id, s]));
export const DEFAULTS = Object.freeze({ shoes: 'shoes_spring', outfit: 'outfit_coral', bag: 'bag_canvas', trail: 'trail_none' });
export const KINDS = Object.freeze(['shoes', 'outfit', 'bag', 'trail']);
