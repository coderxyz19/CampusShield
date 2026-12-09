import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import type { Incident, PanicButtonDevice, EmergencyAlertPayload } from '../types';
import { api, resolveBackendUrl, ensureBackendOrStandalone, subscribeStandaloneMode, isStandaloneMode } from '../services/api';
import {
  startEmergencySiren,
  stopEmergencySiren,
  playHardwareBuzzerBeep,
  toggleAudioMute,
  isMuted,
  subscribeAudioPlaybackState,
  triggerDesktopNotification
} from '../services/soundService';
import { useAuth } from './AuthContext';

interface EmergencyContextType {
  activeIncidents: Incident[];
  allDevices: PanicButtonDevice[];
  activeAlert: EmergencyAlertPayload | null;
  resolvedNotice: string | null;
  activeBuzzers: Record<string, boolean>;
  isSirenPlaying: boolean;
  isAudioMutedState: boolean;
  notificationHistory: EmergencyAlertPayload[];
  refreshData: () => Promise<void>;
  triggerTestPanic: (deviceId: string, notes?: string) => Promise<void>;
  acknowledgeIncident: (incidentId: string, note?: string) => Promise<void>;
  updateIncidentStatus: (incidentId: string, status: string, notes?: string) => Promise<void>;
  resolveEmergency: (incidentId: string, notes?: string) => Promise<void>;
  dismissAlertBanner: () => void;
  dismissResolvedNotice: () => void;
  toggleSirenAudio: () => void;
  toggleMute: () => void;
  playBuzzerSound: () => void;
  socketConnected: boolean;
  isStandalone: boolean;
}

const EmergencyContext = createContext<EmergencyContextType | undefined>(undefined);

function incidentToAlertPayload(inc: Incident): EmergencyAlertPayload {
  return {
    title: '🚨 CAMPUS EMERGENCY ALERT',
    heading:
      inc.incident_type === 'PANIC_BUTTON'
        ? 'Emergency Button Activated!'
        : `SOS Alert: ${inc.incident_type.replace(/_/g, ' ')}`,
    location: inc.location_name,
    building: inc.building,
    floor: inc.floor,
    zone: inc.zone,
    deviceId: inc.device_id || 'SOS-MOBILE',
    incidentId: inc.id,
    reportedByUserId: inc.reported_by_user_id ?? null,
    reporterName: inc.reporter_name ?? null,
    status: inc.status,
    severity: inc.severity,
    activatedAt: inc.activated_at,
    timestamp: new Date(inc.activated_at).toLocaleTimeString(),
    action: inc.description || 'Please stay alert and notify campus security.',
    latitude: inc.latitude,
    longitude: inc.longitude,
    isSimulated: Boolean(inc.is_simulated),
    buzzerSounded: Boolean(inc.buzzer_sounded),
    cameraRecorded: Boolean(inc.camera_recorded),
    formattedText: `🚨 CAMPUS EMERGENCY ALERT at ${inc.location_name} (${inc.device_id || 'SOS-MOBILE'})`
  };
}

export const EmergencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token } = useAuth();
  const [activeIncidents, setActiveIncidents] = useState<Incident[]>([]);
  const [allDevices, setAllDevices] = useState<PanicButtonDevice[]>([]);
  const [activeAlert, setActiveAlert] = useState<EmergencyAlertPayload | null>(null);
  const [resolvedNotice, setResolvedNotice] = useState<string | null>(null);
  const [activeBuzzers, setActiveBuzzers] = useState<Record<string, boolean>>({});
  const [isSirenPlaying, setIsSirenPlaying] = useState<boolean>(false);
  const [isAudioMutedState, setIsAudioMutedState] = useState<boolean>(isMuted());
  const [notificationHistory, setNotificationHistory] = useState<EmergencyAlertPayload[]>([]);
  const [socketConnected, setSocketConnected] = useState<boolean>(false);
  const [isStandalone, setIsStandalone] = useState<boolean>(isStandaloneMode());

  useEffect(() => {
    const unsub = subscribeStandaloneMode(setIsStandalone);
    ensureBackendOrStandalone().then(setIsStandalone);
    return unsub;
  }, []);

  const dismissedBannerIdsRef = useRef<Set<string>>(new Set());
  const notifiedIncidentIdsRef = useRef<Set<string>>(new Set());
  const resolvedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hadActiveEmergenciesRef = useRef<boolean>(false);

  const showResolvedNotice = useCallback((message: string) => {
    setResolvedNotice(message);
    if (resolvedTimerRef.current) clearTimeout(resolvedTimerRef.current);
    resolvedTimerRef.current = setTimeout(() => {
      setResolvedNotice(null);
    }, 6000);
  }, []);

  const registerAlertForAll = useCallback((alert: EmergencyAlertPayload, notifyUser: boolean) => {
    setNotificationHistory(prev => {
      const exists = prev.some(item => item.incidentId === alert.incidentId);
      if (exists) {
        return prev.map(item => (item.incidentId === alert.incidentId ? alert : item));
      }
      return [alert, ...prev.slice(0, 19)];
    });

    if (!dismissedBannerIdsRef.current.has(alert.incidentId)) {
      setActiveAlert(alert);
    }

    if (notifyUser && !notifiedIncidentIdsRef.current.has(alert.incidentId)) {
      notifiedIncidentIdsRef.current.add(alert.incidentId);
      if (!isMuted()) {
        startEmergencySiren();
      }
      triggerDesktopNotification(
        alert.title,
        `Emergency at ${alert.location} (${alert.deviceId}). Stay alert!`,
        alert.incidentId
      );
    }
  }, []);

  // Fetch initial & synced emergency state
  const refreshData = useCallback(async () => {
    try {
      const [incidentsRes, devicesRes] = await Promise.all([
        api.getActiveIncidents(),
        api.getDevices()
      ]);
      const ongoing = incidentsRes.incidents.filter(i =>
        ['ACTIVE', 'ACKNOWLEDGED', 'RESPONDING'].includes(i.status)
      );
      setActiveIncidents(incidentsRes.incidents);
      setAllDevices(devicesRes.devices);

      // Check if any device has buzzer active
      const buzzerMap: Record<string, boolean> = {};
      devicesRes.devices.forEach(d => {
        if (d.buzzer_active) buzzerMap[d.id] = true;
      });
      setActiveBuzzers(buzzerMap);

      if (ongoing.length > 0) {
        hadActiveEmergenciesRef.current = true;
        const primaryAlert = incidentToAlertPayload(ongoing[0]);
        const isFirstSeen = !notifiedIncidentIdsRef.current.has(primaryAlert.incidentId);
        registerAlertForAll(primaryAlert, isFirstSeen && ongoing[0].status === 'ACTIVE');
      } else {
        setActiveAlert(null);
        stopEmergencySiren();
        setIsSirenPlaying(false);
        if (hadActiveEmergenciesRef.current) {
          hadActiveEmergenciesRef.current = false;
          showResolvedNotice('Emergency attended to — SOS alert and siren have been turned off.');
        }
      }

      // Play siren while any incident is strictly ACTIVE
      const hasActive = ongoing.some(i => i.status === 'ACTIVE');
      if (hasActive && !isMuted()) {
        startEmergencySiren();
      } else if (!hasActive) {
        stopEmergencySiren();
        setIsSirenPlaying(false);
      }
    } catch (err) {
      console.warn('Failed to load emergency data:', err);
    }
  }, [registerAlertForAll, showResolvedNotice]);

  useEffect(() => {
    refreshData();
  }, [refreshData, token]);

  // Request browser notification permissions on mount
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Sync across tabs (Standalone mode + visibility/polling safety net)
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel('campus_shield_sync');
        channel.onmessage = event => {
          const msg = event.data;
          if (msg?.type === 'emergency:alert' && msg.payload) {
            registerAlertForAll(msg.payload, true);
            refreshData();
          } else if (msg?.type === 'emergency:status_change') {
            if (['RESOLVED', 'FALSE_ALARM'].includes(msg.payload?.status)) {
              stopEmergencySiren();
              setIsSirenPlaying(false);
              setActiveAlert(prev => (prev?.incidentId === msg.payload?.incidentId ? null : prev));
              showResolvedNotice('Emergency attended to — SOS alert turned off.');
            }
            refreshData();
          }
        };
      } catch {}
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'cs_standalone_store_v1') {
        refreshData();
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshData();
      }
    };

    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibility);

    // Light polling safety net when WebSocket is not connected (e.g. REST backend or standalone mode)
    const pollInterval = setInterval(() => {
      if (!socketConnected) {
        refreshData();
      }
    }, 3000);

    return () => {
      channel?.close();
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(pollInterval);
    };
  }, [socketConnected, refreshData, registerAlertForAll, showResolvedNotice]);

  // Socket.IO Setup (skipped when running in standalone browser mode without a backend)
  useEffect(() => {
    let socket: Socket | null = null;
    let isCancelled = false;

    ensureBackendOrStandalone().then(useLocal => {
      if (isCancelled || useLocal) {
        return;
      }

      const backendOrigin = resolveBackendUrl() || undefined;

      socket = backendOrigin
        ? io(backendOrigin, {
            auth: { token: token || undefined },
            transports: ['websocket', 'polling']
          })
        : io({
            auth: { token: token || undefined },
            transports: ['websocket', 'polling']
          });

      socket.on('connect', () => {
        setSocketConnected(true);
        if (user) {
          socket?.emit('join:role', user.role);
          if (user.zone) {
            socket?.emit('join:zone', user.zone);
          }
        }
        refreshData();
      });

      socket.on('disconnect', () => {
        setSocketConnected(false);
      });

      // Global emergency alert for everyone accessing the app
      const handleIncomingAlert = (alert: EmergencyAlertPayload) => {
        console.log('🚨 Incoming emergency alert:', alert);
        registerAlertForAll(alert, true);
        refreshData();
      };

      socket.on('emergency:alert', handleIncomingAlert);
      socket.on('emergency:new', handleIncomingAlert);

      // Status change (turn off alert & siren for everyone when attended/resolved)
      socket.on('emergency:status_change', (payload: any) => {
        console.log('Incident status change:', payload);
        if (['RESOLVED', 'FALSE_ALARM'].includes(payload.status)) {
          stopEmergencySiren();
          setIsSirenPlaying(false);
          dismissedBannerIdsRef.current.delete(payload.incidentId);
          setActiveAlert(prev => (prev?.incidentId === payload.incidentId ? null : prev));
          showResolvedNotice('Emergency attended to — SOS alert and siren have been turned off.');
        }
        refreshData();
      });

      // Hardware buzzer state
      socket.on('device:buzzer_state', ({ deviceId, buzzerActive }: { deviceId: string; buzzerActive: boolean }) => {
        setActiveBuzzers(prev => ({ ...prev, [deviceId]: buzzerActive }));
        if (buzzerActive) {
          playHardwareBuzzerBeep();
        }
      });

      // Telemetry heartbeat
      socket.on('device:heartbeat', (telemetry: any) => {
        setAllDevices(prev =>
          prev.map(d =>
            d.id === telemetry.deviceId
              ? {
                  ...d,
                  status: telemetry.status,
                  battery_level: telemetry.batteryLevel,
                  signal_strength: telemetry.signalStrength,
                  last_heartbeat: telemetry.lastHeartbeat
                }
              : d
          )
        );
      });

      // Offline alert
      socket.on('device:offline_alert', (payload: any) => {
        console.warn('Device offline:', payload);
        refreshData();
      });
    });

    return () => {
      isCancelled = true;
      if (socket) {
        socket.disconnect();
      }
    };
  }, [user, token, refreshData, registerAlertForAll, showResolvedNotice]);

  // Actions
  const triggerTestPanic = async (deviceId: string, notes?: string): Promise<void> => {
    try {
      const res = await api.triggerTestPanic(deviceId, notes);
      if (res?.alert) {
        registerAlertForAll(res.alert, true);
      }
      playHardwareBuzzerBeep(2400, 400);
      await refreshData();
    } catch (err: any) {
      alert(`Simulation failed: ${err.message}`);
    }
  };

  const acknowledgeIncident = async (incidentId: string, note?: string) => {
    try {
      await api.acknowledgeIncident(incidentId, note);
      await refreshData();
    } catch (err: any) {
      alert(`Acknowledgement error: ${err.message}`);
    }
  };

  const updateIncidentStatus = async (incidentId: string, status: string, notes?: string) => {
    try {
      await api.updateIncidentStatus(incidentId, status, notes);
      if (['RESOLVED', 'FALSE_ALARM'].includes(status)) {
        stopEmergencySiren();
        setIsSirenPlaying(false);
        dismissedBannerIdsRef.current.delete(incidentId);
        setActiveAlert(prev => (prev?.incidentId === incidentId ? null : prev));
        showResolvedNotice('Emergency attended to — SOS alert and siren have been turned off.');
      }
      await refreshData();
    } catch (err: any) {
      alert(`Status update error: ${err.message}`);
    }
  };

  const resolveEmergency = async (incidentId: string, notes?: string) => {
    await updateIncidentStatus(
      incidentId,
      'RESOLVED',
      notes || `Emergency attended to and turned off by ${user?.name || 'Responder'}.`
    );
  };

  const dismissAlertBanner = () => {
    if (activeAlert?.incidentId) {
      dismissedBannerIdsRef.current.add(activeAlert.incidentId);
    }
    setActiveAlert(null);
  };

  const dismissResolvedNotice = () => {
    setResolvedNotice(null);
  };

  useEffect(() => {
    return subscribeAudioPlaybackState(setIsSirenPlaying);
  }, []);

  const toggleSirenAudio = () => {
    if (isSirenPlaying) {
      stopEmergencySiren();
      setIsSirenPlaying(false);
    } else {
      startEmergencySiren();
    }
  };

  const toggleMute = () => {
    const muted = toggleAudioMute();
    setIsAudioMutedState(muted);
    if (muted) {
      setIsSirenPlaying(false);
    }
  };

  const playBuzzerSound = () => {
    playHardwareBuzzerBeep();
  };

  return (
    <EmergencyContext.Provider
      value={{
        activeIncidents,
        allDevices,
        activeAlert,
        resolvedNotice,
        activeBuzzers,
        isSirenPlaying,
        isAudioMutedState,
        notificationHistory,
        refreshData,
        triggerTestPanic,
        acknowledgeIncident,
        updateIncidentStatus,
        resolveEmergency,
        dismissAlertBanner,
        dismissResolvedNotice,
        toggleSirenAudio,
        toggleMute,
        playBuzzerSound,
        socketConnected,
        isStandalone
      }}
    >
      {children}
    </EmergencyContext.Provider>
  );
};

export const useEmergency = () => {
  const context = useContext(EmergencyContext);
  if (!context) {
    throw new Error('useEmergency must be used within an EmergencyProvider');
  }
  return context;
};
