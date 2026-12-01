import { updateDynamicManifest } from './config/pwaManifest';

let deferredPrompt: any = null;
const installListeners = new Set<(canInstall: boolean) => void>();

/**
 * Registers the production Service Worker and listens for native install triggers
 */
export function registerAppServiceWorker() {
  if (typeof window === 'undefined') return;

  // 1. Inject or refresh the route-specific manifest before service worker registers
  updateDynamicManifest();

  // 2. Capture Chrome/Android native beforeinstallprompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installListeners.forEach((fn) => fn(true));
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installListeners.forEach((fn) => fn(false));
    console.log('[CampusShield PWA] App installed successfully');
  });

  // 3. In dev mode, unregister any previously installed SW & clear caches so HMR/proxy always works cleanly.
  //    In production, register the service worker with autoUpdate.
  if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
    if (import.meta.env.DEV) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((reg) => {
          reg.unregister();
        });
      });
      if ('caches' in window) {
        caches.keys().then((keys) => {
          keys
            .filter((k) => k.startsWith('campus-shield-'))
            .forEach((k) => caches.delete(k));
        });
      }
      return;
    }

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => {
          console.log('[CampusShield SW] Registered with scope:', reg.scope);

          // Auto-update handling
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (newWorker) {
              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  console.log('[CampusShield SW] New version detected, auto-activating...');
                  newWorker.postMessage({ type: 'SKIP_WAITING' });
                }
              });
            }
          });
        })
        .catch((err) => {
          console.warn('[CampusShield SW] Registration warning:', err.message);
        });

      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });
    });
  }
}

/**
 * Checks if the application is currently running as an installed standalone PWA
 */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as any).standalone === true ||
    document.referrer.includes('android-app://')
  );
}

/**
 * Checks if the client browser is running on Apple iOS (iPhone/iPad) Safari
 */
export function isIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const userAgent = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(userAgent) && !(window as any).MSStream;
}

/**
 * Triggers the native browser install prompt (Android/Chrome/Edge)
 */
export async function triggerNativeInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) {
    return 'unavailable';
  }
  try {
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    deferredPrompt = null;
    installListeners.forEach((fn) => fn(false));
    return outcome;
  } catch {
    return 'unavailable';
  }
}

/**
 * Subscribes to changes in install prompt availability
 */
export function subscribeInstallState(callback: (canInstall: boolean) => void) {
  installListeners.add(callback);
  callback(Boolean(deferredPrompt));
  return () => {
    installListeners.delete(callback);
  };
}
