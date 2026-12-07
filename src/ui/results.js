import { t } from '../core/i18n.js';
import { emit } from '../core/events.js';
import { el, fmtNum, utcDate } from './dom.js';
import { icon, starRow } from './icons.js';
import { btn, unlockBar, has, slot } from './components.js';
import { itemName } from './screens.js';

const summaries = new WeakMap();

function entryText(x) {
  if (x == null) return '';
  if (x.kind === 'level') return t('levels.delivery', { n: x.id });
  if (typeof x === 'string') return has('shop.' + x) ? t('shop.' + x) : has('ach.' + x + '.name') ? t('ach.' + x + '.name') : x;
  const key = x.nameKey || x.labelKey || x.textKey;
  if (key) { const s = t(key, x.vars); return s === key && x.vars && x.vars.name ? String(x.vars.name) : s; }
  if (x.id) return itemName(x.id);
  return '';
}

function whereText(result) {
  if (result.mode === 'level') return t('res.where.level', { n: result.levelId });
  if (result.mode === 'daily') return t('res.where.daily', { date: utcDate() });
  return t('res.where.endless');
}

async function share(ctx, result) {
  const url = location.origin + (result.mode === 'daily' ? '/?d=' + utcDate() : '/');
  const text = t('res.shareText', { where: whereText(result), stars: result.stars | 0, score: fmtNum(result.score | 0, ctx.lang()) });
  if (navigator.share) {
    try { await navigator.share({ title: t('app.title'), text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  let ok = false;
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text + ' ' + url); ok = true; } } catch { ok = false; }
  if (!ok) {
    const ta = el('textarea');
    ta.value = text + ' ' + url;
    document.body.appendChild(ta);
    ta.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    document.body.removeChild(ta);
  }
  if (ok) ctx.announce('res.copied', null, 'toast');
}

function countUp(ctx, node, target, sec) {
  const lang = ctx.lang();
  if (ctx.reduced() || target <= 0) { node.textContent = fmtNum(target, lang); return; }
  const t0 = performance.now();
  const dur = 1100;
  node.textContent = '0';
  const step = (now) => {
    if (!sec.isConnected) return;
    const k = Math.min(1, (now - t0) / dur);
    node.textContent = fmtNum(Math.round(target * (1 - Math.pow(1 - k, 3))), lang);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function line(cls, iconName, text) {
  const r = el('li', 'gain gx-' + cls);
  if (iconName) r.appendChild(icon(iconName, 'gain-ic'));
  r.appendChild(el('span', null, text));
  return r;
}

export function results(ctx, sec, data) {
  const P = ctx.P;
  const result = (data && data.result) || data || {};
  let sum = data && data.summary;
  if (!sum && result && typeof result === 'object') {
    sum = summaries.get(result);
    if (!sum) {
      try { sum = P.applyRunResult(result); } catch { sum = null; }
      summaries.set(result, sum || {});
    }
  }
  sum = sum || {};

  sec.classList.add('results', 'dialog-screen');
  sec.setAttribute('role', 'dialog');
  sec.setAttribute('aria-modal', 'true');
  sec.setAttribute('aria-labelledby', 'screen-title');
  const scroll = el('div', 'res-scroll');
  const card = el('div', 'panel res-card');
  const ok = !!result.success;
  const head = el('div', 'res-head');
  const h = el('h2', 'res-title ' + (ok ? 'ok' : 'ko'), ok ? t('res.success') : t('res.fail'));
  h.id = 'screen-title';
  head.appendChild(h);
  head.appendChild(el('p', 'sub', whereText(result)));
  if (!ok && result.mode !== 'endless') {
    const f = result.falls | 0;
    const cause = f >= 2 ? (result.gentle ? t('res.cause.fallsFree', { n: f }) : t('res.cause.falls', { n: f, s: f * 3 })) : t('res.cause.slow');
    head.appendChild(el('p', 'res-cause', cause));
  }
  card.appendChild(head);

  if (result.mode === 'level') {
    const stars = result.stars | 0;
    const row = starRow(stars, 3, 'stars res-stars');
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', t('ui.stars', { n: stars }));
    for (let i = 0; i < row.children.length; i++) {
      row.children[i].style.setProperty('--i', String(i));
      if (i < stars) row.children[i].classList.add('pop');
    }
    card.appendChild(row);
  }

  const score = el('div', 'res-score');
  score.appendChild(el('span', 'k', t('res.score')));
  const val = el('span', 'res-score-n');
  score.appendChild(val);
  card.appendChild(score);
  countUp(ctx, val, result.score | 0, sec);
  if (sum.newBest) {
    const nb = el('p', 'badge');
    nb.appendChild(icon('trophy', 'gain-ic'));
    nb.appendChild(el('span', null, t('res.newBest')));
    card.appendChild(nb);
  }
  if (!ok && result.almost) card.appendChild(el('p', 'note almost', t('res.almost')));

  const stats = el('dl', 'stats');
  const addStat = (k, v) => {
    const d = el('div', 'stat');
    d.appendChild(el('dt', null, k));
    d.appendChild(el('dd', null, v));
    stats.appendChild(d);
  };
  const lang = ctx.lang();
  if (ok && result.mode !== 'endless') addStat(t('res.time'), Math.ceil(result.timeLeft || 0) + ' s');
  addStat(t('res.coins'), fmtNum(result.coins | 0, lang));
  addStat(t('res.bonus'), String(result.bonusDelivered | 0));
  addStat(t('res.combo'), '×' + (result.bestCombo | 0));
  addStat(t('res.near'), String(result.nearMisses | 0));
  addStat(t('res.falls'), String(result.falls | 0));
  addStat(t('res.distance'), Math.round(result.distance || 0) + ' m');
  card.appendChild(stats);

  const gains = el('ul', 'gains');
  if (sum.xpGained) gains.appendChild(line('xp', 'spark', t('res.xp', { n: fmtNum(sum.xpGained, lang) })));
  if (sum.coinsGained) gains.appendChild(line('coins', 'coin', t('res.pastels', { n: fmtNum(sum.coinsGained, lang) })));
  if (result.stamp) gains.appendChild(line('stamp', 'stamp', t('res.stamp')));
  if (sum.crates) gains.appendChild(line('crate', 'crate', t(sum.crates > 1 ? 'res.cratesMany' : 'res.crates', { n: sum.crates })));
  const lu = sum.levelUps || [];
  for (let i = 0; i < lu.length; i++) {
    const n = typeof lu[i] === 'number' ? lu[i] : lu[i] && (lu[i].level || lu[i].n);
    gains.appendChild(line('level', 'star', t('res.levelUp', { n: n || '' })));
  }
  const un = sum.unlocks || [];
  for (let i = 0; i < un.length; i++) {
    const nm = entryText(un[i]);
    if (nm) gains.appendChild(line('unlock', 'lock', t('res.unlocked', { name: nm })));
  }
  const ac = sum.achievements || [];
  for (let i = 0; i < ac.length; i++) {
    const nm = entryText(ac[i]);
    if (nm) gains.appendChild(line('ach', 'medal', t('res.achievement', { name: nm })));
  }
  const ms = sum.missions || [];
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i];
    const txt = entryText(m && typeof m === 'object' && m.goal ? { textKey: m.textKey, vars: Object.assign({ n: m.goal }, m.vars) } : m);
    gains.appendChild(line('mission', 'check', t('res.missionDone') + (txt ? ' · ' + txt : '')));
  }
  if (gains.children.length) card.appendChild(gains);

  card.appendChild(unlockBar(ctx));

  const missions = P.getMissions();
  if (missions && missions.length) {
    const box = el('section', 'missions');
    box.appendChild(el('h3', 'district-title', t('res.missions')));
    for (let i = 0; i < missions.length; i++) {
      const m = missions[i];
      const r = el('div', 'mission');
      const txt = t(m.textKey, Object.assign({ n: m.goal }, m.vars));
      r.appendChild(el('span', 'mission-tx', txt));
      const bar = el('div', 'bar small');
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', String(m.goal));
      bar.setAttribute('aria-valuenow', String(m.progress));
      bar.setAttribute('aria-label', txt);
      const fill = el('div', 'bar-fill');
      fill.style.setProperty('--p', String(m.goal ? m.progress / m.goal : 0));
      bar.appendChild(fill);
      r.appendChild(bar);
      r.appendChild(el('span', 'mission-n', m.progress + '/' + m.goal));
      box.appendChild(r);
    }
    card.appendChild(box);
  }
  scroll.appendChild(card);
  sec.appendChild(scroll);

  const actions = el('footer', 'res-actions');
  let nextId = 0;
  if (ok && result.mode === 'level') {
    const nid = result.levelId + 1;
    if (P.LEVELS.some((l) => l.id === nid) && P.isLevelUnlocked(nid)) nextId = nid;
  }
  const same = { mode: result.mode, levelId: result.levelId };
  const again = btn(nextId ? 'outline' : 'primary', t('res.again'), () => emit('ui:replay', same), 'play');
  if (nextId) {
    const next = btn('primary', t('res.next'), () => emit('ui:next', { mode: 'level', levelId: nextId }), 'play');
    next.dataset.autofocus = '1';
    next.appendChild(slot('confirm'));
    actions.appendChild(next);
  } else {
    again.dataset.autofocus = '1';
    again.appendChild(slot('confirm'));
  }
  actions.appendChild(again);
  actions.appendChild(btn('outline', t('res.menu'), () => emit('ui:menu', same), 'home'));
  actions.appendChild(btn('outline', t('res.share'), () => share(ctx, result), 'share'));
  sec.appendChild(actions);
}
