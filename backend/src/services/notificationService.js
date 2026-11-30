import { db } from '../database/db.js';

let ioInstance = null;

export function setSocketIO(io) {
  ioInstance = io;
}

export function getSocketIO() {
  return ioInstance;
}

/**
 * Calculates approximate distance in meters between two coordinates (Haversine formula)
 */
export function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

/**
 * Broadcast Emergency Notification
 */
export function dispatchEmergencyAlert(incident, device = null) {
  const io = getSocketIO();
  const timestamp = new Date(incident.activated_at || Date.now()).toLocaleTimeString();

  const formattedAlert = {
    title: '🚨 CAMPUS EMERGENCY ALERT',
    heading: 'Emergency Button Activated!',
    location: incident.location_name,
    building: incident.building,
    floor: incident.floor,
    zone: incident.zone,
    deviceId: incident.device_id || 'SOS-MOBILE',
    incidentId: incident.id,
    status: incident.status,
    severity: incident.severity,
    activatedAt: incident.activated_at,
    timestamp: timestamp,
    action: 'Please stay alert and notify campus security.',
    latitude: incident.latitude,
    longitude: incident.longitude,
    isSimulated: Boolean(incident.is_simulated),
    buzzerSounded: Boolean(incident.buzzer_sounded),
    cameraRecorded: Boolean(incident.camera_recorded),
    formattedText: `🚨 CAMPUS EMERGENCY ALERT\n\nEmergency Button Activated!\n\nLocation: ${incident.location_name}\nDevice ID: ${incident.device_id || 'MOBILE-SOS'}\nStatus: ${incident.status}\n\nAction: Please stay alert and notify campus security.`
  };

  if (io) {
    // 1. High priority alert to all security personnel
    io.to('role:security').emit('emergency:alert', {
      ...formattedAlert,
      priority: 'CRITICAL',
      sound: 'siren_loop',
      vibrate: [500, 200, 500, 200, 500]
    });

    // 2. Alert to administrators
    io.to('role:admin').emit('emergency:alert', {
      ...formattedAlert,
      priority: 'CRITICAL',
      sound: 'alert_beep'
    });

    // 3. Alert to the specific zone
    if (incident.zone) {
      io.to(`zone:${incident.zone}`).emit('emergency:alert', {
        ...formattedAlert,
        target: 'ZONE_RESIDENTS'
      });
    }

    // 4. Global broadcast so all active apps (including students & faculty everywhere) get the prompt update
    io.emit('emergency:new', formattedAlert);
  }

  // Generate Web Push / FCM standard payload
  const fcmPayload = {
    notification: {
      title: '🚨 CAMPUS EMERGENCY ALERT',
      body: `Emergency at ${incident.location_name} (${incident.device_id || 'MOBILE'}). Stay alert!`,
      icon: '/icons/emergency-icon-192.png',
      badge: '/icons/badge-72.png',
      sound: 'emergency_siren.wav',
      click_action: `/incident/${incident.id}`
    },
    data: {
      incidentId: incident.id,
      deviceId: incident.device_id || '',
      location: incident.location_name,
      status: incident.status,
      severity: incident.severity,
      activatedAt: incident.activated_at
    },
    priority: 'high',
    android: {
      priority: 'high',
      notification: {
        channelId: 'campus_emergency_critical',
        sound: 'emergency_siren',
        priority: 'max',
        vibrateTimingsMillis: [0, 500, 250, 500, 250, 500]
      }
    }
  };

  console.log(`[NotificationService] Emergency notification dispatched for ${incident.id} at ${incident.location_name}`);
  return { formattedAlert, fcmPayload };
}

/**
 * Dispatch Status Change Notification
 */
export function dispatchStatusChange(incident, updatedBy) {
  const io = getSocketIO();
  const updatePayload = {
    incidentId: incident.id,
    status: incident.status,
    location: incident.location_name,
    deviceId: incident.device_id,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy ? { id: updatedBy.id, name: updatedBy.name, role: updatedBy.role } : null,
    resolutionNotes: incident.resolution_notes || null,
    responseTimeSeconds: incident.response_time_seconds || null
  };

  if (io) {
    io.emit('emergency:status_change', updatePayload);
  }

  console.log(`[NotificationService] Incident ${incident.id} status changed to ${incident.status}`);
}
