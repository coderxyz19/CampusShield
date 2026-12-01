export type AppMode = 'admin' | 'security' | 'student' | 'all';

export interface ModeInfo {
  mode: AppMode;
  name: string;
  shortTitle: string;
  tagline: string;
  badge: string;
  landingRoute: string;
  allowedRoles: string[];
  themeGradient: string;
  primaryColor: string;
  defaultEmail: string;
  defaultName: string;
  defaultBadge: string;
  description: string;
}

export const MODES_CONFIG: Record<'admin' | 'security' | 'student', ModeInfo> = {
  admin: {
    mode: 'admin',
    name: 'CampusShield Administrator',
    shortTitle: 'Admin Portal',
    tagline: 'Station Registry, Spatial Mapping & Encrypted Vault',
    badge: 'CHIEF CSO',
    landingRoute: '/admin',
    allowedRoles: ['admin'],
    themeGradient: 'from-indigo-600 via-indigo-700 to-purple-800',
    primaryColor: 'indigo',
    defaultEmail: 'admin@campus.edu',
    defaultName: 'Dr. Robert Hayes',
    defaultBadge: 'ADM-001',
    description: 'Central campus management console for IoT hardware stations, map coordinate registration, AES-256 evidence vault, user roster, and audit trails.'
  },
  security: {
    mode: 'security',
    name: 'CampusShield Security Operations (SOC)',
    shortTitle: 'SOC Command Center',
    tagline: 'Tactical Emergency Dispatch & Rapid Response',
    badge: 'TACTICAL SOC',
    landingRoute: '/security',
    allowedRoles: ['security'],
    themeGradient: 'from-red-600 via-rose-700 to-red-800',
    primaryColor: 'red',
    defaultEmail: 'security@campus.edu',
    defaultName: 'Officer Marcus Vance',
    defaultBadge: 'SEC-101',
    description: 'High-urgency response center with live acoustic siren, incident response timer, responder dispatch queue, and tactical campus radar.'
  },
  student: {
    mode: 'student',
    name: 'CampusShield Student & Faculty SOS',
    shortTitle: 'Student SOS Hub',
    tagline: 'Instant Assistance, Safe Zones & Emergency SOPs',
    badge: 'STUDENT SAFETY',
    landingRoute: '/student',
    allowedRoles: ['student', 'faculty'],
    themeGradient: 'from-emerald-600 via-teal-700 to-slate-900',
    primaryColor: 'emerald',
    defaultEmail: 'student@campus.edu',
    defaultName: 'Priya Patel',
    defaultBadge: 'STU-2024-512',
    description: 'Mobile-first safety interface with 1-touch panic actuator, harassment/ragging/medical reporting, live proximity alerts, and speed-dial directory.'
  }
};

/**
 * Maps any user role to its single dedicated portal mode.
 */
export function getModeForRole(role?: string | null): 'admin' | 'security' | 'student' {
  if (role === 'admin') return 'admin';
  if (role === 'security') return 'security';
  return 'student';
}

/**
 * Detects the build-target or environment mode.
 * Priority:
 * 1. Vite Environment Variable VITE_APP_MODE (if set to admin | security | student)
 * 2. URL Path /admin, /security, /student (when in dynamic/all mode)
 * 3. URL Query Parameter ?mode=admin | security | student
 * 4. Fallback to 'all' (unified landing hub)
 */
export function getBuildTargetMode(): AppMode {
  const envMode = (import.meta.env.VITE_APP_MODE || '').toLowerCase().trim();
  if (envMode === 'admin' || envMode === 'security' || envMode === 'student') {
    return envMode as AppMode;
  }
  return 'all';
}

/**
 * Returns true if the app is bundled/configured for a single fixed mode.
 */
export function isFixedBuildTarget(): boolean {
  const env = getBuildTargetMode();
  return env !== 'all';
}

/**
 * Resolves current active runtime mode
 */
export function resolveCurrentMode(): AppMode {
  const buildMode = getBuildTargetMode();
  if (buildMode !== 'all') {
    return buildMode;
  }

  // Check URL parameters, hash, or pathname
  if (typeof window !== 'undefined') {
    // 1. Query parameter (?mode=admin | security | student)
    const urlParams = new URLSearchParams(window.location.search);
    const queryMode = (urlParams.get('mode') || '').toLowerCase();
    if (queryMode === 'admin' || queryMode === 'security' || queryMode === 'student') {
      return queryMode as AppMode;
    }

    // 2. URL Hash (#admin | #security | #student)
    const hashMode = window.location.hash.toLowerCase().replace('#', '').trim();
    if (hashMode === 'admin' || hashMode === 'security' || hashMode === 'student') {
      return hashMode as AppMode;
    }

    // 3. URL Pathname
    const path = window.location.pathname.toLowerCase();
    if (path.includes('/admin')) return 'admin';
    if (path.includes('/security')) return 'security';
    if (path.includes('/student')) return 'student';
  }

  return 'all';
}
