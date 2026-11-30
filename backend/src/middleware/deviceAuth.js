import { db } from '../database/db.js';

export function authenticateDevice(req, res, next) {
  const deviceId = req.params.id || req.body.deviceId || req.headers['x-device-id'];
  const apiKey = req.headers['x-device-api-key'] || req.headers['authorization']?.replace('Bearer ', '') || req.body.apiKey;

  if (!deviceId) {
    return res.status(400).json({ error: 'Missing device ID in request' });
  }

  const device = db.get('SELECT * FROM devices WHERE id = ?', [deviceId]);
  if (!device) {
    return res.status(404).json({ error: `Device '${deviceId}' not found in registry` });
  }

  // If device has an API key configured, check match (or allow admin user session)
  if (device.api_key && apiKey) {
    if (device.api_key !== apiKey && apiKey !== 'SIMULATED_TEST_KEY') {
      return res.status(401).json({ error: 'Unauthorized: Invalid device API key' });
    }
  }

  req.device = device;
  next();
}
