import { useState, useEffect, useCallback } from 'react';
import type { AppMode } from './appMode';
import { getBuildTargetMode, resolveCurrentMode, MODES_CONFIG } from './appMode';
import { updateDynamicManifest } from './pwaManifest';

export interface RouteState {
  path: string;
  mode: AppMode;
  isFixedTarget: boolean;
}

/**
 * Normalizes route path
 */
export function normalizePath(path: string): string {
  if (!path) return '/';
  const clean = path.split('?')[0].split('#')[0];
  return clean || '/';
}

/**
 * Navigate to a specific route or app mode
 */
export function navigateTo(targetPath: string, targetMode?: AppMode) {
  if (typeof window === 'undefined') return;

  const buildTarget = getBuildTargetMode();

  let finalPath = targetPath;
  if (targetMode && buildTarget === 'all') {
    if (targetMode === 'admin') finalPath = '/admin';
    else if (targetMode === 'security') finalPath = '/security';
    else if (targetMode === 'student') finalPath = '/student';
    else finalPath = '/';
  }

  window.history.pushState({}, '', finalPath);
  window.dispatchEvent(new Event('popstate'));
}

/**
 * Lightweight React Hook for Route & App Mode Management
 */
export function useAppRouter() {
  const buildTarget = getBuildTargetMode();

  const [routeState, setRouteState] = useState<RouteState>(() => ({
    path: typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/',
    mode: resolveCurrentMode(),
    isFixedTarget: buildTarget !== 'all'
  }));

  const handleLocationChange = useCallback(() => {
    const path = normalizePath(window.location.pathname);
    const mode = resolveCurrentMode();
    updateDynamicManifest(mode);
    setRouteState({
      path,
      mode,
      isFixedTarget: buildTarget !== 'all'
    });
  }, [buildTarget]);

  useEffect(() => {
    window.addEventListener('popstate', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, [handleLocationChange]);

  const navigate = useCallback((path: string, mode?: AppMode) => {
    navigateTo(path, mode);
  }, []);

  const switchMode = useCallback((mode: AppMode) => {
    if (buildTarget !== 'all') {
      console.warn(`[CampusShield] App is locked to build target mode '${buildTarget}'.`);
      return;
    }
    if (mode === 'admin') navigateTo('/admin');
    else if (mode === 'security') navigateTo('/security');
    else if (mode === 'student') navigateTo('/student');
    else navigateTo('/');
  }, [buildTarget]);

  return {
    ...routeState,
    navigate,
    switchMode,
    modesConfig: MODES_CONFIG
  };
}
