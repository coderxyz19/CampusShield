/**
 * CampusShield Service Worker
 * Supports independent installation and offline caching for:
 * - Admin Portal (/admin)
 * - Security SOC (/security)
 * - Student SOS (/student)
 * - Unified Campus Hub (/)
 */

const CACHE_NAME = 'campus-shield-pwa-v3';

const STATIC_PRECACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/manifest-admin.json',
  '/manifest-security.json',
  '/manifest-student.json',
  '/favicon.svg',
  '/icons/admin-apple-touch-icon-180.png',
  '/icons/security-apple-touch-icon-180.png',
  '/icons/student-apple-touch-icon-180.png',
  '/icons/apple-touch-icon-180.png',
  '/icons/admin-icon.svg',
  '/icons/security-icon.svg',
  '/icons/student-icon.svg',
  '/icons/campus-shield-icon.svg',
  '/icons/admin-icon-192.png',
  '/icons/security-icon-192.png',
  '/icons/student-icon-192.png',
  '/icons/icon-192.png',
  '/icons/admin-icon-512.png',
  '/icons/security-icon-512.png',
  '/icons/student-icon-512.png',
  '/icons/icon-512.png'
];

// Install: pre-cache core assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[CampusShield SW] Pre-caching static app shell assets');
      return cache.addAll(STATIC_PRECACHE).catch((err) => {
        console.warn('[CampusShield SW] Non-critical asset precache warning:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// Activate: purge stale caches and claim clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => {
          console.log('[CampusShield SW] Removing obsolete cache:', key);
          return caches.delete(key);
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event with tailored caching strategies
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // 1. Bypass WebSockets, non-GET requests, auth/health endpoints, and Vite dev modules
  if (
    request.method !== 'GET' ||
    url.pathname.startsWith('/socket.io') ||
    url.pathname.startsWith('/api/auth/') ||
    url.pathname.startsWith('/api/health') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // 2. Navigation requests (SPA HTML routing): Network-first with index.html fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const resClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, resClone));
        }
        return networkResponse;
      }).catch(() => {
        // Offline: Serve cached page or root app shell
        return caches.match(request).then((cached) => {
          return cached || caches.match('/index.html') || caches.match('/');
        });
      })
    );
    return;
  }

  // 3. Read-only API Requests (excluding auth): Network-first with offline JSON fallback
  if (url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/auth/')) {
    event.respondWith(
      fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const resClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, resClone));
        }
        return networkResponse;
      }).catch(() => {
        return caches.match(request).then((cached) => {
          if (cached) return cached;
          return new Response(
            JSON.stringify({
              offline: true,
              message: 'CampusShield is running offline. Cached emergency data shown.',
              timestamp: new Date().toISOString()
            }),
            {
              headers: { 'Content-Type': 'application/json' },
              status: 200
            }
          );
        });
      })
    );
    return;
  }

  // 4. Static assets (JS, CSS, Images, Icons, Manifests, Fonts): Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const resClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, resClone));
        }
        return networkResponse;
      }).catch(() => {
        // Fallback or ignore network error for non-critical assets
      });

      return cachedResponse || fetchPromise;
    })
  );
});

// Push Notifications for Emergency Broadcasts
self.addEventListener('push', (event) => {
  let data = {
    title: '🚨 CAMPUS EMERGENCY ALERT',
    body: 'Panic station activated on campus! Open CampusShield immediately.',
    icon: '/icons/security-icon-192.png',
    badge: '/icons/icon-192.png',
    data: { url: '/security' }
  };

  try {
    if (event.data) {
      const payload = event.data.json();
      data = { ...data, ...payload };
    }
  } catch {
    if (event.data) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || '/icons/security-icon-192.png',
    badge: data.badge || '/icons/icon-192.png',
    vibrate: [300, 100, 300, 100, 300],
    data: data.data || { url: '/' },
    tag: data.tag || 'emergency-alert',
    renotify: true,
    requireInteraction: true,
    actions: [
      { action: 'open', title: '🚨 View Incident' },
      { action: 'dismiss', title: 'Dismiss' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Notification Click Handler: Deep-link into active mode
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') {
    return;
  }

  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // If a window is already open, focus it and navigate
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          return client.navigate(targetUrl);
        }
      }
      // Otherwise open a new window
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

// Communication with client pages
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
