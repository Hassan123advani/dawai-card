// Pehli dafa ke baad app baghair internet ke chalti hai. Har nayi release par VERSION badlein.
const VERSION = 'dawai-card-1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.json', 'icons/icon.svg', 'icons/icon-192.png', 'icons/badge.png', 'fonts/nastaliq.woff2', 'fonts/lexend.woff2',
  ...['core', 'db', 'icons', 'voice', 'ui', 'draw', 'cloud', 'scan', 'doses', 'alarm', 'app-core', 'qrcode', 'screens/form', 'screens/main', 'screens/tools', 'screens/sehat', 'screens/setting'].map((f) => `js/${f}.js`)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok && r.status === 200) cache.put(e.request, r.clone());
    return r;
  })());
});

const NAMES = { subah: 'صبح', dopahar: 'دوپہر', shaam: 'شام', raat: 'رات', sehri: 'سحری', iftar: 'افطار' };
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* khali paigham */ }
  const slot = NAMES[d.slot] ?? '';
  const text = {
    waqt: ['دوا کا وقت', `${slot} کی دوا کا وقت ہو گیا۔`], dobara: ['دوا کا وقت', `${slot} کی دوا ابھی باقی ہے۔`],
    ghar: ['دوا ابھی نہیں لی گئی', `${slot} کی دوا ابھی تک نہیں لی گئی۔ ایک فون کر کے پوچھ لیں۔`], test: ['یاد دہانی چل رہی ہے', 'وقت پر اسی طرح پیغام آئے گا۔'],
  }[d.kind] ?? ['دوا کا وقت', ''];
  e.waitUntil(self.registration.showNotification(text[0], { body: text[1], lang: 'ur', dir: 'rtl', icon: 'icons/icon-192.png', badge: 'icons/badge.png', tag: `${d.kind === 'ghar' ? 'ghar' : 'waqt'}-${d.day ?? ''}-${d.slot ?? ''}`, renotify: d.kind === 'dobara', requireInteraction: d.kind !== 'test', vibrate: [400, 200, 400], data: { go: d.kind === 'ghar' ? '#/jorna' : '#/dawai-abhi' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => { const w = ws[0]; if (w) { w.postMessage({ go: e.notification.data.go }); return w.focus(); } return self.clients.openWindow(`./${e.notification.data.go}`); }));
});
