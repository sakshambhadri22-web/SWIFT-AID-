// SwiftAid Service Worker — Push Notifications for Emergency Requests
// Receives push events even when app is closed. Shows notification with Accept/Reject actions.

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data.json();
  } catch {
    data = { type: 'EMERGENCY_REQUEST', message: event.data ? event.data.text() : 'Emergency request' };
  }

  if (data.type === 'EMERGENCY_REQUEST') {
    event.waitUntil(
      self.registration.showNotification('Emergency Trip Request!', {
        body: `Patient ${data.distance ? data.distance + 'km' : ''} away. Tap to respond.`,
        icon: '/icon.png',
        badge: '/badge.png',
        vibrate: [200, 100, 200, 100, 200],
        requireInteraction: true,
        actions: [
          { action: 'accept', title: 'Accept' },
          { action: 'reject', title: 'Reject' },
        ],
        data: { sosId: data.sosId, url: data.url || '/driver' },
        tag: 'emergency-' + (data.sosId || Date.now()),
        renotify: true,
      })
    );
  } else if (data.type === 'TRIP_UPDATE') {
    event.waitUntil(
      self.registration.showNotification('Trip Update', {
        body: data.message || 'Your trip has been updated',
        icon: '/icon.png',
        data: { url: '/driver' },
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  const sosId = event.notification.data?.sosId;
  const url = event.notification.data?.url || '/driver';

  if (event.action === 'accept' && sosId) {
    event.waitUntil(
      fetch(`${self.location.origin}/functions/v1/sos-api/accept/${sosId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${self.localStorage.getItem('token') || ''}`,
        },
      }).catch(() => {})
    );
  }

  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(url) && 'focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
