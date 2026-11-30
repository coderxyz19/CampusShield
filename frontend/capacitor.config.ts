import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Dynamic Capacitor Configuration
 * Resolves to the designated mode based on CAP_MODE or VITE_APP_MODE environment variable.
 * Supported modes: 'admin' (com.app.admin), 'security' (com.app.security), 'student' (com.app.student)
 */

const mode = (process.env.CAP_MODE || process.env.VITE_APP_MODE || 'student').toLowerCase().trim();

interface ModeProfile {
  appId: string;
  appName: string;
  webDir: string;
}

const profiles: Record<string, ModeProfile> = {
  admin: {
    appId: 'com.app.admin',
    appName: 'CampusShield Admin',
    webDir: 'dist/admin'
  },
  security: {
    appId: 'com.app.security',
    appName: 'CampusShield Security',
    webDir: 'dist/security'
  },
  student: {
    appId: 'com.app.student',
    appName: 'CampusShield Student',
    webDir: 'dist/student'
  }
};

const activeProfile = profiles[mode] || profiles.student;

console.log(`[Capacitor Config] Resolved Target: ${activeProfile.appName} (${activeProfile.appId}) -> ${activeProfile.webDir}`);

const config: CapacitorConfig = {
  appId: activeProfile.appId,
  appName: activeProfile.appName,
  webDir: activeProfile.webDir,
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    cleartext: true
  },
  android: {
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: true
  }
};

export default config;
