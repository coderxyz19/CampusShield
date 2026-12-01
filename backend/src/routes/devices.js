import { Router } from 'express';
import { db } from '../database/db.js';
import { authenticate, requireRole, optionalAuthenticate } from '../middleware/auth.js';
import { triggerPanic, recordHeartbeat, setBuzzerState } from '../services/hardwareService.js';
import { getSocketIO } from '../services/notificationService.js';

const router = Router();

/**
 * GET /api/devices
 * List all panic buttons
 */
router.get('/', optionalAuthenticate, async (req, res) => {
  const { status, zone } = req.query;
  let sql = 'SELECT * FROM devices WHERE 1=1';
  const params = [];

  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }
  if (zone) {
    sql += ' AND zone = ?';
    params.push(zone);
  }

  sql += ' ORDER BY id ASC';
  const devices = await db.all(sql, params);
  res.json({ devices });
});

/**
 * GET /api/devices/:id
 * Retrieve specific panic button details
 */
router.get('/:id', async (req, res) => {
  const device = await db.get('SELECT * FROM devices WHERE id = ?', [req.params.id]);
  if (!device) {
    return res.status(404).json({ error: 'Device not found' });
  }
  res.json({ device });
});

/**
 * POST /api/devices
 * Register new panic button device (Admin only)
 */
router.post('/', authenticate, requireRole(['admin']), async (req, res) => {
  const { id, name, locationName, building, floor, zone, latitude, longitude, firmwareVersion } = req.body;

  if (!id || !name || !locationName || !latitude || !longitude) {
    return res.status(400).json({ error: 'Device ID, Name, Location Name, and Coordinates are required' });
  }

  const cleanId = id.toUpperCase().trim();
  const existing = await db.get('SELECT id FROM devices WHERE id = ?', [cleanId]);
  if (existing) {
    return res.status(409).json({ error: `Device with ID '${cleanId}' already exists.` });
  }

  const generatedApiKey = `KEY_${cleanId}_CAMPUS_` + Math.random().toString(36).substring(2, 10).toUpperCase();

  await db.run(
    `INSERT INTO devices (
      id, name, location_name, building, floor, zone, latitude, longitude,
      status, battery_level, signal_strength, firmware_version, api_key
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPERATIONAL', 100, -60, ?, ?)`,
    [
      cleanId,
      name.trim(),
      locationName.trim(),
      building || 'Main Campus',
      floor || 'Ground Floor',
      zone || 'Central Campus',
      Number(latitude),
      Number(longitude),
      firmwareVersion || 'v2.4.1-esp32',
      generatedApiKey
    ]
  );

  const newDevice = await db.get('SELECT * FROM devices WHERE id = ?', [cleanId]);

  // Audit log
  await db.run(
    `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_id, details)
     VALUES (?, ?, ?, 'DEVICE_CREATED', ?, ?)`,
    [req.user.id, req.user.name, req.user.role, cleanId, `Registered new panic button ${cleanId} at ${locationName}`]
  );

  const io = getSocketIO();
  if (io) {
    io.emit('device:registered', newDevice);
  }

  res.status(201).json({
    message: 'Device registered successfully',
    device: newDevice,
    apiKey: generatedApiKey
  });
});

/**
 * PUT /api/devices/:id
 * Update device coordinates and configuration (Admin only)
 */
router.put('/:id', authenticate, requireRole(['admin']), async (req, res) => {
  const { name, locationName, building, floor, zone, latitude, longitude, status } = req.body;
  const deviceId = req.params.id;

  const existing = await db.get('SELECT * FROM devices WHERE id = ?', [deviceId]);
  if (!existing) {
    return res.status(404).json({ error: 'Device not found' });
  }

  await db.run(
    `UPDATE devices
     SET name = COALESCE(?, name),
         location_name = COALESCE(?, location_name),
         building = COALESCE(?, building),
         floor = COALESCE(?, floor),
         zone = COALESCE(?, zone),
         latitude = COALESCE(?, latitude),
         longitude = COALESCE(?, longitude),
         status = COALESCE(?, status)
     WHERE id = ?`,
    [
      name || null,
      locationName || null,
      building || null,
      floor || null,
      zone || null,
      latitude !== undefined ? Number(latitude) : null,
      longitude !== undefined ? Number(longitude) : null,
      status || null,
      deviceId
    ]
  );

  const updatedDevice = await db.get('SELECT * FROM devices WHERE id = ?', [deviceId]);

  // Audit log
  await db.run(
    `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_id, details)
     VALUES (?, ?, ?, 'DEVICE_UPDATED', ?, ?)`,
    [req.user.id, req.user.name, req.user.role, deviceId, `Updated configuration for device ${deviceId}`]
  );

  const io = getSocketIO();
  if (io) {
    io.emit('device:updated', updatedDevice);
  }

  res.json({ message: 'Device updated successfully', device: updatedDevice });
});

/**
 * DELETE /api/devices/:id
 * Remove panic button device (Admin only)
 */
router.delete('/:id', authenticate, requireRole(['admin']), async (req, res) => {
  const deviceId = req.params.id;
  const existing = await db.get('SELECT * FROM devices WHERE id = ?', [deviceId]);
  if (!existing) {
    return res.status(404).json({ error: 'Device not found' });
  }

  await db.run('DELETE FROM devices WHERE id = ?', [deviceId]);

  await db.run(
    `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_id, details)
     VALUES (?, ?, ?, 'DEVICE_DELETED', ?, ?)`,
    [req.user.id, req.user.name, req.user.role, deviceId, `Decommissioned panic button ${deviceId}`]
  );

  const io = getSocketIO();
  if (io) {
    io.emit('device:deleted', { deviceId });
  }

  res.json({ message: `Device ${deviceId} removed successfully` });
});

/**
 * POST /api/devices/:id/trigger
 * Primary hardware endpoint for physical ESP32 button press
 * Also callable by authorized simulator
 */
router.post('/:id/trigger', async (req, res) => {
  try {
    const deviceId = req.params.id;
    const { apiKey, isSimulated = false, source = 'PHYSICAL_ESP32', customNotes } = req.body;

    const device = await db.get('SELECT * FROM devices WHERE id = ?', [deviceId]);
    if (!device) {
      return res.status(404).json({ error: `Device '${deviceId}' is not registered.` });
    }

    // Authenticate physical device API key if present
    const providedKey = req.headers['x-device-api-key'] || apiKey;
    if (device.api_key && providedKey && !isSimulated) {
      if (device.api_key !== providedKey) {
        return res.status(401).json({ error: 'Unauthorized: Invalid device authentication key' });
      }
    }

    const result = await triggerPanic(deviceId, {
      isSimulated: Boolean(isSimulated),
      triggerSource: source,
      customNotes
    });

    res.status(201).json({
      success: true,
      ...result,
      commands: {
        buzzer: 'ON',
        camera: 'RECORD_START',
        ledStrobe: 'ON',
        durationSec: 300
      }
    });
  } catch (err) {
    console.error('Trigger panic error:', err);
    res.status(500).json({ error: err.message || 'Failed to trigger panic button' });
  }
});

/**
 * POST /api/devices/:id/heartbeat
 * Heartbeat telemetry ping from ESP32 or simulator
 */
router.post('/:id/heartbeat', async (req, res) => {
  const deviceId = req.params.id;
  const { batteryLevel, signalStrength, ipAddress, firmwareVersion } = req.body;

  const updated = await recordHeartbeat(deviceId, {
    batteryLevel: batteryLevel !== undefined ? Number(batteryLevel) : undefined,
    signalStrength: signalStrength !== undefined ? Number(signalStrength) : undefined,
    ipAddress,
    firmwareVersion
  });

  if (!updated) {
    return res.status(404).json({ error: 'Device not found' });
  }

  res.json({
    status: 'OK',
    serverTime: new Date().toISOString(),
    deviceStatus: updated.status,
    buzzerActive: Boolean(updated.buzzer_active),
    cameraActive: Boolean(updated.camera_active)
  });
});

/**
 * POST /api/devices/:id/buzzer
 * Remote buzzer control (Test buzzer sound or silence)
 */
router.post('/:id/buzzer', authenticate, requireRole(['admin', 'security']), async (req, res) => {
  const { active } = req.body;
  await setBuzzerState(req.params.id, active);
  res.json({ message: `Buzzer ${active ? 'activated' : 'muted'} for ${req.params.id}`, active: Boolean(active) });
});

export default router;
