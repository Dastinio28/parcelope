import { t } from '../core/i18n.js';
import { el, clear, fmtNum } from './dom.js';
import { icon } from './icons.js';
import { glyph } from './glyphs.js';

export function has(key) {
  return t(key) !== key;
}

export function slot(action) {
  const s = el('span', 'gl');
  s.dataset.action = action;
  s.setAttribute('aria-hidden', 'true');
  return s;
}

export function refreshGlyphs(node, device, pad) {
  const list = node.querySelectorAll('.gl');
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    clear(s);
    const g = glyph(s.dataset.action, device, pad);
    if (g) s.appendChild(g);
    s.hidden = !g;
  }
}

export function btn(cls, label, onClick, iconName) {
  const b = el('button', 'btn ' + (cls || ''));
  b.type = 'button';
  if (iconName) b.appendChild(icon(iconName, 'btn-ic'));
  b.appendChild(el('span', 'btn-tx', label));
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

export function chips(ctx) {
  const save = ctx.P.getSave();
  const wrap = el('div', 'chips');
  const lv = el('span', 'chip');
  lv.appendChild(icon('spark', 'chip-ic'));
  lv.appendChild(el('span', null, t('ui.level', { n: save.level })));
  const pa = el('span', 'chip');
  pa.setAttribute('aria-label', t('ui.pastelsN', { n: save.coins }));
  pa.appendChild(icon('coin', 'chip-ic coin'));
  pa.appendChild(el('span', null, fmtNum(save.coins, ctx.lang())));
  wrap.appendChild(lv);
  wrap.appendChild(pa);
  return wrap;
}

export function unlockBar(ctx) {
  const nu = ctx.P.nextUnlock();
  const box = el('div', 'unlock');
  const row = el('div', 'unlock-row');
  row.appendChild(icon('lock', 'unlock-ic'));
  row.appendChild(el('span', 'unlock-title', t('unlock.title')));
  let label = t('unlock.done');
  let p = 1;
  if (nu) {
    p = Math.max(0, Math.min(1, +nu.progress || 0));
    label = t(nu.labelKey, nu.vars);
    if (label === nu.labelKey && nu.vars && nu.vars.name) label = String(nu.vars.name);
  }
  row.appendChild(el('span', 'unlock-label', label));
  box.appendChild(row);
  const bar = el('div', 'bar');
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  bar.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  bar.setAttribute('aria-label', t('unlock.title') + ': ' + label);
  const fill = el('div', 'bar-fill');
  fill.style.setProperty('--p', String(p));
  bar.appendChild(fill);
  box.appendChild(bar);
  return box;
}

export function shell(ctx, section, opts) {
  section.classList.add('menu');
  const head = el('header', 'sh');
  if (opts.back) {
    const b = el('button', 'icon-btn');
    b.type = 'button';
    b.setAttribute('aria-label', t('ui.back'));
    b.appendChild(icon('back'));
    b.addEventListener('click', () => ctx.go(opts.back));
    head.appendChild(b);
  }
  const h = el('h2', 'sh-title', opts.title);
  h.id = 'screen-title';
  head.appendChild(h);
  if (opts.right !== false) head.appendChild(opts.right || chips(ctx));
  section.setAttribute('aria-labelledby', 'screen-title');
  section.appendChild(head);
  const body = el('div', 'sb');
  section.appendChild(body);
  const legend = el('footer', 'legend');
  legend.setAttribute('aria-hidden', 'true');
  const a = el('span', 'lg');
  a.appendChild(slot('move'));
  a.appendChild(el('span', null, t('ui.move')));
  const c = el('span', 'lg');
  c.appendChild(slot('confirm'));
  c.appendChild(el('span', null, t('ui.select')));
  legend.appendChild(a);
  legend.appendChild(c);
  if (opts.back) {
    const d = el('span', 'lg');
    d.appendChild(slot('back'));
    d.appendChild(el('span', null, t('ui.back')));
    legend.appendChild(d);
  }
  section.appendChild(legend);
  return body;
}
