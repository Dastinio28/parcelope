import { sv } from './dom.js';

const F = 'ic-f';
const S = 'ic-s';
const C = 'ic-cut';

const SHAPES = {
  star: [['path', { d: 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z', class: F }]],
  lock: [['path', { d: 'M7 10V8a5 5 0 0110 0v2h1a1 1 0 011 1v9a1 1 0 01-1 1H6a1 1 0 01-1-1v-9a1 1 0 011-1zm2 0h6V8a3 3 0 00-6 0z', class: F, 'fill-rule': 'evenodd' }]],
  coin: [['circle', { cx: 12, cy: 12, r: 10, class: F }], ['circle', { cx: 12, cy: 12, r: 6, class: C }], ['path', { d: 'M12 8.5v7M9.8 10.2h3.4a1.2 1.2 0 010 2.4h-2.4a1.2 1.2 0 000 2.4h3.4', class: C }]],
  parcel: [['path', { d: 'M3 7.5L12 3l9 4.5v9L12 21l-9-4.5z', class: F }], ['path', { d: 'M3 7.5l9 4.5 9-4.5M12 12v9', class: C }]],
  stamp: [['path', { d: 'M6 3h12v9a3 3 0 01-1 2.2V17h1v3H6v-3h1v-2.8A3 3 0 016 12z', class: F }]],
  trophy: [['path', { d: 'M7 3h10v5a5 5 0 01-10 0zM4 4h3v3a2 2 0 01-3-2zM20 4h-3v3a2 2 0 003-2zM11 13h2v4h3v3H8v-3h3z', class: F }]],
  medal: [['circle', { cx: 12, cy: 9, r: 6, class: F }], ['path', { d: 'M8 14l-2 7 6-3 6 3-2-7', class: F }]],
  clock: [['circle', { cx: 12, cy: 12, r: 9, class: S }], ['path', { d: 'M12 7v5l3 2', class: S }]],
  bolt: [['path', { d: 'M13 2L4 14h6l-1 8 9-12h-6z', class: F }]],
  back: [['path', { d: 'M15 5l-7 7 7 7', class: S }]],
  play: [['path', { d: 'M7 4l13 8-13 8z', class: F }]],
  pause: [['rect', { x: 6, y: 4, width: 4, height: 16, rx: 1, class: F }], ['rect', { x: 14, y: 4, width: 4, height: 16, rx: 1, class: F }]],
  gear: [['circle', { cx: 12, cy: 12, r: 3.5, class: S }], ['path', { d: 'M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1', class: S }]],
  map: [['path', { d: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', class: S }]],
  calendar: [['rect', { x: 3.5, y: 5, width: 17, height: 15, rx: 2, class: S }], ['path', { d: 'M3.5 10h17M8 3v4M16 3v4', class: S }]],
  infinity: [['path', { d: 'M7 8a4 4 0 100 8c4 0 6-8 10-8a4 4 0 110 8c-4 0-6-8-10-8z', class: S }]],
  bag: [['path', { d: 'M5 8h14l-1 12H6zM9 8a3 3 0 016 0', class: S }]],
  grid: [['rect', { x: 3, y: 3, width: 8, height: 8, rx: 2, class: F }], ['rect', { x: 13, y: 3, width: 8, height: 8, rx: 2, class: F }], ['rect', { x: 3, y: 13, width: 8, height: 8, rx: 2, class: F }], ['rect', { x: 13, y: 13, width: 8, height: 8, rx: 2, class: F }]],
  check: [['path', { d: 'M5 12.5l4.5 4.5L19 7.5', class: S }]],
  share: [['path', { d: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8', class: S }]],
  crateBody: [['path', { d: 'M3 10h18v10H3z', class: F }], ['path', { d: 'M12 10v10M3 14h18', class: C }]],
  crateLid: [['path', { d: 'M2 5h20v5H2z', class: F }], ['path', { d: 'M12 5v5', class: C }]],
  crate: [['path', { d: 'M3 10h18v10H3z', class: F }], ['path', { d: 'M2 5h20v5H2z', class: F }], ['path', { d: 'M12 5v15M3 14h18', class: C }]],
  close: [['path', { d: 'M6 6l12 12M18 6L6 18', class: S }]],
  rotate: [['rect', { x: 7, y: 3, width: 10, height: 18, rx: 2, class: S }], ['path', { d: 'M20 8c1.5 1.2 2 2.4 2 4M4 16c-1.5-1.2-2-2.4-2-4', class: S }]],
  shoe: [['path', { d: 'M3 15c0-3 2-4 4-4l2-5 3 2 3 3c3 .5 6 1.5 6 4v2H3z', class: F }]],
  shirt: [['path', { d: 'M8 3l4 2 4-2 5 4-3 3-2-1v11H8V9l-2 1-3-3z', class: F }]],
  backpack: [['path', { d: 'M7 7a5 5 0 0110 0v13a1 1 0 01-1 1H8a1 1 0 01-1-1z', class: F }], ['path', { d: 'M9 14h6v4H9z', class: C }]],
  trail: [['path', { d: 'M12 3l1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5z', class: F }], ['path', { d: 'M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z', class: F }]],
  flag: [['path', { d: 'M6 3v18M6 4h12l-3 4 3 4H6', class: S }]],
  home: [['path', { d: 'M3 11l9-8 9 8M5 10v10h14V10', class: S }]],
  spark: [['path', { d: 'M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z', class: F }]],
  menu: [['path', { d: 'M4 7h16M4 12h16M4 17h16', class: S }]],
};

export function icon(name, cls) {
  const svg = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', class: 'ic' + (cls ? ' ' + cls : '') });
  const shapes = SHAPES[name] || SHAPES.star;
  for (let i = 0; i < shapes.length; i++) sv(shapes[i][0], shapes[i][1], svg);
  return svg;
}

export function starRow(count, max = 3, cls = 'stars') {
  const row = document.createElement('span');
  row.className = cls;
  for (let i = 0; i < max; i++) row.appendChild(icon('star', i < count ? 'star on' : 'star off'));
  return row;
}
