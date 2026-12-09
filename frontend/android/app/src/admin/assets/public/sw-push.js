/* eslint-disable no-restricted-globals */
// CampusShield Background Push & Notification Handler (imported by Workbox SW)

async function closeNotificationsForIncident(incidentId, baseTag) {
  const all = await self.registration.getNotifications();
  for (const n of all) {
    const matchesIncident = incidentId && n.data && n.data.incidentId === incidentId;
    const matchesTag =
      baseTag &&
      typeof n.tag === 'string' &&
      (n.tag === baseTag || n.tag.startsWith(`${baseTag}-`));
    if (matchesIncident || matchesTag) {
      n.close();
    }
  }
}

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
    vibrate: [1000, 250, 1000, 250, 1000, 250, 1000],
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
    let windowClients = [];
    try {
      windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true
      });
    } catch {
      windowClients = [];
    }

    const baseTag = data.tag || (data.incidentId ? `campus-sos-${data.incidentId}` : 'campus-emergency-alert');

    if (data.type === 'EMERGENCY_RESOLVED' || data.type === 'EMERGENCY_ATTENDED') {
      try {
        await closeNotificationsForIncident(data.incidentId, baseTag);
      } catch {}

      const msgType = data.type === 'EMERGENCY_ATTENDED' ? 'PUSH_EMERGENCY_ATTENDED' : 'PUSH_EMERGENCY_RESOLVED';
      for (const client of windowClients) {
        try {
          client.postMessage({ type: msgType, payload: data });
        } catch {}
      }

      await self.registration.showNotification(
        data.title || (data.type === 'EMERGENCY_ATTENDED' ? '👁️ Campus SOS Being Looked Into' : '✅ Campus SOS Attended'),
        {
          body: data.body || 'Campus emergency is being attended to.',
          icon: data.icon || '/icons/student-icon-192.png',
          badge: data.badge || '/icons/icon-192.png',
          tag: `${baseTag}-done`,
          renotify: false,
          requireInteraction: false,
          silent: true,
          data: {
            url: data.url || '/',
            incidentId: data.incidentId || null,
            type: data.type
          }
        }
      );
      return;
    }

    for (const client of windowClients) {
      try {
        client.postMessage({ type: 'PUSH_EMERGENCY_ALERT', payload: data });
      } catch {}
    }

    // Close previous alert for the same incident and rotate tag so Android OS plays sound + vibration cleanly on every pulse
    try {
      await closeNotificationsForIncident(data.incidentId, baseTag);
    } catch {}
    const freshTag = `${baseTag}-${Date.now()}`;

    const options = {
      body: data.body,
      icon: data.icon || '/icons/security-icon-192.png',
      badge: data.badge || '/icons/icon-192.png',
      vibrate: Array.isArray(data.vibrate) ? data.vibrate : [1000, 250, 1000, 250, 1000, 250, 1000],
      tag: freshTag,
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
