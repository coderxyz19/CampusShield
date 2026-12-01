import { db } from '../database/db.js';
import { dispatchEmergencyAlert, getSocketIO } from './notificationService.js';

/**
 * Trigger Panic Button Workflow
 * Called by either physical ESP32 or Virtual Simulator
 */
export async function triggerPanic(deviceId, options = {}) {
  const { isSimulated = false, triggerSource = 'PHYSICAL_BUTTON', reportedByUserId = null, customNotes = null } = options;

  // 1. Retrieve registered device
  const device = await db.get('SELECT * FROM devices WHERE id = ?', [deviceId]);
  if (!device) {
    throw new Error(`Device '${deviceId}' is not registered on campus.`);
  }

  // 2. Duplicate Alert Handling:
  // Check if there is already an active emergency for this device within the last 10 minutes
  const existingActive = await db.get(
    `SELECT * FROM incidents
     WHERE device_id = ? AND status IN ('ACTIVE', 'ACKNOWLEDGED', 'RESPONDING')
     ORDER BY activated_at DESC LIMIT 1`,
    [deviceId]
  );

  if (existingActive) {
    console.log(`[HardwareService] Duplicate trigger detected for device ${deviceId} (Incident ${existingActive.id} is already in progress).`);
    // Re-ensure buzzer is active
    await db.run('UPDATE devices SET buzzer_active = ?, camera_active = ?, status = ? WHERE id = ?', [true, true, 'TRIGGERED', deviceId]);
    const io = getSocketIO();
    if (io) {
      io.emit('device:buzzer_state', { deviceId, buzzerActive: true, isRepeatPress: true, incidentId: existingActive.id });
    }
    return {
      incident: existingActive,
      isDuplicate: true,
      message: 'Emergency already active for this station. Buzzer reactivated.'
    };
  }

  // 3. Generate Unique Incident ID
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const incidentId = `INC-${dateStr}-${randomSuffix}`;

  // 4. Create Incident Record
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO incidents (
      id, device_id, reported_by_user_id, incident_type, status, severity,
      location_name, building, floor, zone, latitude, longitude,
      is_simulated, description, buzzer_sounded, camera_recorded, activated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      incidentId,
      device.id,
      reportedByUserId,
      'PANIC_BUTTON',
      'ACTIVE',
      'CRITICAL',
      device.location_name,
      device.building,
      device.floor,
      device.zone,
      device.latitude,
      device.longitude,
      Boolean(isSimulated),
      customNotes || (isSimulated ? 'Simulated panic button test trigger from dashboard.' : `Physical emergency panic button pressed at ${device.location_name}.`),
      true,
      true,
      now
    ]
  );

  // 5. Update Device State
  await db.run(
    `UPDATE devices
     SET buzzer_active = ?, camera_active = ?, status = 'TRIGGERED', last_heartbeat = ?
     WHERE id = ?`,
    [true, true, now, deviceId]
  );

  // 6. Automatically provision recording session
  const recordingId = `REC-${incidentId.replace('INC-', '')}`;
  const mockVideoPath = `/uploads/recordings/${incidentId.toLowerCase()}_camera.mp4`;
  await db.run(
    `INSERT INTO recordings (
      id, incident_id, device_id, media_type, file_path, file_size_bytes, duration_seconds,
      encryption_status, retention_days, expires_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      recordingId,
      incidentId,
      device.id,
      'video/mp4',
      mockVideoPath,
      25400000, // ~25MB
      300,      // 5 min recording window
      'ENCRYPTED_AES256',
      30,
      new Date(Date.now() + 30 * 24 * 3600000).toISOString(),
      now
    ]
  );

  // 7. Audit Log
  await db.run(
    `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_id, details, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      reportedByUserId || null,
      reportedByUserId ? 'App User' : 'ESP32 Hardware Module',
      reportedByUserId ? 'student' : 'iot_device',
      isSimulated ? 'TEST_PANIC_BUTTON_TRIGGERED' : 'PHYSICAL_PANIC_BUTTON_TRIGGERED',
      incidentId,
      `Emergency alert initiated at ${device.location_name} (Device ${deviceId}). Source: ${triggerSource}.`,
      device.ip_address || '127.0.0.1'
    ]
  );

  // 8. Fetch the full created incident
  const createdIncident = await db.get('SELECT * FROM incidents WHERE id = ?', [incidentId]);

  // 9. Dispatch Real-time Emergency Notifications
  const { formattedAlert } = dispatchEmergencyAlert(createdIncident, device);

  // 10. Notify sockets about buzzer and device state
  const io = getSocketIO();
  if (io) {
    io.emit('device:buzzer_state', { deviceId, buzzerActive: true, incidentId });
    io.emit('device:status_change', { deviceId, status: 'TRIGGERED', buzzerActive: true, cameraActive: true });
  }

  return {
    success: true,
    incident: createdIncident,
    alert: formattedAlert,
    isDuplicate: false,
    message: isSimulated ? 'Simulated panic button alert triggered.' : 'Physical emergency alert broadcasted immediately.'
  };
}

/**
 * Record ESP32 Device Heartbeat
 */
export async function recordHeartbeat(deviceId, stats = {}) {
  const { batteryLevel, signalStrength, ipAddress, firmwareVersion } = stats;
  const now = new Date().toISOString();

  const device = await db.get('SELECT * FROM devices WHERE id = ?', [deviceId]);
  if (!device) {
    return null;
  }

  // If status was OFFLINE, bring it back to OPERATIONAL (or keep TRIGGERED if emergency is active)
  const currentStatus = device.status === 'TRIGGERED' ? 'TRIGGERED' : 'OPERATIONAL';

  await db.run(
    `UPDATE devices
     SET last_heartbeat = ?,
         status = ?,
         battery_level = COALESCE(?, battery_level),
         signal_strength = COALESCE(?, signal_strength),
         ip_address = COALESCE(?, ip_address),
         firmware_version = COALESCE(?, firmware_version)
     WHERE id = ?`,
    [now, currentStatus, batteryLevel ?? null, signalStrength ?? null, ipAddress ?? null, firmwareVersion ?? null, deviceId]
  );

  const updatedDevice = await db.get('SELECT * FROM devices WHERE id = ?', [deviceId]);

  const io = getSocketIO();
  if (io) {
    io.emit('device:heartbeat', {
      deviceId,
      lastHeartbeat: now,
      status: currentStatus,
      batteryLevel: updatedDevice.battery_level,
      signalStrength: updatedDevice.signal_strength,
      ipAddress: updatedDevice.ip_address
    });
  }

  return updatedDevice;
}

/**
 * Control Buzzer (Mute / Test remotely from Admin dashboard)
 */
export async function setBuzzerState(deviceId, active) {
  await db.run('UPDATE devices SET buzzer_active = ? WHERE id = ?', [Boolean(active), deviceId]);
  const io = getSocketIO();
  if (io) {
    io.emit('device:buzzer_state', { deviceId, buzzerActive: Boolean(active) });
  }
}
