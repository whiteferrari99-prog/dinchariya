// Keeps every device in step. Each device has its own full copy, so it works without the laptop,
// and changes made on several devices are merged, not overwritten.
import { S, setS, setShared, blank, upgrade, clone, merge3, same } from './core.js';
const H = { 'X-Dinchariya': '1' };
export const net = { state: 'start', local: true, planner: '', name: '', lang: 'en', version: '', alone: !!document.querySelector('meta[name=dinchariya-alone]'), home: '' };   // state: ok, offline, pair
// A phone-only copy can also know one laptop at home. home: where it is and the key it gave. net.home: near, away, old, lost
let home = null, all = '', turn = 0, base = null, tag = '', busy = null, again = false, timer = 0, onChange = () => { }, onState = () => { };
const key = () => 'dinchariya-' + net.planner;
let hp = '';
const keep = () => { try { localStorage.setItem(key(), JSON.stringify({ S, base: base && same(base, S) ? 0 : base, tag, planner: net.planner, hp: home?.planner || hp })); localStorage.setItem('dinchariya-last', JSON.stringify({ planner: net.planner, name: net.name, lang: net.lang, local: net.local })); } catch { } };
const recall = () => { try { const o = JSON.parse(localStorage.getItem(key()) || 'null'); return o && o.S && o.S.settings ? o : null; } catch { return null; } };
const state = s => {
  if (net.alone) { const h = s === 'pair' ? 'lost' : !home ? '' : s === 'ok' ? 'near' : 'away'; if (net.home !== h) { net.home = h; onState(s); } return; }
  if (net.state !== s) { net.state = s; onState(s); }
};
export async function call(p, o = {}, ms = 9000) {
  if (net.alone && !home) throw Error('alone');      // a copy that lives only on this phone never sends anything anywhere
  const at = home ? home.url : '', me = home?.key ? { 'X-Key': home.key } : {};
  const c = new AbortController(), k = setTimeout(() => c.abort(Error('slow')), ms);
  try { const r = await fetch(at + '/api/' + p, { cache: 'no-store', ...(home ? { credentials: 'omit' } : {}), ...o, headers: { ...H, ...me, ...o.headers }, signal: c.signal }); if (r.status === 401) { if (net.alone) forget(); state('pair'); throw Error('pair'); } return r; } finally { clearTimeout(k); }
}
export const post = async (p, body) => { const r = await call(p, { method: 'POST', body: JSON.stringify(body || {}) }, 70000), j = await r.json().catch(() => ({})); return { ...j, status: r.status }; };
export const get = async p => (await call(p)).json();

export async function start(change, st) {
  onChange = change; onState = st; let hello = null;
  if (net.alone) {
    Object.assign(net, { state: 'ok', local: false, planner: 'alone', lang: document.documentElement.lang || 'en' });
    const mine = recall(); setS(mine ? upgrade(mine.S) : blank()); if (!S.settings.ready) S.settings.lang = net.lang;
    if (mine) { base = mine.base === 0 ? clone(S) : mine.base && upgrade(mine.base); tag = mine.tag || ''; hp = mine.hp || ''; }
    try { home = JSON.parse(localStorage.getItem(HK) || 'null'); } catch { } if (home) { net.home = 'away'; recallShared(); loop(); }
    navigator.storage?.persist?.().catch(() => { }); return true;
  }
  try { hello = await get('hello'); } catch { }
  if (hello) { Object.assign(net, hello); if (!hello.paired) { net.state = 'pair'; return false; } }
  else { try { Object.assign(net, JSON.parse(localStorage.getItem('dinchariya-last') || '{}')); } catch { } if (!net.planner) { net.state = 'offline'; return false; } }
  const mine = recall(); if (mine) { setS(upgrade(mine.S)); base = mine.base === 0 ? clone(S) : mine.base && upgrade(mine.base); tag = mine.tag; } else setS(blank());
  if (!S.settings.ready) { S.settings.lang = net.lang || 'en'; if (net.name) S.settings.name = net.name; }
  recallShared(); try { await pull(!mine); state('ok'); } catch (e) { if (net.state === 'pair') return false; state('offline'); }
  loop(); return true;
}
const HK = 'dinchariya-home', SK = () => 'dinchariya-shared-' + net.planner;
// First meeting of a phone and the laptop: counts both sides already have must not be added together.
const both = (a, b) => { const o = {}; for (const k of ['water', 'read', 'pages', 'steps']) { o[k] = {}; for (const d in a[k]) if (d in b[k]) o[k][d] = Math.min(a[k][d], b[k][d]); } for (const k of ['done', 'cleared', 'challengesWon', 'breath']) o[k] = Math.min(a[k] || 0, b[k] || 0); o.goals = a.goals.filter(g => b.goals.some(x => x.id === g.id)).map(g => ({ id: g.id, now: Math.min(g.now || 0, b.goals.find(x => x.id === g.id).now || 0) })); return o; };
const forget = () => { home = null; turn++; all = ''; try { localStorage.removeItem(HK); localStorage.removeItem(SK()); } catch { } setShared([]); };
export const unlink = () => { forget(); net.home = ''; };
// code: the four letters from the laptop's own name and six digits, as Settings on the laptop shows them
export async function link(code, name) {
  const c = code.toLowerCase().replace(/[^0-9a-z]/g, ''); if (!/^[0-9a-f]{4}\d{6}$/.test(c)) return 'code';
  const old = home; home = { url: `https://dinchariya-${c.slice(0, 4)}.local:4849`, key: '', planner: '' }; let r, j;
  try { r = await call('pair', { method: 'POST', body: JSON.stringify({ code: c.slice(4), name }), headers: { 'Content-Type': 'application/json' } }, 12000); j = await r.json(); } catch { home = old; return 'net'; }
  if (!j.key) { home = old; return j.error === 'wait' ? 'wait' : 'code'; }
  try { localStorage.setItem('dinchariya-before-link', JSON.stringify(S)); } catch { }
  if (hp !== j.planner) { base = null; tag = ''; } home.key = j.key; home.planner = hp = j.planner; localStorage.setItem(HK, JSON.stringify(home)); keep(); turn++; net.home = 'away'; loop(); return '';
}
const recallShared = () => { try { setShared(JSON.parse(localStorage.getItem(SK()) || '[]')); } catch { } };
export async function loadShared() { const j = await get('shared'); if (!Array.isArray(j.people)) return; all = j.all; setShared(j.people); try { localStorage.setItem(SK(), JSON.stringify(j.people)); } catch { } onChange(); }
async function pull(first) {
  const r = await call('data'); if (!r.ok) throw Error('http'); const t = await r.text(), now = r.headers.get('X-Tag'); if (!t) { tag = now; if (S.settings.ready) { base = null; soon(50); } return; }
  let theirs; try { theirs = upgrade(JSON.parse(t)); } catch { throw Error('unreadable'); }
  const before = S; setS(first ? theirs : upgrade(merge3(base || (net.alone ? both(S, theirs) : {}), S, theirs))); base = clone(theirs); tag = now; keep(); if (!same(S, theirs)) soon(50); if (!same(before, S)) onChange();
}
export function save() { keep(); if (!net.alone || home) soon(300); }
function soon(ms) { clearTimeout(timer); timer = setTimeout(flush, ms); }
export async function flush() {
  if (net.alone && !home) return keep(); if (busy) { again = true; return busy; } if (!S.settings.ready || (base && same(S, base))) return;
  busy = (async () => {
    for (let i = 0; i < 6; i++) {
      const body = JSON.stringify(S), r = await call('data', { method: 'PUT', body, headers: { 'X-Tag': tag, 'Content-Type': 'application/json' } }, 20000);
      if (r.status === 200) { tag = (await r.json()).tag; base = JSON.parse(body); state('ok'); keep(); return; }
      if (r.status === 409 && net.alone) { keep(); net.home = 'old'; turn++; onState('old'); return; }      // this copy is older than the laptop's app: wait for its update
      if (r.status === 409) { keep(); location.reload(); return; }        // a newer app is on the laptop: fetch it, entries stay
      if (r.status !== 412) throw Error('http ' + r.status); await pull(false);
    }
  })();
  try { await busy; } catch { if (net.state !== 'pair') { state('offline'); if (!net.alone) soon(6000); else if (home && !document.hidden) soon(20000); } } finally { busy = null; if (again) { again = false; soon(50); } }
}
let nudge = false, misses = 0; const poke = () => { if (home) soon(50); if (wake) wake(); else nudge = true; };
const rest = ms => new Promise(r => { if (nudge) { nudge = false; return r(); } const k = setTimeout(done, ms); function done() { clearTimeout(k); wake = null; r(); } wake = done; }); let wake = null;
if (net.alone) { document.addEventListener('visibilitychange', () => { if (!document.hidden) poke(); }); addEventListener('online', poke); }
async function loop() {
  const my = turn;
  for (; ;) {
    if (net.state === 'pair' || my !== turn) return;
    try {
      const t0 = Date.now(), r = await call('wait?tag=' + encodeURIComponent(net.home === 'away' ? '' : tag) + '&all=' + (all || 'none'), {}, 40000), j = await r.json(); if (my !== turn) return; if (!r.ok) throw Error('http'); state('ok'); misses = 0; nudge = false;
      if (!net.alone && net.version && j.version && j.version !== net.version) { await flush(); keep(); if (!document.querySelector('dialog[open]') && !document.activeElement?.value) location.reload(); }
      if (j.tag !== tag && !busy) await pull(false); else if (net.alone && S.settings.ready && !(base && same(S, base))) await flush(); if (j.all && j.all !== all) await loadShared(); if (Date.now() - t0 < 500) await new Promise(r => setTimeout(r, 400));
    } catch { if (net.state === 'pair' || my !== turn) return; state('offline'); if (net.alone) await rest(document.hidden ? 300000 : misses++ < 3 ? 4000 : 45000); else await new Promise(r => setTimeout(r, document.hidden ? 15000 : 4000)); }
  }
}
addEventListener('pagehide', () => { if (!net.alone && S.settings.ready && base && !same(S, base)) { keep(); const b = JSON.stringify(S); if (b.length < 60000) fetch('/api/data', { method: 'PUT', body: b, keepalive: true, headers: { ...H, 'X-Tag': tag } }).catch(() => { }); } });
