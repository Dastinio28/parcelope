import { t } from '../core/i18n.js';
import { emit } from '../core/events.js';
import { el, fmtNum, utcDate, cssColor, readableInk } from './dom.js';
import { icon, starRow } from './icons.js';
import { btn, chips, unlockBar, shell, has, slot } from './components.js';

const GATES = { 7: 10, 13: 24 };
const DISTRICT_KEYS = ['port', 'old', 'lighthouse'];

function itemName(id) {
  return has('shop.' + id) ? t('shop.' + id) : id;
}
export { itemName };

function nextLevelId(P) {
  const save = P.getSave();
  let firstPartial = 0;
  for (let i = 0; i < P.LEVELS.length; i++) {
    const id = P.LEVELS[i].id;
    if (!P.isLevelUnlocked(id)) continue;
    const st = save.levels[String(id)] ? save.levels[String(id)].stars : 0;
    if (st === 0) return id;
    if (st < 3 && !firstPartial) firstPartial = id;
  }
  return firstPartial || P.LEVELS[P.LEVELS.length - 1].id;
}

export function home(ctx, sec) {
  sec.classList.add('home');
  sec.setAttribute('aria-label', t('app.title'));
  const top = el('div', 'home-top');
  top.appendChild(chips(ctx));
  const st = ctx.P.getStreak();
  if (st) {
    if (st.canClaim) {
      top.appendChild(btn('mini', t('streak.claim'), () => {
        ctx.P.claimStreak();
        ctx.announce('streak.reward', null, 'banner');
        ctx.refresh();
      }, 'crate'));
    } else if (st.days > 0) {
      const c = el('span', 'chip streak');
      c.appendChild(icon('flag', 'chip-ic'));
      c.appendChild(el('span', null, t('streak.day', { n: st.days })));
      top.appendChild(c);
    }
  }
  sec.appendChild(top);

  const mid = el('div', 'home-mid');
  const h1 = el('h1', 'logo');
  h1.setAttribute('aria-label', t('app.title'));
  const word = t('app.title');
  for (let i = 0; i < word.length; i++) {
    const s = el('span', 'lt lt' + (i % 4), word[i]);
    s.setAttribute('aria-hidden', 'true');
    s.style.setProperty('--i', String(i));
    h1.appendChild(s);
  }
  mid.appendChild(h1);
  mid.appendChild(el('p', 'tagline', t('app.tagline')));
  sec.appendChild(mid);

  const bottom = el('div', 'home-bottom');
  bottom.appendChild(unlockBar(ctx));
  const lvl = nextLevelId(ctx.P);
  const play = el('button', 'btn play');
  play.type = 'button';
  play.dataset.autofocus = '1';
  const pl = el('span', 'play-main');
  pl.appendChild(icon('play', 'btn-ic'));
  pl.appendChild(el('span', 'btn-tx', t('home.play')));
  pl.appendChild(slot('confirm'));
  play.appendChild(pl);
  play.appendChild(el('span', 'play-sub', t('home.nextLevel', { n: lvl })));
  play.addEventListener('click', () => emit('ui:play', { mode: 'level', levelId: lvl }));
  bottom.appendChild(play);

  const grid = el('nav', 'menu-grid');
  grid.setAttribute('aria-label', t('home.menu'));
  const items = [
    ['levels', 'menu.levels', 'map'],
    ['endless', 'menu.endless', 'infinity'],
    ['daily', 'menu.daily', 'calendar'],
    ['shop', 'menu.shop', 'bag'],
    ['collection', 'menu.collection', 'grid'],
    ['achievements', 'menu.achievements', 'trophy'],
    ['settings', 'menu.settings', 'gear'],
  ];
  const modesOpen = ctx.P.isLevelUnlocked(4);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const gated = !modesOpen && (it[0] === 'endless' || it[0] === 'daily');
    const b = btn('outline' + (gated ? ' locked' : ''), t(it[1]), () => (gated ? ctx.announce('announce.modesLocked', null, 'toast') : ctx.go(it[0])), gated ? 'lock' : it[2]);
    if (gated) b.setAttribute('aria-label', t(it[1]) + ', ' + t('announce.modesLocked'));
    grid.appendChild(b);
  }
  bottom.appendChild(grid);

  const foot = el('footer', 'home-foot');
  const link = el('a', 'legal-link', t('legal.link'));
  link.href = '/mentions-legales';
  link.target = '_blank';
  link.rel = 'noopener';
  foot.appendChild(link);
  foot.appendChild(el('span', 'indep', t('legal.independent')));
  bottom.appendChild(foot);
  sec.appendChild(bottom);
}

function levelStarsTotal(save) {
  let n = 0;
  for (const k in save.levels) n += save.levels[k].stars;
  return n;
}

export function levels(ctx, sec) {
  const P = ctx.P;
  const save = P.getSave();
  const total = levelStarsTotal(save);
  const body = shell(ctx, sec, { title: t('levels.title'), back: 'home' });
  const sum = el('p', 'sub', t('levels.stars', { n: total, max: P.LEVELS.length * 3 }));
  body.appendChild(sum);
  const per = 6;
  let focusSet = false;
  for (let d = 0; d * per < P.LEVELS.length; d++) {
    const group = P.LEVELS.slice(d * per, (d + 1) * per);
    const dsec = el('section', 'district');
    const dname = t('district.' + (group[0].district || DISTRICT_KEYS[d]));
    const h = el('h3', 'district-title', dname);
    let ds = 0;
    for (let i = 0; i < group.length; i++) {
      const r = save.levels[String(group[i].id)];
      if (r) ds += r.stars;
    }
    h.appendChild(el('span', 'district-stars', t('levels.stars', { n: ds, max: group.length * 3 })));
    dsec.appendChild(h);
    const grid = el('div', 'lvl-grid');
    for (let i = 0; i < group.length; i++) {
      const lv = group[i];
      const num = d * per + i + 1;
      const rec = save.levels[String(lv.id)];
      const stars = rec ? rec.stars : 0;
      const open = P.isLevelUnlocked(lv.id);
      const name = t(lv.nameKey);
      const b = el('button', 'lvl' + (open ? '' : ' locked'));
      b.type = 'button';
      if (!open) b.setAttribute('aria-disabled', 'true');
      if (open && !focusSet && stars === 0) { b.dataset.autofocus = '1'; focusSet = true; }
      b.setAttribute('aria-label', t('levels.delivery', { n: num }) + ', ' + name + (open ? ', ' + t('ui.stars', { n: stars }) : ', ' + t('ui.locked')));
      const numEl = el('span', 'lvl-n', String(num));
      numEl.setAttribute('aria-hidden', 'true');
      b.appendChild(numEl);
      b.appendChild(el('span', 'lvl-name', name));
      if (open) {
        b.appendChild(starRow(stars));
        const foot = el('span', 'lvl-foot');
        if (rec && rec.bestScore) foot.appendChild(el('span', 'lvl-rec', t('levels.record', { n: fmtNum(rec.bestScore, ctx.lang()) })));
        if (rec && rec.stamp) {
          const s = icon('stamp', 'lvl-stamp');
          foot.appendChild(s);
        }
        b.appendChild(foot);
      } else {
        const lk = el('span', 'lvl-lock');
        lk.appendChild(icon('lock'));
        b.appendChild(lk);
      }
      b.addEventListener('click', () => {
        if (open) { emit('ui:play', { mode: 'level', levelId: lv.id }); return; }
        const gate = GATES[lv.id];
        const prev = save.levels[String(lv.id - 1)];
        if (lv.id > 1 && !(prev && prev.stars >= 1)) ctx.announce('levels.needPrev', null, 'toast');
        else if (gate) ctx.announce('levels.needStars', { n: gate }, 'toast');
        else ctx.announce('announce.locked', null, 'toast');
      });
      grid.appendChild(b);
    }
    dsec.appendChild(grid);
    body.appendChild(dsec);
  }
}

export function endless(ctx, sec) {
  const save = ctx.P.getSave();
  const body = shell(ctx, sec, { title: t('endless.title'), back: 'home' });
  const card = el('div', 'panel hero');
  card.appendChild(icon('infinity', 'hero-ic'));
  card.appendChild(el('p', 'lead', t('endless.lead')));
  const best = save.stats && save.stats.endlessBest;
  const row = el('div', 'kv');
  row.appendChild(el('span', 'k', t('endless.best')));
  row.appendChild(el('span', 'v', best ? best + ' m' : t('endless.none')));
  card.appendChild(row);
  const go = btn('primary big', t('endless.start'), () => emit('ui:play', { mode: 'endless', levelId: null }), 'play');
  go.dataset.autofocus = '1';
  card.appendChild(go);
  body.appendChild(card);
}

export function daily(ctx, sec, data) {
  const date = (data && data.date) || utcDate();
  const d = ctx.P.getDaily(date);
  const body = shell(ctx, sec, { title: t('daily.title'), back: 'home' });
  const card = el('div', 'daily-card');
  let shown = date;
  try { shown = new Date(date + 'T00:00:00Z').toLocaleDateString(ctx.lang(), { day: 'numeric', month: 'long', timeZone: 'UTC' }); } catch { shown = date; }
  card.appendChild(el('p', 'eyebrow', t('daily.card', { date: shown })));
  const mid = d && d.modifier;
  const mkey = mid ? 'mod.' + mid : 'mod.none';
  const mrow = el('div', 'kv');
  mrow.appendChild(el('span', 'k', t('daily.modifier')));
  mrow.appendChild(el('span', 'v mod', has(mkey) ? t(mkey) : String(mid || t('mod.none'))));
  card.appendChild(mrow);
  const brow = el('div', 'kv');
  brow.appendChild(el('span', 'k', t('daily.best')));
  brow.appendChild(el('span', 'v', d && d.best ? fmtNum(d.best, ctx.lang()) : t('daily.none')));
  card.appendChild(brow);
  card.appendChild(el('p', 'note', t('daily.attempts', { n: d ? d.attempts : 0 })));
  card.appendChild(el('p', 'note', t('daily.same')));
  const go = btn('primary big', t('daily.start'), () => emit('ui:play', { mode: 'daily', levelId: null, date: (d && d.key) || date }), 'play');
  go.dataset.autofocus = '1';
  card.appendChild(go);
  body.appendChild(card);
}

export function collection(ctx, sec) {
  const P = ctx.P;
  const save = P.getSave();
  const c = P.getCollection();
  const body = shell(ctx, sec, { title: t('col.title'), back: 'home' });
  let pct = c.pct;
  if (pct > 0 && pct < 1) pct *= 100;
  pct = Math.max(0, Math.min(100, Math.round(pct)));
  const top = el('div', 'col-top panel');
  const ring = el('div', 'ring');
  ring.setAttribute('role', 'progressbar');
  ring.setAttribute('aria-valuemin', '0');
  ring.setAttribute('aria-valuemax', '100');
  ring.setAttribute('aria-valuenow', String(pct));
  ring.setAttribute('aria-label', t('col.done', { n: pct }));
  ring.style.setProperty('--p', String(pct));
  ring.appendChild(el('span', 'ring-n', pct + '%'));
  top.appendChild(ring);
  const info = el('div', 'col-info');
  info.appendChild(el('p', 'strong', t('col.done', { n: pct })));
  info.appendChild(el('p', 'note', t('col.items', { owned: c.owned, total: c.total })));
  info.appendChild(el('p', 'note', t('col.stamps', { n: c.stamps, total: c.stampsTotal || P.LEVELS.length })));
  top.appendChild(info);
  body.appendChild(top);

  const kinds = ['shoes', 'outfit', 'bag', 'trail'];
  const icons = { shoes: 'shoe', outfit: 'shirt', bag: 'backpack', trail: 'trail' };
  for (let k = 0; k < kinds.length; k++) {
    const sect = el('section', 'col-sect');
    sect.appendChild(el('h3', 'district-title', t('shop.tab.' + kinds[k])));
    const grid = el('ul', 'col-grid');
    for (let i = 0; i < P.SHOP.length; i++) {
      const it = P.SHOP[i];
      if (it.kind !== kinds[k]) continue;
      const owned = save.owned.indexOf(it.id) >= 0;
      const li = el('li', 'col-item' + (owned ? ' owned' : ''));
      const sw = el('span', 'swatch');
      if (owned) { const col = colorOf(it.color); sw.style.setProperty('--c', col); sw.style.setProperty('--ink', readableInk(col)); }
      sw.appendChild(icon(owned ? icons[kinds[k]] : 'lock'));
      li.appendChild(sw);
      li.appendChild(el('span', 'ci-name', itemName(it.id)));
      li.appendChild(el('span', 'ci-state', owned ? t('shop.owned') : t('ui.locked')));
      grid.appendChild(li);
    }
    sect.appendChild(grid);
    body.appendChild(sect);
  }

  const st = el('section', 'col-sect');
  st.appendChild(el('h3', 'district-title', t('col.stamps', { n: countStamps(save), total: P.LEVELS.length })));
  const sg = el('ul', 'stamp-grid');
  for (let i = 0; i < P.LEVELS.length; i++) {
    const r = save.levels[String(P.LEVELS[i].id)];
    const got = !!(r && r.stamp);
    const li = el('li', 'stamp' + (got ? ' got' : ''));
    li.setAttribute('aria-label', t('col.stampOf', { n: i + 1 }) + ', ' + (got ? t('ach.done') : t('ach.locked')));
    li.appendChild(icon('stamp'));
    li.appendChild(el('span', 'stamp-n', String(i + 1)));
    sg.appendChild(li);
  }
  st.appendChild(sg);
  body.appendChild(st);
  const back = body.parentNode.querySelector('.icon-btn');
  if (back) back.dataset.autofocus = '1';
}

function countStamps(save) {
  let n = 0;
  for (const k in save.levels) if (save.levels[k].stamp) n++;
  return n;
}

function colorOf(c) {
  return cssColor(c, '#c6b5ef');
}

export function achievements(ctx, sec) {
  const P = ctx.P;
  const save = P.getSave();
  const have = new Set(save.achievements);
  const body = shell(ctx, sec, { title: t('ach.title'), back: 'home' });
  body.appendChild(el('p', 'sub', t('ach.count', { n: have.size, total: P.ACHIEVEMENTS.length })));
  const list = el('ul', 'ach-list');
  for (let i = 0; i < P.ACHIEVEMENTS.length; i++) {
    const a = P.ACHIEVEMENTS[i];
    const ok = have.has(a.id);
    const li = el('li', 'ach' + (ok ? ' done' : ''));
    const ic = el('span', 'ach-ic');
    ic.appendChild(icon(ok ? 'medal' : 'lock'));
    li.appendChild(ic);
    const tx = el('span', 'ach-tx');
    tx.appendChild(el('span', 'ach-name', t(a.nameKey)));
    tx.appendChild(el('span', 'ach-desc', t(a.descKey)));
    li.appendChild(tx);
    li.appendChild(el('span', 'ach-state', ok ? t('ach.done') : t('ach.locked')));
    li.tabIndex = 0;
    li.dataset.focus = '1';
    list.appendChild(li);
  }
  body.appendChild(list);
}

export function pause(ctx, sec) {
  sec.classList.add('dialog-screen');
  sec.setAttribute('role', 'dialog');
  sec.setAttribute('aria-modal', 'true');
  sec.setAttribute('aria-labelledby', 'screen-title');
  const card = el('div', 'panel dialog');
  const h = el('h2', 'dialog-title', t('pause.title'));
  h.id = 'screen-title';
  card.appendChild(h);
  const g = ctx.game || {};
  if (g.mode === 'level' && g.levelId) card.appendChild(el('p', 'sub', t('res.where.level', { n: g.levelId })));
  const res = btn('primary', t('pause.resume'), () => emit('ui:resume'), 'play');
  res.dataset.autofocus = '1';
  card.appendChild(res);
  card.appendChild(btn('outline', t('pause.restart'), () => emit('ui:replay', { mode: g.mode, levelId: g.levelId })));
  card.appendChild(btn('outline', t('pause.quit'), () => emit('ui:quit', { mode: g.mode, levelId: g.levelId })));
  sec.appendChild(card);
}

export const SCREEN_BACK = {
  levels: 'home', endless: 'home', daily: 'home', shop: 'home', collection: 'home', achievements: 'home', settings: 'home',
};
