// The planner's words. English is written in the pages; other languages are looked up here.
import { RU, RU_N } from './ru.js';
let L = 'en';
export const lang = () => L, setLang = l => { L = l === 'ru' ? 'ru' : 'en'; document.documentElement.lang = L; }, missing = new Set();
const word = s => { if (L === 'en') return s; const r = RU[s]; if (r === undefined && /[A-Za-z]{2}/.test(s)) missing.add(s); return r ?? s; };
export const T = (s, v) => word(String(s)).replace(/\{(\w+)\}/g, (_, k) => v?.[k] ?? '');
export const plural = (n, w) => {
  if (L === 'en') return `${n} ${w}${n === 1 ? '' : 's'}`; const f = RU_N[w]; if (!f) { missing.add('#' + w); return `${n} ${w}`; }
  const a = Math.abs(n), i = a % 1 ? 1 : a % 10 === 1 && a % 100 !== 11 ? 0 : a % 10 >= 2 && a % 10 <= 4 && (a % 100 < 12 || a % 100 > 14) ? 1 : 2; return `${n} ${f[i]}`;
};
