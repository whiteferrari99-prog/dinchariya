// Puts it together: taps, typing, talking, undo, the glass calendar, workouts and reminders.
import * as C from './core.js';
import { S, setS, upgrade, clone, merge3, same, today, add, dow, diff, monday, nowT, mins, D, isDate, isDone, agenda, clamp, cap, by, say, uid, apply, norm, describe, tick, tapHabit, goalWon, closest } from './core.js';
import { T, plural, setLang, lang } from './i18n.js';
import { quick, hint } from './parse.js';
import { curOf } from './world.js';
import { AI, findModels, ask, sysDay, sysCoach, coach, check, schema, sysSteps, warm, COACHES } from './ai.js';
import { net, start, save, flush, post, get, link, unlink } from './store.js';
import { listen, listening, speak, hush, chime, canListen, onDevice, getOnDevice, voiceLang, sayLang } from './voice.js';
import { views, forms, part, plan, U, NAV, I, esc, daySheet, floatCard, people, homeCard, sharePart, disc, stick, noAI, quest, lookSeg, go } from './views.js';
import * as Pic from './picture.js';

const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const still = matchMedia('(prefers-reduced-motion: reduce)'), dlg = $('#dlg'), say1 = $('#say');
const json = JSON.stringify;

// ---------- undo: every change goes through change() ----------
const past = []; let feedT;
function change(label, fn, more = {}) {
  const before = clone(S); const out = fn(), after = clone(S); if (same(before, after)) { if (more.none) show({ text: more.none }); return out; }
  const won = C.award(); past.push({ before, after: clone(S), label }); if (past.length > 40) past.shift();
  save(); render(); if (label || more.text) show({ done: [].concat(label ? (typeof label === 'function' ? label(out) : label) : []), text: more.text, undo: true, brief: more.brief ?? true }); if (won.length) celebrate(won); return out;
}
function undo() {
  const u = past.pop(); if (!u) return show({ text: T('Nothing to undo.'), brief: true });
  setS(upgrade(merge3(u.after, u.before, S))); setLang(S.settings.lang); save(); close(); render(); show({ text: T('Undone.'), brief: true, undo: past.length > 0 });
}
function show(f) { U.feed = f; clearTimeout(feedT); if (f && f.brief) feedT = setTimeout(() => { if (U.feed === f) { U.feed = null; feed(); } }, f.brief === true ? 7000 : f.brief); feed(); }
function feed() {
  const f = $('#feed'), x = U.feed; f.hidden = !x; if (!x) { f.innerHTML = ''; return; }
  f.innerHTML = (x.wait ? `<div class="row"><span class="think"><i></i><i></i><i></i></span><span class="grow" id="wait">${esc(x.wait)}</span><button type="button" class="btn" data-a="abort">${T('Stop')}</button></div>` : '') + (x.text ? `<p class="say">${esc(x.text)}</p>` : '') + (x.done?.length ? `<ul>${x.done.map(d => `<li>${I('check')}<span>${esc(d)}</span></li>`).join('')}</ul>` : '')
    + (x.ask || []).map((a, i) => `<div class="row sp askrow"><span>${esc(a.ok || describe(a))}</span>${a.ok ? `<span class="q">${T('Added')}</span>` : `<button type="button" class="btn" data-a="ask1" data-i="${i}">${T(a.type === 'delete' ? 'Remove' : 'Add')}</button>`}</div>`).join('')
    + (x.wait ? '' : `<div class="row end2">${(x.ask || []).filter(a => !a.ok).length > 1 ? `<button type="button" class="btn pri" data-a="askall">${T('Add all')}</button>` : ''}${x.undo && past.length ? `<button type="button" class="btn" data-a="undo">${I('undo')}${T('Undo')}</button>` : ''}<button type="button" class="btn ico" data-a="closefeed" aria-label="${T('Close')}">${I('x')}</button></div>`);
}

// ---------- medals land with a little moment ----------
function celebrate(won) {
  const [i, l] = won.reduce((a, b) => C.tier(b[1]) > C.tier(a[1]) ? b : a), t = C.TRACKS[i], k = C.tier(l), m = $('#medal'); chime(k > 1 ? 4 : 3);
  m.className = 'show t' + k; m.innerHTML = `<div>${disc(i, l, true)}<p><small>${T('{t} medal', { t: T(C.TIERS[k]) })}</small><b>${T(t[0])}</b><span>${C.need(t, l)} · ${T(t[1])}</span>${won.length > 1 ? `<span class="q">${T('and {n} more', { n: won.length - 1 })}</span>` : ''}</p></div>`;
  clearTimeout(m.t); m.t = setTimeout(() => { m.className = ''; }, k > 1 ? 7000 : 4500);
}

// ---------- drawing ----------
let figBox = null;
export function look() {
  const eve = C.isEvening(), r = document.documentElement, th = C.lookOf(S.settings); r.dataset.mood = eve ? 'evening' : 'day'; r.dataset.theme = th; r.lang = lang(); $('meta[name=theme-color]').content = { desert: ['#F5EDE4', '#2B2027'], blue: ['#E9EFF9', '#141A2E'] }[th][+eve];
  $$('.looks [data-k]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === S.settings.mood));
}
// the bar lives inside Today, and floats at the bottom of every other page
function dockTo(p) {
  const d = $('#dock'); if (d.parentNode === p) return; const f = document.activeElement === say1, x = say1.selectionStart, y = say1.selectionEnd; if (p.moveBefore) p.moveBefore(d, null); else p.append(d); if (f && document.activeElement !== say1) { say1.focus({ preventScroll: true }); say1.setSelectionRange(x, y); }
}
const redraw = async () => { const p = S.settings.pic, b = figBox; if (!b || !p || !b.isConnected) return; const has = await Pic.draw($('.yours canvas', b), p).catch(() => false); b.classList.toggle('live', !!has); };
function figure() {
  const slot = $('#figslot'), p = S.settings.pic; if (!slot || !p) return; if (!figBox) { figBox = document.createElement('div'); figBox.className = 'figbox'; figBox.innerHTML = '<button type="button" class="yours" data-a="picedit"><canvas></canvas></button>'; new ResizeObserver(redraw).observe(figBox); }
  slot.append(figBox); $('.yours', figBox).setAttribute('aria-label', T('Adjust your picture')); redraw();
}
// ---------- the person's own picture ----------
let draft = null, dragging = null;
const usePic = (label, p) => { if (S.settings.ready) change(label, () => { S.settings.pic = p; }); else { S.settings.pic = p; save(); render(); } };
const showDraft = () => { const c = $('#picbox canvas'); if (c && draft) Pic.draw(c, draft).then(has => { if (!has) show({ text: T('That picture is still on the other device. Try again when both are on.'), brief: true }); }).catch(() => { }); };
const picSheet = () => { sheet(forms.picture(draft)); showDraft(); };
export async function givePic(file) {
  if (!file) return; try { const p = await Pic.take(file); draft = p; picSheet(); } catch { close(); show({ text: T('That file could not be opened as a picture. Try a JPG or PNG.'), brief: true }); }
}
const pickPic = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => givePic(i.files[0]); i.click(); };
document.addEventListener('pointerdown', e => { const b = e.target.closest('#picbox'); if (!b || !draft) return; e.preventDefault(); b.setPointerCapture(e.pointerId); dragging = { x: e.clientX, y: e.clientY, a: draft.x, b: draft.y }; });
document.addEventListener('pointermove', e => { if (!dragging || !draft) return; const r = $('#picbox')?.getBoundingClientRect(); if (!r) return; const m = .5 * draft.z; draft.x = clamp(dragging.a + (e.clientX - dragging.x) / r.width, -m, m); draft.y = clamp(dragging.b + (e.clientY - dragging.y) / r.height, -m, m); showDraft(); });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => { dragging = null; });
document.addEventListener('input', e => { const n = e.target.name; if (!draft || (n !== 'picz' && n !== 'picsoft')) return; draft[n === 'picz' ? 'z' : 'soft'] = +e.target.value; showDraft(); });
document.addEventListener('dragover', e => { if ([...(e.dataTransfer?.items || [])].some(i => i.kind === 'file')) e.preventDefault(); });
document.addEventListener('drop', e => { const f = e.dataTransfer?.files[0]; if (!f) return; e.preventDefault(); if (/^image\//.test(f.type) && U.view !== 'pair') givePic(f); });
export function render() {
  const v = $('#view'), id = U.view + (U.coach || ''), y = v.scrollTop, inner = $('.scroll', v)?.scrollTop, sameView = v.dataset.v === id, f = document.activeElement, fk = f && v.contains(f) ? (f.name ? `[name="${f.name}"]` : f.id ? '#' + f.id : f.dataset?.a ? `[data-a="${f.dataset.a}"]` + ['id', 'k', 'd', 'n'].filter(k => f.dataset[k]).map(k => `[data-${k}="${CSS.escape(f.dataset[k])}"]`).join('') : '') : '';
  v.classList.toggle('in', !sameView); document.body.dataset.view = U.view; dockTo(document.body); v.innerHTML = views[U.view](); const tell = $('#tell', v); if (tell) dockTo(tell); v.dataset.v = id; v.scrollTop = sameView ? y : 0; const sc = $('.scroll', v); if (sc && inner) sc.scrollTop = inner; else if (sc && !sameView) { const nx = $('.it.next', sc); if (nx) sc.scrollTop = nx.offsetTop - sc.offsetTop - sc.clientHeight / 2; } 
  if (fk) try { $(fk, v)?.focus({ preventScroll: true }); } catch { } if (U.view === 'coaches' && U.coach) v.scrollTop = v.scrollHeight;
  $$('#side [data-k], #tabs [data-k]').forEach(b => b.dataset.k === U.view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); $('#tabs [data-a=more]')?.toggleAttribute('aria-current', !$('#tabs [data-k][aria-current]'));
  say1.placeholder = U.coach && U.view === 'coaches' ? T('Message your {c} coach', { c: T(coach(U.coach)[1]).toLowerCase() }) : T('Tell me about your day'); figure(); look(); if (U.view === 'cal' && U.cal === 'files') files(); if (U.view === 'settings') voiceNote();
  if (dlg.open && dlg.dataset.part) sheet(part(dlg.dataset.part), dlg.dataset.part);
}
const TABS = ['today', 'week', 'habits', 'money', net.alone ? 'body' : 'coaches'];
function chrome() { // the frame around the pages
  $('#side').innerHTML = `<div class="brand"><b lang="hi">दिनचर्या</b><span>${T('Planner')}</span></div><nav aria-label="${T('Pages')}">${NAV.map(x => go(...x)).join('')}</nav><div class="low"><p id="net"></p>${go('settings', 'Settings')}${lookSeg()}</div>`;
  $('#tabs').innerHTML = TABS.map(k => `<button type="button" data-a="nav" data-k="${k}" aria-label="${T(NAV.find(n => n[0] === k)[1])}">${I(k)}<span>${T(k === 'week' ? 'Week' : NAV.find(n => n[0] === k)[1])}</span></button>`).join('') + `<button type="button" data-a="more" aria-label="${T('More')}">${I('more')}<span>${T('More')}</span></button>`; $('#tabs').setAttribute('aria-label', T('Pages'));
  $('#micb').innerHTML = I('mic'); $('#micb').setAttribute('aria-label', T('Speak')); $('#send').innerHTML = I('send'); $('#send').setAttribute('aria-label', T('Send')); say1.setAttribute('aria-label', T('Tell me about your day')); netLine();
}
function netLine() { const n = $('#net'); if (n) n.textContent = net.state === 'offline' ? T(net.local ? 'Not saving to the file. Start Dinchariya again.' : 'Away from home. Changes will sync later.') : ''; document.body.classList.toggle('away', net.state === 'offline'); }
function sheet(h, p = '') { clearInterval(breathT); dlg.dataset.part = p; dlg.innerHTML = `<div class="sheet">${p ? `<button type="button" class="btn ico closex" data-a="close" aria-label="${T('Close')}">${I('x')}</button>` : ''}${h}</div>`; if (!dlg.open) dlg.showModal(); }
const close = () => { if (dlg.open) dlg.close(); }; dlg.addEventListener('close', () => { if (dlg.open) return; dlg.dataset.part = ''; if (fit) { cancelAnimationFrame(fit.raf); fit = null; hush(); } clearInterval(breathT); });

// ---------- typing and talking ----------
let ctl = null, warmed = 0; say1.addEventListener('focus', () => { if (AI.ok && Date.now() - warmed > 240000) { warmed = Date.now(); warm(); } });   // the model wakes while you type
const run = (list, text) => { let miss = []; return change(r => r, () => list.map(a => apply(a) || (miss.push(a.title), null)).filter(Boolean).concat(miss.map(t => T('Could not find “{t}”', { t }))), { text, brief: text ? false : 20000, none: list.some(a => a.title) ? T('Could not find “{t}”', { t: list.map(a => a.title).filter(Boolean).join(', ') }) : T('That is already in your planner.') }); };
const setBusy = b => { U.busy = b; $('#send').innerHTML = I(b ? 'stop' : 'send'); $('#send').setAttribute('aria-label', T(b ? 'Stop' : 'Send')); look(); };
const aiSays = e => net.alone ? T('I can add plans, habits, water, sleep, spending and list items. Try it in short words.') : e instanceof TypeError || e.message === 'offline' ? T('The AI on your laptop is not answering. Open Ollama and try again. Everything except the coaches works without it.') : /memory/i.test(e.message) ? T('The model needs more free memory. Close a few programs, or pick a smaller model in Settings.') : T('The AI stopped before finishing. Please try again.');
async function talk(text) {
  text = text.trim(); if (!text || U.busy) return; if (U.view === 'coaches' && U.coach) return coachTalk(text);
  const big = /(?<!\p{L})(plan|suggest|organi[sz]e|break .* down|спланируй|составь|посоветуй|предложи)(?!\p{L})/iu.test(text), q = quick(text);
  if (!big && q.acts.length && !q.unknown.length) return run(q.acts);
  if (!AI.ok && !net.alone) { show({ wait: T('Looking for the AI…') }); await findModels(); }
  if (!AI.ok) {
    if (/\?\s*$/.test(text) || big) { const d = /tomorrow|kal|завтра/i.test(text) ? add(today(), 1) : today(), a = agenda(d); return show({ text: /plan|today|tomorrow|kal|aaj|план|сегодня|завтра/i.test(text) && !big ? (a.length ? cap(say(d)) + ':\n' + a.map(i => (i.time ? C.tm(i.time) + '  ' : '') + i.title).join('\n') : T('Nothing planned {d}.', { d: say(d) })) : aiSays(new TypeError()) }); }
    return run([...q.acts, ...q.unknown.map(t => norm({ type: 'add_event', title: t })).filter(Boolean)], q.unknown.length ? T(net.alone ? 'I put the rest into today just as you wrote it.' : 'The AI is off, so I put the rest into today just as you wrote it.') : '');
  }
  // what plain code understood lands now; the model gets only the rest
  let mark = past.length, early = []; if (!big && q.acts.length) { change('', () => { early = q.acts.map(apply).filter(Boolean); }); }
  const rest = !big && q.acts.length ? q.unknown.join(', ') : text; setBusy('bar'); show({ wait: T('Thinking on your laptop…'), done: early }); ctl = new AbortController(); const slow = setTimeout(() => { const w = $('#wait'); if (w && U.busy) w.textContent = T('Waking up the model. The first answer takes longest.'); }, 6000);
  let end = null;
  try {
    const r = await ask(sysDay(), [{ role: 'user', content: rest }], { signal: ctl.signal, onText: t => { const w = $('#wait'); if (t && w) w.textContent = t; } }), acts = check(r, hint(rest), rest), asked = /\?\s*$/.test(rest);
    if (!r) end = { text: T('That answer did not make sense. Try saying it in a shorter way.') };
    else if (acts.length && (big || asked || acts.length > 6 || acts.some(a => ['delete', 'easy_day', 'late'].includes(a.type)))) end = { text: r.reply, ask: acts };
    else if (acts.length) { change('', () => { early.push(...acts.map(a => apply(a) || T('Could not find “{t}”', { t: a.title }))); }); if (past.length > mark + 1) { const b = past.pop(); past[past.length - 1].after = b.after; } }
    else if (!early.length || asked) end = { text: r.reply || T('I did not find anything to add there.') };
    if (S.settings.speak && end?.text) speak(end.text);
  } catch (e) { if (e.name !== 'AbortError') { if (e instanceof TypeError) AI.ok = false; end = { text: aiSays(e) }; } }
  clearTimeout(slow); setBusy(false); show(end || early.length ? { ...(end || {}), done: early, undo: early.length > 0 } : null);
}
async function coachTalk(text) {
  const c = coach(U.coach), id = c[0], push = m => { (S.chats[id] = S.chats[id] || []).push({ id: uid(), ...m }); if (S.chats[id].length > 60) S.chats[id].splice(0, S.chats[id].length - 60); save(); }; push({ r: 'u', t: text });
  if (!AI.ok) await findModels(); if (!AI.ok) { render(); return; } setBusy('coach'); render(); const v = $('#view'); ctl = new AbortController(); let got = '';
  try {
    const r = await ask(sysCoach(c), S.chats[id].slice(-9).map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t })), { signal: ctl.signal, limit: 900, onText: t => { got = t; const l = $('#live'); if (l && t) { const end = v.scrollHeight - v.scrollTop - v.clientHeight < 90; l.textContent = t; if (end) v.scrollTop = v.scrollHeight; } } });
    push(r ? { r: 'a', t: r.reply || T('Here is what I would add.'), acts: check(r, null).slice(0, 12) } : { r: 'a', t: T('My answer came out broken. Could you ask that again, a bit shorter?') }); if (S.settings.speak && r?.reply) speak(r.reply);
  } catch (e) { if (e.name === 'AbortError') { if (got) push({ r: 'a', t: got + '…' }); } else { if (e instanceof TypeError) AI.ok = false; show({ text: aiSays(e) }); } }
  setBusy(false); render();
}
function mic() {
  if (listening()) { listen({}); return; }
  if (!canListen) { say1.focus(); show({ text: T(/iPhone|iPad|Android|Macintosh.*Mobile/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 ? 'Tap the microphone on your keyboard and speak. The words appear here.' : 'This browser cannot listen. Press the Windows key and H to dictate instead.'), brief: true }); return; }
  $('#micb').classList.add('on'); hush();
  listen({ text: t => { say1.value = t; }, end: t => { $('#micb').classList.remove('on'); look(); if (t) { say1.value = ''; talk(t); } }, error: e => { $('#micb').classList.remove('on'); look(); show({ text: T(e === 'not-allowed' || e === 'service-not-allowed' ? 'The microphone is blocked. Allow it from the icon next to the address, then try again.' : e === 'network' ? 'The speech service needs the internet. You can still type.' : 'I could not listen just now. You can still type.'), brief: true }); } }); setTimeout(look, 60);
}
async function voiceNote() {
  if (!canListen) { $('#voicenote').textContent = T('This browser has no microphone button of its own. Use the microphone on your keyboard, or Windows key and H.'); return; } const a = await onDevice(), n = $('#voicenote'), b = $('#voicebtn'); if (!n) return;
  if (a.startsWith('available')) n.textContent = T('Speech is understood on this device. What you say stays here.'); else if (a.startsWith('downloadable')) b.innerHTML = `<button type="button" class="btn" data-a="getvoice" data-k="${a.split(':')[1]}">${T('Get speech for this device')}</button>`;
}

// ---------- the glass calendar ----------
let fx = null;
function files() {
  const el = $('#files'), rail = $('#rail3'); if (!el) return; const N = innerWidth < 620 ? 17 : 27, mid = N >> 1, t = today(); cancelAnimationFrame(fx?.raf); fx = { pos: 0, to: 0, v: 0, base: U.sel, raf: 0, shown: null, drag: null };
  rail.innerHTML = Array.from({ length: N }, () => '<button type="button" class="pane" tabindex="-1" data-a="pane"><span class="slips"></span><b class="num"></b><small></small></button>').join(''); const P = $$('.pane', rail);
  const fill = c => { P.forEach((p, i) => { const d = add(fx.base, c + i - mid), a = agenda(d); p.dataset.d = d; p.classList.toggle('tod', d === t); p.setAttribute('aria-label', say(d, 1) + ', ' + plural(a.length, 'plan')); p.children[0].innerHTML = a.slice(0, 7).map(x => `<i style="--c:var(--c-${x.cat});width:${54 + (x.title.length * 7) % 40}%"></i>`).join(''); p.children[1].textContent = D(d).getDate(); p.children[2].textContent = C.fmt(d, { weekday: 'short' }); }); };
  const draw = () => {
    const c = Math.round(fx.pos), w = el.clientWidth, gap = clamp(w / 20, 30, 62); if (c !== fx.shown) { fill(c); fx.shown = c; }
    P.forEach((p, i) => { const o = c + i - mid - fx.pos, a = Math.abs(o), s = Math.sign(o), near = Math.max(0, 1 - a), x = o * gap + s * Math.min(a, 1) * Math.max(gap, clamp(innerWidth * .19, 150, 236) * .84 - gap), r = -60 - x * .034 + near * 34; p.style.transform = `translate3d(${x.toFixed(1)}px,${(-near * 16 + a * 1.2).toFixed(1)}px,${(near * 90 - a * 16).toFixed(1)}px) rotateY(${r.toFixed(1)}deg)`; p.style.opacity = clamp(1.25 - a / (mid * .92), 0, 1).toFixed(2); p.style.zIndex = 100 - Math.round(a * 4); p.style.setProperty('--on', near.toFixed(3)); });
  };
  const settle = () => { const d = add(fx.base, Math.round(fx.to)); if (d !== U.sel) { U.sel = d; $('#float').innerHTML = floatCard(d); $('#daysheet').innerHTML = daySheet(d); el.setAttribute('aria-valuetext', say(d, 1)); const h = $('.head h1'); if (h) h.innerHTML = `${C.monthName(d)} <span class="q">${d.slice(0, 4)}</span>`; } };
  const step = () => { fx.raf = 0; if (!el.isConnected) return; const k = fx.to - fx.pos; fx.pos = still.matches || Math.abs(k) < .002 ? fx.to : fx.pos + k * .16; draw(); if (fx.pos !== fx.to) fx.raf = requestAnimationFrame(step); };
  fx.go = to => { fx.to = to; if (!fx.drag) settle(); if (!fx.raf) fx.raf = requestAnimationFrame(step); }; fx.day = d => fx.go(diff(fx.base, d)); draw();
  let acc = 0; el.onwheel = e => { e.preventDefault(); acc += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 30 : 1); const n = Math.trunc(acc / 60); if (n) { acc -= n * 60; fx.go(Math.round(fx.to) + clamp(n, -4, 4)); } };
  el.onpointerdown = e => { if (e.button) return; fx.drag = { x: e.clientX, p: fx.to, m: 0 }; }; el.onpointermove = e => { const d = fx.drag; if (!d) return; const m = e.clientX - d.x; if (Math.abs(m) > 6 && !d.m) { d.m = 1; el.setPointerCapture(e.pointerId); } if (d.m) fx.go(d.p - m / 46); };
  el.onpointerup = el.onpointercancel = () => { const d = fx.drag; if (!d) return; fx.drag = null; if (d.m) { fx.moved = Date.now(); fx.go(Math.round(fx.to)); } };
  el.onkeydown = e => { const n = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -7, ArrowDown: 7, PageDown: 30, PageUp: -30 }[e.key]; if (n) { e.preventDefault(); fx.go(Math.round(fx.to) + n); } else if (e.key === 'Home') { e.preventDefault(); fx.day(today()); } else if (e.key === 'Enter') { e.preventDefault(); A.new({ d: U.sel }); } };
}

// ---------- workouts ----------
let fit = null, breathT;
function play() {
  const s = C.session(), q = []; for (let r = 0; r < s.rounds; r++) s.moves.forEach(m => q.push({ m, t: s.work, k: 'work' }, { m, t: s.rest, k: 'rest' })); q.pop(); const REP = 4; fit = { q, i: -1, left: 5, pause: false, spent: 0, raf: 0 };
  sheet(`<div class="play"><div class="ring"><svg viewBox="0 0 300 300" aria-hidden="true"><circle class="tr" cx="150" cy="150" r="140"/><circle class="vl" id="rg" cx="150" cy="150" r="140" pathLength="100" transform="rotate(-90 150 150)"/><g id="ticks"></g></svg><svg class="stick" id="stick" viewBox="0 0 200 160" aria-hidden="true"></svg></div><h2 id="fn"></h2><p class="q" id="fh"></p><p class="big num" id="fc" aria-live="off"></p><p class="q" id="fs"></p><div class="row mid2"><button type="button" class="btn" data-a="fpause">${T('Pause')}</button><button type="button" class="btn" data-a="fskip">${T('Skip')}</button><button type="button" class="btn link" data-a="fend">${T('Finish here')}</button></div></div>`);
  let prev = performance.now(), said = ''; const l = voiceLang(), voice = t => speak(t, { l: sayLang() });
  const step = now => {
    const f = fit; if (!f || !dlg.open) return; const dt = Math.min(1, (now - prev) / 1000); prev = now; const c = f.q[f.i] || { m: f.q[0].m, t: 5, k: 'ready' }, nx = f.q[f.i + 1]; if (!f.pause) { f.left -= dt; if (c.k === 'work') f.spent += dt; }
    const sec = Math.ceil(f.left), el = c.t - f.left, hold = c.m === 'plank', rep = Math.floor(el / REP);
    const cue = c.k === 'work' ? (rep > 0 && !hold ? 'r' + rep : hold && sec <= 3 ? 's' + sec : 'go') : sec <= 3 ? 's' + sec : 'go', key = f.i + cue;
    if (!f.pause && key !== said && f.left > 0) { said = key; if (cue === 'go') voice(c.k === 'ready' ? T('Get ready. {m}', { m: T(C.MOVES[c.m][0]) }) : c.k === 'rest' ? T('Rest. Next, {m}', { m: T(C.MOVES[nx.m][0]) }) : T(C.MOVES[c.m][0])); else voice(cue.slice(1)); }
    if (f.left <= 0) { f.i++; if (f.i >= f.q.length) return finish(); f.left = f.q[f.i].t; f.raf = requestAnimationFrame(step); return; }
    const m = c.k === 'rest' && nx ? nx.m : c.m, p = c.k === 'work' ? (1 - Math.cos(el / REP * Math.PI * 2)) / 2 : 0, reps = Math.floor(c.t / REP);
    $('#stick').innerHTML = stick(m, still.matches ? +(p > .5) : p); $('#rg').setAttribute('stroke-dasharray', `${c.k === 'work' && !hold ? clamp((el % REP) / REP * 100, 0, 100) : clamp(f.left / c.t * 100, 0, 100)} 100`); $('#ticks').innerHTML = c.k === 'work' && !hold ? Array.from({ length: reps }, (_, i) => `<path class="${i < rep ? 'on' : ''}" d="M150 24v8" transform="rotate(${i * 360 / reps} 150 150)"/>`).join('') : '';
    $('#fn').textContent = c.k === 'rest' ? T('Rest') : c.k === 'ready' ? T('Get ready') : T(C.MOVES[c.m][0]); $('#fh').textContent = c.k === 'work' ? T(C.MOVES[c.m][3]) : T('Next: {m}', { m: T(C.MOVES[m][0]) }); $('#fc').textContent = c.k === 'work' && !hold ? rep : sec; $('#fs').textContent = (c.k === 'work' && !hold ? plural(sec, 'second') + ' · ' : '') + T('{a} of {b}', { a: Math.floor(Math.max(f.i, 0) / 2) + 1, b: Math.ceil(f.q.length / 2) }); f.raf = requestAnimationFrame(step);
  }; fit.raf = requestAnimationFrame(step);
}
function finish() { const f = fit; if (!f) return; const m = Math.round(f.spent / 60 * 1.4); fit = null; cancelAnimationFrame(f.raf); close(); if (f.spent < 45) return; logWorkout(Math.max(1, m)); speak(T('Well done.'), { l: sayLang() }); }
function logWorkout(m) { change(T('Workout saved') + ', ' + plural(m, 'minute'), () => { const t = today(); S.workouts.log.push({ id: uid(), date: t, min: m, name: T(C.PLANS[S.workouts.plan?.goal]?.[0] || 'Workout') }); const it = agenda(t).find(i => i.fit && !isDone(i, t)); if (it) tick(it, t, true); }); }
function breathe() {
  sheet(`<div class="play breath"><div class="lung" id="lung"></div><p class="big" id="bw"></p><p class="q" id="bs"></p><button type="button" class="btn" data-a="close">${T('Enough')}</button></div>`); const ph = [[T('Breathe in'), 4, 1], [T('Hold'), 2, 1], [T('Breathe out'), 6, .45]]; let i = -1, left = 0, tot = 60;
  const go = () => { if (tot <= 0 && left <= 0) { clearInterval(breathT); close(); change('', () => { S.breath++; }); return show({ text: T('A quiet minute. Well done.'), brief: true }); } if (left <= 0) { i = (i + 1) % 3; left = ph[i][1]; $('#bw').textContent = ph[i][0]; const l = $('#lung'); l.style.transitionDuration = ph[i][1] + 's'; l.style.transform = `scale(${ph[i][2]})`; } $('#bs').textContent = left; left--; tot--; }; clearInterval(breathT); go(); breathT = setInterval(go, 1000);
}

// ---------- files ----------
const dl = (n, t, m) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: m })); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
const pickf = (acc, cb) => { const i = document.createElement('input'); i.type = 'file'; i.accept = acc; i.onchange = async () => i.files[0] && cb(await i.files[0].text()); i.click(); };
export const openICS = t => { const x = C.readICS(t), have = new Set(S.items.filter(i => i.src).map(i => i.src + i.date).concat(S.items.map(i => i.id + '@dinchariya' + i.date))), n = x.filter(i => !i.src || !have.has(i.src + i.date)); if (!n.length) return show({ text: T(x.length ? 'Those events are already in your calendar.' : 'No events found in that file.'), brief: true }); change(T('{x} added to your calendar', { x: plural(n.length, 'event') }), () => { S.items.push(...n); }); };
export const openBackup = async t => { let o; try { o = JSON.parse(t); } catch { } if (!o || !Array.isArray(o.items) || !o.settings) return show({ text: T('That is not a Dinchariya backup.'), brief: true }); const pic = o.picture; delete o.picture; if (pic && o.settings.pic) { const id = await Pic.fromText(pic).catch(() => null); if (id) o.settings.pic.id = id; } change(T('Backup opened'), () => { setS(upgrade(o)); S.settings.ready = true; }); setLang(S.settings.lang); chrome(); render(); };
const showShares = () => { const p = $('#shares'); if (p) p.innerHTML = sharePart(); }, showHome = () => { const p = $('#home'); if (p) p.innerHTML = homeCard(); };
const showPeople = () => { const p = $('#people'); if (p) p.innerHTML = people(); };
async function loadPeople() { try { U.people = await get('people'); } catch { return; } const p = $('#people'); if (p) p.innerHTML = people(); }

// ---------- taps ----------
const nav = k => { U.view = k; U.coach = null; if (k === 'cal' || k === 'week' || k === 'money') { U.cur = U.sel = today(); } if (U.feed && !U.busy) show(null); close(); render(); if (k === 'settings') { U.code = null; if (net.local) loadPeople(); if (!AI.ok) findModels().then(() => U.view === 'settings' && !$('#view').contains(document.activeElement) && render()); } if (k === 'coaches') { if (!AI.ok) findModels().then(() => { if (U.view === 'coaches') render(); warm(); }); else warm(); } };
const H = id => by(S.habits, id), G = id => by(S.goals, id), It = id => by(S.items, id);
const A = {
  nav: e => nav(e.k), more: () => sheet(`<div class="brand"><b lang="hi">दिनचर्या</b><span>${T('Planner')}</span></div><div class="morelist">${NAV.filter(n => !TABS.includes(n[0])).concat([['settings', 'Settings']]).map(x => go(...x)).join('')}</div>${lookSeg()}`, ''),
  open: e => sheet(part(e.k), e.k), close, undo, closefeed: () => show(null), abort: () => ctl?.abort(), reload: () => location.reload(),
  tick: e => { const it = It(e.id), on = !isDone(it, e.d); change(it.title + ' → ' + T(on ? 'done' : 'not done yet'), () => tick(it, e.d, on)); }, edit: e => sheet(forms.item(It(e.id), e.d)), new: e => sheet(forms.item({ title: '', date: e.d, time: '', cat: 'personal' }, e.d, true)),
  del: e => { close(); change(T('{t} removed', { t: It(e.id).title }), () => { S.items = S.items.filter(i => i.id !== e.id); }); }, skip1: e => { close(); change(T('{t} skipped once', { t: It(e.id).title }), () => { const it = It(e.id); (it.skip = it.skip || []).push(e.d); }); }, rday: (e, b) => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'),
  pull: e => change(It(e.id).title + ' → ' + T('today'), () => { const i = It(e.id); i.date = today(); if (i.time && i.time < nowT()) i.time = ''; }), letgo: e => change(T('{t} let go', { t: It(e.id).title }), () => { It(e.id).gone = true; }), earlier: () => { U.earlier = !U.earlier; render(); },
  easy: () => { close(); run([{ type: 'easy_day' }]); }, water: e => change(T('Water') + ` ${+e.n > 0 ? '+' : '−'}1`, () => { const t = today(); S.water[t] = Math.max(0, (S.water[t] || 0) + +e.n); if (!S.water[t]) delete S.water[t]; }), mood: e => change(T('Mood') + ' → ' + C.moodSay(e.k), () => { S.mood[today()] = e.k; }), read: e => run([{ type: 'read', amount: +e.n }]), breathe,
  habit: e => { const h = H(e.id), t = today(), on = !h.log[t]; const w = change(h.name + ' → ' + T(on ? 'done' : 'not done yet'), () => tapHabit(h, t)); if (w) { chime(4); show({ text: T('Challenge finished: {h}, {d}.', { h: h.name, d: plural(h.len, 'day') }), undo: true }); } }, habitday: e => change(H(e.id).name + ' · ' + say(e.d), () => { tapHabit(H(e.id), e.d); }),
  newhabit: () => sheet(forms.habit()), edithabit: e => sheet(forms.habit(H(e.id))), delhabit: e => { close(); change(T('{t} removed', { t: H(e.id).name }), () => { S.habits = S.habits.filter(h => h.id !== e.id); }); }, qh: e => run([{ type: 'add_habit', title: e.t }]), quest: () => run([{ type: 'add_event', title: T(quest()) }]),
  checkin: e => { const h = H(e.id); A.coach({ k: 'day' }); coachTalk(T(h.kind === 'quit' ? 'I am trying to let go of a habit: {h}. Day {n} of {m}. Check in with me.' : 'I am on a challenge: {h}. Day {n} of {m}. Check in with me.', { h: h.name, n: C.challengeDays(h), m: h.len })); },
  newgoal: () => sheet(forms.goal()), editgoal: e => sheet(forms.goal(G(e.id))), delgoal: e => { close(); change(T('{t} removed', { t: G(e.id).title }), () => { S.goals = S.goals.filter(h => h.id !== e.id); }); }, gplus: e => wonGoal(change(G(e.id).title + ' +1', () => { const g = G(e.id); g.now = +(g.now + 1).toFixed(2); return goalWon(g) && g; })),
  step: e => wonGoal(change(by(G(e.id).steps, e.s).text, () => { const g = G(e.id), s = by(g.steps, e.s); s.done = !s.done; return goalWon(g) && g; })), stept: e => run([{ type: 'add_event', title: by(G(e.id).steps, e.s).text, cat: 'goals' }]),
  gsplit: async e => {
    if (U.busy) return; if (!AI.ok && !await findModels()) return show({ text: aiSays(new TypeError()) }); const g = G(e.id); setBusy('bar'); show({ wait: T('Breaking it into small steps…') }); ctl = new AbortController(); let end = null, st = [];
    try { const r = await ask(sysSteps(), [{ role: 'user', content: `Goal: ${g.title}${g.target ? ` (${g.target} ${g.unit})` : ''}${g.by ? `, by ${g.by}` : ''}. Steps so far: ${g.steps.map(s => s.text).join('; ') || 'none'}` }], { signal: ctl.signal, format: schema(['note'], 7), limit: 500 }); st = (r?.actions || []).map(a => String(a.title || '').trim().slice(0, 140)).filter(Boolean).slice(0, 7); if (!st.length) end = { text: T('No steps came back. Try again, or add your own.') }; } catch (x) { if (x.name !== 'AbortError') end = { text: aiSays(x) }; }
    setBusy(false); if (st.length) change(T('{x} added to {g}', { x: plural(st.length, 'step'), g: g.title }), () => { G(e.id)?.steps.push(...st.map(t => ({ id: uid(), text: cap(t), done: false }))); }); else show(end);
  },
  list: e => { U.list = e.k; render(); }, note: e => { const n = by(S.notes, e.id); change(n.text + ' → ' + T(n.done ? 'not done yet' : 'done'), () => { n.done = !n.done; S.cleared = Math.max(0, S.cleared + (n.done ? 1 : -1)); }); }, editnote: e => sheet(forms.one('editnote', T('Edit'), T('What'), by(S.notes, e.id).text, 'text', `data-id="${e.id}"`)), notetoday: e => run([{ type: 'add_event', title: by(S.notes, e.id).text }]), clr: () => change(T('Ticked things cleared'), () => { S.notes = S.notes.filter(n => n.list !== U.list || !n.done); }),
  newlist: () => sheet(forms.one('newlist', T('New list'), T('Name'))), dellist: () => { const l = U.list; change(T('{t} removed', { t: T(l) }), () => { S.notes = S.notes.filter(n => n.list !== l); S.lists = S.lists.filter(x => x !== l); }); },
  mode: e => { U.cal = e.k; U.cur = U.sel; render(); }, pane: e => { if (fx && Date.now() - (fx.moved || 0) > 250) { if (e.d === U.sel) A.new({ d: e.d }); else fx.day(e.d); } }, pick: e => { U.sel = e.d; if (U.cal === 'month' && innerWidth > 1000 || U.cal === 'week') render(); else { render(); $('#daysheet')?.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'nearest' }); } },
  calgo: e => { const n = +e.n; if (U.cal === 'files') return n ? fx.go(Math.round(fx.to) + n * 7) : fx.day(today()); if (!n) U.cur = U.sel = today(); else if (U.cal === 'week') U.cur = U.sel = add(U.cur, 7 * n); else { const d = D(U.cur.slice(0, 8) + '01'); d.setMonth(d.getMonth() + n); U.cur = C.iso(d); U.sel = U.cur.slice(0, 7) === today().slice(0, 7) ? today() : U.cur; } render(); },
  weekgo: e => { U.cur = +e.n ? add(U.cur, +e.n) : today(); render(); }, mon: e => { const d = D(U.cur.slice(0, 8) + '01'); d.setMonth(d.getMonth() + +e.n); U.cur = C.iso(d); render(); },
  icsin: () => pickf('.ics,text/calendar', openICS), icsout: () => dl('dinchariya-calendar.ics', C.writeICS(), 'text/calendar'), delmoney: e => { const m = by(S.money, e.id); change(T('{t} removed', { t: `${m.what}, ${C.moneyOf(m)}` }), () => { S.money = S.money.filter(x => x.id !== e.id); }); },
  coach: e => { if (U.busy === 'coach') ctl?.abort(); close(); U.view = 'coaches'; U.coach = e.k || null; show(null); render(); if (U.coach) { if (innerWidth > 1000) say1.focus(); if (!AI.ok) findModels().then(() => { render(); warm(); }); else warm(); } }, clearchat: () => { const k = U.coach; change(T('Chat cleared'), () => { delete S.chats[k]; }); },
  sug: e => { const a = S.chats[U.coach][e.i].acts[e.j]; change(r => r, () => { const r = apply(a); if (r) a.ok = 1; return r || T('Could not find “{t}”', { t: a.title }); }); }, sugall: e => { change(r => r, () => S.chats[U.coach][e.i].acts.filter(a => !a.ok).map(a => { const r = apply(a); if (r) a.ok = 1; return r; }).filter(Boolean)); },
  ask1: e => { const x = U.feed, a = x.ask[e.i]; change('', () => { a.ok = apply(a) || T('Could not find “{t}”', { t: a.title }); }); show({ ...x, undo: true }); }, askall: () => { const x = U.feed; change('', () => x.ask.forEach(a => { if (!a.ok) a.ok = apply(a) || T('Could not find “{t}”', { t: a.title }); })); show({ ...x, undo: true }); }, try: e => talk(e.t), mic,
  newplan: () => sheet(forms.plan()), play, fpause: (e, b) => { fit.pause = !fit.pause; b.textContent = T(fit.pause ? 'Go on' : 'Pause'); if (fit.pause) hush(); }, fskip: () => { if (fit) fit.left = 0; }, fend: finish,
  cycle: e => change(T('First day logged'), () => { if (!S.cycle.starts.includes(e.d)) S.cycle.starts.push(e.d); }), cycledel: e => change(T('Date removed'), () => { S.cycle.starts = S.cycle.starts.filter(d => d !== e.d); }), cycledate: () => sheet(forms.one('cycledate', T('First day of a period'), T('Date'), today(), 'date')),
  look: e => change('', () => { S.settings.mood = e.k; }), smood: e => change(T('Look changed'), () => { S.settings.mood = e.k; }), theme: e => change(T('Look changed'), () => { S.settings.theme = e.k; }), set: e => change(T('Setting changed'), () => { if (e.k === 'cycle') S.cycle.on = !S.cycle.on; else if (e.k === 'cyclelight') S.cycle.light = !S.cycle.light; else S.settings[e.k] = !S.settings[e.k]; }),
  recheck: async (e, b) => { b.disabled = true; b.textContent = T('Checking…'); await findModels(); render(); if (AI.ok) show({ text: T('Connected. Using {m}.', { m: AI.model }), brief: true }); else show({ text: aiSays(new TypeError()), brief: true }); },
  speed: async () => { const o = t => { const s = $('#spd'); if (s) s.textContent = t; }; if (!AI.ok && !await findModels()) return o(T('Not connected.')); o(T('Testing…')); try { const r = await ask(sysDay(), [{ role: 'user', content: 'parso shaam 5 baje dentist' }], { signal: AbortSignal.timeout(120000) }), a = check(r, null)[0]; o(T(a && a.type === 'add_event' && a.date === add(today(), 2) && a.time === '17:00' ? 'Understood a Hinglish test in {n} seconds.' : 'Answered in {n} seconds. Dates are checked by the app as well.', { n: AI.speed.toFixed(1) })); } catch { o(T('The model stopped before answering.')); } },
  pic: pickPic, picedit: () => { if (!S.settings.pic) return pickPic(); draft = { ...S.settings.pic }; picSheet(); }, piccut: (e, b) => { draft.cut = !draft.cut; b.setAttribute('aria-checked', draft.cut); showDraft(); }, picsave: () => { const p = draft; close(); usePic(T('Picture saved'), p); }, picoff: () => usePic(T('Picture removed'), null),
  notif: async () => { await Notification.requestPermission(); render(); }, getvoice: async (e, b) => { b.disabled = true; b.textContent = T('Getting it…'); try { await getOnDevice(e.k); } catch { } render(); }, backup: async () => { const p = S.settings.pic, t = p && await Pic.toText(p.id); dl(`dinchariya-backup-${today()}.json`, json(t ? { ...S, picture: t } : S), 'application/json'); }, restore: () => pickf('.json,application/json', openBackup),
  wifi: async e => { const r = await post('wifi', { on: !!e.on }); if (r.error === 'nowifi') show({ text: T('The laptop is not on Wi-Fi right now.'), brief: true }); else U.people = r; U.code = null; showPeople(); }, door: async (e, b) => { b.disabled = true; b.textContent = T('Waiting for your answer…'); await post('door'); await loadPeople(); }, code: async e => { const r = await post('code', { planner: e.id }); if (r.code) { U.code = { id: e.id, code: r.code }; showPeople(); $('.code')?.scrollIntoView({ block: 'nearest' }); } },
  link: async e => { const r = await post('code', { planner: e.id, link: true }), x = U.people.planners.find(p => p.id === e.id); if (!x || !r.code) return; if (!r.link) { show({ text: T('Close Dinchariya fully and open it again, then the link is ready.'), brief: true }); return; } sheet(forms.link(x, r, U.people.help)); },
  copylink: async (e, b) => { const t = $('#linktext'); try { await navigator.clipboard.writeText(t.value); } catch { t.select(); document.execCommand('copy'); } b.textContent = T('Copied'); }, sharelink: () => navigator.share({ text: $('#linktext').value }).catch(() => { }),
  delimport: e => { const x = by(S.imports || [], e.id); if (!x) return; change(T('{t} removed', { t: x.name }), () => { const keep = i => i.imp !== x.id; S.items = S.items.filter(keep); S.notes = S.notes.filter(keep); S.goals = S.goals.filter(keep); S.lists = S.lists.filter(l => !(x.lists || []).includes(l) || S.notes.some(n => n.list === l)); S.imports = S.imports.filter(i => i.id !== x.id); }); },
  shared: () => sheet(`<h2>${T('Shared calendar')}</h2><div id="shares">${sharePart()}</div><div class="row end2"><button type="button" class="btn pri" data-a="close">${T('Close')}</button></div>`), share: e => { const on = !S.settings.share?.[e.id]; change(T(on ? 'Shared calendar on' : 'Shared calendar off'), () => { S.settings.share = { ...S.settings.share, [e.id]: on }; }); showShares(); },
  homeon: () => sheet(forms.home()), homeoff: () => { unlink(); render(); show({ text: T('Disconnected. Your entries stay on this phone.'), brief: true }); },
  phoneapp: async e => { const x = U.people.planners.find(p => p.id === e.id); if (!x) return; if (!U.people.site) return sheet(forms.site(e.id)); const r = await post('code', { planner: e.id }); if (r.code) sheet(forms.phoneapp(x, r.code, U.people)); }, siteoff: async () => { close(); await post('site', { url: '' }); await loadPeople(); },
  newplanner: () => sheet(forms.planner()), delplanner: e => sheet(`<h2>${T('Remove this planner?')}</h2><p>${T('“{t}” will close on its phones. The entries are not deleted: they stay in the data folder, in a folder that starts with “removed”.', { t: esc(e.n) })}</p><div class="row end2"><button type="button" class="btn" data-a="close">${T('Cancel')}</button><button type="button" class="btn pri" data-a="delplanner2" data-id="${e.id}">${T('Remove')}</button></div>`), delplanner2: async e => { close(); U.people = await post('planner', { remove: e.id }); showPeople(); }, deldevice: async e => { U.people = await post('device', { remove: e.id }); showPeople(); },
  autostart: async () => { await post('autostart', { on: !U.people.start }); loadPeople(); }, folder: () => post('folder'), stop: async () => { await flush(); await post('stop'); document.body.innerHTML = `<div class="bye"><h1>${T('Closed. See you soon.')}</h1></div>`; setTimeout(() => window.close(), 1200); },
  chip: (e, b) => { const u = U.setup, l = u[e.g] = u[e.g] || [], i = l.indexOf(e.k); i < 0 ? l.push(e.k) : l.splice(i, 1); b.setAttribute('aria-pressed', i < 0); }, setback: () => { U.step--; render(); }
};
const wonGoal = g => { if (g) { chime(4); show({ text: T('Goal reached: {g}', { g: g.title }), undo: true }); } };
const F = {
  bar: () => { const v = say1.value; if (U.busy) { ctl?.abort(); return; } say1.value = ''; talk(v); },
  item: (d, f) => {
    if (f.dataset.id && !It(f.dataset.id)) return close(); const n = !f.dataset.id, dd = $$('#rd [aria-pressed=true]', f).map(b => +b.dataset.n); close(); change(cap(d.title.trim()) + ' → ' + C.at(isDate(d.date) ? d.date : today(), d.time), () => {
      const it = n ? { id: uid(), done: {} } : It(f.dataset.id), was = !n && !it.repeat && isDone(it, it.date); Object.assign(it, { title: cap(d.title.trim()), date: isDate(d.date) ? d.date : today(), time: d.time || '', dur: clamp(+d.dur || 0, 0, 1440), cat: d.cat, star: !!d.star }); if ($('[name=priv]', f)) { if (d.priv) it.priv = true; else if (it.imp) it.priv = false; else delete it.priv; } if (d.remind === '') delete it.remind; else it.remind = +d.remind;
      if (d.rep) { it.repeat = { ...(it.repeat && it.repeat.f === d.rep ? it.repeat : { n: 1 }), f: d.rep }; if (d.rep === 'w') { it.repeat.days = dd.length ? dd : [dow(it.date)]; let k = 0; while (k++ < 7 && !it.repeat.days.includes(dow(it.date))) it.date = add(it.date, 1); } else delete it.repeat.days; if (isDate(d.until)) it.repeat.until = d.until; else delete it.repeat.until; } else it.repeat = null; if (was && !it.repeat) it.done = { [it.date]: 1 }; if (n) S.items.push(it);
    });
  },
  habit: (d, f) => { close(); if (f.dataset.id && !H(f.dataset.id)) return; change(d.name.trim() + ' → ' + T('Habits'), () => { const h = f.dataset.id ? H(f.dataset.id) : { id: uid(), log: {}, start: today(), len: 0 }; if (+d.len !== h.len) { h.start = today(); delete h.won; } Object.assign(h, { name: d.name.trim(), kind: d.kind, len: +d.len }); if (!f.dataset.id) S.habits.push(h); }); },
  goal: (d, f) => { close(); if (f.dataset.id && !G(f.dataset.id)) return; wonGoal(change(d.title.trim() + ' → ' + T('Goals'), () => { const g = f.dataset.id ? G(f.dataset.id) : { id: uid(), steps: [], now: 0 }; Object.assign(g, { title: d.title.trim(), target: +d.target || 0, unit: d.unit.trim(), by: isDate(d.by) ? d.by : '' }); if (d.now !== undefined) g.now = +d.now || 0; if (!f.dataset.id) S.goals.push(g); return goalWon(g) && g; })); },
  step: (d, f) => { const t = d.t.trim(), id = f.dataset.id; if (!t || !G(id)) return; change(t + ' → ' + G(id).title, () => { G(id).steps.push({ id: uid(), text: t, done: false }); goalWon(G(id)); }); $(`form[data-f=step][data-id="${id}"] input`)?.focus(); }, note: d => { const t = d.t.trim(), l = U.list; if (!t) return; change(cap(t) + ' → ' + T(l), () => { S.notes.push({ id: uid(), list: l, text: cap(t), done: false }); }); $('form[data-f=note] input')?.focus(); }, editnote: (d, f) => { close(); const t = d.t.trim(); if (t && by(S.notes, f.dataset.id)) change(t, () => { by(S.notes, f.dataset.id).text = t; }); },
  newlist: d => { const n = cap(d.t.trim()); close(); if (n) { U.list = S.lists.find(l => l === n || T(l) === n) || n; change(n, () => { if (!S.lists.includes(U.list)) S.lists.push(U.list); }); } }, money: d => { if (+d.amt > 0) change(`${d.kind === 'in' ? '+' : '−'}${C.moneyOf({ amt: +d.amt, cur: d.cur })} → ${T('Money')}`, () => { U.moneyCur = d.cur; S.money.push({ id: uid(), date: isDate(d.date) ? d.date : today(), amt: +d.amt, cur: d.cur || C.myCur(), kind: d.kind, what: cap(d.what.trim() || T(d.kind === 'in' ? 'Income' : 'Other')) }); }); }, steps: d => { if (+d.n > 0) change(plural(+d.n, 'step'), () => { S.steps[today()] = Math.round(+d.n); }); },
  plan: d => { close(); change(T(C.PLANS[d.goal][0]) + ' → ' + T('Monday, Wednesday and Friday at {t}', { t: C.tm(d.time) }), () => { S.items = S.items.filter(i => !i.fit); const t = today(), f = [1, 3, 5].includes(dow(t)) && d.time > nowT() ? t : [1, 2, 3].map(n => add(t, n)).find(x => [1, 3, 5].includes(dow(x))); S.workouts.plan = { goal: d.goal, level: d.level, start: f }; S.items.push({ id: uid(), title: T(C.PLANS[d.goal][0]), date: f, time: d.time, dur: 20, cat: 'sport', repeat: { f: 'w', n: 1, days: [1, 3, 5], until: add(f, 27) }, done: {}, fit: 1 }); }); },
  cycledate: d => { close(); if (isDate(d.t) && d.t <= today()) A.cycle({ d: d.t }); }, planner: async d => { close(); U.people = await post('planner', { name: d.name.trim(), lang: d.lang }); showPeople(); if (U.people.wifi === 'on') A.link({ id: U.people.planners.at(-1).id }); }, set: () => { },
  home: async (d, f) => { const b = $('.pri', f), er = $('#homeerr'); b.disabled = true; er.textContent = T('Checking…'); const x = await link(d.code, device()); if (!x) { close(); showHome(); return; } b.disabled = false; er.textContent = T({ code: 'That code did not work. Make a new one on the laptop and try again.', wait: 'Too many tries. Wait two minutes and make a new code.', net: 'The laptop did not answer. Check the Wi-Fi and that the certificate is installed and trusted.' }[x]); },
  site: async (d, f) => { const r = await post('site', { url: d.url }); if (!r.site) return; U.people.site = r.site; A.phoneapp({ id: f.dataset.id }); },
  pair: async d => { const r = await post('pair', { code: d.code, name: device() }).catch(() => ({ error: 'net' })); if (r.ok) { location.reload(); return; } U.pairErr = r.error === 'wait' ? 'Too many tries. Wait two minutes and make a new code.' : r.error === 'net' ? 'The laptop did not answer. Check the Wi-Fi.' : 'That code did not work. Make a new one on the laptop and try again.'; render(); },
  setup: d => {
    const s = S.settings, u = U.setup; if (U.step === 0) { s.name = d.name.trim(); s.lang = d.lang; setLang(s.lang); s.region = d.region || C.region(); s.cur = d.cur || C.myCur(); } if (U.step === 1) u.about = d.about.trim(); if (U.step < 2) { U.step++; render(); return; }
    s.water = clamp(Math.round(+d.water) || 8, 1, 20); s.sleep = clamp(+d.sleep || 8, 4, 12); s.about = [u.life?.length ? 'Days are filled with: ' + u.life.join(', ') + '.' : '', u.about].filter(Boolean).join(' '); s.ready = true; for (const l of ['Groceries', 'Home', 'Ideas']) if (!S.lists.includes(l)) S.lists.push(l); for (const h of u.habits || []) apply({ type: 'add_habit', title: T(h) }); S.days[today()] = 1; U.view = 'today'; C.award(); save(); chrome(); document.body.classList.remove('bare'); render(); findModels();
  }
};
const device = () => { const a = navigator.userAgent; return /iPhone/.test(a) ? 'iPhone' : /iPad/.test(a) || (/Macintosh/.test(a) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(a) ? (a.match(/Android[^;]*;\s*([^;)]+)/)?.[1].replace(/\s*Build.*/, '').replace(/^K$/, 'Android') || 'Android') : T('Computer'); };

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { e.preventDefault(); const fn = A[b.dataset.a]; if (fn && !b.disabled) fn(b.dataset, b); } else if (e.target === dlg && !fit) close(); });
document.addEventListener('submit', e => { const f = e.target.closest('[data-f]'); if (!f) return; e.preventDefault(); F[f.dataset.f](Object.fromEntries(new FormData(f)), f); });
document.addEventListener('input', e => { if (e.target.id === 'sleepr') { const v = +e.target.value, c = 2 * Math.PI * 62; $('#dialv').textContent = C.num(v); $('#dial .vl').setAttribute('stroke-dasharray', `${c * v / 12} ${c}`); } });
document.addEventListener('change', e => {
  const t = e.target, n = t.name, v = t.value, f = t.closest('form[data-f]'); if (t.id === 'sleepr') return change(T('Sleep') + ' → ' + C.num(+v) + ' ' + T('h'), () => { if (+v) S.sleep[today()] = +v; else delete S.sleep[today()]; }); if (t.id === 'slidenext') { const it = It(t.dataset.id); if (+v > 85 && it) { chime(3); change(it.title + ' → ' + T('done'), () => tick(it, t.dataset.d, true)); } else t.value = 0; return; } if (t.id === 'slidedone') { if (+v > 85) logWorkout(S.workouts.plan ? Math.max(5, Math.round(C.secs(C.session()) / 60)) : 20); else t.value = 0; return; }
  if (n === 'rate') return change(T('Rate saved'), () => { const m = C.myCur(), c = t.dataset.rate, r = S.settings.rates; if (r[c]) delete r[c][m]; r[m] = { ...r[m] }; if (+v > 0) r[m][c] = +v; else delete r[m][c]; });
  if (!f) return; if (f.dataset.f === 'item' && n === 'rep') { const r = $('#rd', f); r.hidden = v !== 'w'; if (v === 'w' && !$('[aria-pressed=true]', r)) $(`[data-n="${dow(isDate(f.elements.date.value) ? f.elements.date.value : today())}"]`, r).setAttribute('aria-pressed', true); }
  if (f.dataset.f === 'setup' && n === 'lang') { S.settings.lang = v; S.settings.name = f.elements.name.value; S.settings.region = f.elements.region.value; S.settings.cur = f.elements.cur.value; setLang(v); chrome(); render(); }
  if (f.dataset.f === 'setup' && n === 'region') f.elements.cur.value = curOf(v);
  if (f.dataset.f === 'set' && n) change(T('Setting changed'), () => { const s = S.settings, L = { water: [1, 20], sleep: [4, 12], steps: [500, 50000], remind: [0, 60] }; if (L[n]) s[n] = clamp(+v || L[n][0], ...L[n]); else if (n === 'cyclen') S.cycle.len = clamp(+v || 28, 18, 45); else if (n === 'cycper') S.cycle.period = clamp(+v || 5, 2, 10); else if (n === 'provider') { s.provider = v; s.url = v === 'ollama' ? 'http://localhost:11434' : 'http://localhost:1234'; s.model = ''; } else s[n] = v.trim(); if (n === 'lang') { setLang(v); } }); if (f.dataset.f === 'set') { if (n === 'region') { render(); } if (n === 'lang') { chrome(); render(); show({ done: [T('Setting changed')], undo: true, brief: true }); } if (['provider', 'url', 'model'].includes(n)) findModels().then(render); }
});
document.addEventListener('pointerdown', e => { const d = e.target.closest('#dial'); if (!d) return; const set = ev => { const b = d.getBoundingClientRect(), a = Math.atan2(ev.clientX - b.x - b.width / 2, b.y + b.height / 2 - ev.clientY), v = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 24) / 2, r = $('#sleepr'); if (r) { r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); } }; set(e); d.setPointerCapture(e.pointerId); d.onpointermove = set; d.onpointerup = () => { d.onpointermove = d.onpointerup = null; $('#sleepr')?.dispatchEvent(new Event('change', { bubbles: true })); }; });
document.addEventListener('keydown', e => { const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName); if ((e.key === '/' && !typing) || (e.key === 'k' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); say1.focus(); } else if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !(typing && document.activeElement.value)) { e.preventDefault(); undo(); } else if (e.key === 'Escape' && !dlg.open) { if (U.busy) ctl?.abort(); else if (U.feed) show(null); } });

// ---------- clock and reminders ----------
const seen = new Set(); let dayNow = today(), minNow = '';
function beat() {
  const t = today(), n = nowT(); if (net.state === 'ok') Pic.sendUp(S.settings.pic?.id); if (!S.settings.ready) return; if (t !== dayNow) { dayNow = t; U.sel = U.cur = t; } if (!S.days[t]) { S.days[t] = 1; const w = C.award(); save(); if (w.length) celebrate(w); }
  if (n !== minNow) { minNow = n; look(); const f = document.activeElement, typing = f === say1 ? !document.body.moveBefore : f?.matches('#view :is(input:not([type=range]),textarea,select)'); if (U.view === 'today' && !dlg.open && !typing && !$('.slider input:active')) render(); }
  for (const day of [t, add(t, 1)]) for (const i of agenda(day)) { if (!i.time || isDone(i, day)) continue; const lead = i.remind ?? S.settings.remind, left = mins(i.time) - mins(n) + (day === t ? 0 : 1440), k = i.id + day + i.time; if (lead < 0 || left > lead || left < -1 || seen.has(k)) continue; seen.add(k); const w = left > 0 ? (left > 120 ? C.at(day, i.time) : T('in {n} min', { n: left })) : T('now'); show({ text: `${i.title}, ${w}` }); chime(3); if ('Notification' in window && Notification.permission === 'granted') try { new Notification(i.title, { body: `${i.time}, ${w}`, tag: k, icon: './img/icon.svg' }); } catch { } }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { beat(); if (S.settings.pic && figBox && !figBox.classList.contains('live')) redraw(); } }); let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (['week', 'cal'].includes(U.view) && !$('#view').contains(document.activeElement)) render(); }, 200); });

// ---------- begin ----------
const ok = await start(() => { setLang(S.settings.lang); if (S.settings.ready && U.view === 'setup') { U.view = 'today'; document.body.classList.remove('bare'); } showShares(); showHome(); if (dlg.open && !dlg.dataset.part) return; if (net.alone && U.view === 'settings') return; chrome(); render(); }, () => { showHome(); if (net.state === 'pair') { U.view = 'pair'; document.body.classList.add('bare'); render(); } netLine(); });
setLang(ok ? S.settings.lang : net.lang || (navigator.language.startsWith('ru') ? 'ru' : 'en')); if (!ok) { U.view = 'pair'; document.body.classList.add('bare'); } else if (!S.settings.ready) { U.view = net.alone && /iPhone|iPod/.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches ? 'install' : 'setup'; document.body.classList.add('bare'); }
chrome(); render(); document.body.classList.add('up'); if (ok && S.settings.ready) { beat(); findModels().then(() => { if (U.view === 'coaches' || U.view === 'settings') render(); }); } setInterval(beat, 5000); if (net.state === 'offline' && !ok) setInterval(() => fetch('/api/hello', { headers: { 'X-Dinchariya': '1' } }).then(r => r.ok && location.reload()).catch(() => { }), 5000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => { });
window.dinchariya = { U, C, talk, undo, change, openICS, openBackup, render, get S() { return S; }, givePic, past };
