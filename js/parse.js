// Understands everyday sentences with plain code, instantly, in English, Hinglish, Hindi and Russian.
// Other languages are first turned into simple English time words; names and titles stay as written.
import { CURRE, curFrom } from './world.js';
import { myCur, monthFirst, commaDecimal, S, DN, MN, P2, D, iso, today, add, dow, monday, nowT, isDate, closest, findItem, norm, words, cap } from './core.js';

const B = '(?<![\\p{L}\\p{M}\\p{N}])', E = '(?![\\p{L}\\p{M}\\p{N}])';
const X = (s, f = 'giu') => new RegExp(B + '(?:' + s + ')' + E, f);

// ---------- Hindi script to Hinglish ----------
const HI = [['आज', 'aaj'], ['कल', 'kal'], ['परसों', 'parso'], ['सुबह', 'subah'], ['शाम', 'shaam'], ['रात', 'raat'], ['दोपहर', 'dopahar'], ['बजे', 'baje'], ['साढ़े', 'sadhe'], ['सवा', 'sava'], ['पौने', 'paune'], ['को', 'ko'], ['और', 'aur'], ['पानी', 'pani'], ['गिलास', 'glass'], ['पिया', 'piya'], ['पी', 'pi'], ['लिया', 'liya'], ['सोया', 'soya'], ['सोयी', 'soyi'], ['सोई', 'soyi'], ['घंटे', 'ghante'], ['घंटा', 'ghanta'], ['मिनट', 'minute'], ['रुपये', 'rupaye'], ['रुपए', 'rupaye'], ['खर्च', 'kharch'], ['किए', 'kiye'], ['किये', 'kiye'], ['किया', 'kiya'], ['हुए', 'hue'], ['पर', 'par'], ['में', 'mein'], ['हर', 'har'], ['दिन', 'din'], ['रोज़', 'roz'], ['रोज', 'roz'], ['सोमवार', 'somvar'], ['मंगलवार', 'mangalvar'], ['बुधवार', 'budhvar'], ['गुरुवार', 'guruvar'], ['शुक्रवार', 'shukravar'], ['शनिवार', 'shanivar'], ['रविवार', 'ravivar'], ['लाना', 'lana'], ['खरीदना', 'kharidna'], ['है', 'hai'], ['था', 'tha'], ['थी', 'thi'], ['गया', 'gaya'], ['गयी', 'gayi'], ['गई', 'gayi'], ['एक', 'ek'], ['दो', 'do'], ['तीन', 'teen'], ['चार', 'char'], ['पांच', 'paanch'], ['पाँच', 'paanch'], ['छह', 'chhe'], ['सात', 'saat'], ['आठ', 'aath'], ['नौ', 'nau'], ['दस', 'das']];
const hiMap = new Map(HI);
const HN = { ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6, chhah: 6, saat: 7, sat: 7, aath: 8, aat: 8, nau: 9, das: 10, dus: 10, gyarah: 11, barah: 12 };
const HD = { som: 'Monday', mangal: 'Tuesday', budh: 'Wednesday', guru: 'Thursday', brihaspati: 'Thursday', shukra: 'Friday', shukr: 'Friday', shani: 'Saturday', ravi: 'Sunday', itvaar: 'Sunday', itwar: 'Sunday' };
const HDRE = '(som|mangal|budh|guru|brihaspati|shukra?|shani|ravi)(?:vaar|var|waar|war)|(itvaar|itwar)';
// "kal" is both yesterday and tomorrow in Hindi: a verb in the past decides
const PAST = X('tha|thi|kiya|kiye|kari|gaya|gayi|gaye|piya|piye|soya|soyi|khaya|khayi|khaye|liya|liye|hua|hui|hue|diya|mila|mili|mile|aaya|aayi|padha|padhi|dekha|spent|slept|drank|paid|read|did|went|ate|had|walked|ran|finished', 'iu');
const HINTS = X('subah|savere|shaam|sham|raat|dopahar|baje|kal|parso|parson|aaj|roz|rozana|agle|weekend me|weekend mein|weekend pe|pani|paani|ghante|ghanta|kharch|rupaye|lana|laana|kharidna|karna|karni|karne|jana|hai|piya|soya|soyi|' + HDRE, 'iu');

function hinglish(s) {
  if (!HINTS.test(s)) return s; const past = PAST.test(s); let r = s;
  const H = '(\\d{1,2}|' + Object.keys(HN).join('|') + ')', n = x => HN[x.toLowerCase()] ?? +x, part = { subah: 'am', savere: 'am', shaam: 'pm', sham: 'pm', dopahar: 'noon', raat: 'night' };
  const clock = (q, h, m, p) => { let M = +(m || 0), hh = n(h); q = (q || '').toLowerCase(); if (q === 'sadhe') M = 30; if (q === 'sava') M = 15; if (q === 'paune') { hh = hh - 1 || 12; M = 45; } const z = part[(p || '').toLowerCase()]; const ap = z === 'am' ? 'am' : z === 'pm' ? 'pm' : z === 'noon' ? (hh === 11 ? 'am' : 'pm') : z === 'night' ? (hh === 12 || hh < 4 ? 'am' : 'pm') : ''; return ap ? ` at ${hh}:${P2(M)} ${ap} ` : M ? ` at ${hh >= 1 && hh <= 7 ? hh + 12 : hh}:${P2(M)} ` : ` at ${hh} `; };
  r = r.replace(X(`(?:main\\s*)?(?:raat\\s*(?:ko|mein|me)?\\s*)?(?:main\\s*)?${H}(?:[.,](5))?\\s*ghante?\\s*(?:hi\\s*)?(?:soya|soyi|so)(?:\\s*(?:tha|thi|hu|hoon))?`), (_, h, d) => ` slept ${n(h)}${d ? '.5' : ''} hours `);
  r = r.replace(X(`(subah|savere|shaam|sham|raat|dopahar)\\s*(?:ko|ke|mein|me)?\\s*(sadhe|sava|paune)?\\s*${H}(?:[:.](\\d\\d))?\\s*(?:baje|bje)?`), (_, p, q, h, m) => clock(q, h, m, p));
  r = r.replace(X(`(sadhe|sava|paune)?\\s*${H}(?:[:.](\\d\\d))?\\s*(?:baje|bje)(?:\\s*(subah|savere|shaam|sham|raat|dopahar))?(?:\\s*(?:ko|se))?`), (_, q, h, m, p) => clock(q, h, m, p));
  r = r.replace(X(`har\\s+(?:${HDRE})(?:\\s*ko)?`), (_, a, b) => ' every ' + HD[(a || b).toLowerCase()] + ' ').replace(X(`(?:${HDRE})(?:\\s*ko)?`), (_, a, b) => ' ' + HD[(a || b).toLowerCase()] + ' ');
  r = r.replace(X('weekend\\s+(?:mein|me|pe|par|ko)'), ' this weekend ').replace(X('agle (?:hafte|week)'), ' next week ').replace(X('agle (?:mahine|month)'), ' next month ').replace(X('har din|har roz|rozana|roz'), ' every day ').replace(X('har hafte'), ' every week ').replace(X('har mahine'), ' every month ');
  r = r.replace(X('kal'), past ? ' yesterday ' : ' tomorrow ').replace(X('parso|parson'), past ? add(today(), -2) : ' day after tomorrow ').replace(X('aaj'), ' today ');
  r = r.replace(X(`${H}\\s*(?:glass|gilaas)\\s*(?:pani|paani)?(?:\\s*(?:piya|piye|pi|liya|liye|hai))*`), (_, h) => ` drank ${n(h)} glasses of water `).replace(X('(?:pani|paani)\\s*(?:piya|pi liya|pi)(?:\\s*hai)?'), ' drank water ');
  r = r.replace(X(`(\\d[\\d,.]*)\\s*(${CURRE})?\\s*(.+?)\\s*(?:pe|par|mein|me|ke liye)\\s*(?:kharch|kharcha)(?:\\s*(?:kiye|kiya|hue|hua|ho gaye))?`), (_, n, c, t) => ` spent ${n} ${c || ''} on ${t} `).replace(X(`(.+?)\\s*(?:pe|par|mein|me)\\s*(\\d[\\d,.]*)\\s*(${CURRE})?\\s*(?:kharch|kharcha|lage|diye)(?:\\s*(?:kiye|kiya|hue|hua))?`), (_, t, n, c) => ` spent ${n} ${c || ''} on ${t} `).replace(X(`(\\d[\\d,.]*)\\s*(${CURRE})?\\s*(?:kharch|kharcha)(?:\\s*(?:kiye|kiya|hue|hua))?`), (_, n, c) => ` spent ${n} ${c || ''} `);
  r = r.replace(X('(.+?)\\s+(?:lana|laana|kharidna|kharidni|kharidne|leke aana)(?:\\s*hai)?'), (_, t) => ' buy ' + t.trim() + ' ');
  r = r.replace(X('(\\d+)\\s*(?:minute|min)\\s*(?:late|der)(?:\\s*(?:hu|hoon|ho gaya|ho gayi|hai))?'), ' $1 minutes late ').replace(X('(?:main\\s*)?(?:bahut\\s*)?(?:thak gaya|thak gayi|thaka hua|thaki hui)(?:\\s*(?:hu|hoon))?'), ' feeling tired ');
  if (!/slept/.test(r)) r = r.replace(X('(?:subah|savere)(?:\\s*(?:ko|ke|mein|me))?'), ' morning ').replace(X('(?:shaam|sham)(?:\\s*(?:ko|ke|mein|me))?'), ' evening ').replace(X('dopahar(?:\\s*(?:ko|ke|mein|me))?'), ' afternoon ').replace(X('raat(?:\\s*(?:ko|ke|mein|me))?'), ' at 21:00 ');
  r = r.replace(X('(?:karna|karni|karne|jana|jaana|dena|deni|lena|leni|hona|padhna)\\s*hai|hai|hoon|karna|karni|mujhe|mere ko'), ' ');
  return r.replace(/\s+/g, ' ').replace(/\s+(?:ko|ki|ka|ke)\s*$/iu, '').trim();
}

// ---------- Russian ----------
const RN = { 'один': 1, 'одну': 1, 'одна': 1, 'два': 2, 'две': 2, 'три': 3, 'четыре': 4, 'пять': 5, 'шесть': 6, 'семь': 7, 'восемь': 8, 'девять': 9, 'десять': 10, 'одиннадцать': 11, 'двенадцать': 12, 'полчаса': .5 };
const RND = '(\\d{1,2}|' + Object.keys(RN).slice(0, 14).join('|') + ')', rn = x => RN[x.toLowerCase()] ?? +x;
const HALF = ['перв', 'втор', 'треть', 'четв[её]рт', 'пят', 'шест', 'седьм', 'восьм', 'девят', 'десят', 'одиннадцат', 'двенадцат'];
const RD = [['воскресень[а-яё]*', 'Sunday'], ['понедельник[а-яё]*', 'Monday'], ['вторник[а-яё]*', 'Tuesday'], ['сред(?:а|у|ы|е|ам)', 'Wednesday'], ['четверг[а-яё]*', 'Thursday'], ['пятниц[а-яё]*', 'Friday'], ['суббот[а-яё]*', 'Saturday']];
const RM = ['январ', 'феврал', 'март', 'апрел', 'ма[йя]', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр'];
function russian(s) {
  if (!/[а-яё]/i.test(s)) return s; let r = s;
  const ap = p => { p = (p || '').toLowerCase(); return /^утр/.test(p) ? 'am' : /^(вечер|дня|днём|днем)/.test(p) ? 'pm' : /^ноч/.test(p) ? 'n' : ''; };
  const clock = (h, m, p) => { h = rn(h); const z = ap(p), q = z === 'n' ? (h === 12 || h < 5 ? 'am' : 'pm') : z; return q && h <= 12 ? ` at ${h}:${m || '00'} ${q} ` : m ? ` at ${h}:${m} ` : ` at ${h} `; };
  const day = '(утра|вечера|дня|ночи|утром|вечером|днём|днем|ночью)';
  r = r.replace(X(`${day}\\s+(?:в|к|на)\\s+${RND}(?:[:.](\\d\\d))?(?:\\s*(?:часов|часа|час|ч))?`), (_, p, h, m) => clock(h, m, p));
  HALF.forEach((x, i) => { r = r.replace(X(`(?:в\\s+)?пол(?:овин[уае]\\s+)?-?\\s*${x}[а-яё]*(?:\\s*${day})?`), (_, p) => clock(String(i || 12), '30', p || (i && i < 7 ? 'вечера' : ''))); });
  r = r.replace(X(`(?:в|к|на)\\s+${RND}[:.](\\d\\d)(?:\\s*${day})?`), (_, h, m, p) => clock(h, m, p)).replace(X(`(?:(?:в|к|на)\\s+)?${RND}\\s*(?:часов|часа|час|ч)?\\s*(утра|вечера|дня|ночи)`), (_, h, p) => clock(h, '', p)).replace(X(`(?:в|к)\\s+${RND}(?:\\s*(?:часов|часа|час|ч))?`), (_, h) => clock(h));
  r = r.replace(X('в полдень'), ' at 12:00 ').replace(X('в час дня'), ' at 13:00 ');
  r = r.replace(X('послезавтра'), ' day after tomorrow ').replace(X('позавчера'), add(today(), -2)).replace(X('завтра'), ' tomorrow ').replace(X('сегодня'), ' today ').replace(X('вчера'), ' yesterday ');
  r = r.replace(X('на следующей неделе'), ' next week ').replace(X('в следующем месяце'), ' next month ').replace(X('на выходных|в выходные'), ' this weekend ');
  r = r.replace(X('каждое утро'), ' every day morning ').replace(X('каждый вечер'), ' every day evening ').replace(X('утром'), ' morning ').replace(X('вечером'), ' evening ').replace(X('днём|днем'), ' afternoon ');
  r = r.replace(X('каждый день|ежедневно|каждое утро'), ' every day ').replace(X('по будням|каждый будний день'), ' every weekdays ').replace(X('каждую неделю|еженедельно'), ' every week ').replace(X('каждый месяц|ежемесячно'), ' every month ').replace(X('каждый год|ежегодно'), ' every year ');
  for (const [a, b] of RD) r = r.replace(X(`(?:каждый|каждую|каждое|по)\\s+${a}`), ` every ${b} `).replace(X(`(?:в следующ[а-яё]+)\\s+${a}`), ` next ${b} `).replace(X(`(?:во?\\s+)(?:эт[а-яё]+\\s+)?${a}`), ` on ${b} `);
  r = r.replace(/every (\w+day)\s+[и&]\s+(?:по\s+)?([а-яё]+)/giu, (m, a, w) => { const f = RD.find(([x]) => X(x, 'iu').test(w)); return f ? `every ${a} & ${f[1]}` : m; }).replace(/(every \w+day)\s+[и&]\s+every\s+(\w+day)/giu, '$1 & $2');
  RM.forEach((m, i) => { r = r.replace(X(`(\\d{1,2})(?:-?го)?\\s+${m}[а-яё]*`), (_, d) => ` ${d} ${MN[i]} `); });
  r = r.replace(X(`через\\s+(?:${RND}\\s+)?(день|дня|дней|недел[а-яё]+)`), (_, n, u) => ` in ${n ? rn(n) : 1} ${/^н/i.test(u) ? 'weeks' : 'days'} `);
  r = r.replace(X('(?:я\\s+)?опаздываю\\s+на\\s+(\\d+|полчаса|час)(?:\\s*(?:минут[а-яё]*|мин))?'), (_, n) => ` ${n === 'полчаса' ? 30 : n === 'час' ? 60 : n} minutes late `);
  r = r.replace(X(`на\\s+${RND}\\s*(минут[а-яё]*|мин|час[а-яё]*)`), (_, n, u) => ` for ${rn(n)} ${/^ч/i.test(u) ? 'hours' : 'minutes'} `).replace(X('на полчаса'), ' for 30 minutes ').replace(X('на час'), ' for 1 hour ');
  r = r.replace(X(`(?:я\\s+)?(?:выпил[аи]?|пила?|попил[аи]?)?\\s*(?:ещ[её]\\s+)?(?:${RND}\\s*)?(стакан[а-яё]*|бутыл[а-яё]*|круж[а-яё]*)(?:\\s*вод[а-яё]*)?`), (_, n, u) => ` drank ${n ? rn(n) : 1} ${/^б/i.test(u) ? 'bottles' : 'glasses'} of water `).replace(X('(?:я\\s+)?(?:выпил[аи]?|попил[аи]?)\\s+вод[ыу]'), ' drank water ');
  r = r.replace(X(`(?:я\\s+)?(?:по|про)?спал[аи]?\\s+(?:всего\\s+)?(?:(\\d{1,2})[.,](\\d)|${RND})\\s*(?:час[а-яё]*|ч)?`), (_, a, b, c) => ` slept ${a ? a + '.' + b : rn(c)} hours `);
  r = r.replace(X(`(?:я\\s+)?(?:потратил[аи]?|заплатил[аи]?|истратил[аи]?)\\s+(${CURRE})?\\s*(\\d[\\d ]*(?:\\.\\d+)?)\\s*(тысяч[а-яё]*|тыс\\.?)?\\s*(${CURRE}|р)?\\s*(?:на|за)`), (_, c, n, k, c2) => ` spent ${+(n.replace(/ /g, '') * (k ? 1000 : 1)).toFixed(2)} ${c || (c2 === 'р' ? '₽' : c2) || ''} on `).replace(X(`(?:я\\s+)?(?:получил[аи]?|заработал[аи]?)\\s+(${CURRE})?\\s*(\\d[\\d ]*(?:\\.\\d+)?)\\s*(тысяч[а-яё]*|тыс\\.?)?\\s*(${CURRE}|р)?\\s*(?:за|от)?`), (_, c, n, k, c2) => ` received ${+(n.replace(/ /g, '') * (k ? 1000 : 1)).toFixed(2)} ${c || (c2 === 'р' ? '₽' : c2) || ''} from `);
  r = r.replace(X(`(?:я\\s+)?(?:про)?читал[аи]?\\s+${RND.replace('{1,2}', '{1,3}')}\\s*(страниц[а-яё]*|стр\\.?|минут[а-яё]*|мин|час[а-яё]*)`), (_, n, u) => ` read ${rn(n)} ${/^с/i.test(u) ? 'pages' : /^ч/i.test(u) ? 'hours' : 'minutes'} `);
  r = r.replace(X('(?:прош[её]л|прошла|прошли)\\s+(\\d[\\d ]*)\\s*(тысяч[а-яё]*|тыс\\.?)?\\s*шаг[а-яё]*'), (_, n, k) => ` ${n.replace(/ /g, '') * (k ? 1000 : 1)} steps `);
  r = r.replace(X('(?:мне\\s+)?(?:надо|нужно)?\\s*(?:купить|купи)'), ' buy ').replace(X('напомни(?:те)?(?:\\s+мне)?'), ' remind me to ').replace(X('(?:мне\\s+)?(?:надо|нужно)'), ' need to ').replace(X('запиши(?:\\s+меня)?|запланируй|добавь'), ' add ');
  r = r.replace(X('(?:перенеси|перенести|передвинь|сдвинь)\\s+(.+?)(?:\\s+на)?(?=\\s+(?:tomorrow|today|day after|on |next |in |at |\\d))'), ' move $1 to ').replace(X('(?:удали|убери|отмени)'), ' delete ');
  r = r.replace(X('(?:я\\s+)?(?:приняла?|выпил[а]?|сделал[аи]?|закончил[аи]?|выполнил[аи]?)'), ' did ').replace(X('(?:новая\\s+)?привычка:?'), ' habit: ').replace(X('(?:новая\\s+)?цель:?'), ' goal: ').replace(X('(?:идея|заметка):?'), ' idea: ');
  r = r.replace(X('(?:я\\s+)?(?:очень\\s+|немного\\s+|так\\s+)?(устал[аи]?|болею|грустно|тревожно|спокойно|отлично|хорошо|плохо|ужасно|счастлив[аы]?)'), ' feeling $1 ').replace(X('(?:моё |мое )?настроение:?'), ' feeling ').replace(X('тяж[её]лый день|плохой день|разгрузи (?:мой )?день|сделай день легче'), ' make today lighter ');
  return r.replace(/\s+/g, ' ').trim();
}
// 1,250.75 and 1.250,75 and 1,25,000 and 12,50 all mean what the writer meant
const plainNum = n => {
  const d = n.split('.').length - 1, c = n.split(',').length - 1, tail = n.split(/[.,]/).pop().length;
  if (d && c) { const dec = n.lastIndexOf('.') > n.lastIndexOf(',') ? '.' : ','; return n.split(dec === '.' ? ',' : '.').join('').replace(dec, '.'); }
  if (c) return tail === 3 && /^\d{1,3}(,\d{2,3})*,\d{3}$/.test(n) ? n.replace(/,/g, '') : c === 1 && tail < 3 ? n.replace(',', '.') : n;
  return /^\d{1,3}(\.\d{3})+$/.test(n) && (d > 1 || commaDecimal()) ? n.replace(/\./g, '') : n;
};
function toEnglish(text) {
  const t = text.replace(/\b(mac|fish|gin|bed)\s+and\s+(cheese|chips|tonic|breakfast)\b/gi, '$1 & $2').replace(/\b(\d{1,2}\.\d{1,2})\.(?=\s|$)/g, '$1').replace(/\b(at )((?:[01]?\d|2[0-3]))\.([0-5]\d)\b(?!\s*(?:usd|eur|gbp|dollars?|euros?|%|[€$£₹]))/gi, '$1$2:$3').replace(/\d[\d.,]*\d/g, plainNum).replace(new RegExp(`\\s+и\\s+(?=(?:в |во |по )?(?:${RD.map(x => x[0]).join('|')})(?![а-яё]))`, 'giu'), ' & ').replace(/[०-९]/g, c => c.charCodeAt(0) - 0x966).replace(/[\u0900-\u097F]+/gu, w => hiMap.get(w) || w);
  return t.split(/([,;\n]|\.\s|\s(?:and|aur|phir|и|потом|затем)\s)/iu).map(p => russian(hinglish(p))).join(' ').replace(/ +([,;])/g, '$1').replace(/[^\S\n]+/g, ' ');
}

// ---------- when: finds a date, a time, a repeat and a length in English words ----------
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: .5 }, nn = s => NUM[s] ?? parseFloat(s);
const DAY = '(?:sun(?:day)?s?|mon(?:day)?s?|tue(?:s|sday)?s?|wed(?:s|nesday)?s?|thu(?:rs?|rsday)?s?|fri(?:day)?s?|sat(?:urday)?s?)\\b', MRE = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
const di = s => DN.findIndex(n => n.slice(0, 3).toLowerCase() === s.trim().slice(0, 3).toLowerCase());
const to24 = (h, ap) => { ap = (ap || '').toLowerCase(); return ap === 'pm' && h < 12 ? h + 12 : ap === 'am' && h === 12 ? 0 : h; };
export function when(s) {
  let r = ' ' + s + ' ', date, time, rep, dur = 0, m; const cut = x => { r = r.replace(x, ' '); }, t = today(), early = /\bmorning\b/i.test(r), late = /\b(?:evening|night|tonight)\b/i.test(r);
  r = r.replace(new RegExp(`\\bnext week,?\\s+(?:on\\s+)?(${DAY})`, 'i'), 'next $1');
  const md = (mon, day, y, all) => { const mo = MN.findIndex(x => x.slice(0, 3).toLowerCase() === mon.slice(0, 3).toLowerCase()); let c = (y || new Date().getFullYear()) + '-' + P2(mo + 1) + '-' + P2(+day); if (!isDate(c)) return; if (!y && c < t) c = (+c.slice(0, 4) + 1) + c.slice(4); cut(all); return isDate(c) ? c : undefined; };
  if (m = r.match(/\bfor\s+(\d+(?:\.\d+)?|half an|an?|one|two|three)\s*(hours?|hrs?|h|minutes?|mins?|min)\b/i)) { dur = Math.round((m[1].toLowerCase() === 'half an' ? .5 : nn(m[1].toLowerCase())) * (/^h/i.test(m[2]) ? 60 : 1)); cut(m[0]); }
  const near = n => { let x = D(t.slice(0, 8) + '01'); for (let k = 0; k < 3; k++) { const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(), c = iso(new Date(x.getFullYear(), x.getMonth(), Math.min(n, last))); if (c >= t && last >= n) return c; x = new Date(x.getFullYear(), x.getMonth() + 1, 1); } };
  if ((m = r.match(/\b(?:on\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\s+(?:day\s+)?(?:of\s+)?(?:every|each)\s+month\b/i) || r.match(/\b(?:every|each) month\s+on\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\b/i)) && +m[1] >= 1 && +m[1] <= 31) { rep = { f: 'm', n: 1 }; date = near(+m[1]); cut(m[0]); }
  else if (m = r.match(/\b(?:every (other|second|alternate) (day|week|month)|on alternate (days))\b/i)) { rep = { f: (m[2] || m[3])[0].toLowerCase(), n: 2 }; cut(m[0]); }
  else if (m = r.match(/\b(?:every ?day|daily|each day|every (?:morning|evening|night))\b/i)) { rep = { f: 'd', n: 1 }; cut(m[0]); }
  else if (m = r.match(/\b(?:every |on )?weekdays?\b/i)) { rep = { f: 'w', n: 1, days: [1, 2, 3, 4, 5] }; cut(m[0]); }
  else if (m = r.match(new RegExp(`\\b(?:every|each)\\s+(other\\s+)?(${DAY}(?:\\s*(?:&|,|and|\\s)\\s*${DAY})*)`, 'i'))) { rep = { f: 'w', n: m[1] ? 2 : 1, days: [...new Set(m[2].trim().split(/\s*(?:&|,|\band\b|\s)\s*/i).filter(Boolean).map(di))] }; cut(m[0]); }
  else if (m = r.match(/\bevery (\d+) (day|week|month)s?\b/i)) { rep = { f: m[2][0].toLowerCase(), n: Math.max(1, +m[1]) }; cut(m[0]); }
  else if (m = r.match(/\b(?:every |each )(week|month|year)\b|\b(weekly|monthly|yearly)\b/i)) { rep = { f: (m[1] || m[2])[0].toLowerCase(), n: 1 }; cut(m[0]); }
  if (m = r.match(/\b(?:from\s+)?(\d{1,2})(?::(\d\d))?\s*(am|pm)?\s*(?:-|–|to|till)\s*(\d{1,2})(?::(\d\d))?\s*(am|pm)\b/i)) { const b = to24(+m[4], m[6]), a = to24(+m[1], m[3] || (+m[1] <= +m[4] || +m[4] === 12 ? m[6] : 'am')); if (a < 24) { time = P2(a) + ':' + (m[2] || '00'); const e = b * 60 + +(m[5] || 0), q = a * 60 + +(m[2] || 0); if (e > q) dur = e - q; cut(m[0]); } }
  else if (m = r.match(/\b(?:from\s+)?([01]?\d|2[0-3]):([0-5]\d)\s*(?:-|–|to|till)\s*([01]?\d|2[0-3]):([0-5]\d)\b/i)) { time = P2(+m[1]) + ':' + m[2]; const l = +m[3] * 60 + +m[4] - (+m[1] * 60 + +m[2]); if (l > 0) dur = l; cut(m[0]); }
  else if (m = r.match(/\b(?:at\s+)?(\d{1,2})(?:[:.](\d\d))?\s*(am|pm|a\.m\.|p\.m\.)(?=\W)/i)) { if (+m[1] <= 12 && +m[1] > 0) { time = P2(to24(+m[1], m[3].replace(/\./g, ''))) + ':' + (m[2] || '00'); cut(m[0]); } }
  else if (m = r.match(/\b(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/)) { let h = +m[1]; if (late && h < 12 && h > 3) h += 12; time = P2(h) + ':' + m[2]; cut(m[0]); }
  else if (m = r.match(/\bat\s+(\d{1,2})\b(?!\s*(?:%|x|kg|km))/i)) { let h = +m[1]; if (h < 24) { if (h >= 1 && h <= 7 && !early) h += 12; else if (h >= 8 && h <= 11 && late) h += 12; time = P2(h) + ':00'; cut(m[0]); } }
  else if (m = r.match(/\b(?:at )?noon\b/i)) { time = '12:00'; cut(m[0]); }
  const num = (a, b, y, all) => { a = +a; b = +b; const mf = a > 12 ? false : b > 12 ? true : monthFirst(), mo = mf ? a : b, da = mf ? b : a; return mo >= 1 && mo <= 12 && da >= 1 && da <= 31 ? md(MN[mo - 1], da, y && (y.length === 2 ? '20' + y : y), all) : undefined; };
  if (date) { /* already known from "the 5th of every month" */ }
  else if ((m = r.match(/(?<![\d/])(?:\b(?:on|by)\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d\d))?(?![\d/])(?!\s*(?:cups?|tsp|tbsp|inch|of|hours?|lbs?|kg)\b)/i)) && num(m[1], m[2], m[3], 'x')) date = num(m[1], m[2], m[3], m[0]);
  else if (!/\b(?:spent|paid|pay|received|earned|got|slept)\b/i.test(r) && (m = r.match(/(?<![\d.])(?:\b(on|by|at)\s+)?(\d{1,2})\.(\d{1,2})(?:\.(\d{4}|\d\d))?\.?(?![\d])(?!\s*(?:am|pm|kg|km|l|h|hours?|litres?|%)\b)/i)) && (m[4] || m[1] || commaDecimal()) && num(m[2], m[3], m[4], 'x')) date = num(m[2], m[3], m[4], m[0]);
  else if (m = r.match(/\bday after tomorrow\b/i)) { date = add(t, 2); cut(m[0]); }
  else if (m = r.match(/\b(?:tomorrow|tmrw|tmr)\b/i)) { date = add(t, 1); cut(m[0]); }
  else if (m = r.match(/\b(?:today|tonight)\b/i)) { date = t; if (/night/i.test(m[0]) && !time) time = '20:00'; cut(m[0]); }
  else if (m = r.match(/\b(?:yesterday|last night)\b/i)) { date = add(t, -1); cut(m[0]); }
  else if (!rep && (m = r.match(new RegExp(`\\b(?:sometime |early )?(?:in |during )?(next week|next month|(?:this |the |at the |on the )?weekend)\\b(?!\\s*(?:on\\s+)?${DAY})`, 'i')))) { const x = D(t); date = /week$/i.test(m[1]) ? add(monday(t), 7) : /month/i.test(m[1]) ? (x.getMonth() === 11 ? (x.getFullYear() + 1) + '-01-01' : x.getFullYear() + '-' + P2(x.getMonth() + 2) + '-01') : dow(t) === 6 || dow(t) === 0 ? t : add(monday(t), 5); cut(m[0]); }
  else if (m = r.match(/\bin (\d+|a|one|two|three) (days?|weeks?)\b/i)) { date = add(t, nn(m[1].toLowerCase()) * (/^w/i.test(m[2]) ? 7 : 1)); cut(m[0]); }
  else if (m = r.match(/\b(\d{4}-\d\d-\d\d)\b/)) { if (isDate(m[1])) { date = m[1]; cut(m[0]); } }
  else if (m = r.match(new RegExp(`\\b(?:on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MRE}(?:\\s+(\\d{4}))?\\b`, 'i'))) date = md(m[2], m[1], m[3], m[0]);
  else if (m = r.match(new RegExp(`\\b(?:on\\s+)?${MRE}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, 'i'))) date = md(m[1], m[2], m[3], m[0]);
  else if (m = r.match(/\b(?:on\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i)) { for (let k = 0; k < 62 && !date; k++) if (D(add(t, k)).getDate() === +m[1]) date = add(t, k); if (date) cut(m[0]); }
  else if (!rep && (m = r.match(new RegExp(`\\b(on\\s+|this\\s+)?(next\\s+)?(${DAY})`, 'i')))) {
    const w = m[3].toLowerCase(), amb = /^(sun|sat)$/.test(w) && !time && !m[1] && !m[2] && /\S/.test(r.slice(m.index + m[0].length));   // "sun cream" is not Sunday
    if (!amb) { let k = (di(w) - dow(t) + 7) % 7 || 7; if (m[2] && add(t, k) <= add(monday(t), 6)) k += 7; date = add(t, k); cut(m[0]); }
  }
  if (time && !date && !rep && !/\d\s*(?:am|pm|a\.m\.|p\.m\.)(?![a-z])/i.test(s) && time < nowT() && +time.slice(0, 2) < 12 && !early) { const h = +time.slice(0, 2) + 12, l = P2(h) + time.slice(2); if (!/\d:\d\d/.test(s) && l >= nowT()) time = l; }
  if (!time && (m = r.match(/\b(morning|evening|afternoon)\b/i))) time = { morning: '08:00', afternoon: '14:00', evening: '18:00' }[m[1].toLowerCase()];   // a part of the day still deserves a place
  cut(/\b(?:in the |this )?(?:morning|evening|afternoon)\b/i);
  return { date, time, rep, dur, rest: r.replace(/\s+/g, ' ').replace(/^\s*(?:at|on|by)\s+|\s+(?:at|on|by|from|for|в|на|ko)\s*$/gi, '').trim(), found: !!(date || time || rep) };
}

// ---------- quick: a whole sentence into a list of actions ----------
const ASK = /\?\s*$|^(?:what|when|how|why|who|which|can|should|could|would|plan|suggest|help|tell|explain|kya|kaise|kab|kitna|что|как|когда|почему|сколько|какие|какой|помоги|посоветуй|расскажи|можешь|составь|спланируй)(?![\p{L}])/iu;
const AMT = `(${CURRE})?\\s*(\\d{1,3}(?: \\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)\\s*(k|lakhs?|lacs?|crores?|million|mln|thousand|тыс\\.?|тысяч\\p{L}*|млн\\.?|миллион\\p{L}*)?(?![\\p{L}\\d])\\s*(${CURRE}(?![\\p{L}\\d]))?`;
const EXP = new RegExp(`^(?:spent|spend|paid|pay)\\s*${AMT}\\s*(?:(?:on|for|to|at)\\s+)?(.*)$`, 'iu'), INC = new RegExp(`^(?:earned|received|got paid|got(?=.*(?:${CURRE}\\s*\\d|\\d\\s*${CURRE}(?!\\p{L})|\\bfrom\\b|\\d\\d\\d)))\\s*${AMT}\\s*(?:(?:from|for)\\s+)?(.*)$`, 'iu');
const BARE1 = new RegExp(`^${AMT}\\s*(?:(?:on|for|at|на|за)\\s+)?(\\p{L}.*)$`, 'iu'), BARE2 = new RegExp(`^(\\p{L}.*?)\\s*(?:for\\s+|:\\s*|-\\s*)?${AMT}$`, 'iu');
const MULT = k => !k ? 1 : /^(k|th|тыс)/i.test(k) ? 1e3 : /^la/i.test(k) ? 1e5 : /^cr/i.test(k) ? 1e7 : 1e6;
const cash = (type, m, title, date) => ({ type, amount: +(m[2].replace(/ /g, '') * MULT(m[3])).toFixed(2), cur: curFrom(m[1] || m[4], myCur()), title: (title || '').replace(/^(?:on|for|to|at|from)\s+/i, '').replace(/\s+(?:pe|par|mein|me)$/i, '').trim(), date });
export const curIn = text => { const m = toEnglish(text).match(new RegExp(`(${CURRE})\\s*\\d|\\d\\s*(${CURRE})(?![\\p{L}\\d])`, 'iu')); return m ? curFrom(m[1] || m[2], myCur()) : ''; };
export function quick(text) {
  const src = toEnglish(text.trim()).replace(new RegExp(`(${DAY})\\s*(?:,\\s*and|,|and|&)\\s*(?=${DAY})`, 'gi'), '$1 & ');
  const parts = src.split(/\s*(?:[,;\n]|\.\s|(?<![\p{L}])(?:and then|then|and|aur|phir|и|потом|затем)(?![\p{L}]))\s*/iu).map(s => s.replace(/^(?:i'm going to|i want to|i need to|i have to|i’d like to|i'd like to|need to|have to|i|i've|i’ve|also|please|and|maine|main|mai|मैंने|मैं|я|мне|у меня|а также|ещ[её])\s+/iu, '').replace(/[.!]+$/, '').trim()).filter(Boolean);
  const acts = [], unknown = []; let last = '', day = '';
  for (const p of parts) {
    let m, a = null; if (ASK.test(p) || /^(?:good (?:morning|evening|afternoon|night)|hello|hi|hey|namaste|привет|доброе утро|добрый (?:день|вечер))$/iu.test(p)) { unknown.push(p); last = ''; continue; }
    if ((m = p.match(/^remind me\s+(?:(the|a|one) day|(\d+|an?|half an)\s*(minutes?|mins?|min|hours?|hrs?)) (?:before|earlier)$/i)) && acts.length && acts.at(-1).type === 'add_event') { acts.at(-1).remind = m[1] ? 1440 : Math.round((/half/i.test(m[2]) ? .5 : /^an?$/i.test(m[2]) ? 1 : +m[2]) * (/^h/i.test(m[3]) ? 60 : 1)); continue; }
    const w0 = when(p), d0 = w0.date, body = w0.rest || p;       // most lines read the same with the date taken out
    if ((m = body.match(/(\d+(?:\.\d+)?)\s*(l|litres?|liters?|ml)\s*(?:of\s+)?(?:water|pani)/i))) a = { type: 'water', amount: Math.max(1, Math.round(+m[1] / (/^ml/i.test(m[2]) ? 250 : .25))) };
    else if ((m = body.match(/^(?:drank|had|drink|log|add)?\s*(\d+|an?|one|two|three|four|five|six|seven|eight)?\s*(?:more\s+)?(?:glass(?:es)?|cups?|bottles?)\s*(?:of\s+)?(\w+)?$/i)) && (!m[2] || /water|pani/i.test(m[2]))) a = { type: 'water', amount: nn((m[1] || '1').toLowerCase()) * (/bottle/i.test(m[0]) ? 3 : 1) };
    else if (/^(?:drank|had|drink) (?:some )?water$/i.test(body)) a = { type: 'water', amount: 1 };
    else if ((m = p.match(/^(?:only\s+)?slept\s+(?:for\s+|only\s+|about\s+|around\s+)*(\d{1,2})(?::([0-5]\d)|\s*(?:h|hrs?|hours?)\s*([0-5]?\d)\s*(?:m|mins?|minutes?)?)(?:\s*(?:h|hrs?|hours?))?(?:\s+(?:last night|today|yesterday))?$/i))) a = { type: 'sleep', amount: +(+m[1] + +(m[2] || m[3]) / 60).toFixed(2) };
    else if ((m = p.match(/\b(?:slept|sleep)\s+(?:from\s+)?(\d{1,2})(?::(\d\d))?\s*(?:pm|am)?\s*(?:to|-|till)\s*(\d{1,2})(?::(\d\d))?/i))) { const h = ((+m[3] + +(m[4] || 0) / 60) - (+m[1] + +(m[2] || 0) / 60) + 24) % 12; a = { type: 'sleep', amount: +h.toFixed(1) }; }
    else if ((m = body.match(/^(?:only\s+)?(?:slept|sleep)\s+(?:for\s+|only\s+|about\s+)?(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)?\b/i))) a = { type: 'sleep', amount: +m[1] };
    else if ((m = p.match(/^slept\b.*?\bfor (\d+(?:\.\d+)?) hours?/i))) a = { type: 'sleep', amount: +m[1] };
    else if ((m = body.match(/^(?:(?:am|i'm|i’m|feeling|feel|mood:?|is)\s+)+(?:so |very |a bit |really |очень )?([\p{L}]+)(?: today)?$/iu)) && /great|good|bright|happy|calm|fine|ok|tired|exhaust|low|sad|storm|bad|awful|stress|anxious|устал|боле|груст|трево|спокой|отлич|хорош|плох|ужас|счаст|норм/i.test(m[1])) a = { type: 'mood', title: m[1] };
    else if ((m = p.match(/(\d+)\s*(?:minutes?|mins?|min)\s+late\b/i) || p.match(/\blate by (\d+)/i))) a = { type: 'late', amount: +m[1] };
    else if (/^(?:running |i'm )?(?:an hour|1 hour) late$/i.test(p)) a = { type: 'late', amount: 60 };
    else if ((m = body.match(EXP)) && m[2]) a = cash('expense', m, m[5], d0);
    else if ((m = body.match(INC)) && m[2]) a = cash('income', m, m[5], d0);
    else if (!w0.time && !(d0 > today()) && !/\b(?:goal|save|saving|budget|under|buy|get|habit|move|note|idea)\b/i.test(body) && (m = body.match(BARE1)) && (m[1] || m[4])) a = cash('expense', m, m[5], d0);
    else if (!w0.time && !(d0 > today()) && !/^(?:goal|save|buy|get|pick up|habit|move|note|idea|new)\b|\b(?:under|budget)\b/i.test(body) && (m = body.match(BARE2)) && (m[2] || m[5])) a = cash('expense', [0, m[2], m[3], m[4], m[5]], m[1], d0);
    else if ((m = body.match(/^read(?:ing)?\s+(?:for\s+)?(\d+)\s*(pages?|h|hours?|hrs?|m|min|mins|minutes)\b/i)) || (m = p.match(/^read(?:ing)?\s+for\s+(\d+)\s*(h|hours?|hrs?|m|min|mins|minutes)\b/i))) a = { type: 'read', amount: +m[1] * (/^h/i.test(m[2]) ? 60 : 1), unit: /^p/i.test(m[2]) ? 'pages' : '' };
    else if ((m = body.match(/^(?:walked |did )?(\d+(?:\.\d+)?)\s*(k)?\s*steps$/i))) a = { type: 'steps', amount: +m[1] * (m[2] ? 1000 : 1) };
    else if (/^(?:make (?:today|my day|it) (?:easy|easier|lighter)|easy day|go easy(?: today)?|(?:it's a )?(?:bad|rough|hard) day)$/i.test(p)) a = { type: 'easy_day' };
    else if ((m = p.match(/^(\d{1,2})[- ]day challenge:?\s*(?:of |to )?(.+)/i))) a = { type: 'add_habit', title: m[2], amount: +m[1] };
    else if ((m = p.match(/^(?:new )?habit:?\s+(.+?)(?:\s+for\s+(\d{1,2})\s+days)?$/i))) a = { type: 'add_habit', title: m[1], amount: m[2] ? +m[2] : undefined };
    else if ((m = p.match(/^(?:new )?goal:?\s+(.+)/i))) a = { type: 'add_goal', title: m[1] };
    else if ((m = p.match(/^(?:idea|note):?\s+(.+)/i))) a = { type: 'note', title: m[1], list: 'Ideas' };
    else if ((m = p.match(/^(?:add |put )?(.+?) (?:to|on|in) (?:the |my )?([\p{L}]+)(?: list)?$/iu)) && S.lists.some(l => l.toLowerCase() === m[2].toLowerCase())) a = { type: 'note', title: m[1], list: m[2] };
    else if ((m = p.match(/^(?:move|shift|push|reschedule|postpone)\s+(.+?)\s+(?:to|till|until)\s+(.+)$/i)) || (m = p.match(/^(.+?)\s+moved\s+to\s+(.+)$/i))) { const w = when(/^\d{1,2}$/.test(m[2]) ? 'at ' + m[2] : m[2]); if (w.found && findItem(m[1])) a = { type: 'move', title: m[1], date: w.date, time: w.time }; else if (w.found && m[1]) a = { type: 'add_event', title: m[1], date: w.date, time: w.time }; }
    else if ((m = p.match(/^(?:delete|remove|cancel)\s+(.+)$/i)) && findItem(when(m[1]).rest || m[1], d0)) a = { type: 'delete', title: when(m[1]).rest || m[1], date: d0 };
    else if (d0 && /birthday|день рождения|ДР/i.test(p)) { const t = body.replace(/\s+is$/i, ''); a = { type: 'add_event', title: t, date: d0, rep: { f: 'y', n: 1 }, cat: 'family' }; }
    else if ((m = body.match(/^(?:trained|did|finished)\s+(legs|arms|back|chest|core|abs|yoga|pilates|gym|workout|a workout|cardio)(?:\s+workout)?$/i))) a = { type: 'workout', title: /^a? ?workout$/i.test(m[1]) ? 'Workout' : m[1], amount: w0.dur || 30 };
    else if ((m = body.match(/^(?:did|done|finished|completed|complete|took|ticked?|done with|had)\s+(?:my\s+|the\s+)?(.+)$/i) || body.match(/^(.+?)\s+(?:is |was )?(?:done|finished|completed|ho gaya|ho gayi|kar liya|готово|сделано)$/iu))) { const t = m[1]; if (closest(S.habits, t, h => h.name) || findItem(t, d0) || /^had my /i.test(body) || /^(?:took|did|done|finished|completed)\b|\b(?:done|finished|completed)$/i.test(body)) a = { type: 'complete', title: t, date: d0 }; }
    else {
      const verb = /^(?:remind me to|remember to|i have(?: an?)?|have(?: an?)?|need to|add|schedule|book|plan to)\s+/i, w = when(p.replace(verb, ''));
      if (!w.dur && (m = w.rest.match(/^(\d{1,3})\s*(?:min|mins|minutes)\s+(?:of\s+)?(\D.*)$/i))) { w.dur = +m[1]; w.rest = m[2]; }
      if ((m = p.replace(verb, '').match(/^(?:buy|get|pick up)\s+(.+)/i)) && !w.found) a = { type: 'note', title: m[1], list: 'Groceries' };
      else if (last === 'Groceries' && !w.found && p.split(' ').length <= 3 && !verb.test(p)) a = { type: 'note', title: p, list: 'Groceries' };
      else if (w.found && (w.rest = w.rest.replace(/^(?:i\s+)?(?:want|need|have|would like) to\s+(?=\S)/i, ''))) { if (!w.date && !w.rep && w.time && day) w.date = day; if (!w.date && !w.rep && w.time && !PAST.test(p) && +w.time.slice(0, 2) * 60 + +w.time.slice(3) < +nowT().slice(0, 2) * 60 + +nowT().slice(3) - 30) w.date = add(today(), 1);   // that hour has gone, so it means tomorrow
        a = { type: 'add_event', title: w.rest, date: w.date, time: w.time, rep: w.rep, dur: w.dur }; }
      else if ((w.dur || verb.test(p)) && w.rest) a = { type: 'add_event', title: w.rest, dur: w.dur };
    }
    if (a && !a.date && ['water', 'sleep', 'mood', 'read', 'steps', 'workout', 'late'].includes(a.type) && d0 && d0 < today()) a.date = a.type === 'sleep' && d0 === add(today(), -1) && /last night/i.test(p) ? today() : d0;
    if (a && a.date > today() && ['expense', 'income', 'water', 'sleep', 'mood', 'read', 'steps', 'workout', 'complete'].includes(a.type) && !/\b20\d\d\b/.test(p) && isDate((+a.date.slice(0, 4) - 1) + a.date.slice(4)) && a.date > add(today(), 30)) a.date = (+a.date.slice(0, 4) - 1) + a.date.slice(4);   // "spent 200 on 25 December" is last December
    a = a && norm(a); if (a) { acts.push(a); last = a.type === 'note' ? a.list : ''; if (a.type === 'add_event') day = a.date || ''; } else { unknown.push(p); last = ''; }
  }
  return { acts, unknown, src };
}
// what the code itself can read from a sentence; used to correct a small model's date sums
export const hint = text => when(toEnglish(text).replace(/[,;]/g, ' '));
