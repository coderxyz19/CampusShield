import {
  generateVAPIDKeys,
  setVapidDetails,
  sendNotification
} from 'web-push';
import { db } from '../database/db.js';

let initialized = false;
let initPromise = null;
let cachedPublicKey = null;
let notificationSender = sendNotification;
const activeRingTimers = new Map();
let lastDelivery = null;

function extractEndpointHost(endpoint) {
  try {
    return new URL(endpoint).host || 'unknown';
  } catch {
    return 'unknown';
  }
}

function recordDelivery(type, results) {
  const sent = results.filter(r => r.ok).length;
  const failed = results.length - sent;
  lastDelivery = {
    at: new Date().toISOString(),
    type: type || 'UNKNOWN',
    total: results.length,
    sent,
    failed,
    results: results.map(r => ({
      host: extractEndpointHost(r.endpoint),
      ok: Boolean(r.ok),
      statusCode: r.statusCode || (r.ok ? 201 : 0),
      ...(r.ok ? {} : { error: String(r.error || 'Push delivery failed').slice(0, 120) })
    }))
  };
}

export function getLastPushDelivery() {
  return lastDelivery;
}

export function setNotificationSender(senderFn) {
  notificationSender = senderFn || sendNotification;
  if (!senderFn) {
    lastDelivery = null;
  }
}

export function stopIncidentPushRingLoop(incidentId) {
  if (!incidentId) return;
  const entry = activeRingTimers.get(incidentId);
  if (entry) {
    clearInterval(entry.timer);
    activeRingTimers.delete(incidentId);
    console.log(`[PushService] Stopped repeating buzzer push loop for ${incidentId}.`);
  }
}

export function stopAllIncidentPushRings() {
  for (const incidentId of Array.from(activeRingTimers.keys())) {
    stopIncidentPushRingLoop(incidentId);
  }
}

export function startIncidentPushRingLoop(incidentId, payloadBuilder, options = {}) {
  if (!incidentId || typeof payloadBuilder !== 'function') return;
  stopIncidentPushRingLoop(incidentId);

  const intervalMs = Math.max(100, Number(options.intervalMs) || 5000);
  const maxPulses = Math.max(1, Number(options.maxPulses) || 36); // ~3 minutes at 5s interval
  let pulseCount = 0;

  const timer = setInterval(async () => {
    pulseCount += 1;
    try {
      // Stop immediately if incident was acknowledged, responded to, resolved, or exceeded safety cap
      const row = await db.get('SELECT status FROM incidents WHERE id = ?', [incidentId]);
      if (row && row.status !== 'ACTIVE') {
        stopIncidentPushRingLoop(incidentId);
        return;
      }
      if (pulseCount > maxPulses) {
        stopIncidentPushRingLoop(incidentId);
        return;
      }

      const subs = await db.all('SELECT COUNT(*) as count FROM push_subscriptions');
      if (!Number(subs[0]?.count || 0)) {
        return;
      }

      const payload = payloadBuilder(pulseCount);
      await broadcastPushNotification(payload);
    } catch (err) {
      console.warn(`[PushService] Ring loop tick error for ${incidentId}:`, err?.message || err);
    }
  }, intervalMs);

  timer.unref?.();
  activeRingTimers.set(incidentId, { timer, startedAt: Date.now() });
}

async function upsertConfig(key, value) {
  const existing = await db.get('SELECT key FROM app_config WHERE key = ?', [key]);
  const now = new Date().toISOString();
  if (existing) {
    await db.run('UPDATE app_config SET value = ?, updated_at = ? WHERE key = ?', [value, now, key]);
  } else {
    await db.run('INSERT INTO app_config (key, value, updated_at) VALUES (?, ?, ?)', [key, value, now]);
  }
}

/**
 * Initialize Web Push VAPID configuration.
 * Uses env vars VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY when provided,
 * otherwise generates and persists a stable keypair in the database (app_config).
 */
export async function initWebPush() {
  if (initialized && cachedPublicKey) {
    return cachedPublicKey;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    let publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
    let privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
    const subject = (process.env.VAPID_SUBJECT || 'mailto:security@campusshield.edu').trim();

    if (!publicKey || !privateKey) {
      const pubRow = await db.get('SELECT value FROM app_config WHERE key = ?', ['vapid_public_key']);
      const privRow = await db.get('SELECT value FROM app_config WHERE key = ?', ['vapid_private_key']);

      if (pubRow?.value && privRow?.value) {
        publicKey = pubRow.value;
        privateKey = privRow.value;
      } else {
        const generated = generateVAPIDKeys();
        publicKey = generated.publicKey;
        privateKey = generated.privateKey;
        await upsertConfig('vapid_public_key', publicKey);
        await upsertConfig('vapid_private_key', privateKey);
        console.log('[PushService] Generated and persisted new VAPID keypair.');
      }
    }

    setVapidDetails(subject, publicKey, privateKey);
    cachedPublicKey = publicKey;
    initialized = true;
    console.log('[PushService] Web Push (VAPID) initialized for background device alerts.');
    return cachedPublicKey;
  })();

  try {
    return await initPromise;
  } finally {
    initPromise = null;
  }
}

export async function getVapidPublicKey() {
  return initWebPush();
}

export async function savePushSubscription({
  subscription,
  userId = null,
  userRole = null,
  portalMode = 'all',
  deviceLabel = null
}) {
  if (!subscription || !subscription.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
    throw new Error('Invalid Web Push subscription payload: endpoint and keys (p256dh, auth) are required.');
  }

  const endpoint = String(subscription.endpoint).trim();
  const p256dh = String(subscription.keys.p256dh).trim();
  const auth = String(subscription.keys.auth).trim();
  const now = new Date().toISOString();

  const existing = await db.get('SELECT id FROM push_subscriptions WHERE endpoint = ?', [endpoint]);
  if (existing) {
    await db.run(
      `UPDATE push_subscriptions
       SET p256dh = ?, auth = ?, user_id = ?, user_role = ?, portal_mode = ?, device_label = ?, updated_at = ?
       WHERE endpoint = ?`,
      [p256dh, auth, userId, userRole, portalMode || 'all', deviceLabel, now, endpoint]
    );
    return db.get('SELECT id, endpoint, user_id, user_role, portal_mode, updated_at FROM push_subscriptions WHERE endpoint = ?', [endpoint]);
  }

  await db.run(
    `INSERT INTO push_subscriptions (endpoint, p256dh, auth, user_id, user_role, portal_mode, device_label, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [endpoint, p256dh, auth, userId, userRole, portalMode || 'all', deviceLabel, now, now]
  );

  return db.get('SELECT id, endpoint, user_id, user_role, portal_mode, created_at FROM push_subscriptions WHERE endpoint = ?', [endpoint]);
}

export async function removePushSubscription(endpoint) {
  if (!endpoint) return 0;
  const result = await db.run('DELETE FROM push_subscriptions WHERE endpoint = ?', [String(endpoint).trim()]);
  return result.changes || 0;
}

export async function getSubscriptionCount() {
  const row = await db.get('SELECT COUNT(*) as count FROM push_subscriptions');
  return Number(row?.count || 0);
}

async function sendToSingleSubscription(sub, payloadStr, options) {
  const pushSubscription = {
    endpoint: sub.endpoint,
    keys: {
      p256dh: sub.p256dh,
      auth: sub.auth
    }
  };

  try {
    await notificationSender(pushSubscription, payloadStr, options);
    return { endpoint: sub.endpoint, ok: true };
  } catch (err) {
    const statusCode = err?.statusCode || 0;
    if (statusCode === 404 || statusCode === 410) {
      await removePushSubscription(sub.endpoint);
      console.log(`[PushService] Removed expired subscription (${statusCode}): ${sub.endpoint.slice(0, 48)}...`);
    } else {
      console.warn(`[PushService] Push delivery failed (${statusCode || 'ERR'}):`, err?.message || err);
    }
    return { endpoint: sub.endpoint, ok: false, statusCode, error: err?.message };
  }
}

export async function broadcastPushNotification(payload) {
  try {
    await initWebPush();
    const subscriptions = await db.all('SELECT endpoint, p256dh, auth, portal_mode FROM push_subscriptions');
    if (!subscriptions.length) {
      return { sent: 0, failed: 0, total: 0 };
    }

    const payloadStr = JSON.stringify(payload);
    const options = {
      TTL: 300,
      urgency: 'high'
    };

    const results = await Promise.all(
      subscriptions.map(sub => sendToSingleSubscription(sub, payloadStr, options))
    );

    recordDelivery(payload?.type || 'EMERGENCY_ALERT', results);

    const sent = results.filter(r => r.ok).length;
    const failed = results.length - sent;
    console.log(`[PushService] Broadcast complete: ${sent} delivered, ${failed} failed (total ${results.length}).`);
    return { sent, failed, total: results.length };
  } catch (err) {
    console.error('[PushService] Broadcast error:', err);
    return { sent: 0, failed: 0, total: 0, error: err?.message };
  }
}

export async function sendTestPushToEndpoint(endpoint, { burstCount = 3, intervalMs = 4000 } = {}) {
  await initWebPush();
  const cleanEndpoint = String(endpoint).trim();
  const sub = await db.get('SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE endpoint = ?', [cleanEndpoint]);
  if (!sub) {
    return null;
  }

  const buildTestPayload = (pulse = 1) => ({
    type: 'TEST_ALERT',
    title: pulse > 1 ? `🚨 CampusShield Buzzer Test (${pulse}/${burstCount})` : '🚨 CampusShield Buzzer Ring Test',
    body: 'Repeating emergency alert active! Real SOS alerts keep ringing until Security/Admin looks into the emergency.',
    tag: 'campus-sos-test',
    icon: '/icons/security-icon-192.png',
    badge: '/icons/icon-192.png',
    requireInteraction: true,
    renotify: true,
    silent: false,
    vibrate: [1000, 200, 1000, 200, 1000],
    url: '/?sos=test'
  });

  const firstResult = await sendToSingleSubscription(sub, JSON.stringify(buildTestPayload(1)), {
    TTL: 60,
    urgency: 'high'
  });

  recordDelivery('TEST_ALERT', [firstResult]);

  if (firstResult.ok && burstCount > 1) {
    for (let i = 2; i <= burstCount; i += 1) {
      const t = setTimeout(async () => {
        try {
          const latestSub = await db.get('SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE endpoint = ?', [cleanEndpoint]);
          if (latestSub) {
            await sendToSingleSubscription(latestSub, JSON.stringify(buildTestPayload(i)), {
              TTL: 60,
              urgency: 'high'
            });
          }
        } catch {}
      }, (i - 1) * intervalMs);
      t.unref?.();
    }
  }

  return firstResult;
}
