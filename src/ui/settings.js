import { t, setLang } from '../core/i18n.js';
import { el } from './dom.js';
import { btn, shell } from './components.js';
import { registerSlider } from './nav.js';

function row(label) {
  const r = el('div', 'set-row');
  const l = el('span', 'set-label', label);
  r.appendChild(l);
  return { r, l };
}

function slider(ctx, s, key, label, min, max, step, show) {
  const { r, l } = row(label);
  const wrap = el('div', 'slider-wrap');
  const node = el('div', 'slider');
  node.tabIndex = 0;
  node.setAttribute('role', 'slider');
  node.setAttribute('aria-label', label);
  node.setAttribute('aria-valuemin', String(min));
  node.setAttribute('aria-valuemax', String(max));
  const track = el('div', 'track');
  const fill = el('div', 'fill');
  const thumb = el('div', 'thumb');
  track.appendChild(fill);
  track.appendChild(thumb);
  node.appendChild(track);
  const out = el('span', 'set-val');
  out.setAttribute('aria-hidden', 'true');
  let v = Math.max(min, Math.min(max, +s[key]));
  const paint = () => {
    const p = (v - min) / (max - min);
    node.style.setProperty('--p', String(p));
    node.setAttribute('aria-valuenow', String(v));
    node.setAttribute('aria-valuetext', show(v));
    out.textContent = show(v);
  };
  const commit = (nv) => {
    nv = Math.max(min, Math.min(max, Math.round(nv / step) * step));
    nv = Math.round(nv * 100) / 100;
    if (nv === v) return;
    v = nv;
    paint();
    ctx.setSettings({ [key]: v });
  };
  const fromPointer = (e) => {
    const b = track.getBoundingClientRect();
    commit(min + (max - min) * Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)));
  };
  node.addEventListener('pointerdown', (e) => {
    node.setPointerCapture(e.pointerId);
    node.focus();
    fromPointer(e);
  });
  node.addEventListener('pointermove', (e) => { if (node.hasPointerCapture(e.pointerId)) fromPointer(e); });
  registerSlider(node, (dir) => commit(v + dir * step));
  paint();
  l.id = 'sl-' + key;
  node.setAttribute('aria-labelledby', l.id);
  wrap.appendChild(node);
  wrap.appendChild(out);
  r.appendChild(wrap);
  return r;
}

function toggle(ctx, s, key, label) {
  const { r, l } = row(label);
  const b = el('button', 'switch');
  b.type = 'button';
  b.setAttribute('role', 'switch');
  l.id = 'sw-' + key;
  b.setAttribute('aria-labelledby', l.id);
  const state = el('span', 'switch-tx');
  const knob = el('span', 'knob');
  b.appendChild(knob);
  b.appendChild(state);
  let on = !!s[key];
  const paint = () => {
    b.setAttribute('aria-checked', on ? 'true' : 'false');
    b.classList.toggle('on', on);
    state.textContent = on ? t('ui.on') : t('ui.off');
  };
  b.addEventListener('click', () => { on = !on; paint(); ctx.setSettings({ [key]: on }); });
  paint();
  r.appendChild(b);
  return r;
}

let segCount = 0;
function segmented(ctx, label, options, current, onPick) {
  const { r, l } = row(label);
  const g = el('div', 'seg');
  g.setAttribute('role', 'radiogroup');
  l.id = 'sg-' + segCount++;
  g.setAttribute('aria-labelledby', l.id);
  for (let i = 0; i < options.length; i++) {
    const o = options[i];
    const b = el('button', 'seg-b' + (o.id === current ? ' on' : ''), o.label);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', o.id === current ? 'true' : 'false');
    if (o.lang) b.setAttribute('lang', o.lang);
    b.addEventListener('click', () => onPick(o.id));
    g.appendChild(b);
  }
  r.appendChild(g);
  return r;
}

async function copy(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* repli ci-dessous */ }
  const ta = el('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  document.body.removeChild(ta);
  return ok;
}

function saveCode(ctx, body) {
  const sect = el('section', 'panel set-code');
  sect.appendChild(el('h3', 'district-title', t('set.save')));
  sect.appendChild(el('p', 'note', t('set.saveHelp')));
  const out = el('textarea', 'code');
  out.readOnly = true;
  out.rows = 3;
  out.hidden = true;
  out.setAttribute('aria-label', t('set.exportLabel'));
  const copyBtn = btn('outline', t('set.copy'), async () => {
    if (await copy(out.value)) ctx.announce('set.copied', null, 'toast');
  });
  copyBtn.hidden = true;
  const show = btn('outline', t('set.export'), () => {
    let code = '';
    try { code = ctx.P.exportCode(); } catch { code = ''; }
    out.value = code;
    out.hidden = false;
    copyBtn.hidden = false;
    show.hidden = true;
    out.focus();
    out.select();
  }, 'share');
  sect.appendChild(show);
  sect.appendChild(out);
  sect.appendChild(copyBtn);
  const inp = el('textarea', 'code');
  inp.rows = 3;
  inp.maxLength = 30000;
  inp.spellcheck = false;
  inp.setAttribute('aria-label', t('set.importLabel'));
  inp.placeholder = t('set.importLabel');
  inp.setAttribute('autocomplete', 'off');
  sect.appendChild(inp);
  const go = btn('primary', t('set.import'), () => {
    const code = inp.value.trim();
    let ok = false;
    if (code) {
      try { const r = ctx.P.importCode(code); ok = r !== false && !(r && r.ok === false); } catch { ok = false; }
    }
    if (ok) { ctx.applySettings(); ctx.announce('set.imported', null, 'toast'); ctx.refresh(); } else ctx.announce('set.importFail', null, 'toast');
  });
  sect.appendChild(go);
  body.appendChild(sect);
}

export function settings(ctx, sec) {
  const s = ctx.settings();
  const body = shell(ctx, sec, { title: t('set.title'), back: 'home', right: false });
  const list = el('div', 'panel set-list');

  const lang = ctx.lang();
  const langRow = segmented(ctx, t('set.language'), [
    { id: 'en', label: t('set.lang.en'), lang: 'en' },
    { id: 'fr', label: t('set.lang.fr'), lang: 'fr' },
  ], lang, (id) => { ctx.setSettings({ lang: id }); setLang(id); });
  langRow.querySelector('.seg-b').dataset.autofocus = '1';
  list.appendChild(langRow);

  const pct = (v) => Math.round(v * 100) + '%';
  list.appendChild(slider(ctx, s, 'volMaster', t('set.master'), 0, 1, 0.05, pct));
  list.appendChild(slider(ctx, s, 'volMusic', t('set.music'), 0, 1, 0.05, pct));
  list.appendChild(slider(ctx, s, 'volSfx', t('set.sfx'), 0, 1, 0.05, pct));
  list.appendChild(segmented(ctx, t('set.quality'), [
    { id: 'auto', label: t('set.q.auto') },
    { id: 'low', label: t('set.q.low') },
    { id: 'medium', label: t('set.q.medium') },
    { id: 'high', label: t('set.q.high') },
  ], s.quality, (id) => { ctx.setSettings({ quality: id }); ctx.refresh(); }));
  list.appendChild(slider(ctx, s, 'sensitivity', t('set.sensitivity'), 0.3, 2.5, 0.1, (v) => '×' + v.toFixed(1)));
  list.appendChild(toggle(ctx, s, 'invertY', t('set.invertY')));
  list.appendChild(slider(ctx, s, 'hudScale', t('set.hudSize'), 0.8, 1.5, 0.1, (v) => Math.round(v * 100) + '%'));
  list.appendChild(toggle(ctx, s, 'subtitles', t('set.subtitles')));
  list.appendChild(toggle(ctx, s, 'reducedMotion', t('set.reduceMotion')));
  list.appendChild(toggle(ctx, s, 'vibration', t('set.vibration')));
  body.appendChild(list);
  saveCode(ctx, body);
}
