// i18n : anglais par défaut, français si navigator.language commence par « fr ».
// Les dictionnaires vivent dans src/i18n/<lang>.js (objets plats clé → texte, {var} interpolés).
import en from '../i18n/en.js';
import fr from '../i18n/fr.js';
import { emit } from './events.js';

const DICTS = { en, fr };
export const LANGS = ['en', 'fr'];
let lang = (navigator.language || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';

export function setLang(l) {
  if (!LANGS.includes(l) || l === lang) return;
  lang = l;
  document.documentElement.lang = l;
  emit('i18n:change', l);
}
export function getLang() { return lang; }
export function t(key, vars) {
  let s = (DICTS[lang] && DICTS[lang][key]) ?? DICTS.en[key] ?? key;
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}
// Applique les textes aux éléments [data-i18n] (textContent uniquement).
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel));
}
document.documentElement.lang = lang;
