import { db } from '../database/db.js';
import {
  broadcastPushNotification,
  startIncidentPushRingLoop,
  stopIncidentPushRingLoop
} from './pushService.js';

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
    reportedByUserId: incident.reported_by_user_id || null,
    reporterName: incident.reporter_name || null,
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
    // Global high-priority broadcast to EVERY user connected or accessing the app (students, faculty, security, admin, visitors)
    io.emit('emergency:alert', {
      ...formattedAlert,
      priority: 'CRITICAL',
      sound: 'siren_loop',
      vibrate: [500, 200, 500, 200, 500]
    });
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

  const buildEmergencyPushPayload = (pulse = 0) => ({
    type: 'EMERGENCY_ALERT',
    title: pulse > 0 ? '🚨 URGENT: CAMPUS SOS UNATTENDED!' : '🚨 CAMPUS EMERGENCY ALERT',
    body: `Emergency at ${incident.location_name} (${incident.device_id || 'MOBILE SOS'}). Open CampusShield immediately!`,
    tag: `campus-sos-${incident.id}`,
    incidentId: incident.id,
    deviceId: incident.device_id || 'SOS-MOBILE',
    location: incident.location_name,
    status: incident.status,
    severity: incident.severity || 'CRITICAL',
    icon: '/icons/security-icon-192.png',
    badge: '/icons/icon-192.png',
    requireInteraction: true,
    renotify: true,
    silent: false,
    vibrate: [1000, 200, 1000, 200, 1000, 200, 1000],
    url: `/?sos=${encodeURIComponent(incident.id)}`
  });

  // Broadcast immediate Web Push (VAPID) and repeat every 5s while incident remains ACTIVE
  broadcastPushNotification(buildEmergencyPushPayload(0));
  if (incident.status === 'ACTIVE') {
    startIncidentPushRingLoop(incident.id, buildEmergencyPushPayload);
  }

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

  if (incident.status !== 'ACTIVE') {
    stopIncidentPushRingLoop(incident.id);
  }

  if (['ACKNOWLEDGED', 'RESPONDING'].includes(incident.status)) {
    broadcastPushNotification({
      type: 'EMERGENCY_ATTENDED',
      title: `👁️ Campus SOS ${incident.status === 'RESPONDING' ? 'Dispatching' : 'Acknowledged'}`,
      body: `${incident.location_name} emergency (${incident.id}) is being looked into by ${updatedBy?.name || 'Campus Security'}.`,
      tag: `campus-sos-${incident.id}`,
      incidentId: incident.id,
      status: incident.status,
      location: incident.location_name,
      icon: '/icons/security-icon-192.png',
      badge: '/icons/icon-192.png',
      silent: true,
      url: '/'
    });
  } else if (['RESOLVED', 'FALSE_ALARM'].includes(incident.status)) {
    broadcastPushNotification({
      type: 'EMERGENCY_RESOLVED',
      title: '✅ Campus SOS Attended',
      body: `${incident.location_name} emergency (${incident.id}) was resolved by ${updatedBy?.name || 'Campus Responder'}.`,
      tag: `campus-sos-${incident.id}`,
      incidentId: incident.id,
      status: incident.status,
      location: incident.location_name,
      icon: '/icons/student-icon-192.png',
      badge: '/icons/icon-192.png',
      silent: true,
      url: '/'
    });
  }

  console.log(`[NotificationService] Incident ${incident.id} status changed to ${incident.status}`);
}
