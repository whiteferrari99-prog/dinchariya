// The person's own picture on the main screen. It fades into the page on every side, so no edge ever shows.
// The picture is kept on this device and on the laptop, next to the entries, and nowhere else.
import { call } from './store.js';

// ---------- keeping it on this device ----------
let dbp = null; const mem = new Map();
const db = () => dbp ??= new Promise((ok, no) => { const r = indexedDB.open('dinchariya', 1); r.onupgradeneeded = () => r.result.createObjectStore('pics'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('pics', mode), q = f(t.objectStore('pics')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
const read = async id => { try { return mem.get(id) || await run('readonly', s => s.get(id)); } catch { return mem.get(id); } };
const write = async (id, v) => { mem.set(id, v); try { await run('readwrite', s => s.put(v, id)); } catch { } };
const wrap = async v => v && ({ up: v.up, blob: v.blob || new Blob([v.buf], { type: v.type }) });
async function put(blob, up) { const buf = await blob.arrayBuffer(), h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf)), id = [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join(''); await write(id, { buf, type: blob.type, up }); return id; }

// ---------- to and from the laptop ----------
let sending = false;
export async function sendUp(id) {
  if (!id || sending) return; const v = await read(id); if (!v || v.up) return; sending = true;
  try { const r = await call('pic', { method: 'PUT', body: new Blob([v.buf], { type: v.type }) }, 40000); if (r.ok) await write(id, { ...v, up: true }); } catch { } finally { sending = false; }
}
export async function blobOf(id) {
  const v = await wrap(await read(id)); if (v) return v.blob;
  const r = await call('pic?id=' + id, {}, 40000); if (!r.ok) return null; const b = await r.blob(); await put(b, true); return b;
}
export const toText = async id => { const b = await blobOf(id).catch(() => null); return b && new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); };
export async function fromText(t) { const m = /^data:(image\/(?:png|jpeg|webp));base64,([\w+/=]+)$/.exec(t || ''); if (!m) return null; const id = await put(new Blob([Uint8Array.from(atob(m[2]), c => c.charCodeAt(0))], { type: m[1] }), false); sendUp(id); return id; }

const open = blob => new Promise((ok, no) => { const u = URL.createObjectURL(blob), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); i.naturalWidth ? ok(i) : no(Error('empty')); }; i.onerror = () => { URL.revokeObjectURL(u); no(Error('type')); }; i.src = u; });
const sheetOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const MAX = 1400;
// Makes a smaller copy. Redrawing it also leaves out hidden details such as the place where a photo was taken.
export async function take(file) {
  const i = await open(file), k = Math.min(1, MAX / Math.max(i.naturalWidth, i.naturalHeight)); let c = sheetOf(i.naturalWidth * k, i.naturalHeight * k); const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data; let clear = false; for (let n = 3; n < d.length; n += 4 * 7) if (d[n] < 250) { clear = true; break; }
  let cut = false; if (!clear) { let b = background(g, c.width, c.height); const f = b.plain && frame(b.seen, c.width, c.height); if (f) { const t = sheetOf(f.w, f.h); t.getContext('2d', { willReadFrequently: true }).drawImage(c, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h); c = t; b = background(t.getContext('2d'), t.width, t.height); } cut = b.plain; }
  const blob = await new Promise(ok => c.toBlob(ok, clear ? 'image/png' : 'image/jpeg', .9)), id = await put(blob, false); sendUp(id);
  return { id, x: 0, y: 0, z: 1, soft: 50, cut };
}

// ---------- a plain backdrop melts away ----------
const mid = a => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
const ease = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * v * (v * (v * 6 - 15) + 10); };
const NEAR = 14, FAR = 58, ROWS = 12;
function background(g, w, h) {
  const im = g.getImageData(0, 0, w, h), d = im.data, side = [[], []], bw = Math.max(2, Math.round(w * .02));
  for (let s = 0; s < 2; s++) for (let r = 0; r < ROWS; r++) {           // the backdrop's colour down each side
    const p = [[], [], []], y0 = Math.floor(h * r / ROWS), y1 = Math.floor(h * (r + 1) / ROWS); for (let y = y0; y < y1; y += 2) for (let x = 0; x < bw; x++) { const n = (y * w + (s ? w - 1 - x : x)) * 4; for (let c = 0; c < 3; c++) p[c].push(d[n + c]); }
    let m = p.map(a => a.length ? mid(a) : 0); const up = side[s][r - 1]; if (up && Math.hypot(m[0] - up[0], m[1] - up[1], m[2] - up[2]) > 34) m = up; side[s].push(m);
  }
  const far = new Float32Array(w * h), B = new Float32Array(3);
  const back = (x, y) => { const v = Math.min(ROWS - 1, Math.max(0, y / h * ROWS - .5)), r = Math.floor(v), q = Math.min(ROWS - 1, r + 1), t = v - r, u = x / w; for (let c = 0; c < 3; c++) B[c] = (side[0][r][c] * (1 - t) + side[0][q][c] * t) * (1 - u) + (side[1][r][c] * (1 - t) + side[1][q][c] * t) * u; };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { back(x, y); const n = i * 4; far[i] = Math.hypot(d[n] - B[0], d[n + 1] - B[1], d[n + 2] - B[2]); }
  const seen = new Uint8Array(w * h), q = new Int32Array(w * h); let a = 0, b = 0, edge = 0, near = 0;
  const N = far.length, v2 = i => far[Math.min(N - 1, Math.max(0, i))] , sharp = i => Math.abs(v2(i + 2) - v2(i - 2)) > 12 || Math.abs(v2(i + 2 * w) - v2(i - 2 * w)) > 12;
  const at = (i, was = 0) => { if (!seen[i] && far[i] < FAR && (far[i] < NEAR || (Math.abs(far[i] - was) < 6 && !sharp(i)))) { seen[i] = 1; q[b++] = i; } };   // stops at a real edge, such as light clothes
  for (let x = 0; x < w; x++) { edge++; if (far[x] < 18) near++; at(x); } for (let y = 0; y < h; y++) for (const i of [y * w, y * w + w - 1]) { if (y < h * .7) { edge++; if (far[i] < 18) near++; } at(i); }
  while (a < b) { const i = q[a++], x = i % w, f = far[i]; if (x) at(i - 1, f); if (x < w - 1) at(i + 1, f); if (i >= w) at(i - w, f); if (i < w * (h - 1)) at(i + w, f); }
  let haze = 0; for (let i = 0; i < b; i++) if (far[q[i]] > NEAR + 6) haze++;   // mist and shadow are part of the picture, so they stay
  return { im, far, seen, back, B, plain: near / edge > .9 && b / (w * h) > .15 && haze / (w * h) < .09 };
}
// A picture that sits in a plain frame, like a screenshot with bars, is trimmed to the part inside.
function frame(seen, w, h) {
  const R = new Uint32Array(h), C = new Uint32Array(w); let all = 0; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (!seen[i]) { R[y]++; C[x]++; }
  const ends = (a, n) => { let p = 0, q = a.length - 1; while (p < q && a[p] < n) p++; while (q > p && a[q] < n) q--; return [p, q]; }, [y0, y1] = ends(R, w * .45), [x0, x1] = ends(C, h * .45), fw = x1 - x0 + 1, fh = y1 - y0 + 1; if (fw < w * .4 || fh < h * .4 || fw * fh > w * h * .985) return null;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!seen[y * w + x]) all++; const e = 3; return all / (fw * fh) > .95 ? { x: x0 + e, y: y0 + e, w: fw - 2 * e, h: fh - 2 * e } : null;
}
function melt(c) {
  const w = c.width, h = c.height, g = c.getContext('2d', { willReadFrequently: true }), { im, far, seen, back, B } = background(g, w, h), d = im.data, a = new Float32Array(w * h), t = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = seen[i] ? ease(NEAR, FAR, far[i]) : 1;
  const R = Math.max(1, Math.round(Math.max(w, h) / 500)), L = 2 * R + 1;   // a small blur, so hair and shoulders end softly
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -R; k <= R; k++) s += a[y * w + Math.min(w - 1, Math.max(0, x + k))]; t[y * w + x] = s / L; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -R; k <= R; k++) s += t[Math.min(h - 1, Math.max(0, y + k)) * w + x]; const i = y * w + x, n = i * 4, f = .3, v = Math.min(a[i], ease(.4, 1, s / L)); if (v < .995 && v > .02) { back(x, y); for (let k = 0; k < 3; k++) d[n + k] = Math.min(255, Math.max(0, (d[n + k] - (1 - Math.max(v, f)) * B[k]) / Math.max(v, f))); } d[n + 3] = d[n + 3] * v; }
  g.putImageData(im, 0, 0);
}

// ---------- drawing ----------
const ready = new Map();
async function source(p) {
  const k = p.id + (p.cut ? 1 : 0); if (!ready.has(k)) { ready.set(k, (async () => { const b = await blobOf(p.id); if (!b) return null; const i = await open(b), c = sheetOf(i.naturalWidth, i.naturalHeight); c.getContext('2d', { willReadFrequently: true }).drawImage(i, 0, 0); if (p.cut) melt(c); return c; })()); if (ready.size > 4) ready.delete(ready.keys().next().value); }
  try { const c = await ready.get(k); if (!c) ready.delete(k); return c; } catch (e) { ready.delete(k); throw e; }
}
const grid = Array.from({ length: 400 }, (_, i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); });
const mist = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = ease(0, 1, x - X), v = ease(0, 1, y - Y), G = (a, b) => grid[((b % 20) + 20) % 20 * 20 + ((a % 20) + 20) % 20]; return (G(X, Y) * (1 - u) + G(X + 1, Y) * u) * (1 - v) + (G(X, Y + 1) * (1 - u) + G(X + 1, Y + 1) * u) * v; };
const veil = sheetOf(150, 170);
const place = (c, p, W, H) => { const k = Math.max(W / c.width, H / c.height) * p.z, w = c.width * k, h = c.height * k; return { w, h, x: (W - w) / 2 + p.x * W, y: (H - h) / 2 + p.y * H }; };
export async function draw(cv, p) {
  const no = cv.no = (cv.no || 0) + 1, c = await source(p); if (!c || cv.no !== no) return !!c;
  const b = cv.getBoundingClientRect(), r = Math.min(2, devicePixelRatio || 1), W = Math.round((cv.clientWidth || b.width) * r), H = Math.round((cv.clientHeight || b.height) * r); if (!W || !H) return true;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const g = cv.getContext('2d'), o = place(c, p, W, H);
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(c, o.x, o.y, o.w, o.h);
  // The veil is full in the middle and nothing at the rim of whatever part of the picture is inside the box.
  const x0 = Math.max(0, o.x), x1 = Math.min(W, o.x + o.w), y0 = Math.max(0, o.y), y1 = Math.min(H, o.y + o.h), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hw = Math.max(1, (x1 - x0) / 2), hh = Math.max(1, (y1 - y0) / 2);
  const vw = veil.width, vh = veil.height, vg = veil.getContext('2d'), im = vg.createImageData(vw, vh), s = p.soft / 100, from = (p.cut ? .8 : .62) - s * .62;
  for (let y = 0, n = 3; y < vh; y++) for (let x = 0; x < vw; x++, n += 4) {
    const u = Math.abs((x + .5) / vw * W - cx) / hw, v = Math.abs((y + .5) / vh * H - cy) / hh, q = Math.hypot(u, v), m = (mist(x / vw * 4.2, y / vh * 4.8) * .65 + mist(x / vw * 9 + 7, y / vh * 10 + 3) * .35 - .5) * .3;
    im.data[n] = 255 * (1 - ease(from, .97, q + m * .6 * ease(.2, .7, q))) * (1 - ease(.6, .97, Math.max(u, v)));
  }
  vg.putImageData(im, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(veil, 0, 0, W, H); g.globalCompositeOperation = 'source-over'; return true;
}
