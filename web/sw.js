// ── GLOW-UP 612 · the phone site's service worker: alerts only ──────────────
// Shows the notifications the laptop sends through the Worker (web/push.js) and
// opens the app on a tap. No fetch handler on purpose: the site loads exactly as
// it did before (the snapshot, its parts and the page are never cached here).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let m = {};
  try { m = event.data ? event.data.json() : {}; } catch { m = { body: event.data ? event.data.text() : '' }; }
  // iPhone ends a site's alerts if a push ever arrives without one showing.
  event.waitUntil(self.registration.showNotification(m.title || 'UFC Analyzer', {
    body: m.body || '',
    tag: m.tag || undefined,
    renotify: !!m.tag,
    icon: 'icon128.png',
    badge: 'icon128.png',
    data: { url: m.url || '/' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.registration.scope).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (!w.url.startsWith(self.registration.scope)) continue;
      // An open app jumps to the alert's screen (the page reads the #hash).
      if ('navigate' in w) { try { await w.navigate(url); } catch { /* keep the page it has */ } }
      return w.focus();
    }
    return self.clients.openWindow(url);
  })());
});
