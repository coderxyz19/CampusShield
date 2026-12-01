export type UserRole = 'student' | 'faculty' | 'security' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  college_id?: string;
  role: UserRole;
  phone?: string;
  badge_number?: string;
  department?: string;
  zone: string;
  created_at?: string;
}

export type DeviceStatus = 'OPERATIONAL' | 'MAINTENANCE' | 'OFFLINE' | 'TRIGGERED';

export interface PanicButtonDevice {
  id: string; // PB001, PB002
  name: string;
  location_name: string;
  building: string;
  floor: string;
  zone: string;
  latitude: number;
  longitude: number;
  status: DeviceStatus;
  battery_level: number;
  signal_strength: number;
  ip_address: string;
  mac_address?: string;
  firmware_version: string;
  api_key?: string;
  buzzer_active?: number | boolean;
  camera_active?: number | boolean;
  last_heartbeat?: string;
  created_at?: string;
}

export type IncidentStatus = 'ACTIVE' | 'ACKNOWLEDGED' | 'RESPONDING' | 'RESOLVED' | 'FALSE_ALARM';
export type IncidentSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface Incident {
  id: string;
  device_id?: string | null;
  reported_by_user_id?: number | null;
  reporter_name?: string | null;
  reporter_phone?: string | null;
  reporter_role?: string | null;
  incident_type: string;
  status: IncidentStatus;
  severity: IncidentSeverity;
  location_name: string;
  building: string;
  floor: string;
  zone: string;
  latitude: number;
  longitude: number;
  is_simulated: number | boolean;
  description: string;
  buzzer_sounded: number | boolean;
  camera_recorded: number | boolean;
  activated_at: string;
  acknowledged_at?: string | null;
  acknowledged_by?: number | null;
  acknowledged_by_name?: string | null;
  responding_at?: string | null;
  resolved_at?: string | null;
  resolved_by?: number | null;
  resolved_by_name?: string | null;
  resolution_notes?: string | null;
  response_time_seconds?: number | null;
}

export interface IncidentAcknowledgement {
  id: number;
  incident_id: string;
  user_id: number;
  user_role: string;
  user_name: string;
  status: string;
  note: string;
  timestamp: string;
}

export interface Recording {
  id: string;
  incident_id: string;
  device_id?: string;
  device_name?: string;
  location_name?: string;
  incident_type?: string;
  incident_time?: string;
  incident_status?: string;
  media_type: string;
  file_path: string;
  file_size_bytes: number;
  duration_seconds: number;
  encryption_status: string;
  retention_days: number;
  expires_at?: string;
  created_at: string;
}

export interface AuditLog {
  id: number;
  user_id?: number;
  user_name: string;
  user_role: string;
  action: string;
  target_id: string;
  details: string;
  ip_address?: string;
  created_at: string;
}

export interface CampusContact {
  id: number;
  name: string;
  category: 'SECURITY' | 'MEDICAL' | 'DISCIPLINARY' | 'COUNSELING' | 'HELPLINE';
  phone: string;
  alternate_phone?: string;
  email?: string;
  location: string;
  available_hours: string;
}

export interface CampusGuideline {
  id: string;
  title: string;
  category: string;
  instructions: string[];
  dos: string[];
  donts: string[];
}

export interface EmergencyAlertPayload {
  title: string;
  heading: string;
  location: string;
  building: string;
  floor: string;
  zone: string;
  deviceId: string;
  incidentId: string;
  reportedByUserId?: number | null;
  reporterName?: string | null;
  status: IncidentStatus;
  severity: IncidentSeverity;
  activatedAt: string;
  timestamp: string;
  action: string;
  latitude: number;
  longitude: number;
  isSimulated: boolean;
  buzzerSounded: boolean;
  cameraRecorded: boolean;
  formattedText: string;
}

export interface SystemStats {
  totalIncidents: number;
  activeEmergencies: number;
  totalDevices: number;
  operationalDevices: number;
  offlineDevices: number;
  avgResponseSec: number;
}
