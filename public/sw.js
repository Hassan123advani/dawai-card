// Keeps Nuskha usable when the internet drops.
// Pages: network first, saved copy when offline. Built files: saved copy first (a changed file gets a new name).
/** Both are filled in by the build (vite.config.ts), so every release gets its own cache with every page in it. */
const RELEASE = 'dev';
const ASSETS = [];
const CACHE = `nuskha-${RELEASE}`;
/** Some servers add "Vary: Origin", which would hide a saved copy from the page that needs it. */
const ANY = { ignoreVary: true };
/** Filled by src/lib/ocr.ts the first time a prescription is read. */
const OCR_CACHE = 'nuskha-ocr-7';

self.addEventListener('install', (event) => {
  // One file that cannot be fetched must not stop the update. At the old web addresses the pages redirect,
  // and this worker still has to install there to clear the earlier app's cache.
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => Promise.allSettled(['/', '/favicon.svg', '/manifest.webmanifest', ...ASSETS].map((f) => c.add(f))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      const old = names.filter((n) => n !== CACHE && n !== OCR_CACHE);
      await Promise.all(old.map((n) => caches.delete(n)));
      await self.clients.claim();
      // The earlier app at this address left its own cache and push subscription behind. Clear both once.
      if (old.some((n) => n.startsWith('dawai-card'))) {
        const sub = await self.registration.pushManager?.getSubscription();
        await sub?.unsubscribe();
        for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url);
      }
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const fresh = await fetch(event.request);
          if (fresh.ok) cache.put('/', fresh.clone());
          return fresh;
        } catch {
          return (await cache.match('/', ANY)) ?? Response.error();
        }
      })(),
    );
    return;
  }

  if (url.pathname.startsWith('/ocr/')) {
    event.respondWith(caches.open(OCR_CACHE).then(async (cache) => (await cache.match(event.request, ANY)) ?? fetch(event.request)));
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(event.request, ANY);
        if (hit) return hit;
        const fresh = await fetch(event.request);
        if (fresh.ok) cache.put(event.request, fresh.clone());
        return fresh;
      })(),
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (open.length) return open[0].focus();
      return self.clients.openWindow('/patient');
    })(),
  );
});
