import type { AppMode } from './appMode';
import { resolveCurrentMode } from './appMode';

export interface PwaProfile {
  manifestUrl: string;
  appleTouchIcon: string;
  themeColor: string;
  appleTitle: string;
  title: string;
}

export const PWA_PROFILES: Record<AppMode, PwaProfile> = {
  admin: {
    manifestUrl: '/manifest-admin.json',
    appleTouchIcon: '/icons/admin-apple-touch-icon-180.png',
    themeColor: '#4f46e5',
    appleTitle: 'CS Admin',
    title: 'CampusShield – Admin Portal'
  },
  security: {
    manifestUrl: '/manifest-security.json',
    appleTouchIcon: '/icons/security-apple-touch-icon-180.png',
    themeColor: '#dc2626',
    appleTitle: 'CS Security',
    title: 'CampusShield – Security SOC'
  },
  student: {
    manifestUrl: '/manifest-student.json',
    appleTouchIcon: '/icons/student-apple-touch-icon-180.png',
    themeColor: '#059669',
    appleTitle: 'Campus SOS',
    title: 'CampusShield – Student SOS'
  },
  all: {
    manifestUrl: '/manifest.json',
    appleTouchIcon: '/icons/apple-touch-icon-180.png',
    themeColor: '#0f172a',
    appleTitle: 'CampusShield',
    title: 'CampusShield – Emergency Response Suite'
  }
};

/**
 * Dynamically updates the <link rel="manifest">, <link rel="apple-touch-icon">,
 * theme color, and iOS Safari meta tags based on the active path/mode.
 */
export function updateDynamicManifest(explicitMode?: AppMode): PwaProfile {
  if (typeof document === 'undefined') {
    return PWA_PROFILES.all;
  }

  const mode = explicitMode || resolveCurrentMode();
  const profile = PWA_PROFILES[mode] || PWA_PROFILES.all;

  // 1. Dynamic Web App Manifest (<link rel="manifest">)
  let manifestLink = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
  if (!manifestLink) {
    manifestLink = document.createElement('link');
    manifestLink.rel = 'manifest';
    document.head.appendChild(manifestLink);
  }
  if (manifestLink.getAttribute('href') !== profile.manifestUrl) {
    manifestLink.setAttribute('href', profile.manifestUrl);
  }

  // 2. Dynamic Apple Touch Icon (<link rel="apple-touch-icon">)
  let appleTouchLink = document.querySelector('link[rel="apple-touch-icon"]') as HTMLLinkElement | null;
  if (!appleTouchLink) {
    appleTouchLink = document.createElement('link');
    appleTouchLink.rel = 'apple-touch-icon';
    document.head.appendChild(appleTouchLink);
  }
  appleTouchLink.setAttribute('href', profile.appleTouchIcon);

  // 3. Dynamic Theme Color (<meta name="theme-color">)
  let themeMeta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
  if (!themeMeta) {
    themeMeta = document.createElement('meta');
    themeMeta.name = 'theme-color';
    document.head.appendChild(themeMeta);
  }
  themeMeta.setAttribute('content', profile.themeColor);

  // 4. Dynamic Apple Mobile Web App Title (<meta name="apple-mobile-web-app-title">)
  let appleTitleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]') as HTMLMetaElement | null;
  if (!appleTitleMeta) {
    appleTitleMeta = document.createElement('meta');
    appleTitleMeta.name = 'apple-mobile-web-app-title';
    document.head.appendChild(appleTitleMeta);
  }
  appleTitleMeta.setAttribute('content', profile.appleTitle);

  // 5. Ensure iOS Standalone Meta Tags
  let appleCapable = document.querySelector('meta[name="apple-mobile-web-app-capable"]') as HTMLMetaElement | null;
  if (!appleCapable) {
    appleCapable = document.createElement('meta');
    appleCapable.name = 'apple-mobile-web-app-capable';
    appleCapable.content = 'yes';
    document.head.appendChild(appleCapable);
  }

  let mobileCapable = document.querySelector('meta[name="mobile-web-app-capable"]') as HTMLMetaElement | null;
  if (!mobileCapable) {
    mobileCapable = document.createElement('meta');
    mobileCapable.name = 'mobile-web-app-capable';
    mobileCapable.content = 'yes';
    document.head.appendChild(mobileCapable);
  }

  let statusBar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]') as HTMLMetaElement | null;
  if (!statusBar) {
    statusBar = document.createElement('meta');
    statusBar.name = 'apple-mobile-web-app-status-bar-style';
    statusBar.content = 'black-translucent';
    document.head.appendChild(statusBar);
  }

  // 6. Update document title
  document.title = profile.title;

  return profile;
}
