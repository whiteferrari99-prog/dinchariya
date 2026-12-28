// Lets a phone open the planner away from home: newest files when the laptop answers, kept copies when it does not.
const K = 'dinchariya-phone', CORE = ['./', './style.css', './js/app.js', './js/core.js', './js/world.js', './js/views.js', './js/i18n.js', './js/parse.js', './js/ai.js', './js/store.js', './js/voice.js', './js/picture.js', './js/qr.js', './app.webmanifest', './img/icon.svg', './img/grain.png', './fonts/onest-latin.woff2', './fonts/onest-latin-ext.woff2', './fonts/onest-cyrillic.woff2', './fonts/noto-devanagari.woff2'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(K).then(c => Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => { }))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return; const key = e.request.mode === 'navigate' ? './' : u.href;
  e.respondWith((async () => {
    const c = await caches.open(K), old = await c.match(key), t = new AbortController(), k = setTimeout(() => t.abort(), old ? 2500 : 15000);
    try { const r = await fetch(key, { signal: t.signal, cache: 'no-cache' }); if (r.ok) c.put(key, r.clone()); return r; } catch (x) { if (old) return old; throw x; } finally { clearTimeout(k); }
  })());
});
