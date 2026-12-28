// Talks to the AI model on this laptop (Ollama or LM Studio). Phones reach it through the laptop.
import { S, DN, CATS, TYPES, today, add, dow, nowT, agenda, isDone, norm, money, moneyOf, restSay, total, myCur, MOODS, diff, planWeek, PLANS, cap } from './core.js';
import { lang } from './i18n.js';
import { curIn } from './parse.js';
import { net } from './store.js';

const fetch = (...a) => net.alone ? Promise.reject(new TypeError('alone')) : globalThis.fetch(...a);   // no laptop, no AI: nothing leaves the phone

export const AI = { ok: false, models: [], err: 'checking', speed: 0 };
export const isLocal = m => !/cloud$/i.test(m.name || m);
const usable = m => !/embed|bge-|minilm|rerank|whisper/i.test(m.name), ol = () => S.settings.provider === 'ollama';
const via = to => '/api/ai?base=' + encodeURIComponent(S.settings.url.replace(/\/+$/, '').replace(/\/v1$/, '')) + '&to=' + encodeURIComponent(to), H = { 'X-Dinchariya': '1' };

export async function findModels() {
  AI.ok = false; AI.err = ''; const c = new AbortController(), k = setTimeout(() => c.abort(), 6000);
  try {
    const r = await fetch(via(ol() ? '/api/tags' : '/v1/models'), { headers: H, signal: c.signal }); if (!r.ok) throw Error('HTTP ' + r.status); const j = await r.json();
    AI.models = (ol() ? (j.models || []).map(m => ({ name: m.name || m.model, size: m.size || 0 })) : (j.data || []).map(m => ({ name: m.id, size: 0 }))).filter(m => m.name && usable(m));
    AI.model = AI.models.some(m => m.name === S.settings.model) ? S.settings.model : '';
    if (!AI.model) { const L = AI.models.filter(isLocal), big = L.filter(m => m.size > 1.5e9 && m.size < 9e9).sort((a, b) => b.size - a.size); AI.model = (big[0] || L[0] || { name: '' }).name; }   // never picks an online model by itself
    AI.ok = !!AI.model; if (!AI.ok) AI.err = 'none';
  } catch { AI.models = []; AI.err = 'offline'; } finally { clearTimeout(k); }
  return AI.ok;
}

const props = { type: { type: 'string' }, title: { type: 'string' }, date: { type: 'string' }, time: { type: 'string' }, duration_min: { type: 'number' }, repeat: { type: 'string', enum: ['none', 'daily', 'weekly', 'monthly', 'yearly'] }, days: { type: 'array', items: { type: 'string', enum: DN }, maxItems: 7 }, category: { type: 'string', enum: Object.keys(CATS) }, list: { type: 'string' }, amount: { type: 'number' }, unit: { type: 'string' } };
export const schema = (types = TYPES, max = 12) => ({ type: 'object', properties: { reply: { type: 'string' }, actions: { type: 'array', maxItems: max, items: { type: 'object', properties: { ...props, type: { type: 'string', enum: types } }, required: ['type', 'title'] } } }, required: ['reply', 'actions'] });

// the "reply" text as far as it has been written
export const partial = t => { const i = t.search(/"reply"\s*:\s*"/); if (i < 0) return ''; const s = t.slice(i).replace(/^"reply"\s*:\s*"/, ''); let o = ''; for (let k = 0; k < s.length; k++) { if (s[k] === '"') break; if (s[k] === '\\') { const n = s[++k]; if (n === undefined) break; if (n === 'u') { if (s.length < k + 5) break; o += String.fromCharCode(parseInt(s.substr(k + 1, 4), 16)); k += 4; } else o += n === 'n' ? '\n' : n === 't' ? ' ' : n; } else o += s[k]; } return o; };
const clean = t => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, '');
export function readJSON(t) { t = clean(t); const i = t.indexOf('{'), j = t.lastIndexOf('}'); if (i >= 0 && j > i) try { const o = JSON.parse(t.slice(i, j + 1)); if (o && typeof o === 'object') return { reply: typeof o.reply === 'string' ? o.reply.trim() : '', actions: Array.isArray(o.actions) ? o.actions : [] }; } catch { } const p = partial(t); return p ? { reply: p, actions: [] } : null; }

export async function ask(system, messages, { onText, signal, format = schema(), limit = 700 } = {}) {
  const msgs = [{ role: 'system', content: system }, ...messages], t0 = performance.now();
  const body = plain => ol() ? { model: AI.model, messages: msgs, stream: true, format, keep_alive: '15m', options: { temperature: .3, num_ctx: 4096, num_predict: limit }, ...(plain ? {} : { think: false }) } : { model: AI.model, messages: msgs, stream: true, temperature: .3, max_tokens: limit, ...(plain ? {} : { response_format: { type: 'json_schema', json_schema: { name: 'planner', strict: false, schema: format } } }) };
  const go = plain => fetch(via(ol() ? '/api/chat' : '/v1/chat/completions'), { method: 'POST', headers: { 'Content-Type': 'application/json', ...H }, body: JSON.stringify(body(plain)), signal });
  let r = await go(false); if (r.status === 400) r = await go(true); if (r.status === 502) throw new TypeError('offline'); if (!r.ok) { let e = ''; try { e = (await r.text()).slice(0, 200); } catch { } throw Error(e || 'HTTP ' + r.status); }
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', out = '';
  for (; ;) {
    const { value, done } = await rd.read(); buf += done ? dec.decode() : dec.decode(value, { stream: true }); const ls = buf.split('\n'); buf = done ? '' : ls.pop();
    for (let l of ls) { l = l.trim(); if (!l) continue; if (l.startsWith('data:')) l = l.slice(5).trim(); if (l === '[DONE]') continue; let j; try { j = JSON.parse(l); } catch { continue; } if (j.error) throw Error(j.error.message || j.error); out += (ol() ? j.message?.content : j.choices?.[0]?.delta?.content) || ''; onText && onText(partial(clean(out))); }
    if (done) break;
  }
  AI.speed = (performance.now() - t0) / 1000; return readJSON(out);
}
export function warm() { if (AI.ok && ol()) fetch(via('/api/chat'), { method: 'POST', headers: { 'Content-Type': 'application/json', ...H }, body: JSON.stringify({ model: AI.model, messages: [], keep_alive: '15m', options: { num_ctx: 4096 } }) }).catch(() => { }); }

// ---------- what the model is told ----------
const LANG = () => lang() === 'ru' ? 'Reply in Russian, in natural, warm, simple Russian. Titles in Russian too.' : 'Reply in the language the user wrote in (English, Hindi, Hinglish or Russian).';
export function context(full) {
  const t = today(), n = nowT(), L = [`Now: ${DN[dow(t)]} ${t} ${n}.`, 'Dates: ' + Array.from({ length: 14 }, (_, i) => `${i === 0 ? 'today ' : i === 1 ? 'tomorrow ' : ''}${DN[dow(add(t, i))].slice(0, 3)}=${add(t, i)}`).join(', ')];
  for (let i = 0; i < (full ? 5 : 3); i++) { const d = add(t, i), a = agenda(d); L.push(`Plan ${i ? DN[dow(d)] : 'today'}: ` + (a.length ? a.slice(0, 12).map(x => (x.time ? x.time + ' ' : '') + x.title + (isDone(x, d) ? ' (done)' : '')).join('; ') : 'empty')); }
  if (S.habits.length) L.push('Habits: ' + S.habits.slice(0, 10).map(h => h.name + (h.len ? ` (${Object.keys(h.log).filter(d => d >= h.start).length} of ${h.len} days)` : '') + (h.log[t] ? ' done today' : '')).join('; '));
  if (S.goals.length) L.push('Goals: ' + S.goals.slice(0, 6).map(g => g.title + (g.target ? ` ${g.now}/${g.target} ${g.unit}` : '') + (g.by ? ` by ${g.by}` : '')).join('; '));
  L.push('Lists: ' + S.lists.join(', '), `Today: water ${S.water[t] || 0}/${S.settings.water} glasses, sleep ${S.sleep[t] ? S.sleep[t] + ' h' : 'not logged'}, mood ${S.mood[t] || 'not logged'}.`);
  if (full) { const w = Array.from({ length: 7 }, (_, i) => add(t, -i)), sl = w.map(d => S.sleep[d]).filter(Boolean); if (sl.length > 1) L.push(`Sleep this week: ${sl.join(', ')} h.`); const mo = w.map(d => S.mood[d]).filter(Boolean); if (mo.length > 1) L.push('Moods this week: ' + mo.join(', ')); if (S.workouts.plan) L.push(`Workout plan: ${PLANS[S.workouts.plan.goal][0]}, week ${planWeek()} of 4, ${S.workouts.log.filter(l => diff(l.date, t) < 7).length} workouts in 7 days.`); }
  return L.join('\n');
}
const about = () => S.settings.name || S.settings.about ? `About the user: ${S.settings.name} ${S.settings.about}`.trim() : '';
const RULES = () => `${about()}
${LANG()}
Answer with JSON: "reply" (plain words, no markdown) and "actions" (may be empty).
Action types: add_event (title, date, time, duration_min, category, repeat, days), complete (title), move (title, date, time), delete (title), water (amount = glasses), sleep (amount = hours), mood (title), add_habit (title, amount = challenge days 5-31), note (title, list), expense or income (amount, title, unit = currency code such as USD if the user named one), add_goal (title, amount = target, unit), goal_progress (title, amount), read (amount = minutes), workout (title, amount = minutes), easy_day (makes today lighter), late (amount = minutes to shift today).
Copy dates from the Dates line as YYYY-MM-DD. Times are 24-hour HH:MM. Leave out what the user did not say. Titles are short, without dates or times. Never invent events.`;
export const sysDay = () => `You are the planner inside the user's own day planner. If they tell you things, turn each one into one action and reply in at most 6 words. If they ask a question, answer it from the plan below in 1 to 3 short sentences with no actions.
${RULES()}
Hindi "kal" means tomorrow for plans and yesterday for things already done.
${context()}
Example. User: "had 2 glasses of water and parso shaam 5 baje dentist" -> {"reply":"Done.","actions":[{"type":"water","title":"","amount":2},{"type":"add_event","title":"Dentist","date":"${add(today(), 2)}","time":"17:00","category":"personal"}]}`;

export const COACHES = [
  ['day', 'Day planner', 'Shapes a realistic day', 'You help plan realistic days. Leave gaps and time for the user. Suggest at most 5 things.', ['Plan my morning', 'Look back at my day', 'I feel overwhelmed']],
  ['study', 'Study', 'Revision, one block at a time', 'You are a study coach. Use short blocks, active recall, spaced repetition and practice questions. For medical facts, tell the user to check their official source.', ['Plan 3 study blocks this week', 'Quiz me']],
  ['lang', 'Languages', 'Ten minutes a day', 'You are a patient language coach. Give one tiny exercise at a time, correct mistakes gently, and use the language being learned with a short translation.', ['Give me one small exercise', 'Practise a café conversation']],
  ['teach', 'Teaching', 'Lesson ideas for students', 'You help plan one-to-one online language lessons: conversation, films, books, big questions. Give concrete questions and activities.', ['Plan a 45-minute lesson', 'Five warm-up questions']],
  ['fit', 'Fitness', 'Workouts that fit your week', 'You are a careful fitness coach for home workouts. Ask about injuries first. Increase slowly. If there is pain, tell the user to stop and see a professional.', ['A 20-minute workout for today', 'Fit three workouts into my week']],
  ['pilates', 'Pilates', 'Core, posture and breath', 'You are a pilates and mobility coach. Give short mat sequences with breathing cues. Ask about back or neck problems first.', ['A 10-minute evening sequence', 'Help my posture']],
  ['sleep', 'Sleep', 'Slower evenings', 'You are a sleep coach. Help with a wind-down routine and steady wake times. Never suggest medicines, supplements or doses. For lasting problems, suggest a doctor.', ['Help me fall asleep earlier', 'Plan a wind-down for tonight']],
  ['food', 'Food', 'Simple meals, no diets', 'You help with simple home meals, water and shopping lists. Never give calorie numbers, calorie targets, fasting plans, strict diets or supplement doses. If the user describes distress about eating, be kind and suggest talking to a doctor or someone they trust.', ['What can I cook tonight?', 'Make a shopping list']],
  ['money', 'Money', 'Where it goes, what to keep', 'You help with budgeting and spending habits in the user’s currency. No investment, tax or legal advice.', ['Where did my money go?', 'Plan a weekly money check']],
  ['home', 'Home', 'Small jobs, tidy space', 'You break home chores into 10 to 20 minute jobs spread over the week.', ['Tidy in 15 minutes', 'Spread chores over the week']],
  ['style', 'Style', 'Outfits from what you own', 'You suggest outfits from clothes the user already owns. Ask about the occasion and weather. Never comment on body shape or weight.', ['What should I wear to work?', 'A small capsule for travel']],
  ['content', 'Content', 'Ideas, scripts, rhythm', 'You help with content ideas, hooks, short scripts and a posting rhythm. Never invent facts or results.', ['Three ideas for this week', 'Write a 20-second hook']]];
export const coach = k => COACHES.find(c => c[0] === k);
export const sysCoach = c => `You are the ${c[1]} coach inside the user's own planner. ${c[3]}
Be warm and practical, 2 to 5 short sentences. Ask one question if you need to know something. Never blame or scold. You are an AI, not a doctor, lawyer or financial adviser. When the user wants a plan, put each thing they could add into "actions"; they approve each one first, so say "I can add", never "I added". Use free times that do not clash with the plan.
${RULES()}
${context(true)}${c[0] === 'money' ? '\nMoney this month: ' + moneySum() : ''}${c[0] === 'sleep' ? `\nSleep goal: ${S.settings.sleep} h.` : ''}`;
export const moneySum = () => { const m = today().slice(0, 7), x = S.money.filter(e => e.date.startsWith(m)), s = k => { const o = total(x.filter(e => e.kind === k)), r = restSay(o.rest); return money(o.mine) + (r ? ' + ' + r : ''); }; return `main currency ${myCur()}. in ${s('in')}, out ${s('out')}. Entries: ${x.slice(-15).map(e => `${e.what} ${e.kind === 'in' ? '+' : '-'}${moneyOf(e)}`).join('; ') || 'none'}`; };

// ---------- checking what came back ----------
// A small model is weak at date sums, so when the sentence itself says the day or time clearly, the sentence wins.
export function check(r, h, text = '') {
  const hasTime = /\d|morning|evening|night|noon|afternoon|subah|shaam|sham|raat|dopahar|सुबह|शाम|रात|दोपहर|утр|вечер|ноч|дн[её]м|полдень/i.test(text);
  const n0 = nowT(), said = !text || text.includes(n0) || /\bnow\b|abhi|сейчас/i.test(text);
  const acts = (r?.actions || []).map(a => { const x = a && typeof a === 'object' ? { ...a } : {}; if (x.repeat === 'none') delete x.repeat; if (x.date === '' || /^(none|null|today)$/i.test(x.date || '')) x.date = /today/i.test(x.date || '') ? today() : undefined; if (['add_event', 'move'].includes(x.type) && h && (r.actions.length === 1)) { if (h.date) x.date = h.date; if (h.time) x.time = h.time; if (h.rep) x.rep = h.rep; if (!h.time && x.time && !hasTime) delete x.time; } if (x.time === n0 && !said) delete x.time; if (x.type === 'note' && !x.title) return null; if (['expense', 'income'].includes(x.type) && text) x.cur = curIn(text) || x.cur; return norm(x); }).filter(Boolean);
  return acts.map(a => a.title ? { ...a, title: cap(a.title) } : a);
}
export const sysSteps = () => `You split a goal into 5 to 7 small, concrete steps in order. Each step takes under an hour. Return each step as an action of type "note" with a short "title". Reply with one short sentence. ${LANG()} ${about()}`;
