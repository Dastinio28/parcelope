import { t } from '../core/i18n.js';
import { el, clear, cssColor, fmtNum, readableInk } from './dom.js';
import { icon } from './icons.js';
import { btn, shell, has } from './components.js';
import { itemName } from './screens.js';
import { focusNode } from './nav.js';

const KINDS = ['shoes', 'outfit', 'bag', 'trail'];
const KIND_ICON = { shoes: 'shoe', outfit: 'shirt', bag: 'backpack', trail: 'trail' };
let tab = 'shoes';
let timer = 0;

function describeReward(ctx, r) {
  if (!r) return { text: t('shop.noCrate'), item: null };
  const id = typeof r === 'object' ? r.id || r.item || r.itemId : null;
  if (id) return { text: t('shop.crateItem', { name: itemName(id) }), item: id };
  let n = null;
  if (typeof r === 'number') n = r;
  else if (typeof r === 'object') n = r.coins ?? r.pastels ?? r.amount ?? r.n ?? null;
  if (n != null) return { text: t('shop.crateCoins', { n: fmtNum(n, ctx.lang()) }), item: null };
  return { text: t('shop.crateOpened'), item: null };
}

function openCrateModal(ctx) {
  const save = ctx.P.getSave();
  if (!save.crates) { ctx.announce('shop.noCrate', null, 'toast'); return; }
  let reward = null;
  try { reward = ctx.P.openCrate(); } catch { reward = null; }
  const info = describeReward(ctx, reward);
  const layer = ctx.modalHost;
  clear(layer);
  layer.hidden = false;
  const dlg = el('div', 'modal');
  dlg.setAttribute('role', 'dialog');
  dlg.setAttribute('aria-modal', 'true');
  dlg.setAttribute('aria-label', t('shop.crateTitle'));
  const card = el('div', 'panel dialog crate-card');
  const art = el('div', 'crate-art shake');
  const lid = icon('crateLid', 'crate-lid');
  const body = icon('crateBody', 'crate-body');
  art.appendChild(lid);
  art.appendChild(body);
  card.appendChild(art);
  const res = el('p', 'crate-result', info.text);
  res.hidden = true;
  res.setAttribute('role', 'status');
  card.appendChild(res);
  const close = btn('primary', t('ui.ok'), () => {
    clearTimeout(timer);
    layer.hidden = true;
    clear(layer);
    ctx.refresh();
  });
  close.hidden = true;
  card.appendChild(close);
  dlg.appendChild(card);
  layer.appendChild(dlg);
  const reveal = () => {
    art.classList.remove('shake');
    art.classList.add('open');
    res.hidden = false;
    close.hidden = false;
    focusNode(close);
  };
  if (ctx.reduced()) reveal();
  else timer = setTimeout(reveal, 1100);
}

export function shop(ctx, sec) {
  const P = ctx.P;
  const save = P.getSave();
  const equipped = P.getEquipped();
  const body = shell(ctx, sec, { title: t('shop.title'), back: 'home' });
  body.appendChild(el('p', 'sub', t('home.allFree')));

  const bar = el('div', 'shop-bar');
  const tabs = el('div', 'tabs');
  tabs.setAttribute('role', 'tablist');
  for (let i = 0; i < KINDS.length; i++) {
    const k = KINDS[i];
    const b = el('button', 'tab' + (k === tab ? ' on' : ''));
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', k === tab ? 'true' : 'false');
    if (k === tab) b.dataset.autofocus = '1';
    b.appendChild(icon(KIND_ICON[k], 'tab-ic'));
    b.appendChild(el('span', null, t('shop.tab.' + k)));
    b.addEventListener('click', () => { tab = k; ctx.refresh(); });
    tabs.appendChild(b);
  }
  bar.appendChild(tabs);
  const crate = btn('outline crate-btn', t('shop.openCrate') + ' (' + save.crates + ')', () => openCrateModal(ctx), 'crate');
  if (!save.crates) crate.setAttribute('aria-disabled', 'true');
  bar.appendChild(crate);
  body.appendChild(bar);

  const grid = el('ul', 'shop-grid');
  grid.setAttribute('role', 'tabpanel');
  for (let i = 0; i < P.SHOP.length; i++) {
    const it = P.SHOP[i];
    if (it.kind !== tab) continue;
    const owned = save.owned.indexOf(it.id) >= 0;
    const isOn = equipped[it.kind] === it.id;
    const li = el('li', 'item' + (isOn ? ' on' : ''));
    const sw = el('span', 'swatch big');
    const col = cssColor(it.color, '#ffffff');
    sw.style.setProperty('--c', col);
    sw.style.setProperty('--ink', readableInk(col));
    sw.appendChild(icon(KIND_ICON[it.kind]));
    li.appendChild(sw);
    li.appendChild(el('span', 'item-name', itemName(it.id)));
    if (has('shop.' + it.id + '.desc')) li.appendChild(el('span', 'item-desc', t('shop.' + it.id + '.desc')));
    let action;
    if (isOn) {
      action = btn('state on', t('shop.equipped'), null, 'check');
      action.setAttribute('aria-disabled', 'true');
    } else if (owned) {
      action = btn('outline', t('shop.equip'), () => { P.equip(it.id); ctx.refresh(); });
    } else if (it.exclusive) {
      action = btn('state', t('ui.locked'), null, 'lock');
      action.setAttribute('aria-disabled', 'true');
    } else {
      const afford = save.coins >= it.price;
      const price = el('span', 'price');
      price.appendChild(icon('coin', 'coin'));
      price.appendChild(el('span', null, fmtNum(it.price, ctx.lang())));
      li.appendChild(price);
      action = btn('primary' + (afford ? '' : ' dim'), t('shop.buy'), () => {
        if (!afford) { ctx.announce('shop.notEnough', null, 'toast'); return; }
        P.buy(it.id);
        P.equip(it.id);
        ctx.announce('shop.bought', { name: itemName(it.id) }, 'toast');
        ctx.refresh();
      });
      if (!afford) action.setAttribute('aria-disabled', 'true');
    }
    li.appendChild(action);
    grid.appendChild(li);
  }
  body.appendChild(grid);
}

export function shopCleanup() {
  clearTimeout(timer);
}
