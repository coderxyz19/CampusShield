/**
 * CampusShield Service Worker
 * Supports independent installation and offline caching for:
 * - Admin Portal (/admin)
 * - Security SOC (/security)
 * - Student SOS (/student)
 * - Unified Campus Hub (/)
 */

const CACHE_NAME = 'campus-shield-pwa-v8';

const STATIC_PRECACHE = [
  '/',
  '/index.html',
  '/sw-push.js',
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

  // 1. Bypass WebSockets, non-GET requests, SW scripts, auth/health/push endpoints, and Vite dev modules
  if (
    request.method !== 'GET' ||
    url.pathname === '/sw.js' ||
    url.pathname === '/sw-push.js' ||
    url.pathname.startsWith('/downloads/') ||
    url.pathname.startsWith('/socket.io') ||
    url.pathname.startsWith('/api/auth/') ||
    url.pathname.startsWith('/api/health') ||
    url.pathname.startsWith('/api/push/') ||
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

// Push & Notification Click Handlers for Background / Closed-App Alerts
importScripts('/sw-push.js');

// Communication with client pages
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
