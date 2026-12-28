// Listening and speaking. Listens on the device itself when the browser can; otherwise uses the browser's speech service.
import { S, region } from './core.js';
import { lang } from './i18n.js';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const EN = ['en-US', 'en-GB', 'en-IN', 'en-AU', 'en-CA', 'en-NZ', 'en-ZA', 'en-SG', 'en-PH', 'en-KE', 'en-NG'];
const accent = () => { const r = 'en-' + region(); return EN.includes(r) ? r : (navigator.languages || []).find(l => EN.includes(l)) || 'en-GB'; };
export const sayLang = () => lang() === 'ru' ? 'ru-RU' : /^en/.test(S.settings.voice) ? S.settings.voice : accent();
export const voiceLang = () => S.settings.voice || (lang() === 'ru' ? 'ru-RU' : accent());
export const canListen = !!SR && isSecureContext;
const localFor = l => /^en-/.test(l) && l !== 'en-US' ? [l, 'en-US'] : [l];
export async function onDevice(l = voiceLang()) { // 'available', 'downloadable' or ''
  if (!SR?.available) return ''; for (const x of localFor(l)) try { const a = await SR.available({ langs: [x], processLocally: true }); if (a === 'available') return 'available:' + x; if (a !== 'unavailable') return a + ':' + x; } catch { } return '';
}
export const getOnDevice = l => SR.install({ langs: [l], processLocally: true });
let rec = null;
export async function listen({ text, end, error }) {
  if (rec) { rec.stop(); return; } if (!canListen) { error('none'); return; }
  const r = rec = new SR(); r.lang = voiceLang(); r.interimResults = true; r.maxAlternatives = 1;
  try { const a = await onDevice(); if (a.startsWith('available:')) { r.lang = a.slice(10); r.processLocally = true; } } catch { }
  let said = ''; r.onresult = e => { said = [...e.results].map(x => x[0].transcript).join(' ').trim(); text(said); };
  r.onerror = e => { if (e.error !== 'aborted' && e.error !== 'no-speech') error(e.error); }; r.onend = () => { rec = null; end(said); };
  try { r.start(); } catch { rec = null; error('none'); end(''); }
}
export const listening = () => !!rec;
export function speak(t, { l, on, off } = {}) {
  try { const u = new SpeechSynthesisUtterance(t); u.lang = l || (/[\u0900-\u097F]/.test(t) ? 'hi-IN' : /[\u0400-\u04FF]/.test(t) ? 'ru-RU' : sayLang()); const v = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').startsWith(u.lang.slice(0, 2))); u.voice = v.find(x => x.localService && x.lang.replace('_', '-') === u.lang) || v.find(x => x.localService) || null; if (on) u.onstart = on; if (off) u.onend = u.onerror = off; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { off && off(); }
}
export const hush = () => { try { speechSynthesis.cancel(); } catch { } };
let ac; export function chime(n = 3) { if (!S.settings.sound) return; try { ac = ac || new AudioContext(); [523, 659, 784, 1047].slice(0, n).forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .13; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.06, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 1); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1); }); } catch { } }
