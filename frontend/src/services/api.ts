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
import { localFallbackApi } from './localFallback';

let standaloneMode: boolean | null = null;
let probePromise: Promise<boolean> | null = null;
const standaloneListeners = new Set<(val: boolean) => void>();

function setStandaloneState(val: boolean) {
  standaloneMode = val;
  standaloneListeners.forEach(fn => {
    try {
      fn(val);
    } catch {}
  });
}

export function subscribeStandaloneMode(listener: (val: boolean) => void): () => void {
  standaloneListeners.add(listener);
  if (standaloneMode !== null) {
    listener(standaloneMode);
  }
  return () => {
    standaloneListeners.delete(listener);
  };
}

function isLocalhostHost(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

export function isStandaloneMode(): boolean {
  return standaloneMode === true;
}

export function resetBackendDetection(): void {
  standaloneMode = null;
  probePromise = null;
}

export function getSavedBackendUrl(): string {
  if (typeof window === 'undefined') return '';
  return (localStorage.getItem('cs_backend_url') || '').trim();
}

export function setSavedBackendUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const clean = url.trim().replace(/\/+$/, '');
  if (clean) {
    localStorage.setItem('cs_backend_url', clean);
  } else {
    localStorage.removeItem('cs_backend_url');
  }
  resetBackendDetection();
}

export async function testBackendConnection(url: string): Promise<{ ok: boolean; normalizedUrl?: string; error?: string }> {
  const trimmed = url.trim().replace(/\/+$/, '');
  if (!trimmed) return { ok: false, error: 'Please enter a valid server URL (e.g. https://...)' };

  let clean = trimmed;
  try {
    const parsed = new URL(trimmed);
    clean = parsed.origin;
  } catch {
    return { ok: false, error: 'Invalid URL format. Include https:// (e.g. https://your-tunnel.trycloudflare.com).' };
  }

  if (typeof window !== 'undefined' && clean === window.location.origin) {
    return {
      ok: false,
      error:
        'You entered the Vercel frontend URL itself. Paste your backend server URL (e.g. https://....trycloudflare.com from cloudflared, or your Render/Railway backend URL).'
    };
  }

  try {
    const res = await fetch(`${clean}/api/health`, { headers: { Accept: 'application/json' } });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      const statusNorm = String(data?.status || '').toLowerCase();
      if (statusNorm === 'online' || statusNorm === 'ok') {
        return { ok: true, normalizedUrl: clean };
      }
      return { ok: false, error: `Unexpected JSON from ${clean}/api/health (expected status: "ONLINE" or "ok").` };
    }
    if (res.ok) {
      return {
        ok: false,
        error: `${clean}/api/health returned HTML (${contentType || 'non-JSON'}) instead of CampusShield backend JSON. Make sure you pasted the backend tunnel/server URL (port 5000), not a web/frontend page.`
      };
    }
    return { ok: false, error: `Server at ${clean} responded with HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Unable to reach backend server' };
  }
}

export function resolveBackendUrl(): string {
  if (typeof window === 'undefined') return '';

  // Allow 1-click connection via ?backend=https://... query param (great for mobile QR/links)
  try {
    const params = new URLSearchParams(window.location.search);
    const paramBackend = params.get('backend');
    if (paramBackend && /^https?:\/\//i.test(paramBackend.trim())) {
      const cleanParam = paramBackend.trim().replace(/\/+$/, '');
      localStorage.setItem('cs_backend_url', cleanParam);
      return cleanParam;
    }
  } catch {}

  const envBackend = import.meta.env.VITE_BACKEND_URL
    ? String(import.meta.env.VITE_BACKEND_URL).trim().replace(/\/+$/, '')
    : '';

  const savedUrl = localStorage.getItem('cs_backend_url');
  if (savedUrl) {
    const cleanSaved = savedUrl.trim().replace(/\/+$/, '');
    const isEphemeralTunnel = /\.(trycloudflare\.com|ngrok-free\.app|ngrok\.io|loca\.lt)$/i.test(
      (() => {
        try {
          return new URL(cleanSaved).hostname;
        } catch {
          return '';
        }
      })()
    );
    const isMixedContent = window.location.protocol === 'https:' && cleanSaved.startsWith('http://');
    if (envBackend && (isEphemeralTunnel || isMixedContent)) {
      localStorage.removeItem('cs_backend_url');
      return envBackend;
    }
    return cleanSaved;
  }

  if (envBackend) {
    return envBackend;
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

/**
 * Checks whether a live backend API is reachable.
 * On remote static hosts (e.g. Vercel) without a configured backend URL,
 * automatically enables standalone browser persistence when /api/health is unavailable.
 */
export async function ensureBackendOrStandalone(): Promise<boolean> {
  if (standaloneMode !== null) return standaloneMode;

  const hasExplicitBackend =
    typeof window !== 'undefined' &&
    Boolean(localStorage.getItem('cs_backend_url') || import.meta.env.VITE_BACKEND_URL);

  if (isLocalhostHost() || hasExplicitBackend) {
    setStandaloneState(false);
    return false;
  }

  if (!probePromise) {
    probePromise = (async () => {
      try {
        const res = await fetch(`${getApiBaseUrl()}/health`, {
          headers: { Accept: 'application/json' }
        });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = await res.json();
          const statusNorm = String(data?.status || '').toLowerCase();
          if (statusNorm === 'online' || statusNorm === 'ok') {
            setStandaloneState(false);
            return false;
          }
        }
      } catch {
        // No backend reachable on static host
      }
      setStandaloneState(true);
      return true;
    })();
  }

  return probePromise;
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
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const errorData = await res.json();
        errorMsg = errorData.error || errorMsg;
      } else {
        errorMsg = res.statusText || `HTTP ${res.status}`;
      }
    } catch {
      errorMsg = res.statusText || errorMsg;
    }
    throw new Error(errorMsg);
  }

  return res.json();
}

async function withFallback<T>(remoteCall: () => Promise<T>, localCall: () => Promise<T>): Promise<T> {
  const useLocal = await ensureBackendOrStandalone();
  if (useLocal) {
    return localCall();
  }
  return remoteCall();
}

export const api = {
  // Auth
  login: (credentials: {
    identifier?: string;
    collegeId?: string;
    email?: string;
    password: string;
    role?: string;
  }) =>
    withFallback(
      () =>
        request<{ token: string; user: User }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify(credentials)
        }),
      () => localFallbackApi.login(credentials)
    ),

  register: (userData: {
    name: string;
    collegeId?: string;
    email?: string;
    password: string;
    role?: User['role'];
    phone?: string;
    badgeNumber?: string;
    department?: string;
    zone?: string;
  }) =>
    withFallback(
      () =>
        request<{ token: string; user: User }>('/auth/register', {
          method: 'POST',
          body: JSON.stringify(userData)
        }),
      () => localFallbackApi.register(userData)
    ),

  getMe: () => withFallback(() => request<{ user: User }>('/auth/me'), () => localFallbackApi.getMe()),

  updateMyZone: (zone: string, fcmToken?: string) =>
    withFallback(
      () =>
        request<{ user: User }>('/auth/me/zone', {
          method: 'PATCH',
          body: JSON.stringify({ zone, fcmToken })
        }),
      () => localFallbackApi.updateMyZone(zone)
    ),

  // Devices
  getDevices: (params?: { status?: string; zone?: string }) => {
    const query = new URLSearchParams(params as any).toString();
    return withFallback(
      () => request<{ devices: PanicButtonDevice[] }>(`/devices${query ? `?${query}` : ''}`),
      () => localFallbackApi.getDevices(params)
    );
  },

  getDevice: (id: string) =>
    withFallback(
      () => request<{ device: PanicButtonDevice }>(`/devices/${id}`),
      () => localFallbackApi.getDevice(id)
    ),

  createDevice: (deviceData: Partial<PanicButtonDevice>) =>
    withFallback(
      () =>
        request<{ message: string; device: PanicButtonDevice; apiKey: string }>('/devices', {
          method: 'POST',
          body: JSON.stringify(deviceData)
        }),
      () => localFallbackApi.createDevice(deviceData)
    ),

  updateDevice: (id: string, updates: Partial<PanicButtonDevice>) =>
    withFallback(
      () =>
        request<{ message: string; device: PanicButtonDevice }>(`/devices/${id}`, {
          method: 'PUT',
          body: JSON.stringify(updates)
        }),
      () => localFallbackApi.updateDevice(id, updates)
    ),

  deleteDevice: (id: string) =>
    withFallback(
      () =>
        request<{ message: string }>(`/devices/${id}`, {
          method: 'DELETE'
        }),
      () => localFallbackApi.deleteDevice(id)
    ),

  triggerHardwarePanic: (id: string, options: { isSimulated?: boolean; source?: string; customNotes?: string }) =>
    withFallback(
      () =>
        request<{ success: boolean; incident: Incident; alert: any }>(`/devices/${id}/trigger`, {
          method: 'POST',
          body: JSON.stringify(options)
        }),
      () => localFallbackApi.triggerHardwarePanic(id, options)
    ),

  sendDeviceHeartbeat: (id: string, stats: any) =>
    withFallback(
      () =>
        request<{ status: string; buzzerActive: boolean; cameraActive: boolean }>(`/devices/${id}/heartbeat`, {
          method: 'POST',
          body: JSON.stringify(stats)
        }),
      () => localFallbackApi.sendDeviceHeartbeat(id)
    ),

  setDeviceBuzzer: (id: string, active: boolean) =>
    withFallback(
      () =>
        request<{ message: string; active: boolean }>(`/devices/${id}/buzzer`, {
          method: 'POST',
          body: JSON.stringify({ active })
        }),
      () => localFallbackApi.setDeviceBuzzer(id, active)
    ),

  // Incidents
  getIncidents: (filters?: { status?: string; type?: string; zone?: string; deviceId?: string; limit?: number }) => {
    const query = new URLSearchParams(filters as any).toString();
    return withFallback(
      () => request<{ incidents: Incident[] }>(`/incidents${query ? `?${query}` : ''}`),
      () => localFallbackApi.getIncidents(filters)
    );
  },

  getActiveIncidents: () =>
    withFallback(
      () => request<{ incidents: Incident[] }>('/incidents/active'),
      () => localFallbackApi.getActiveIncidents()
    ),

  getIncidentDetails: (id: string) =>
    withFallback(
      () =>
        request<{
          incident: Incident;
          acknowledgements: IncidentAcknowledgement[];
          recordings: Recording[];
        }>(`/incidents/${id}`),
      () => localFallbackApi.getIncidentDetails(id)
    ),

  triggerTestPanic: (deviceId: string, customNotes?: string) =>
    withFallback(
      () =>
        request<{ success: boolean; incident: Incident; alert: any }>('/incidents/test', {
          method: 'POST',
          body: JSON.stringify({ deviceId, customNotes })
        }),
      () => localFallbackApi.triggerTestPanic(deviceId, customNotes)
    ),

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
    withFallback(
      () =>
        request<{ success: boolean; incident: Incident; alert: any }>('/incidents/report', {
          method: 'POST',
          body: JSON.stringify(data)
        }),
      () => localFallbackApi.reportMobileIncident(data)
    ),

  acknowledgeIncident: (id: string, note?: string, status = 'ACKNOWLEDGED') =>
    withFallback(
      () =>
        request<{ message: string; incident: Incident }>(`/incidents/${id}/acknowledge`, {
          method: 'POST',
          body: JSON.stringify({ note, status })
        }),
      () => localFallbackApi.acknowledgeIncident(id, note, status)
    ),

  updateIncidentStatus: (id: string, status: string, notes?: string) =>
    withFallback(
      () =>
        request<{ message: string; incident: Incident }>(`/incidents/${id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status, notes })
        }),
      () => localFallbackApi.updateIncidentStatus(id, status, notes)
    ),

  getStats: () =>
    withFallback(
      () =>
        request<{
          metrics: SystemStats;
          byType: { incident_type: string; count: number }[];
          byZone: { zone: string; count: number }[];
          byStatus: { status: string; count: number }[];
        }>('/incidents/stats'),
      () => localFallbackApi.getStats()
    ),

  getExportCsvUrl: () => {
    const token = localStorage.getItem('cs_token');
    return `${getApiBaseUrl()}/incidents/export/csv${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },

  // Recordings
  getRecordings: () =>
    withFallback(
      () => request<{ recordings: Recording[] }>('/recordings'),
      () => localFallbackApi.getRecordings()
    ),

  getRecordingStreamUrl: (id: string) => {
    const token = localStorage.getItem('cs_token');
    return `${getApiBaseUrl()}/recordings/${id}/stream${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },

  getRecordingDownloadUrl: (id: string) => {
    const token = localStorage.getItem('cs_token');
    return `${getApiBaseUrl()}/recordings/${id}/download${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },

  getRecordingAuditLogs: () =>
    withFallback(
      () => request<{ logs: AuditLog[] }>('/recordings/audit-logs'),
      () => localFallbackApi.getRecordingAuditLogs()
    ),

  uploadRecording: (formData: FormData) => {
    const token = localStorage.getItem('cs_token');
    return fetch(`${getApiBaseUrl()}/recordings/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData
    }).then(res => res.json());
  },

  // Users
  getUsers: (params?: { role?: string; zone?: string }) => {
    const query = new URLSearchParams(params as any).toString();
    return withFallback(
      () => request<{ users: User[] }>(`/users${query ? `?${query}` : ''}`),
      () => localFallbackApi.getUsers(params)
    );
  },

  updateUserRole: (id: number, data: { role?: string; badgeNumber?: string; department?: string; zone?: string }) =>
    withFallback(
      () =>
        request<{ message: string; user: User }>(`/users/${id}/role`, {
          method: 'PATCH',
          body: JSON.stringify(data)
        }),
      () => localFallbackApi.updateUserRole(id, data)
    ),

  deleteUser: (id: number) =>
    withFallback(
      () =>
        request<{ message: string }>(`/users/${id}`, {
          method: 'DELETE'
        }),
      () => localFallbackApi.deleteUser(id)
    ),

  getAllAuditLogs: () =>
    withFallback(
      () => request<{ logs: AuditLog[] }>('/users/audit-logs'),
      () => localFallbackApi.getAllAuditLogs()
    ),

  // Campus
  getContacts: () =>
    withFallback(
      () => request<{ contacts: CampusContact[] }>('/campus/contacts'),
      () => localFallbackApi.getContacts()
    ),

  getGuidelines: () =>
    withFallback(
      () => request<{ guidelines: CampusGuideline[] }>('/campus/guidelines'),
      () => localFallbackApi.getGuidelines()
    )
};
