// Keeps every device in step. Each device has its own full copy, so it works without the laptop,
// and changes made on several devices are merged, not overwritten.
import { S, setS, blank, upgrade, clone, merge3, same } from './core.js';
const H = { 'X-Dinchariya': '1' };
export const net = { state: 'start', local: true, planner: '', name: '', lang: 'en', version: '', alone: !!document.querySelector('meta[name=dinchariya-alone]') };   // state: ok, offline, pair
let base = null, tag = '', busy = null, again = false, timer = 0, onChange = () => { }, onState = () => { };
const key = () => 'dinchariya-' + net.planner;
const keep = () => { try { localStorage.setItem(key(), JSON.stringify({ S, base: base && same(base, S) ? 0 : base, tag, planner: net.planner })); localStorage.setItem('dinchariya-last', JSON.stringify({ planner: net.planner, name: net.name, lang: net.lang, local: net.local })); } catch { } };
const recall = () => { try { const o = JSON.parse(localStorage.getItem(key()) || 'null'); return o && o.S && o.S.settings ? o : null; } catch { return null; } };
const state = s => { if (net.state !== s) { net.state = s; onState(s); } };
export async function call(p, o = {}, ms = 9000) {
  if (net.alone) throw Error('alone');               // a copy that lives only on this phone never sends anything anywhere
  const c = new AbortController(), k = setTimeout(() => c.abort(Error('slow')), ms);
  try { const r = await fetch('/api/' + p, { cache: 'no-store', ...o, headers: { ...H, ...o.headers }, signal: c.signal }); if (r.status === 401) { state('pair'); throw Error('pair'); } return r; } finally { clearTimeout(k); }
}
export const post = async (p, body) => { const r = await call(p, { method: 'POST', body: JSON.stringify(body || {}) }, 70000), j = await r.json().catch(() => ({})); return { ...j, status: r.status }; };
export const get = async p => (await call(p)).json();

export async function start(change, st) {
  onChange = change; onState = st; let hello = null;
  if (net.alone) {
    Object.assign(net, { state: 'ok', local: false, planner: 'alone', lang: document.documentElement.lang || 'en' });
    const mine = recall(); setS(mine ? upgrade(mine.S) : blank()); if (!S.settings.ready) S.settings.lang = net.lang;
    navigator.storage?.persist?.().catch(() => { }); return true;
  }
  try { hello = await get('hello'); } catch { }
  if (hello) { Object.assign(net, hello); if (!hello.paired) { net.state = 'pair'; return false; } }
  else { try { Object.assign(net, JSON.parse(localStorage.getItem('dinchariya-last') || '{}')); } catch { } if (!net.planner) { net.state = 'offline'; return false; } }
  const mine = recall(); if (mine) { setS(upgrade(mine.S)); base = mine.base === 0 ? clone(S) : mine.base && upgrade(mine.base); tag = mine.tag; } else setS(blank());
  if (!S.settings.ready) { S.settings.lang = net.lang || 'en'; if (net.name) S.settings.name = net.name; }
  try { await pull(!mine); state('ok'); } catch (e) { if (net.state === 'pair') return false; state('offline'); }
  loop(); return true;
}
async function pull(first) {
  const r = await call('data'); if (!r.ok) throw Error('http'); const t = await r.text(), now = r.headers.get('X-Tag'); if (!t) { tag = now; if (S.settings.ready) { base = null; soon(50); } return; }
  let theirs; try { theirs = upgrade(JSON.parse(t)); } catch { throw Error('unreadable'); }
  const before = S; setS(first ? theirs : upgrade(merge3(base || {}, S, theirs))); base = clone(theirs); tag = now; keep(); if (!same(S, theirs)) soon(50); if (!same(before, S)) onChange();
}
export function save() { keep(); if (!net.alone) soon(300); }
function soon(ms) { clearTimeout(timer); timer = setTimeout(flush, ms); }
export async function flush() {
  if (net.alone) return keep(); if (busy) { again = true; return busy; } if (!S.settings.ready || (base && same(S, base))) return;
  busy = (async () => {
    for (let i = 0; i < 6; i++) {
      const body = JSON.stringify(S), r = await call('data', { method: 'PUT', body, headers: { 'X-Tag': tag, 'Content-Type': 'application/json' } }, 20000);
      if (r.status === 200) { tag = (await r.json()).tag; base = JSON.parse(body); state('ok'); keep(); return; }
      if (r.status === 409) { keep(); location.reload(); return; }        // a newer app is on the laptop: fetch it, entries stay
      if (r.status !== 412) throw Error('http ' + r.status); await pull(false);
    }
  })();
  try { await busy; } catch { if (net.state !== 'pair') { state('offline'); soon(6000); } } finally { busy = null; if (again) { again = false; soon(50); } }
}
async function loop() {
  for (; ;) {
    if (net.state === 'pair') return;
    try {
      const t0 = Date.now(), r = await call('wait?tag=' + encodeURIComponent(tag), {}, 40000), j = await r.json(); state('ok');
      if (net.version && j.version && j.version !== net.version) { await flush(); keep(); if (!document.querySelector('dialog[open]') && !document.activeElement?.value) location.reload(); }
      if (j.tag !== tag && !busy) await pull(false); if (Date.now() - t0 < 500) await new Promise(r => setTimeout(r, 400));
    } catch { if (net.state === 'pair') return; state('offline'); await new Promise(r => setTimeout(r, document.hidden ? 15000 : 4000)); }
  }
}
addEventListener('pagehide', () => { if (!net.alone && S.settings.ready && base && !same(S, base)) { keep(); const b = JSON.stringify(S); if (b.length < 60000) fetch('/api/data', { method: 'PUT', body: b, keepalive: true, headers: { ...H, 'X-Tag': tag } }).catch(() => { }); } });
