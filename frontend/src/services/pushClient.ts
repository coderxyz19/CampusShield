import { getApiBaseUrl, isStandaloneMode, resolveBackendUrl } from './api';
import { startEmergencySiren, stopEmergencySiren, unlockEmergencyAudio } from './soundService';

export interface NativeMonitorStatus {
  running: boolean;
  backendUrl: string;
  isNativeAndroid: boolean;
  lastPollOk?: boolean;
  lastPollAtMs?: number;
  lastPollError?: string | null;
}

interface NativeCampusAlarmPlugin {
  startMonitoring(options: { backendUrl: string }): Promise<{ started: boolean; backendUrl: string }>;
  stopMonitoring(): Promise<{ stopped: boolean }>;
  silenceCurrentAlarm(): Promise<{ silenced: boolean }>;
  triggerTestRing(): Promise<{ triggered: boolean }>;
  getStatus(): Promise<NativeMonitorStatus>;
}

function getNativeCampusAlarm(): NativeCampusAlarmPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; Plugins?: { CampusAlarm?: NativeCampusAlarmPlugin } };
  }).Capacitor;
  if (cap?.isNativePlatform?.() && cap.Plugins?.CampusAlarm) {
    return cap.Plugins.CampusAlarm;
  }
  return null;
}

export function isNativeAlarmSupported(): boolean {
  return Boolean(getNativeCampusAlarm());
}

export async function getNativeMonitorDiagnostics(): Promise<NativeMonitorStatus | null> {
  const nativeAlarm = getNativeCampusAlarm();
  if (!nativeAlarm) return null;
  try {
    return await nativeAlarm.getStatus();
  } catch {
    return null;
  }
}

export function getAndroidApkDownloadInfo(mode: string): { filename: string; url: string; label: string } {
  const clean = mode === 'admin' ? 'admin' : mode === 'security' ? 'security' : 'student';
  const labels = {
    admin: 'Admin APK',
    security: 'Security / Guard APK',
    student: 'Student / Peer APK'
  };
  const files = {
    admin: 'CampusShield-Admin.apk',
    security: 'CampusShield-Security.apk',
    student: 'CampusShield-Student.apk'
  };
  return {
    filename: files[clean],
    url: `/downloads/${files[clean]}`,
    label: labels[clean]
  };
}

export type PushSubscriptionStatus =
  | 'checking'
  | 'unsupported'
  | 'denied'
  | 'unsubscribed'
  | 'subscribed';

export interface PushClientState {
  status: PushSubscriptionStatus;
  endpoint: string | null;
  error: string | null;
  isBusy: boolean;
}

const listeners = new Set<(state: PushClientState) => void>();

let currentState: PushClientState = {
  status: 'checking',
  endpoint: null,
  error: null,
  isBusy: false
};

let swListenerAttached = false;

function emitState(partial: Partial<PushClientState>) {
  currentState = { ...currentState, ...partial };
  listeners.forEach(fn => {
    try {
      fn(currentState);
    } catch {}
  });
}

export function subscribePushState(listener: (state: PushClientState) => void): () => void {
  listeners.add(listener);
  listener(currentState);
  return () => {
    listeners.delete(listener);
  };
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBuffersMatch(buf1: ArrayBuffer | null, arr2: Uint8Array): boolean {
  if (!buf1) return false;
  const arr1 = new Uint8Array(buf1);
  if (arr1.length !== arr2.length) return false;
  for (let i = 0; i < arr1.length; i += 1) {
    if (arr1[i] !== arr2[i]) return false;
  }
  return true;
}

export function primeEmergencyAudio(): void {
  unlockEmergencyAudio();
}

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('cs_token') : null;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function getReadyRegistration(): Promise<ServiceWorkerRegistration> {
  let reg = await navigator.serviceWorker.getRegistration('/');
  if (!reg) {
    reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } else {
    reg.update().catch(() => {});
  }
  return navigator.serviceWorker.ready;
}

async function fetchVapidPublicKey(): Promise<string> {
  const res = await fetch(`${getApiBaseUrl()}/push/vapid-public-key`, {
    headers: { Accept: 'application/json' }
  });
  if (!res.ok) {
    throw new Error(`Push service returned HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!data?.publicKey) {
    throw new Error('Backend did not return a VAPID public key.');
  }
  return String(data.publicKey);
}

async function syncSubscriptionWithBackend(
  sub: PushSubscription,
  portalMode: string
): Promise<void> {
  const res = await fetch(`${getApiBaseUrl()}/push/subscribe`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      subscription: sub.toJSON(),
      portalMode,
      deviceLabel: navigator.userAgent.slice(0, 120)
    })
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error || `Failed to save subscription (HTTP ${res.status})`);
  }
}

export async function refreshPushStatus(): Promise<PushClientState> {
  if (!isWebPushSupported()) {
    emitState({ status: 'unsupported', endpoint: null, error: null });
    return currentState;
  }

  if (Notification.permission === 'denied') {
    emitState({ status: 'denied', endpoint: null, error: null });
    return currentState;
  }

  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub && Notification.permission === 'granted') {
      emitState({ status: 'subscribed', endpoint: sub.endpoint, error: null });
    } else {
      emitState({ status: 'unsubscribed', endpoint: null, error: null });
    }
  } catch (err: unknown) {
    emitState({
      status: 'unsubscribed',
      endpoint: null,
      error: err instanceof Error ? err.message : null
    });
  }

  return currentState;
}

/**
 * Silently re-syncs an existing granted Web Push subscription with the backend (and rotates if VAPID key changed).
 */
export async function syncExistingPushSubscription(portalMode: string): Promise<void> {
  const nativeAlarm = getNativeCampusAlarm();
  if (nativeAlarm) {
    try {
      const targetBackend = resolveBackendUrl() || 'https://campusshield-backend-durg.onrender.com';
      await nativeAlarm.startMonitoring({ backendUrl: targetBackend });
      emitState({ status: 'subscribed', endpoint: 'native://android-foreground-service', error: null });
    } catch (err: unknown) {
      emitState({
        status: 'unsubscribed',
        endpoint: null,
        error: err instanceof Error ? err.message : 'Failed to start native background alarm service'
      });
    }
    return;
  }

  if (!isWebPushSupported() || isStandaloneMode()) {
    await refreshPushStatus();
    return;
  }

  if (Notification.permission !== 'granted') {
    await refreshPushStatus();
    return;
  }

  try {
    const reg = await getReadyRegistration();
    const publicKey = await fetchVapidPublicKey();
    const keyBytes = urlBase64ToUint8Array(publicKey);

    let sub = await reg.pushManager.getSubscription();
    if (sub && !arrayBuffersMatch(sub.options?.applicationServerKey || null, keyBytes)) {
      await sub.unsubscribe().catch(() => {});
      sub = null;
    }

    if (sub) {
      await syncSubscriptionWithBackend(sub, portalMode);
      emitState({ status: 'subscribed', endpoint: sub.endpoint, error: null });
    } else {
      emitState({ status: 'unsubscribed', endpoint: null, error: null });
    }
  } catch {
    await refreshPushStatus();
  }
}

/**
 * Requests permission, subscribes to Web Push (VAPID), and registers the device on the backend.
 */
export async function enableBackgroundPush(portalMode: string): Promise<{ ok: boolean; error?: string }> {
  const nativeAlarm = getNativeCampusAlarm();
  if (nativeAlarm) {
    emitState({ isBusy: true, error: null });
    try {
      const targetBackend = resolveBackendUrl() || 'https://campusshield-backend-durg.onrender.com';
      await nativeAlarm.startMonitoring({ backendUrl: targetBackend });
      emitState({
        status: 'subscribed',
        endpoint: 'native://android-foreground-service',
        error: null,
        isBusy: false
      });
      return { ok: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to start Android background alarm monitor';
      emitState({ error: msg, isBusy: false });
      return { ok: false, error: msg };
    }
  }

  if (!isWebPushSupported()) {
    const msg = 'Background Web Push is not supported in this browser context.';
    emitState({ status: 'unsupported', error: msg });
    return { ok: false, error: msg };
  }

  if (isStandaloneMode()) {
    const msg = 'Connect to a live CampusShield backend server first to enable background device push alerts.';
    emitState({ error: msg });
    return { ok: false, error: msg };
  }

  primeEmergencyAudio();
  emitState({ isBusy: true, error: null });

  try {
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }

    if (permission !== 'granted') {
      const msg =
        permission === 'denied'
          ? 'Notifications are blocked in browser/device settings. Allow notifications for CampusShield to ring when closed.'
          : 'Notification permission was dismissed.';
      emitState({
        status: permission === 'denied' ? 'denied' : 'unsubscribed',
        endpoint: null,
        error: msg,
        isBusy: false
      });
      return { ok: false, error: msg };
    }

    const reg = await getReadyRegistration();
    const publicKey = await fetchVapidPublicKey();
    const applicationServerKey = urlBase64ToUint8Array(publicKey);

    let sub = await reg.pushManager.getSubscription();
    if (sub && !arrayBuffersMatch(sub.options?.applicationServerKey || null, applicationServerKey)) {
      await sub.unsubscribe().catch(() => {});
      sub = null;
    }

    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey.buffer as ArrayBuffer
      });
    }

    await syncSubscriptionWithBackend(sub, portalMode);
    emitState({
      status: 'subscribed',
      endpoint: sub.endpoint,
      error: null,
      isBusy: false
    });
    return { ok: true };
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : 'Failed to enable background alerts';
    const msg = /push service not available|AbortError/i.test(rawMsg)
      ? 'This browser/WebView has Push Messaging disabled or unavailable. Open CampusShield in Chrome, Edge, or Safari (Add to Home Screen) to receive alerts when closed.'
      : rawMsg;
    emitState({ error: msg, isBusy: false });
    return { ok: false, error: msg };
  }
}

export async function disableBackgroundPush(): Promise<void> {
  const nativeAlarm = getNativeCampusAlarm();
  if (nativeAlarm) {
    emitState({ isBusy: true, error: null });
    try {
      await nativeAlarm.stopMonitoring();
      emitState({ status: 'unsubscribed', endpoint: null, error: null, isBusy: false });
    } catch (err: unknown) {
      emitState({
        error: err instanceof Error ? err.message : 'Failed to stop native background monitor',
        isBusy: false
      });
    }
    return;
  }

  if (!isWebPushSupported()) return;
  emitState({ isBusy: true, error: null });

  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) {
      const endpoint = sub.endpoint;
      await sub.unsubscribe().catch(() => {});
      await fetch(`${getApiBaseUrl()}/push/unsubscribe`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ endpoint })
      }).catch(() => {});
    }
    emitState({ status: 'unsubscribed', endpoint: null, error: null, isBusy: false });
  } catch (err: unknown) {
    emitState({
      error: err instanceof Error ? err.message : 'Failed to disable background alerts',
      isBusy: false
    });
  }
}

export async function sendTestBackgroundPush(): Promise<{ ok: boolean; error?: string }> {
  primeEmergencyAudio();

  const nativeAlarm = getNativeCampusAlarm();
  if (nativeAlarm) {
    try {
      await nativeAlarm.triggerTestRing();
      return { ok: true };
    } catch (err: unknown) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to trigger native Android buzzer test'
      };
    }
  }

  try {
    const reg = await getReadyRegistration();
    const sub = await reg.pushManager.getSubscription();
    if (!sub) {
      return { ok: false, error: 'Background alerts are not enabled yet on this device.' };
    }

    const res = await fetch(`${getApiBaseUrl()}/push/test`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ endpoint: sub.endpoint })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.success === false) {
      return { ok: false, error: data?.error || data?.result?.error || `Test failed (HTTP ${res.status})` };
    }
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to send test alert'
    };
  }
}

/**
 * Hooks Service Worker push messages and `?sos=` deep-links so tapping a closed-app alert opens & rings immediately.
 */
export function setupPushWakeBehavior(): void {
  if (typeof window === 'undefined') return;

  // Unlock shared Web AudioContext on the user's first tap anywhere in the app
  const armAudioOnce = () => {
    unlockEmergencyAudio();
  };
  window.addEventListener('pointerdown', armAudioOnce, { once: true, passive: true });
  window.addEventListener('keydown', armAudioOnce, { once: true, passive: true });

  // Deep-link from closed-app notification tap (e.g. /?sos=INC-... or /?sos=test)
  try {
    const params = new URLSearchParams(window.location.search);
    const sosParam = params.get('sos');
    if (sosParam) {
      startEmergencySiren();
      const resumeOnTap = () => {
        startEmergencySiren();
      };
      window.addEventListener('pointerdown', resumeOnTap, { once: true });
    }
  } catch {}

  if (!swListenerAttached && 'serviceWorker' in navigator) {
    swListenerAttached = true;
    navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
      const msgType = event.data?.type;
      if (msgType === 'PUSH_EMERGENCY_ALERT' || msgType === 'EMERGENCY_NOTIFICATION_CLICK') {
        const innerType = event.data?.payload?.type || event.data?.data?.type;
        if (!['EMERGENCY_RESOLVED', 'EMERGENCY_ATTENDED', 'TEST_ALERT'].includes(innerType)) {
          startEmergencySiren();
        }
      } else if (msgType === 'PUSH_EMERGENCY_RESOLVED' || msgType === 'PUSH_EMERGENCY_ATTENDED') {
        stopEmergencySiren();
      }
    });
  }
}
