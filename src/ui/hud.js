import { t, getLang } from '../core/i18n.js';
import { el, fmtTime, fmtNum } from './dom.js';
import { icon } from './icons.js';

const POOL = 3;

export function createHud(layer) {
  const root = el('div', 'hud');
  root.hidden = true;
  root.setAttribute('aria-hidden', 'true');

  const tl = el('div', 'hud-tl');
  const timePill = el('div', 'pill time');
  timePill.appendChild(icon('clock', 'pill-ic'));
  const timeTx = el('span', 'pill-tx', '0:00');
  timePill.appendChild(timeTx);
  const carried = el('div', 'carried');
  carried.hidden = true;
  const parcels = [];
  for (let i = 0; i < 3; i++) {
    const p = icon('parcel', 'carried-ic');
    parcels.push(p);
    carried.appendChild(p);
  }
  const carriedN = el('span', 'carried-n', '×0');
  carried.appendChild(carriedN);
  tl.appendChild(timePill);
  tl.appendChild(carried);

  const tc = el('div', 'hud-tc');
  const scoreTx = el('div', 'score-n', '0');
  const combo = el('div', 'combo');
  combo.hidden = true;
  const comboN = el('span', 'combo-n', '×0');
  const comboL = el('span', 'combo-l', t('hud.combo'));
  combo.appendChild(comboN);
  combo.appendChild(comboL);
  tc.appendChild(scoreTx);
  tc.appendChild(combo);

  const tr = el('div', 'hud-tr');
  const coinPill = el('div', 'pill coins');
  coinPill.appendChild(icon('coin', 'pill-ic coin'));
  const coinTx = el('span', 'pill-tx', '0');
  coinPill.appendChild(coinTx);
  tr.appendChild(coinPill);

  const dist = el('div', 'hud-dist');
  const dtrack = el('div', 'dtrack');
  const dfill = el('div', 'dfill');
  dtrack.appendChild(dfill);
  const dmark = el('span', 'dmark');
  dmark.appendChild(icon('parcel'));
  dtrack.appendChild(dmark);
  dist.appendChild(dtrack);
  dist.appendChild(icon('flag', 'dflag'));

  const bc = el('div', 'hud-bc');
  const sprint = el('div', 'sprint');
  sprint.appendChild(icon('bolt', 'sprint-ic'));
  const sbar = el('div', 'sbar');
  const sfill = el('div', 'sfill');
  sbar.appendChild(sfill);
  sprint.appendChild(sbar);
  bc.appendChild(sprint);

  root.appendChild(tl);
  root.appendChild(tc);
  root.appendChild(tr);
  root.appendChild(dist);
  root.appendChild(bc);
  layer.appendChild(root);

  const toasts = el('div', 'toasts');
  toasts.setAttribute('aria-hidden', 'true');
  const toastEls = [];
  const toastTimers = [];
  for (let i = 0; i < POOL; i++) {
    const n = el('div', 'toast');
    n.hidden = true;
    toasts.appendChild(n);
    toastEls.push(n);
    toastTimers.push(0);
  }
  layer.appendChild(toasts);

  const banner = el('div', 'banner');
  banner.setAttribute('aria-hidden', 'true');
  banner.hidden = true;
  layer.appendChild(banner);
  const subtitle = el('div', 'subtitle');
  subtitle.setAttribute('aria-hidden', 'true');
  subtitle.hidden = true;
  layer.appendChild(subtitle);
  const live = el('div', 'sr-only');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  live.setAttribute('aria-atomic', 'true');
  layer.appendChild(live);

  const S = { time: -1, low: false, score: -1, coins: -1, combo: -1, carried: -1, sprint: -1, dist: -1, lang: '' };
  let visible = false;
  let toastIdx = 0;
  let lastToast = '';
  let lastToastAt = 0;
  let bannerTimer = 0;
  let subTimer = 0;
  let subtitlesOn = true;
  let speakTimer = 0;

  function speak(text) {
    live.textContent = '';
    clearTimeout(speakTimer);
    speakTimer = setTimeout(() => { live.textContent = text; }, 40);
  }

  function showToast(text) {
    const now = performance.now();
    if (text === lastToast && now - lastToastAt < 500) return;
    lastToast = text;
    lastToastAt = now;
    const i = toastIdx;
    toastIdx = (toastIdx + 1) % POOL;
    const n = toastEls[i];
    n.textContent = text;
    n.hidden = false;
    n.classList.remove('in');
    void n.offsetWidth;
    n.classList.add('in');
    clearTimeout(toastTimers[i]);
    toastTimers[i] = setTimeout(() => { n.hidden = true; n.classList.remove('in'); }, 1500);
  }

  function resolveToast(x) {
    if (typeof x === 'string') {
      const k = 'toast.' + x;
      return t(k) !== k ? t(k) : t(x);
    }
    if (x && typeof x === 'object') return t(x.key || x.textKey || '', x.vars);
    return '';
  }

  const hud = {
    show() { visible = true; root.hidden = false; document.body.classList.add('playing'); },
    hide() {
      visible = false; root.hidden = true; document.body.classList.remove('playing');
      subtitle.hidden = true;
      for (let i = 0; i < POOL; i++) toastEls[i].hidden = true;
      S.time = S.score = S.coins = S.combo = S.carried = S.sprint = S.dist = -1;
    },
    get visible() { return visible; },
    update(h) {
      if (!visible) return;
      const lang = S.lang;
      const ts = Math.max(0, Math.ceil(h.time));
      if (ts !== S.time) {
        S.time = ts;
        timeTx.textContent = fmtTime(ts);
        const low = ts <= 10;
        if (low !== S.low) { S.low = low; timePill.classList.toggle('low', low); }
      }
      const sc = h.score | 0;
      if (sc !== S.score) { S.score = sc; scoreTx.textContent = fmtNum(sc, lang); }
      const co = h.coins | 0;
      if (co !== S.coins) { S.coins = co; coinTx.textContent = fmtNum(co, lang); }
      const cb = h.combo | 0;
      if (cb !== S.combo) {
        const was = S.combo;
        S.combo = cb;
        combo.hidden = cb < 2;
        if (cb >= 2) {
          comboN.textContent = '×' + cb;
          if (cb > was) { combo.classList.remove('pop'); void combo.offsetWidth; combo.classList.add('pop'); }
        }
      }
      const ca = h.carried | 0;
      if (ca !== S.carried) {
        S.carried = ca;
        carried.hidden = ca <= 0;
        for (let i = 0; i < 3; i++) parcels[i].classList.toggle('on', i < ca);
        carriedN.textContent = '×' + ca;
      }
      const sp = Math.round(Math.max(0, Math.min(1, +h.sprint || 0)) * 50);
      if (sp !== S.sprint) { S.sprint = sp; sfill.style.setProperty('--p', String(sp / 50)); }
      const d = h.total > 0 ? Math.round(Math.max(0, Math.min(1, h.distance / h.total)) * 500) : 0;
      if (d !== S.dist) {
        S.dist = d;
        dfill.style.setProperty('--p', String(d / 500));
        dmark.style.setProperty('--p', String(d / 500));
      }
      if (h.toast) { const s = resolveToast(h.toast); if (s) showToast(s); }
    },
    setLang(l) { S.lang = l; comboL.textContent = t('hud.combo'); },
    setSubtitles(on) { subtitlesOn = !!on; if (!on) subtitle.hidden = true; },
  };
  hud.setLang(getLang());

  function announce(text, kind) {
    if (!text) return;
    if (kind === 'toast') showToast(text);
    else if (kind === 'subtitle') {
      if (subtitlesOn) {
        subtitle.textContent = text;
        subtitle.hidden = false;
        clearTimeout(subTimer);
        subTimer = setTimeout(() => { subtitle.hidden = true; }, 2200);
      }
    } else {
      banner.textContent = text;
      banner.hidden = false;
      banner.classList.remove('in');
      void banner.offsetWidth;
      banner.classList.add('in');
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => { banner.hidden = true; }, 3200);
    }
    speak(text);
  }

  return { hud, announce, showToast };
}
