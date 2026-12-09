import { Router } from 'express';
import { optionalAuthenticate } from '../middleware/auth.js';
import {
  getVapidPublicKey,
  savePushSubscription,
  removePushSubscription,
  getSubscriptionCount,
  getLastPushDelivery,
  sendTestPushToEndpoint
} from '../services/pushService.js';

const router = Router();

/**
 * GET /api/push/vapid-public-key
 * Returns the public VAPID key so any device/PWA can subscribe to background emergency push notifications.
 */
router.get('/vapid-public-key', async (req, res) => {
  try {
    const publicKey = await getVapidPublicKey();
    const subscriptionCount = await getSubscriptionCount();
    res.json({
      enabled: true,
      publicKey,
      subscriptionCount,
      lastDelivery: getLastPushDelivery()
    });
  } catch (err) {
    console.error('[PushRoute] VAPID key error:', err);
    res.status(500).json({ error: 'Failed to retrieve Web Push public key' });
  }
});

/**
 * POST /api/push/subscribe
 * Registers or updates a browser/PWA PushSubscription in PostgreSQL / SQLite.
 */
router.post('/subscribe', optionalAuthenticate, async (req, res) => {
  try {
    const { subscription, portalMode, deviceLabel } = req.body;
    const saved = await savePushSubscription({
      subscription,
      userId: req.user?.id || null,
      userRole: req.user?.role || null,
      portalMode: portalMode || 'all',
      deviceLabel: deviceLabel || req.headers['user-agent']?.slice(0, 120) || 'Web Device'
    });

    res.status(201).json({
      success: true,
      subscription: saved
    });
  } catch (err) {
    console.error('[PushRoute] Subscribe error:', err);
    res.status(400).json({ error: err.message || 'Failed to save push subscription' });
  }
});

/**
 * POST /api/push/unsubscribe
 * Removes a device PushSubscription when user disables background alerts.
 */
router.post('/unsubscribe', async (req, res) => {
  try {
    const { endpoint } = req.body;
    if (!endpoint) {
      return res.status(400).json({ error: 'Endpoint is required to unsubscribe' });
    }
    const removed = await removePushSubscription(endpoint);
    res.json({ success: true, removed });
  } catch (err) {
    console.error('[PushRoute] Unsubscribe error:', err);
    res.status(500).json({ error: 'Failed to unsubscribe device' });
  }
});

/**
 * POST /api/push/test
 * Sends a single test background alert notification to the caller's own subscribed endpoint.
 */
router.post('/test', optionalAuthenticate, async (req, res) => {
  try {
    const { endpoint } = req.body;
    if (!endpoint) {
      return res.status(400).json({ error: 'Subscribed device endpoint is required for test alert' });
    }

    const result = await sendTestPushToEndpoint(endpoint);
    if (!result) {
      return res.status(404).json({ error: 'This device endpoint is not registered. Enable background alerts first.' });
    }

    res.json({
      success: result.ok,
      result
    });
  } catch (err) {
    console.error('[PushRoute] Test push error:', err);
    res.status(500).json({ error: 'Failed to dispatch test push notification' });
  }
});

export default router;
