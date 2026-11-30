// Service worker : l'interface marche hors-ligne, les données (/api) toujours en direct.
const CACHE = 'snaxly-v12';
const SHELL = ['/', '/index.html', '/style.css', '/i18n.js', '/app.js', '/manifest.webmanifest', '/icons/snaxly-logo-v2.png', '/icons/snaxly-icon-v2-192.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin') || url.pathname.startsWith('/livreur')) return;
  // réseau d'abord, cache en secours
  e.respondWith(fetch(e.request).then((r) => {
    const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('/'))));
});

// Livreurs : le serveur envoie un « push » vide quand une commande les attend → on sonne et on ouvre l'appli.
self.addEventListener('push', (e) => e.waitUntil(self.registration.showNotification('🛵 طلبية جديدة! — snaXly', {
  body: 'اضغط هنا باش تشوفها وتقبلها.', tag: 'offer', renotify: true, requireInteraction: true,
  vibrate: [600, 200, 600, 200, 600, 200, 600], icon: '/icons/snaxly-icon-v2-192.png', badge: '/icons/snaxly-icon-v2-192.png',
  data: { url: '/livreur' },
})));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const w = list.find((c) => new URL(c.url).pathname.startsWith('/livreur'));
    return w ? w.focus() : self.clients.openWindow('/livreur');
  }));
});
