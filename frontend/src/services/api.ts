import type {
  User,
  PanicButtonDevice,
  Incident,
  IncidentAcknowledgement,
  Recording,
  AuditLog,
  CampusContact,
  CampusGuideline,
  SystemStats
} from '../types';

export function resolveBackendUrl(): string {
  if (typeof window === 'undefined') return '';

  const savedUrl = localStorage.getItem('cs_backend_url');
  if (savedUrl) return savedUrl.trim();

  if (import.meta.env.VITE_BACKEND_URL) {
    return import.meta.env.VITE_BACKEND_URL;
  }

  // Desktop Electron App (file://)
  if (window.location.protocol === 'file:' || (window as any).campusShieldDesktop?.isElectron) {
    return 'http://localhost:5000';
  }

  // Capacitor Native Android / iOS APK
  if ((window as any).Capacitor?.isNativePlatform?.()) {
    const defaultHost = window.location.hostname || '10.209.142.129';
    return `http://${defaultHost}:5000`;
  }

  // All Web Browsers & PWAs: Use relative path so Vite proxy forwards to localhost:5000 cleanly
  return '';
}

export function getApiBaseUrl(): string {
  const backend = resolveBackendUrl();
  return backend ? `${backend}/api` : '/api';
}

function getAuthHeader(): Record<string, string> {
  const token = localStorage.getItem('cs_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = {
    'Content-Type': 'application/json',
    ...getAuthHeader(),
    ...options.headers
  };

  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers
  });

  if (!res.ok) {
    let errorMsg = 'An error occurred';
    try {
      const errorData = await res.json();
      errorMsg = errorData.error || errorMsg;
    } catch (e) {
      errorMsg = res.statusText || errorMsg;
    }
    throw new Error(errorMsg);
  }

  return res.json();
}

export const api = {
  // Auth
  login: (credentials: any) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    }),

  register: (userData: any) =>
    request<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    }),

  getMe: () => request<{ user: User }>('/auth/me'),

  updateMyZone: (zone: string, fcmToken?: string) =>
    request<{ user: User }>('/auth/me/zone', {
      method: 'PATCH',
      body: JSON.stringify({ zone, fcmToken })
    }),

  // Devices
  getDevices: (params?: { status?: string; zone?: string }) => {
    const query = new URLSearchParams(params as any).toString();
    return request<{ devices: PanicButtonDevice[] }>(`/devices${query ? `?${query}` : ''}`);
  },

  getDevice: (id: string) => request<{ device: PanicButtonDevice }>(`/devices/${id}`),

  createDevice: (deviceData: Partial<PanicButtonDevice>) =>
    request<{ message: string; device: PanicButtonDevice; apiKey: string }>('/devices', {
      method: 'POST',
      body: JSON.stringify(deviceData)
    }),

  updateDevice: (id: string, updates: Partial<PanicButtonDevice>) =>
    request<{ message: string; device: PanicButtonDevice }>(`/devices/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    }),

  deleteDevice: (id: string) =>
    request<{ message: string }>(`/devices/${id}`, {
      method: 'DELETE'
    }),

  triggerHardwarePanic: (id: string, options: { isSimulated?: boolean; source?: string; customNotes?: string }) =>
    request<{ success: boolean; incident: Incident; alert: any }>(`/devices/${id}/trigger`, {
      method: 'POST',
      body: JSON.stringify(options)
    }),

  sendDeviceHeartbeat: (id: string, stats: any) =>
    request<{ status: string; buzzerActive: boolean; cameraActive: boolean }>(`/devices/${id}/heartbeat`, {
      method: 'POST',
      body: JSON.stringify(stats)
    }),

  setDeviceBuzzer: (id: string, active: boolean) =>
    request<{ message: string; active: boolean }>(`/devices/${id}/buzzer`, {
      method: 'POST',
      body: JSON.stringify({ active })
    }),

  // Incidents
  getIncidents: (filters?: { status?: string; type?: string; zone?: string; deviceId?: string; limit?: number }) => {
    const query = new URLSearchParams(filters as any).toString();
    return request<{ incidents: Incident[] }>(`/incidents${query ? `?${query}` : ''}`);
  },

  getActiveIncidents: () => request<{ incidents: Incident[] }>('/incidents/active'),

  getIncidentDetails: (id: string) =>
    request<{
      incident: Incident;
      acknowledgements: IncidentAcknowledgement[];
      recordings: Recording[];
    }>(`/incidents/${id}`),

  triggerTestPanic: (deviceId: string, customNotes?: string) =>
    request<{ success: boolean; incident: Incident; alert: any }>('/incidents/test', {
      method: 'POST',
      body: JSON.stringify({ deviceId, customNotes })
    }),

  reportMobileIncident: (data: {
    incidentType: string;
    description: string;
    locationName?: string;
    building?: string;
    floor?: string;
    zone?: string;
    latitude?: number;
    longitude?: number;
  }) =>
    request<{ success: boolean; incident: Incident; alert: any }>('/incidents/report', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  acknowledgeIncident: (id: string, note?: string, status = 'ACKNOWLEDGED') =>
    request<{ message: string; incident: Incident }>(`/incidents/${id}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify({ note, status })
    }),

  updateIncidentStatus: (id: string, status: string, notes?: string) =>
    request<{ message: string; incident: Incident }>(`/incidents/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes })
    }),

  getStats: () =>
    request<{
      metrics: SystemStats;
      byType: { incident_type: string; count: number }[];
      byZone: { zone: string; count: number }[];
      byStatus: { status: string; count: number }[];
    }>('/incidents/stats'),

  getExportCsvUrl: () => {
    const token = localStorage.getItem('cs_token');
    return `${BASE_URL}/incidents/export/csv${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },

  // Recordings
  getRecordings: () => request<{ recordings: Recording[] }>('/recordings'),

  getRecordingStreamUrl: (id: string) => {
    const token = localStorage.getItem('cs_token');
    return `${BASE_URL}/recordings/${id}/stream${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },

  getRecordingDownloadUrl: (id: string) => {
    const token = localStorage.getItem('cs_token');
    return `${BASE_URL}/recordings/${id}/download${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },

  getRecordingAuditLogs: () => request<{ logs: AuditLog[] }>('/recordings/audit-logs'),

  uploadRecording: (formData: FormData) => {
    const token = localStorage.getItem('cs_token');
    return fetch(`${BASE_URL}/recordings/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData
    }).then(res => res.json());
  },

  // Users
  getUsers: (params?: { role?: string; zone?: string }) => {
    const query = new URLSearchParams(params as any).toString();
    return request<{ users: User[] }>(`/users${query ? `?${query}` : ''}`);
  },

  updateUserRole: (id: number, data: { role?: string; badgeNumber?: string; department?: string; zone?: string }) =>
    request<{ message: string; user: User }>(`/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    }),

  deleteUser: (id: number) =>
    request<{ message: string }>(`/users/${id}`, {
      method: 'DELETE'
    }),

  getAllAuditLogs: () => request<{ logs: AuditLog[] }>('/users/audit-logs'),

  // Campus
  getContacts: () => request<{ contacts: CampusContact[] }>('/campus/contacts'),

  getGuidelines: () => request<{ guidelines: CampusGuideline[] }>('/campus/guidelines')
};
