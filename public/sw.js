// Service worker: permite instalar la app y recibir los recordatorios (notificaciones push).
// No guarda nada en caché (las reservas siempre se piden en directo al servidor).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

// Llega un recordatorio: se muestra la notificación y se pone la bolita en el icono
self.addEventListener('push', (evento) => {
  let d = {};
  try {
    d = evento.data ? evento.data.json() : {};
  } catch {
    d = { titulo: 'Pádel Tikal', cuerpo: evento.data ? evento.data.text() : '' };
  }
  evento.waitUntil(
    (async () => {
      await self.registration.showNotification(d.titulo || 'Pádel Tikal', {
        body: d.cuerpo || '',
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: d.tag,
        data: { url: d.url || '/?tab=mis' },
      });
      try {
        // Bolita roja (Badging API): tantos avisos como notificaciones pendientes
        const pendientes = await self.registration.getNotifications();
        if (self.navigator.setAppBadge) await self.navigator.setAppBadge(pendientes.length || 1);
      } catch {
        /* este dispositivo no admite la bolita */
      }
    })(),
  );
});

// Al tocar la notificación se abre la app en «Mis reservas»
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const url = (evento.notification.data && evento.notification.data.url) || '/?tab=mis';
  evento.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const v of ventanas) {
        if ('focus' in v) {
          await v.focus();
          v.postMessage({ tipo: 'abrir-mis' });
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
