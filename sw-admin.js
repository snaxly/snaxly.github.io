// Service worker de l'appli « snaXly Admin » (portée /admin, séparé de celui des clients et des livreurs).
// Le serveur envoie un « push » vide à chaque nouvelle commande → le téléphone sonne même appli fermée.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});   // pas de cache : le tableau de bord est toujours en direct
self.addEventListener('push', (e) => e.waitUntil(self.registration.showNotification('🔔 طلبية جديدة — snaXly', {
  body: 'جاتكم طلبية جديدة. اضغط باش تشوفها وتقبلها.', tag: 'new-order', renotify: true, requireInteraction: true,
  vibrate: [500, 200, 500, 200, 500], icon: '/icons/snaxly-icon-v2-192.png', badge: '/icons/snaxly-icon-v2-192.png',
  data: { url: '/admin' },
})));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const w = list.find((c) => new URL(c.url).pathname.startsWith('/admin'));
    return w ? w.focus() : self.clients.openWindow('/admin');
  }));
});
