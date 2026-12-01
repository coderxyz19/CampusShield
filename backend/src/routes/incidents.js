import { Router } from 'express';
import { db } from '../database/db.js';
import { authenticate, requireRole, optionalAuthenticate } from '../middleware/auth.js';
import { triggerPanic } from '../services/hardwareService.js';
import { dispatchStatusChange, dispatchEmergencyAlert, getSocketIO } from '../services/notificationService.js';

const router = Router();

/**
 * GET /api/incidents
 * List incidents with filtering & pagination
 */
router.get('/', optionalAuthenticate, async (req, res) => {
  const { status, type, zone, deviceId, limit = 100 } = req.query;
  let sql = `
    SELECT i.*,
           u.name as reporter_name, u.email as reporter_email,
           ack_u.name as acknowledged_by_name,
           res_u.name as resolved_by_name
    FROM incidents i
    LEFT JOIN users u ON i.reported_by_user_id = u.id
    LEFT JOIN users ack_u ON i.acknowledged_by = ack_u.id
    LEFT JOIN users res_u ON i.resolved_by = res_u.id
    WHERE 1=1
  `;
  const params = [];

  if (status) {
    sql += ' AND i.status = ?';
    params.push(status);
  }
  if (type) {
    sql += ' AND i.incident_type = ?';
    params.push(type);
  }
  if (zone) {
    sql += ' AND i.zone = ?';
    params.push(zone);
  }
  if (deviceId) {
    sql += ' AND i.device_id = ?';
    params.push(deviceId);
  }

  sql += ' ORDER BY i.activated_at DESC LIMIT ?';
  params.push(Number(limit));

  const incidents = await db.all(sql, params);
  res.json({ incidents });
});

/**
 * GET /api/incidents/active
 * Retrieve live active or responding emergencies
 */
router.get('/active', async (req, res) => {
  const activeIncidents = await db.all(`
    SELECT i.*,
           u.name as reporter_name,
           ack_u.name as acknowledged_by_name
    FROM incidents i
    LEFT JOIN users u ON i.reported_by_user_id = u.id
    LEFT JOIN users ack_u ON i.acknowledged_by = ack_u.id
    WHERE i.status IN ('ACTIVE', 'ACKNOWLEDGED', 'RESPONDING')
    ORDER BY i.activated_at DESC
  `);
  res.json({ incidents: activeIncidents });
});

/**
 * GET /api/incidents/stats
 * Incident statistics and performance metrics
 */
router.get('/stats', async (req, res) => {
  const totalIncidents = Number((await db.get('SELECT COUNT(*) as count FROM incidents'))?.count || 0);
  const activeEmergencies = Number((await db.get("SELECT COUNT(*) as count FROM incidents WHERE status IN ('ACTIVE', 'ACKNOWLEDGED', 'RESPONDING')"))?.count || 0);
  const totalDevices = Number((await db.get('SELECT COUNT(*) as count FROM devices'))?.count || 0);
  const operationalDevices = Number((await db.get("SELECT COUNT(*) as count FROM devices WHERE status = 'OPERATIONAL'"))?.count || 0);
  const offlineDevices = Number((await db.get("SELECT COUNT(*) as count FROM devices WHERE status = 'OFFLINE'"))?.count || 0);

  // Average response time in seconds
  const avgResponse = await db.get('SELECT AVG(response_time_seconds) as avgSec FROM incidents WHERE response_time_seconds IS NOT NULL AND response_time_seconds > 0');
  const avgResponseSec = avgResponse?.avgsec || avgResponse?.avgSec ? Math.round(avgResponse.avgsec || avgResponse.avgSec) : 68;

  // Breakdown by type
  const byType = await db.all('SELECT incident_type, COUNT(*) as count FROM incidents GROUP BY incident_type ORDER BY count DESC');

  // Breakdown by zone
  const byZone = await db.all('SELECT zone, COUNT(*) as count FROM incidents GROUP BY zone ORDER BY count DESC');

  // Breakdown by status
  const byStatus = await db.all('SELECT status, COUNT(*) as count FROM incidents GROUP BY status');

  res.json({
    metrics: {
      totalIncidents,
      activeEmergencies,
      totalDevices,
      operationalDevices,
      offlineDevices,
      avgResponseSec
    },
    byType,
    byZone,
    byStatus
  });
});

/**
 * GET /api/incidents/export/csv
 * CSV Report Export
 */
router.get('/export/csv', authenticate, requireRole(['admin', 'security']), async (req, res) => {
  const incidents = await db.all(`
    SELECT i.id, i.incident_type, i.status, i.severity, i.location_name,
           i.building, i.floor, i.zone, i.device_id, i.is_simulated,
           i.activated_at, i.acknowledged_at, i.responding_at, i.resolved_at,
           i.response_time_seconds, i.resolution_notes,
           ack.name as acknowledged_by_name,
           res.name as resolved_by_name
    FROM incidents i
    LEFT JOIN users ack ON i.acknowledged_by = ack.id
    LEFT JOIN users res ON i.resolved_by = res.id
    ORDER BY i.activated_at DESC
  `);

  const headers = [
    'Incident ID', 'Type', 'Status', 'Severity', 'Location', 'Building', 'Floor',
    'Zone', 'Device ID', 'Is Simulated', 'Activated At', 'Acknowledged At',
    'Acknowledged By', 'Responding At', 'Resolved At', 'Resolved By',
    'Response Time (Seconds)', 'Resolution Notes'
  ];

  const rows = incidents.map(inc => [
    inc.id,
    inc.incident_type,
    inc.status,
    inc.severity,
    `"${(inc.location_name || '').replace(/"/g, '""')}"`,
    `"${(inc.building || '').replace(/"/g, '""')}"`,
    `"${(inc.floor || '').replace(/"/g, '""')}"`,
    `"${(inc.zone || '').replace(/"/g, '""')}"`,
    inc.device_id || 'N/A',
    inc.is_simulated ? 'YES' : 'NO',
    inc.activated_at || '',
    inc.acknowledged_at || '',
    inc.acknowledged_by_name || '',
    inc.responding_at || '',
    inc.resolved_at || '',
    inc.resolved_by_name || '',
    inc.response_time_seconds || '',
    `"${(inc.resolution_notes || '').replace(/"/g, '""')}"`
  ]);

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="campus_shield_incidents_${Date.now()}.csv"`);
  res.send(csvContent);
});

/**
 * GET /api/incidents/:id
 * Retrieve specific incident details with timeline & responders
 */
router.get('/:id', async (req, res) => {
  const incident = await db.get(`
    SELECT i.*,
           u.name as reporter_name, u.phone as reporter_phone, u.role as reporter_role,
           ack_u.name as acknowledged_by_name,
           res_u.name as resolved_by_name,
           d.name as device_name, d.battery_level, d.signal_strength
    FROM incidents i
    LEFT JOIN users u ON i.reported_by_user_id = u.id
    LEFT JOIN users ack_u ON i.acknowledged_by = ack_u.id
    LEFT JOIN users res_u ON i.resolved_by = res_u.id
    LEFT JOIN devices d ON i.device_id = d.id
    WHERE i.id = ?
  `, [req.params.id]);

  if (!incident) {
    return res.status(404).json({ error: 'Incident not found' });
  }

  const acknowledgements = await db.all(
    'SELECT * FROM incident_acknowledgements WHERE incident_id = ? ORDER BY timestamp ASC',
    [incident.id]
  );

  const recordings = await db.all(
    'SELECT id, media_type, duration_seconds, file_size_bytes, encryption_status, created_at FROM recordings WHERE incident_id = ?',
    [incident.id]
  );

  res.json({
    incident,
    acknowledgements,
    recordings
  });
});

/**
 * POST /api/incidents/test
 * Test Panic Button Demo Mode (Requirement 14)
 */
router.post('/test', authenticate, async (req, res) => {
  try {
    const { deviceId = 'PB002', customNotes } = req.body;
    const result = await triggerPanic(deviceId, {
      isSimulated: true,
      triggerSource: 'DASHBOARD_SIMULATOR',
      reportedByUserId: req.user.id,
      customNotes: customNotes || `Simulated Panic Button Test triggered by ${req.user.name}`
    });

    res.status(201).json(result);
  } catch (err) {
    console.error('Test panic error:', err);
    res.status(500).json({ error: err.message || 'Failed to trigger simulated emergency' });
  }
});

/**
 * POST /api/incidents/report
 * Student / Faculty Mobile SOS & Incident Reporting (Requirement 3A, 9)
 */
router.post('/report', authenticate, async (req, res) => {
  try {
    const { incidentType, description, latitude, longitude, locationName, building, floor, zone } = req.body;

    if (!incidentType) {
      return res.status(400).json({ error: 'Incident type is required' });
    }

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const incidentId = `INC-${dateStr}-${randomSuffix}`;
    const now = new Date().toISOString();

    const locName = locationName || `Near ${req.user.zone || 'Campus Center'}`;
    const lat = latitude !== undefined ? Number(latitude) : 18.5204;
    const lng = longitude !== undefined ? Number(longitude) : 73.8567;

    await db.run(
      `INSERT INTO incidents (
        id, reported_by_user_id, incident_type, status, severity,
        location_name, building, floor, zone, latitude, longitude,
        is_simulated, description, buzzer_sounded, camera_recorded, activated_at
      ) VALUES (?, ?, ?, 'ACTIVE', 'CRITICAL', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        incidentId,
        req.user.id,
        incidentType,
        locName,
        building || 'Campus Grounds',
        floor || 'Outdoor',
        zone || req.user.zone || 'Central Campus',
        lat,
        lng,
        false,
        description || `Mobile SOS reported by ${req.user.name} (${req.user.role}). Immediate attention requested.`,
        false,
        true,
        now
      ]
    );

    // Audit log
    await db.run(
      `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_id, details)
       VALUES (?, ?, ?, 'MOBILE_INCIDENT_REPORTED', ?, ?)`,
      [req.user.id, req.user.name, req.user.role, incidentId, `Mobile SOS filed: ${incidentType} at ${locName}`]
    );

    const createdIncident = await db.get(`
      SELECT i.*, u.name as reporter_name
      FROM incidents i
      LEFT JOIN users u ON i.reported_by_user_id = u.id
      WHERE i.id = ?
    `, [incidentId]);

    // Dispatch notification
    const { formattedAlert } = dispatchEmergencyAlert(createdIncident);

    res.status(201).json({
      success: true,
      incident: createdIncident,
      alert: formattedAlert
    });
  } catch (err) {
    console.error('Report incident error:', err);
    res.status(500).json({ error: 'Failed to submit incident report' });
  }
});

/**
 * POST /api/incidents/:id/acknowledge
 * Acknowledge incident (Security or Student Responder)
 */
router.post('/:id/acknowledge', authenticate, async (req, res) => {
  const incidentId = req.params.id;
  const { note, status = 'ACKNOWLEDGED' } = req.body;

  const incident = await db.get('SELECT * FROM incidents WHERE id = ?', [incidentId]);
  if (!incident) {
    return res.status(404).json({ error: 'Incident not found' });
  }

  const now = new Date().toISOString();

  // If incident was still ACTIVE and user is security/admin, transition to ACKNOWLEDGED
  if (incident.status === 'ACTIVE' && ['security', 'admin'].includes(req.user.role)) {
    await db.run(
      `UPDATE incidents
       SET status = 'ACKNOWLEDGED', acknowledged_at = ?, acknowledged_by = ?
       WHERE id = ?`,
      [now, req.user.id, incidentId]
    );
  }

  // Record responder acknowledgment
  await db.run(
    `INSERT INTO incident_acknowledgements (incident_id, user_id, user_role, user_name, status, note, timestamp)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [incidentId, req.user.id, req.user.role, req.user.name, status, note || `${req.user.name} acknowledged alert.`, now]
  );

  const updatedIncident = await db.get('SELECT * FROM incidents WHERE id = ?', [incidentId]);
  dispatchStatusChange(updatedIncident, req.user);

  res.json({ message: 'Acknowledgement recorded', incident: updatedIncident });
});

/**
 * PATCH /api/incidents/:id/status
 * Update incident status (ACKNOWLEDGED, RESPONDING, RESOLVED, FALSE_ALARM)
 * Security/Admin can update any status; the reporting user can turn off (RESOLVED / FALSE_ALARM) their own SOS.
 */
router.patch('/:id/status', authenticate, async (req, res) => {
  const incidentId = req.params.id;
  const { status, notes } = req.body;

  const validStatuses = ['ACTIVE', 'ACKNOWLEDGED', 'RESPONDING', 'RESOLVED', 'FALSE_ALARM'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
  }

  const incident = await db.get('SELECT * FROM incidents WHERE id = ?', [incidentId]);
  if (!incident) {
    return res.status(404).json({ error: 'Incident not found' });
  }

  const isPrivileged = ['security', 'admin'].includes(req.user.role);
  const isReporterTurningOff =
    incident.reported_by_user_id === req.user.id && ['RESOLVED', 'FALSE_ALARM'].includes(status);

  if (!isPrivileged && !isReporterTurningOff) {
    return res.status(403).json({
      error: `Forbidden: Only security, admin, or the reporting user can turn off this emergency.`
    });
  }

  const now = new Date().toISOString();
  let sql = 'UPDATE incidents SET status = ?';
  const params = [status];

  // Calculate response time if transitioning to RESPONDING or RESOLVED
  if (status === 'RESPONDING') {
    sql += ', responding_at = ?';
    params.push(now);

    const activatedMs = new Date(incident.activated_at).getTime();
    const respondingMs = new Date(now).getTime();
    const responseSeconds = Math.max(1, Math.round((respondingMs - activatedMs) / 1000));
    sql += ', response_time_seconds = ?';
    params.push(responseSeconds);
  } else if (['RESOLVED', 'FALSE_ALARM'].includes(status)) {
    sql += ', resolved_at = ?, resolved_by = ?, resolution_notes = ?';
    params.push(now, req.user.id, notes || (status === 'RESOLVED' ? 'Emergency resolved by campus security.' : 'Verified as false alarm.'));

    if (!incident.response_time_seconds) {
      const activatedMs = new Date(incident.activated_at).getTime();
      const resolvedMs = new Date(now).getTime();
      const responseSeconds = Math.max(1, Math.round((resolvedMs - activatedMs) / 1000));
      sql += ', response_time_seconds = ?';
      params.push(responseSeconds);
    }

    // Turn off device buzzer & status
    if (incident.device_id) {
      await db.run("UPDATE devices SET buzzer_active = ?, camera_active = ?, status = 'OPERATIONAL' WHERE id = ?", [false, false, incident.device_id]);
      const io = getSocketIO();
      if (io) {
        io.emit('device:buzzer_state', { deviceId: incident.device_id, buzzerActive: false });
        io.emit('device:status_change', { deviceId: incident.device_id, status: 'OPERATIONAL', buzzerActive: false });
      }
    }
  }

  sql += ' WHERE id = ?';
  params.push(incidentId);

  await db.run(sql, params);

  // Add acknowledgement/action log
  await db.run(
    `INSERT INTO incident_acknowledgements (incident_id, user_id, user_role, user_name, status, note, timestamp)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [incidentId, req.user.id, req.user.role, req.user.name, status, notes || `Status updated to ${status}`, now]
  );

  // Audit log
  await db.run(
    `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_id, details)
     VALUES (?, ?, ?, 'INCIDENT_STATUS_UPDATED', ?, ?)`,
    [req.user.id, req.user.name, req.user.role, incidentId, `Status transitioned to ${status}. Notes: ${notes || 'None'}`]
  );

  const updatedIncident = await db.get('SELECT * FROM incidents WHERE id = ?', [incidentId]);
  dispatchStatusChange(updatedIncident, req.user);

  res.json({ message: `Incident updated to ${status}`, incident: updatedIncident });
});

export default router;
