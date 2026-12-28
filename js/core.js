// The planner's memory and rules: dates, entries, repeats, undo and merging, medals, calendar files.
import { T, plural, lang } from './i18n.js';
import { deviceRegion, curOf, isCur, fromSign, curFrom, firstDay, PLACES, guessPlace, fromZone } from './world.js';

// ---------- dates ----------
export const P2 = n => String(n).padStart(2, '0');
export const iso = d => d.getFullYear() + '-' + P2(d.getMonth() + 1) + '-' + P2(d.getDate());
export const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const today = () => iso(new Date());
export const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
export const dow = s => D(s).getDay();
export const diff = (a, b) => Math.round((D(b) - D(a)) / 864e5);
export const monday = s => add(s, -((dow(s) + 6) % 7));
export const nowT = () => { const d = new Date(); return P2(d.getHours()) + ':' + P2(d.getMinutes()); };
export const mins = t => +t.slice(0, 2) * 60 + +t.slice(3);
export const hhmm = m => { m = ((m % 1440) + 1440) % 1440; return P2(Math.floor(m / 60)) + ':' + P2(m % 60); };
export const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && iso(D(s)) === s;
export const isTime = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '');
export const DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const region = () => S?.settings.region || deviceRegion();
const loc = () => (lang() === 'ru' ? 'ru-' : 'en-') + region();
const memo = {}, keep = (k, f) => memo[k] ??= f();
// ---------- each country's own way: clock, week and numbers ----------
const h12auto = () => keep('h' + loc(), () => new Intl.DateTimeFormat(loc(), { hour: 'numeric' }).resolvedOptions().hour12);
export const is12 = () => S.settings.clock === '12' || (S.settings.clock !== '24' && !!h12auto());
export const tm = t => { if (!t || !is12()) return t || ''; const h = +t.slice(0, 2); return `${h % 12 || 12}:${t.slice(3)} ${h < 12 ? 'AM' : 'PM'}`; };
export const tmShort = t => tm(t).replace(':00 ', ' ');
export const week0 = () => /^[016]$/.test(S.settings.week) ? +S.settings.week : keep('w' + region(), () => firstDay(region()));
export const weekStart = s => add(s, -((dow(s) - week0() + 7) % 7));
export const weekDays = () => Array.from({ length: 7 }, (_, i) => (week0() + i) % 7);
export const monthFirst = () => keep('o' + region(), () => { const p = new Intl.DateTimeFormat('en-' + region(), { day: 'numeric', month: 'numeric' }).formatToParts(0).map(x => x.type); return p.indexOf('month') < p.indexOf('day'); });
export const commaDecimal = () => keep('c' + loc(), () => new Intl.NumberFormat(loc()).formatToParts(1.5).find(x => x.type === 'decimal')?.value === ',');
export const fmt = (s, o) => new Intl.DateTimeFormat(loc(), o).format(D(s));
export const dayName = (n, w = 'long') => fmt(add('2023-01-01', n), { weekday: w });           // 1 Jan 2023 was a Sunday
export const monthName = s => cap(new Intl.DateTimeFormat(loc(), { month: 'long' }).format(D(s)));
export const dmy = s => fmt(s, { day: 'numeric', month: 'long' });
export const say = (s, long) => {
  const n = diff(today(), s); if (n === 0) return T('today'); if (n === 1) return T('tomorrow'); if (n === -1) return T('yesterday');
  if (n > 1 && n < 7 && !long) return dayName(dow(s));
  return fmt(s, { weekday: 'short', day: 'numeric', month: 'short', ...(s.slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {}) });
};
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
export const by = (l, id) => l.find(x => x.id === id);

// ---------- data ----------
export const CATS = { work: 'Work', study: 'Study', family: 'Family', sport: 'Sport', goals: 'Goals', personal: 'Personal' };
export const DATA_VERSION = 4;
export const blank = () => ({
  v: DATA_VERSION, savedAt: 0,
  settings: { ready: false, name: '', about: '', lang: 'en', voice: '', mood: 'auto', theme: 'desert', city: '', provider: 'ollama', url: 'http://localhost:11434', model: '', water: 8, sleep: 8, steps: 6000, cur: '', region: '', clock: '', week: '', rates: {}, remind: 10, speak: false, sound: true, home: [], pic: null },
  items: [], notes: [], lists: [], habits: [], goals: [], water: {}, sleep: {}, mood: {}, read: {}, pages: {}, steps: {}, money: [],
  workouts: { plan: null, log: [] }, cycle: { on: false, starts: [], len: 28, period: 5, light: true }, chats: {}, medals: {}, days: {}, breath: 0, done: 0, cleared: 0, challengesWon: 0
});
// Each entry brings older saved files up to the next version. Never remove one: this is what lets
// the app change while everything already saved carries on. Unknown fields are always kept.
const UPGRADES = {
  1: o => { const s = o.settings || {}; if (s.lang && s.lang.length > 2) { s.voice = s.lang; s.lang = 'en'; } delete s.pal; if (['dark', 'light', 'auto'].includes(s.theme)) { s.mood = { dark: 'evening', light: 'day', auto: 'auto' }[s.theme]; s.theme = 'green'; } s.ready = true; },
  2: o => { for (const h of o.habits || []) { h.log ??= {}; } },
  // money used to have one sign for everything: every entry keeps the currency it was written in
  3: o => { const s = o.settings || {}, old = s.cur || '₹', c = fromSign(old) || old; if (s.ready) s.cur = c; else delete s.cur; for (const m of o.money || []) m.cur ??= c; if (s.ready) { s.clock ??= '24'; s.week ??= '1'; if (c === 'INR') s.region ??= 'IN'; } }
};
const kind = x => Array.isArray(x) ? 'a' : x === null ? 'n' : typeof x;
export function upgrade(o) {
  const b = blank(); if (!o || typeof o !== 'object' || Array.isArray(o)) return b;
  for (let v = o.v || 1; v < DATA_VERSION; v++) UPGRADES[v]?.(o);
  o.v = Math.max(o.v || 1, DATA_VERSION);
  for (const k in b) if (o[k] === undefined || (kind(o[k]) !== kind(b[k]))) o[k] = b[k];
  for (const k of ['settings', 'cycle', 'workouts']) o[k] = { ...b[k], ...o[k] };
  return o;
}
export let S = blank();
export const setS = x => { S = x; };
export const clone = x => JSON.parse(JSON.stringify(x));

// ---------- merging: used for syncing devices and for undo ----------
export function same(a, b) {
  if (a === b) return true; if (kind(a) !== kind(b)) return false;
  if (kind(a) === 'a') return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (kind(a) !== 'object') return false;
  const ka = Object.keys(a).filter(k => a[k] !== undefined), kb = Object.keys(b).filter(k => b[k] !== undefined);
  return ka.length === kb.length && ka.every(k => same(a[k], b[k]));
}
const COUNTS = /^(water|read|pages|steps)\.|^(done|cleared|challengesWon|breath)$|^goals\.[^.]+\.now$/;
// base = what both sides last agreed on. Changes from both sides are kept.
export function merge3(base, mine, theirs, path = '') {
  if (same(mine, base)) return theirs; if (same(theirs, base) || same(mine, theirs)) return mine;
  if (mine === undefined) return theirs; if (theirs === undefined) return mine;       // an edit wins over a delete
  const j = k => path ? path + '.' + k : k, km = kind(mine), kt = kind(theirs);
  if (path === 'savedAt') return Math.max(mine, theirs);
  if (km === 'number' && kt === 'number' && COUNTS.test(path)) return Math.max(0, +(theirs + mine - (+base || 0)).toFixed(2));
  if (km === 'a' && kt === 'a') {
    const B = kind(base) === 'a' ? base : [], ids = [...mine, ...theirs].every(x => x && typeof x === 'object' && x.id);
    if (ids) {
      const mm = new Map(mine.map(x => [x.id, x])), tm = new Map(theirs.map(x => [x.id, x])), bm = new Map(B.map(x => [x.id, x])), out = [];
      for (const id of new Set([...tm.keys(), ...mm.keys()])) { const r = merge3(bm.get(id), mm.get(id), tm.get(id), j(id)); if (r !== undefined) out.push(r); }
      return out;
    }
    if ([...mine, ...theirs].some(x => x && typeof x === 'object')) return mine;
    const gone = B.filter(x => !mine.includes(x)), fresh = mine.filter(x => !B.includes(x));
    return [...new Set([...theirs.filter(x => !gone.includes(x)), ...fresh])];
  }
  if (km === 'object' && kt === 'object') {
    const B = kind(base) === 'object' ? base : {}, out = {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const r = merge3(B[k], mine[k], theirs[k], j(k)); if (r !== undefined) out[k] = r; }
    return out;
  }
  return mine;
}

// ---------- plans ----------
export const isDone = (it, d) => !!(it.done && it.done[d]);
export function occurs(it, d) {
  if (it.skip && it.skip.includes(d)) return false;
  if (!it.repeat) return it.date === d;
  const r = it.repeat, n = r.n || 1; if (d < it.date || (r.until && d > r.until)) return false;
  const gap = diff(it.date, d), a = D(it.date), b = D(d), last = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate();
  if (r.f === 'd') return gap % n === 0;
  if (r.f === 'w') { const ds = r.days && r.days.length ? r.days : [a.getDay()]; return ds.includes(b.getDay()) && (diff(monday(it.date), monday(d)) / 7) % n === 0; }
  const dayOk = b.getDate() === Math.min(a.getDate(), last);                             // the 31st falls on the last day of short months
  if (r.f === 'm') return dayOk && ((b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()) % n === 0;
  return dayOk && a.getMonth() === b.getMonth() && (b.getFullYear() - a.getFullYear()) % n === 0;
}
// Plans another person shares with this planner. They are shown, never saved among one's own.
export let SHARED = []; export const setShared = x => { SHARED = x; };
export const sharing = () => SHARED.some(p => S.settings.share?.[p.id]);
export const theirs = d => SHARED.filter(p => p.on && p.them && S.settings.share?.[p.id]).map(p => ({ id: p.id, name: p.name, items: p.items.filter(i => i.date && occurs(i, d)).sort((a, b) => (a.time || '99') < (b.time || '99') ? -1 : 1) })).filter(p => p.items.length);
export const isPriv = i => i.priv === true || !!(i.imp && i.priv !== false);
export const agenda = d => S.items.filter(i => occurs(i, d)).sort((a, b) => (a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : 0);
export const carried = () => { const t = today(), from = add(t, -30); return S.items.filter(i => !i.repeat && !i.gone && i.date < t && i.date >= from && !isDone(i, i.date)).sort((a, b) => a.date < b.date ? 1 : -1); };
export const load = d => clamp(Math.round(agenda(d).filter(i => !(i.repeat && i.repeat.f === 'y')).reduce((a, i) => a + (i.dur || (i.time ? 60 : 30)), 0) / (12 * 60) * 100), 0, 100);   // share of a 12-hour day
export function tick(it, d, on) { it.done = it.done || {}; if (!!it.done[d] === on) return; if (on) { it.done[d] = 1; S.done++; } else { delete it.done[d]; S.done = Math.max(0, S.done - 1); } }
export const days = o => Object.keys(o).length;
export const challengeDays = h => Object.keys(h.log).filter(d => d >= h.start).length;
export function tapHabit(h, d, on) {
  const was = !!h.log[d]; if (on === undefined) on = !was; if (on) h.log[d] = 1; else delete h.log[d];
  if (h.len && !h.won && on && challengeDays(h) >= h.len) { h.won = today(); S.challengesWon++; return true; }
}
// change one day of a repeating plan and leave the rest alone
function once(it, from, date, time) {
  if (!it.repeat) { it.date = date || it.date; if (time !== undefined) it.time = time; delete it.gone; return it; }
  (it.skip = it.skip || []).push(from); const c = { ...clone(it), id: uid(), repeat: null, done: {}, date: date || from, time: time ?? it.time }; delete c.skip; S.items.push(c); return c;
}
export function easyDay() {
  const t = today(), open = agenda(t).filter(i => !isDone(i, t)), rank = i => i.star ? 0 : i.time ? 1 : 2, keep = [...open].sort((a, b) => rank(a) - rank(b)).slice(0, 3); let n = 0;
  for (const i of open) if (!keep.includes(i)) { if (i.repeat && occurs(i, add(t, 1))) (i.skip = i.skip || []).push(t); else once(i, t, add(t, 1)); n++; }
  return n;
}
export function shiftDay(m) {
  const t = today(), n = nowT(), L = agenda(t).filter(i => i.time && !isDone(i, t) && mins(i.time) + (i.dur || 0) >= mins(n) - 90 && !(i.repeat && i.repeat.f === 'y'));
  for (const i of L) { const x = mins(i.time) + m; if (x < 1440 && x >= 0) once(i, t, t, hhmm(x)); } return L.length;
}

// ---------- actions: everything typed, spoken or suggested ends up here ----------
const STOP = ['the', 'a', 'an', 'my', 'to', 'for', 'of', 'did', 'done', 'it', 'at', 'on', 'мой', 'мою', 'мои', 'на', 'в', 'и', 'ko', 'ka', 'ki', 'ke'];
export const words = s => (s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ').split(/\s+/).filter(w => w && !STOP.includes(w));
const alike = (a, b) => a === b || (a.length > 3 && b.length > 3 && a.slice(0, 4) === b.slice(0, 4));
export function closest(list, text, get) {
  const q = words(text); if (!q.length) return null; let best = null, bs = 0;
  for (const x of list) { const w = words(get(x)); if (!w.length) continue; const hit = q.filter(a => w.some(b => alike(a, b))).length, s = hit / Math.max(q.length, Math.min(w.length, q.length + 1)); if (hit && s > bs) { bs = s; best = x; } }
  return bs >= .5 ? best : null;
}
export function findItem(t, d) {
  d = d || today(); const g = i => i.title;
  return closest(agenda(d).filter(i => !isDone(i, d)), t, g) || closest(S.items.filter(i => !i.repeat && i.date >= add(today(), -30) && !isDone(i, i.date)), t, g) || closest(S.items.filter(i => i.repeat), t, g);
}
export const TYPES = ['add_event', 'complete', 'move', 'delete', 'water', 'sleep', 'mood', 'habit_done', 'add_habit', 'note', 'expense', 'income', 'add_goal', 'goal_progress', 'read', 'steps', 'workout', 'easy_day', 'late'];
export function norm(a) { // checks whatever came from a model or the parser
  if (!a || !TYPES.includes(a.type)) return null; const o = { type: a.type };
  const str = k => typeof a[k] === 'string' && a[k].trim() ? a[k].trim().slice(0, 200) : undefined, num = k => { const n = parseFloat(a[k]); return isFinite(n) ? n : undefined; };
  o.title = str('title'); if (typeof a.date === 'string' && a.date.trim()) { if (!isDate(a.date)) return null; const far = diff(today(), a.date); if (far > 3660 || far < -3660) return null; o.date = a.date; }
  if (typeof a.time === 'string' && a.time.trim()) { const m = a.time.trim().match(/^(\d{1,2}):(\d\d)(?::\d\d)?$/), t = m && P2(+m[1]) + ':' + m[2]; if (isTime(t)) o.time = t; else if (['add_event', 'move'].includes(a.type) && !/^(none|null|any|-)?$/i.test(a.time.trim())) return null; }
  o.amount = num('amount'); o.dur = num('duration_min') ?? num('dur'); if (o.dur !== undefined && (o.dur <= 0 || o.dur > 1440)) o.dur = undefined; o.unit = str('unit'); o.moved = a.moved;
  o.cat = CATS[a.category || a.cat] ? (a.category || a.cat) : undefined; o.list = str('list'); if (['expense', 'income'].includes(o.type)) { o.cur = curFrom(a.cur || a.currency || a.unit, myCur()) || undefined; delete o.unit; }
  if (a.rep && a.rep.f) o.rep = a.rep; else { const f = { daily: 'd', weekly: 'w', monthly: 'm', yearly: 'y' }[a.repeat]; if (f) o.rep = { f, n: 1 }; if (f === 'w') { const ds = (Array.isArray(a.days) ? a.days : []).map(x => DN.findIndex(n => n.slice(0, 3).toLowerCase() === String(x).slice(0, 3).toLowerCase())).filter(x => x >= 0); if (ds.length) o.rep.days = [...new Set(ds)]; } }
  const m = o.amount, need = { add_event: o.title, complete: o.title, move: o.title && (o.date || o.time), delete: o.title, water: m && Math.abs(m) <= 30, sleep: m > 0 && m <= 24, mood: o.title, habit_done: o.title, add_habit: o.title, note: o.title, expense: m > 0 && m < 1e9, income: m > 0 && m < 1e9, add_goal: o.title, goal_progress: o.title && m, read: m > 0 && m <= 2000, steps: m > 0 && m <= 2e5, workout: 1, easy_day: 1, late: m > 0 && m <= 600 };
  if (!need[o.type]) return null; if (o.type === 'water') { o.amount = Math.round(m); if (!o.amount) return null; }
  for (const k in o) if (o[k] === undefined) delete o[k]; return o;
}
export const MOODS = [['Bright', 'bright', 5], ['Calm', 'calm', 4], ['Okay', 'okay', 3], ['Tired', 'tired', 2], ['Stormy', 'stormy', 1]];
export const moodSay = k => T(MOODS.find(m => m[1] === k)?.[0] || 'Okay');
export const moodOf = s => {
  s = (s || '').toLowerCase();
  if (/storm|awful|terrib|\bsad|anx|stress|angry|\bbad|depress|overwh|rough|гроз|груст|плох|ужас|тревож|злю|злой|злая|стресс|bura|udaas|pareshan|उदास|परेशान/.test(s)) return 'stormy';
  if (/tired|\blow\b|sleepy|exhaust|drain|sick|устал|сонн|без сил|болею|thak|थक/.test(s)) return 'tired';
  if (/great|bright|happy|amaz|excit|awesome|good|отлич|хорош|счаст|супер|класс|рад|ярк|khush|accha|badhiya|mast|खुश|अच्छा/.test(s)) return 'bright';
  if (/calm|peace|relax|fine|спокой|тих|shaant|शांत/.test(s)) return 'calm'; return 'okay';
};
export const repSay = r => {
  if (!r) return ''; const n = r.n || 1;
  if (r.f === 'd') return n > 1 ? T('every {n} days', { n }) : T('every day');
  if (r.f === 'w') { if (n > 1) return T('every {n} weeks', { n }); if (r.days && r.days.length === 7) return T('every day'); return r.days && r.days.length ? T('every') + ' ' + r.days.map(d => dayName(d, 'short')).join(', ') : T('every week'); }
  return r.f === 'm' ? (n > 1 ? T('every {n} months', { n }) : T('every month')) : T('every year');
};
export const num = n => Number(n).toLocaleString(loc(), { maximumFractionDigits: 2 });
export const myCur = () => S.settings.cur || curOf(region());
export const money = (n, c = myCur()) => {
  if (!isCur(c)) return c + num(n); const whole = Math.abs(n - Math.round(n)) < .005;
  return new Intl.NumberFormat(loc(), { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}) }).format(n);
};
const signOf = c => isCur(c) ? new Intl.NumberFormat(loc(), { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol' }).formatToParts(1).find(x => x.type === 'currency').value : c;
// two currencies that share a sign, such as US and Canadian dollars, are told apart by their code
export const moneyOf = e => { const c = e.cur || myCur(), t = money(e.amt, c); return c !== myCur() && signOf(c) === signOf(myCur()) ? t + ' ' + c : t; };
// What one unit of a currency is worth in mine. Only rates the person typed are used; nothing is looked up online.
export const rate = (from, to = myCur()) => { if (from === to) return 1; const r = S.settings.rates, a = r[to]?.[from], b = r[from]?.[to]; return a > 0 ? a : b > 0 ? 1 / b : 0; };
export const inMine = e => e.amt * rate(e.cur || myCur());
// adds up entries: what can be turned into my currency, and the rest left in its own
export function total(list) { const o = { mine: 0, rest: {}, mixed: false }; for (const e of list) { const c = e.cur || myCur(), r = rate(c); if (c !== myCur() && r) o.mixed = true; if (r) o.mine += e.amt * r; else o.rest[c] = (o.rest[c] || 0) + e.amt; } o.mine = +o.mine.toFixed(2); return o; }
export const restSay = r => Object.entries(r).map(([c, n]) => moneyOf({ amt: +n.toFixed(2), cur: c })).join(' + ');
export function describe(a) {
  const w = [a.rep ? repSay(a.rep) : a.date ? say(a.date) : '', tm(a.time)].filter(Boolean).join(' ');
  return {
    add_event: () => `${a.title} · ${w || T('today')}`, complete: () => T('Tick off {t}', { t: a.title }), move: () => T('Move {t} to {w}', { t: a.title, w }), delete: () => T('Remove {t}', { t: a.title }), water: () => T('Water') + ` ${a.amount > 0 ? '+' : ''}${a.amount}`,
    sleep: () => T('Sleep') + ` ${num(a.amount)} ` + T('h'), mood: () => T('Mood') + ': ' + moodSay(moodOf(a.title)), habit_done: () => a.title + ' · ' + T('done'), add_habit: () => T('New habit') + `: ${a.title}` + (a.amount ? `, ${plural(a.amount, 'day')}` : ''), note: () => `${T(a.list || 'Ideas')}: ${a.title}`,
    expense: () => T('Spent') + ` ${moneyOf({ amt: a.amount, cur: a.cur })}` + (a.title ? ' · ' + a.title : ''), income: () => T('Received') + ` ${moneyOf({ amt: a.amount, cur: a.cur })}` + (a.title ? ' · ' + a.title : ''), add_goal: () => T('New goal') + ': ' + a.title, goal_progress: () => `${a.title}: +${a.amount}`,
    read: () => T('Reading') + ' ' + (/page/i.test(a.unit || '') ? plural(a.amount, 'page') : plural(a.amount, 'minute')), steps: () => plural(a.amount, 'step'), workout: () => cap(a.title || T('Workout')) + (a.amount ? ` · ${plural(a.amount, 'minute')}` : ''), easy_day: () => T('Make today lighter'), late: () => T('Shift today by {n} min', { n: a.amount })
  }[a.type]();
}
export const guessCat = t => /gym|run\b|running|yoga|pilates|workout|swim|walk|cricket|football|badminton|trained|legs day|спорт|зал|трениров|йога|пилатес|бег|прогул|плав|kasrat|sair|जिम|योग/i.test(t) ? 'sport' : /exam|study|revis|mcq|lecture|course|class test|homework|экзамен|учеб|учить|урок|лекц|курс|padhai|padhna|पढ़/i.test(t) ? 'study' : /\b(mom|dad|mummy|papa|brother|sister|family|birthday|wedding|bhai|behen|didi)\b|мам|пап|брат|сестр|семь|рожден|свадьб|मम्मी|पापा/i.test(t) ? 'family' : /meeting|call with|client|student|lesson|shift|clinic|patient|interview|office|report|встреч|работ|клиент|созвон|смен|отч[её]т/i.test(t) ? 'work' : 'personal';
const listName = n => { n = (n || 'Ideas').trim(); const l = S.lists.find(x => x.toLowerCase() === n.toLowerCase() || x.toLowerCase() === T(cap(n)).toLowerCase() || T(x).toLowerCase() === n.toLowerCase()); if (l) return l; const x = cap(n); S.lists.push(x); return x; };
const arrow = (a, b) => `${a} → ${b}`;
export const at = (d, t) => say(d) + (t ? (lang() === 'ru' ? ' в ' : ' at ') + tm(t) : '');
// does one action; returns a receipt line, or null when nothing matched
export function apply(a) {
  const t = today(), d = a.date || t;
  switch (a.type) {
    case 'add_event': {
      if (a.time && !a.rep && !a.date) { const w = words(a.title).join(' '), it = agenda(t).find(i => !isDone(i, t) && words(i.title).join(' ') === w && i.time !== a.time); if (it) { const x = once(it, t, t, a.time); return arrow(x.title, T('moved to {w}', { w: at(t, a.time) })); } }
      const it = { id: uid(), title: cap(a.title), date: d, time: a.time || '', dur: a.dur || 0, cat: a.cat || guessCat(a.title), repeat: a.rep || null, done: {} }; if (a.remind >= 0) it.remind = a.remind;
      if (a.rep && a.rep.f === 'w' && a.rep.days && a.rep.days.length) { let k = 0; while (k++ < 7 && !a.rep.days.includes(dow(it.date))) it.date = add(it.date, 1); }
      S.items.push(it); return arrow(it.title, it.repeat ? repSay(it.repeat) + (it.time ? ' ' + tm(it.time) : '') + ', ' + T('from {w}', { w: say(it.date) }) : at(it.date, it.time));
    }
    case 'complete': case 'habit_done': {
      const h = closest(S.habits, a.title, h => h.name), it = a.type === 'complete' ? findItem(a.title, a.date) : null;
      if (h && !it) { tapHabit(h, d, true); return arrow(h.name, T('done') + (d === t ? '' : ' ' + say(d))); }
      if (it) { tick(it, it.repeat ? d : it.date, true); return arrow(it.title, T('done')); }
      const n = { id: uid(), title: cap(a.title), date: d, time: '', dur: 0, cat: guessCat(a.title), repeat: null, done: {} }; S.items.push(n); tick(n, d, true); return arrow(n.title, T('added as done'));
    }
    case 'move': {
      const it = findItem(a.title); if (!it) return null; let from = t;
      if (it.repeat && !occurs(it, t)) { if (a.time && !a.date) { it.time = a.time; return arrow(it.title, T('now at {t}', { t: tm(a.time) })); } from = null; for (let k = 0; k < 366 && !from; k++) if (occurs(it, add(t, k))) from = add(t, k); if (!from) return null; }
      const x = once(it, from, a.date || (it.repeat ? from : it.date), a.time || it.time); return arrow(x.title, at(x.date, x.time) + (it.repeat ? ' ' + T('(this time only)') : ''));
    }
    case 'delete': { const it = findItem(a.title, a.date); if (!it) return null; S.items = S.items.filter(i => i !== it); return arrow(it.title, T('removed')); }
    case 'water': S.water[d] = Math.max(0, (S.water[d] || 0) + a.amount); return arrow(T('Water'), T('{a} of {b} glasses', { a: S.water[d], b: S.settings.water }) + (d === t ? '' : ', ' + say(d)));
    case 'sleep': S.sleep[d] = a.amount; return arrow(T('Sleep'), num(a.amount) + ' ' + T('h') + (d === t ? '' : ', ' + say(d)));
    case 'mood': S.mood[d] = moodOf(a.title); return arrow(T('Mood'), moodSay(S.mood[d]));
    case 'add_habit': { const n = a.amount ? clamp(Math.round(a.amount), 5, 31) : 0; S.habits.push({ id: uid(), name: cap(a.title), kind: /^(no|stop|quit|less|без|не|бросить)(\s|$)/i.test(a.title) ? 'quit' : 'build', log: {}, start: t, len: n }); return arrow(cap(a.title), T('Habits') + (n ? ', ' + T('{d} challenge', { d: plural(n, 'day') }) : '')); }
    case 'note': { const l = listName(a.list); S.notes.push({ id: uid(), list: l, text: cap(a.title), done: false }); return arrow(cap(a.title), T(l)); }
    case 'expense': case 'income': { const i = a.type === 'income'; S.money.push({ id: uid(), date: d, amt: a.amount, cur: a.cur || myCur(), kind: i ? 'in' : 'out', what: cap(a.title || T(i ? 'Income' : 'Other')) }); return arrow(moneyOf({ amt: a.amount, cur: a.cur }) + (a.title ? ' ' + a.title : ''), T('Money') + ', ' + T(i ? 'in' : 'out') + (d === t ? '' : ', ' + say(d))); }
    case 'add_goal': S.goals.push({ id: uid(), title: cap(a.title), target: a.amount || 0, unit: a.unit || '', by: a.date || '', now: 0, steps: [] }); return arrow(cap(a.title), T('Goals'));
    case 'goal_progress': { const g = closest(S.goals, a.title, g => g.title); if (!g) return null; g.now = Math.max(0, +(g.now + a.amount).toFixed(2)); goalWon(g); return arrow(g.title, `${num(g.now)}${g.target ? ' / ' + num(g.target) : ''} ${g.unit}`); }
    case 'read': { const p = /page|стр/i.test(a.unit || ''), k = p ? 'pages' : 'read'; S[k][d] = (S[k][d] || 0) + Math.round(a.amount); return arrow(T('Reading'), plural(S[k][d], p ? 'page' : 'minute') + ' ' + say(d)); }
    case 'steps': S.steps[d] = Math.max(S.steps[d] || 0, Math.round(a.amount)); return arrow(T('Steps'), num(S.steps[d]) + ' ' + say(d));
    case 'workout': { const m = Math.round(a.amount || a.dur || 30), n = cap(a.title || T('Workout')); S.workouts.log.push({ id: uid(), date: d, min: m, name: n }); const it = a.title && closest(agenda(d).filter(i => !isDone(i, d) && i.cat === 'sport'), a.title, i => i.title); if (it) tick(it, d, true); return arrow(n, T('Body') + ', ' + plural(m, 'minute')); }
    case 'easy_day': { const n = easyDay(); return n ? T('{x} moved to tomorrow. Three small things left.', { x: plural(n, 'thing') }) : T('Today is already light. Nothing to move.'); }
    case 'late': { const n = shiftDay(a.amount); return n ? T('The rest of today → {n} min later', { n: a.amount }) : T('Nothing left with a time today, so nothing to shift.'); }
  }
}
export function goalWon(g) { const f = g.target ? g.now >= g.target : g.steps.length > 0 && g.steps.every(s => s.done); if (f && !g.won) { g.won = today(); return true; } if (!f) delete g.won; return false; }
export const weekNeed = g => { if (!g.target || !g.by || g.now >= g.target) return 0; return Math.ceil((g.target - g.now) / Math.max(1, diff(today(), g.by) / 7) * 10) / 10; };

// ---------- cycle: an estimate from what was logged, nothing more ----------
export function cycleInfo() {
  const c = S.cycle; if (!c.on || !c.starts.length) return null;
  const s = [...c.starts].sort(), gaps = s.slice(1).map((x, i) => diff(s[i], x)).filter(g => g >= 18 && g <= 45).slice(-6);
  return { last: s[s.length - 1], starts: s, len: gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : c.len, period: c.period };
}
export function cycleOn(d, c = cycleInfo()) { // 'logged', 'maybe' or ''
  if (!c) return ''; if (c.starts.some(s => d >= s && diff(s, d) < c.period)) return 'logged';
  const g = diff(c.last, d); return g >= c.len && g < c.len * 7 && g % c.len < c.period ? 'maybe' : '';
}

// ---------- sunset, worked out on the laptop ----------
export const CITIES = PLACES;
export function sun(d = new Date(), city = S.settings.city) {
  const [la, lo] = CITIES[city] || guessPlace();
  const r = Math.PI / 180, n = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), B = r * 360 / 365 * (n - 81), eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B), dec = r * 23.45 * Math.sin(B);
  const x = (Math.sin(-.833 * r) - Math.sin(la * r) * Math.sin(dec)) / (Math.cos(la * r) * Math.cos(dec)); if (x > 1) return { rise: 720, set: 720 }; if (x < -1) return { rise: 0, set: 1440 };
  const noon = 720 - 4 * lo - eq - d.getTimezoneOffset(), h = Math.acos(x) / r * 4; return { rise: Math.round(noon - h), set: Math.round(noon + h) };
}
// older saved looks (green, peach, silver) open as Desert glass
export const lookOf = s => s.theme === 'blue' ? 'blue' : 'desert';
export const isEvening = () => { const m = S.settings.mood; if (m !== 'auto') return m === 'evening'; const s = sun(), n = mins(nowT()); return n >= s.set || n < s.rise; };

// ---------- calendar files ----------
const WD = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
export function readICS(txt) {
  const L = txt.replace(/\r?\n[ \t]/g, '').split(/\r?\n/), out = []; let e = null, alarm = false; const un = s => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
  const dt = (v, tz) => { const m = v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d{0,2}(Z)?)?/); if (!m) return null; if (!m[4]) return { d: `${m[1]}-${m[2]}-${m[3]}`, t: '' }; const x = m[6] ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])) : tz ? fromZone(+m[1], +m[2], +m[3], +m[4], +m[5], tz) : new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]); return { d: iso(x), t: P2(x.getHours()) + ':' + P2(x.getMinutes()), ms: +x }; };
  for (const l of L) {
    if (l === 'BEGIN:VEVENT') { e = { skip: [] }; continue; } if (!e) continue; if (l === 'BEGIN:VALARM') alarm = true; if (l === 'END:VALARM') { alarm = false; continue; } if (alarm) continue;
    if (l === 'END:VEVENT') { if (e.s && isDate(e.s.d)) { const it = { id: uid(), title: (e.title || T('Untitled')).slice(0, 200), date: e.s.d, time: e.s.t, dur: e.dur || (e.e && e.e.ms && e.s.ms ? clamp(Math.round((e.e.ms - e.s.ms) / 6e4), 0, 1440) : 0), cat: CATS[e.cat] ? e.cat : guessCat(e.title || ''), repeat: e.r || null, skip: e.skip, done: {}, src: e.uid || '' }; if (e.star) it.star = true; out.push(it); } e = null; continue; }
    const i = l.indexOf(':'); if (i < 0) continue; const k = l.slice(0, i).split(';')[0].toUpperCase(), v = l.slice(i + 1), tz = l.slice(0, i).match(/;TZID="?([^;":]+)/i)?.[1];
    if (k === 'SUMMARY') e.title = un(v); else if (k === 'UID') e.uid = v; else if (k === 'CATEGORIES') e.cat = v.toLowerCase(); else if (k === 'PRIORITY') e.star = v === '1'; else if (k === 'DTSTART') e.s = dt(v, tz); else if (k === 'DTEND') e.e = dt(v, tz);
    else if (k === 'DURATION') { const m = v.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/); if (m) e.dur = clamp((+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0), 0, 1440); }
    else if (k === 'EXDATE') v.split(',').forEach(x => { const q = dt(x, tz); q && e.skip.push(q.d); });
    else if (k === 'RRULE') {
      const r = Object.fromEntries(v.split(';').map(x => x.split('='))), f = { DAILY: 'd', WEEKLY: 'w', MONTHLY: 'm', YEARLY: 'y' }[r.FREQ]; if (!f) continue; e.r = { f, n: +r.INTERVAL || 1 };
      if (f === 'w' && r.BYDAY) e.r.days = r.BYDAY.split(',').map(x => WD.indexOf(x.slice(-2))).filter(x => x >= 0); if (r.UNTIL) e.r.until = dt(r.UNTIL)?.d;
      if (+r.COUNT && e.s) { const n = +r.COUNT; if (f === 'w') e.r.until = add(e.s.d, 7 * e.r.n * Math.ceil(n / (e.r.days?.length || 1)) - 1); else { const q = D(e.s.d), k2 = (n - 1) * e.r.n; f === 'd' ? q.setDate(q.getDate() + k2) : f === 'm' ? q.setMonth(q.getMonth() + k2) : q.setFullYear(q.getFullYear() + k2); e.r.until = iso(q); } }
    }
  }
  return out;
}
export function writeICS() {
  const q = s => s.replace(/([\\,;])/g, '\\$1').replace(/\n/g, '\\n'), c = d => d.replace(/-/g, ''), o = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dinchariya//EN'], stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const fold = l => { let r = ''; while (new TextEncoder().encode(l).length > 73) { let n = Math.min(l.length, 73); while (new TextEncoder().encode(l.slice(0, n)).length > 73) n--; if (/[\uD800-\uDBFF]/.test(l[n - 1])) n--; r += l.slice(0, n) + '\r\n '; l = l.slice(n); } return r + l; };
  for (const i of S.items) {
    const tm = i.time ? 'T' + i.time.replace(':', '') + '00' : ''; o.push('BEGIN:VEVENT', 'UID:' + (i.src || i.id + '@dinchariya'), 'DTSTAMP:' + stamp, tm ? `DTSTART:${c(i.date)}${tm}` : `DTSTART;VALUE=DATE:${c(i.date)}`);
    if (tm) o.push(`DURATION:PT${i.dur || 30}M`);
    if (i.repeat) { const r = i.repeat; o.push('RRULE:FREQ=' + { d: 'DAILY', w: 'WEEKLY', m: 'MONTHLY', y: 'YEARLY' }[r.f] + (r.n > 1 ? ';INTERVAL=' + r.n : '') + (r.f === 'w' && r.days?.length ? ';BYDAY=' + r.days.map(x => WD[x]).join(',') : '') + (r.until ? ';UNTIL=' + c(r.until) + (tm ? 'T235959' : '') : '')); for (const s of i.skip || []) o.push(tm ? `EXDATE:${c(s)}${tm}` : `EXDATE;VALUE=DATE:${c(s)}`); }
    if (i.star) o.push('PRIORITY:1'); o.push('CATEGORIES:' + i.cat.toUpperCase(), 'SUMMARY:' + q(i.title), 'END:VEVENT');
  }
  return o.concat('END:VCALENDAR').map(fold).join('\r\n') + '\r\n';
}

// ---------- medals: 20 ladders of 12 steps, in five levels ----------
const STEPS = [1, 3, 7, 14, 21, 30, 50, 75, 100, 150, 250, 365], sum = o => Object.values(o).reduce((a, b) => a + b, 0);
export const TRACKS = [
  ['Showing up', 'days you opened the planner', 1, () => days(S.days)], ['Done', 'things ticked off', 3, () => S.done], ['Planned', 'things put in the plan', 3, () => S.items.length],
  ['Water days', 'days you met your water goal', 1, () => Object.values(S.water).filter(n => n >= S.settings.water).length], ['Glasses', 'glasses of water', 10, () => sum(S.water)],
  ['Good nights', 'nights that met your sleep goal', 1, () => Object.values(S.sleep).filter(n => n >= S.settings.sleep).length], ['Sleep diary', 'nights logged', 1, () => days(S.sleep)], ['Inner weather', 'moods logged', 1, () => days(S.mood)],
  ['Workouts', 'workouts finished', 1, () => S.workouts.log.length], ['Minutes moved', 'minutes of exercise', 20, () => S.workouts.log.reduce((a, b) => a + b.min, 0)], ['Reading days', 'days you read', 1, () => new Set([...Object.keys(S.read), ...Object.keys(S.pages)]).size], ['Quiet minutes', 'minutes read', 20, () => sum(S.read)],
  ['Money diary', 'days with money logged', 1, () => new Set(S.money.map(e => e.date)).size], ['Entries', 'money entries', 2, () => S.money.length], ['Habit days', 'habit days in total', 3, () => S.habits.reduce((a, h) => a + days(h.log), 0)], ['Long habit', 'days on one habit', 1, () => Math.max(0, ...S.habits.map(h => days(h.log)))],
  ['Challenges', 'challenges finished', .2, () => S.challengesWon], ['Goal steps', 'goal steps done', 1, () => S.goals.reduce((a, g) => a + g.steps.filter(s => s.done).length, 0)], ['Goals reached', 'goals finished', .2, () => S.goals.filter(g => g.won).length], ['Lists cleared', 'list items ticked', 2, () => S.cleared]];
export const need = (t, l) => Math.max(l + 1, Math.round(STEPS[l] * t[2]));
export const TIERS = ['Seed', 'Leaf', 'Bloom', 'Dawn', 'Zenith'], tier = l => l < 4 ? 0 : l < 7 ? 1 : l < 9 ? 2 : l < 11 ? 3 : 4;
export function award() { const n = []; TRACKS.forEach((t, i) => { const v = t[3](); for (let l = 0; l < 12; l++) if (v >= need(t, l) && !S.medals[i + '.' + l]) { S.medals[i + '.' + l] = today(); n.push([i, l]); } }); return n; }

// ---------- workouts ----------
const pose = s => s.split(' ').map(p => p.split(',').map(Number));
export const MOVES = {
  squat: ['Squat', '100,30 100,48 100,90 103,115 100,140 97,115 96,140 104,66 106,84 98,66 102,84', '108,58 100,74 78,108 112,112 100,140 108,112 96,140 118,80 138,78 116,82 136,82', 'Sit back, chest up.'],
  push: ['Push-up', '152,70 138,78 88,98 62,112 36,136 62,113 38,137 139,106 140,138 137,106 138,138', '154,108 140,114 90,121 62,128 36,136 62,129 38,137 118,116 140,138 116,118 138,138', 'Knees down is fine.'],
  lunge: ['Lunge', '100,30 100,48 100,90 103,115 100,140 97,115 96,140 90,64 97,80 110,64 103,80', '100,50 100,68 98,106 128,110 126,140 84,134 56,138 90,84 97,98 110,84 101,98', 'Swap legs each time.'],
  bridge: ['Glute bridge', '38,130 52,134 96,134 122,106 128,139 119,107 125,139 70,138 88,139 70,138 88,139', '38,130 52,134 98,106 126,100 128,139 123,101 125,139 70,138 88,139 70,138 88,139', 'Squeeze at the top.'],
  plank: ['Plank', '154,92 138,98 90,108 62,121 36,137 62,122 38,138 138,137 156,138 136,137 154,138', '154,94 138,100 90,111 62,123 36,137 62,124 38,138 138,137 156,138 136,137 154,138', 'Long line, slow breath.'],
  bug: ['Dead bug', '40,128 54,132 98,134 98,104 126,104 102,106 130,106 54,112 54,92 58,112 58,92', '40,128 54,132 98,134 126,124 158,130 102,106 130,106 54,112 54,92 42,116 26,106', 'Lower back stays down.'],
  dog: ['Bird dog', '144,84 128,92 78,92 78,138 52,138 82,138 56,138 128,116 128,138 132,116 132,138', '144,86 128,92 78,92 48,90 20,88 82,138 56,138 128,116 128,138 152,86 176,82', 'Reach long, not high.'],
  calf: ['Calf raise', '100,32 100,50 100,92 101,116 100,140 98,116 97,140 104,68 105,86 97,68 98,86', '100,18 100,36 100,78 101,102 100,128 98,102 97,128 104,54 105,72 97,54 98,72', 'Slow on the way down.'],
  superman: ['Back lift', '152,130 136,134 88,136 60,137 34,138 60,138 34,139 158,136 178,138 158,137 178,139', '148,112 136,122 88,136 60,128 34,118 60,130 34,122 158,114 178,106 158,116 178,109', 'Look at the floor.'],
  jack: ['Jumping jack', '100,30 100,48 100,90 96,115 94,140 104,115 106,140 90,68 88,88 110,68 112,88', '100,26 100,44 100,86 84,112 70,138 116,112 130,138 80,28 92,10 120,28 108,10', 'Step side to side to go gentle.'],
  roll: ['Roll-up', '38,130 52,134 100,136 132,136 164,137 132,137 164,138 44,118 34,104 46,118 36,105', '132,92 118,102 100,136 132,136 164,137 132,137 164,138 138,112 158,118 138,113 158,119', 'Peel up one bone at a time.'],
  legs: ['Leg lift', '38,130 52,134 100,136 132,136 164,137 132,137 164,138 70,138 88,139 70,138 88,139', '38,130 52,134 100,136 112,106 122,76 114,107 125,78 70,138 88,139 70,138 88,139', 'Only as low as feels easy.']
};
for (const k in MOVES) { MOVES[k][1] = pose(MOVES[k][1]); MOVES[k][2] = pose(MOVES[k][2]); }
export const PLANS = { strong: ['Stronger', ['squat', 'push', 'bridge', 'lunge', 'plank', 'superman', 'calf']], core: ['Stronger core', ['plank', 'bug', 'legs', 'dog', 'bridge', 'roll', 'superman']], fit: ['Fitter', ['jack', 'squat', 'push', 'lunge', 'bug', 'jack', 'plank']], morning: ['Morning energy', ['jack', 'squat', 'dog', 'lunge', 'calf']], bend: ['Pilates and mobility', ['roll', 'bridge', 'bug', 'dog', 'legs', 'superman', 'plank']] };
export const planWeek = () => { const p = S.workouts.plan; return p ? Math.floor(diff(p.start, today()) / 7) + 1 : 0; };
export const session = () => { const p = S.workouts.plan, w = clamp(planWeek(), 1, 4), lv = { easy: 0, mid: 1, hard: 2 }[p.level]; return { moves: PLANS[p.goal][1], work: 20 + lv * 5 + (w - 1) * 5, rest: 20 - lv * 2 - (w - 1) * 2, rounds: lv + (w > 2 ? 2 : 1) }; };
export const secs = s => s.rounds * s.moves.length * (s.work + s.rest);
