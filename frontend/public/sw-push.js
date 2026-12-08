/* eslint-disable no-restricted-globals */
// CampusShield Background Push & Notification Handler (imported by Workbox SW)

self.addEventListener('push', (event) => {
  let data = {
    type: 'EMERGENCY_ALERT',
    title: '🚨 CAMPUS EMERGENCY ALERT',
    body: 'Panic station activated on campus! Open CampusShield immediately.',
    icon: '/icons/security-icon-192.png',
    badge: '/icons/icon-192.png',
    tag: 'campus-emergency-alert',
    requireInteraction: true,
    renotify: true,
    silent: false,
    vibrate: [800, 200, 800, 200, 800, 200, 1000],
    url: '/?sos=active'
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) {
        data.body = text;
      }
    }
  }

  event.waitUntil((async () => {
    const windowClients = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    });

    if (data.type === 'EMERGENCY_RESOLVED') {
      const targetTag = data.tag || (data.incidentId ? `campus-sos-${data.incidentId}` : 'campus-emergency-alert');
      const existing = await self.registration.getNotifications({ tag: targetTag });
      existing.forEach((n) => n.close());

      for (const client of windowClients) {
        client.postMessage({ type: 'PUSH_EMERGENCY_RESOLVED', payload: data });
      }

      await self.registration.showNotification(
        data.title || '✅ Campus SOS Attended',
        {
          body: data.body || 'Campus emergency has been attended to and resolved.',
          icon: data.icon || '/icons/student-icon-192.png',
          badge: data.badge || '/icons/icon-192.png',
          tag: `campus-sos-resolved-${data.incidentId || Date.now()}`,
          silent: true,
          data: {
            url: data.url || '/',
            incidentId: data.incidentId || null,
            type: 'EMERGENCY_RESOLVED'
          }
        }
      );
      return;
    }

    for (const client of windowClients) {
      client.postMessage({ type: 'PUSH_EMERGENCY_ALERT', payload: data });
    }

    const options = {
      body: data.body,
      icon: data.icon || '/icons/security-icon-192.png',
      badge: data.badge || '/icons/icon-192.png',
      vibrate: Array.isArray(data.vibrate) ? data.vibrate : [800, 200, 800, 200, 800, 200, 1000],
      tag: data.tag || 'campus-emergency-alert',
      requireInteraction: data.requireInteraction !== false,
      renotify: data.renotify !== false,
      silent: Boolean(data.silent),
      data: {
        url: data.url || '/?sos=active',
        incidentId: data.incidentId || null,
        type: data.type || 'EMERGENCY_ALERT'
      },
      actions: [
        { action: 'open', title: '🚨 Open & Ring Alarm' },
        { action: 'dismiss', title: 'Dismiss' }
      ]
    };

    await self.registration.showNotification(data.title, options);
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') {
    return;
  }

  const targetUrl = event.notification.data?.url || '/?sos=active';
  const notifData = event.notification.data || {};

  event.waitUntil((async () => {
    const clientList = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    });

    for (const client of clientList) {
      if (client.url.startsWith(self.location.origin) && 'focus' in client) {
        await client.focus();
        client.postMessage({
          type: 'EMERGENCY_NOTIFICATION_CLICK',
          data: notifData
        });
        return;
      }
    }

    if (self.clients.openWindow) {
      await self.clients.openWindow(targetUrl);
    }
  })());
});
