import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import type { Incident, PanicButtonDevice, EmergencyAlertPayload } from '../types';
import { api, resolveBackendUrl, ensureBackendOrStandalone } from '../services/api';
import {
  startEmergencySiren,
  stopEmergencySiren,
  playHardwareBuzzerBeep,
  toggleAudioMute,
  isMuted,
  triggerDesktopNotification
} from '../services/soundService';
import { useAuth } from './AuthContext';

interface EmergencyContextType {
  activeIncidents: Incident[];
  allDevices: PanicButtonDevice[];
  activeAlert: EmergencyAlertPayload | null;
  activeBuzzers: Record<string, boolean>;
  isSirenPlaying: boolean;
  isAudioMutedState: boolean;
  notificationHistory: EmergencyAlertPayload[];
  refreshData: () => Promise<void>;
  triggerTestPanic: (deviceId: string, notes?: string) => Promise<void>;
  acknowledgeIncident: (incidentId: string, note?: string) => Promise<void>;
  updateIncidentStatus: (incidentId: string, status: string, notes?: string) => Promise<void>;
  dismissAlertBanner: () => void;
  toggleSirenAudio: () => void;
  toggleMute: () => void;
  playBuzzerSound: () => void;
  socketConnected: boolean;
}

const EmergencyContext = createContext<EmergencyContextType | undefined>(undefined);

export const EmergencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token } = useAuth();
  const [activeIncidents, setActiveIncidents] = useState<Incident[]>([]);
  const [allDevices, setAllDevices] = useState<PanicButtonDevice[]>([]);
  const [activeAlert, setActiveAlert] = useState<EmergencyAlertPayload | null>(null);
  const [activeBuzzers, setActiveBuzzers] = useState<Record<string, boolean>>({});
  const [isSirenPlaying, setIsSirenPlaying] = useState<boolean>(false);
  const [isAudioMutedState, setIsAudioMutedState] = useState<boolean>(isMuted());
  const [notificationHistory, setNotificationHistory] = useState<EmergencyAlertPayload[]>([]);
  const [socketConnected, setSocketConnected] = useState<boolean>(false);

  // Fetch initial data
  const refreshData = useCallback(async () => {
    try {
      const [incidentsRes, devicesRes] = await Promise.all([
        api.getActiveIncidents(),
        api.getDevices()
      ]);
      setActiveIncidents(incidentsRes.incidents);
      setAllDevices(devicesRes.devices);

      // Check if any device has buzzer active
      const buzzerMap: Record<string, boolean> = {};
      devicesRes.devices.forEach(d => {
        if (d.buzzer_active) buzzerMap[d.id] = true;
      });
      setActiveBuzzers(buzzerMap);

      // Check if there are active incidents requiring siren
      const hasActive = incidentsRes.incidents.some(i => i.status === 'ACTIVE');
      if (hasActive && !isMuted()) {
        startEmergencySiren();
        setIsSirenPlaying(true);
      } else if (!hasActive) {
        stopEmergencySiren();
        setIsSirenPlaying(false);
      }
    } catch (err) {
      console.warn('Failed to load emergency data:', err);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData, token]);

  // Request browser notification permissions on mount
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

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
      });

      socket.on('disconnect', () => {
        setSocketConnected(false);
      });

      // High priority emergency alert
      socket.on('emergency:alert', (alert: EmergencyAlertPayload) => {
        console.log('🚨 Incoming emergency alert:', alert);
        setActiveAlert(alert);
        setNotificationHistory(prev => [alert, ...prev.slice(0, 19)]);

        // Start siren sound and trigger desktop push
        if (!isMuted()) {
          startEmergencySiren();
          setIsSirenPlaying(true);
        }

        triggerDesktopNotification(
          alert.title,
          `Emergency at ${alert.location} (${alert.deviceId}). Stay alert!`,
          alert.incidentId
        );

        refreshData();
      });

      // New emergency broadcast
      socket.on('emergency:new', (alert: EmergencyAlertPayload) => {
        setActiveAlert(alert);
        setNotificationHistory(prev => [alert, ...prev.slice(0, 19)]);
        if (!isMuted()) {
          startEmergencySiren();
          setIsSirenPlaying(true);
        }
        refreshData();
      });

      // Status change
      socket.on('emergency:status_change', (payload: any) => {
        console.log('Incident status change:', payload);
        refreshData();

        // If resolved or false alarm, stop the loud siren
        if (['RESOLVED', 'FALSE_ALARM'].includes(payload.status)) {
          stopEmergencySiren();
          setIsSirenPlaying(false);
        }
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
  }, [user, token, refreshData]);

  // Actions
  const triggerTestPanic = async (deviceId: string, notes?: string): Promise<void> => {
    try {
      await api.triggerTestPanic(deviceId, notes);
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
      }
      await refreshData();
    } catch (err: any) {
      alert(`Status update error: ${err.message}`);
    }
  };

  const dismissAlertBanner = () => {
    setActiveAlert(null);
  };

  const toggleSirenAudio = () => {
    if (isSirenPlaying) {
      stopEmergencySiren();
      setIsSirenPlaying(false);
    } else {
      startEmergencySiren();
      setIsSirenPlaying(true);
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
        activeBuzzers,
        isSirenPlaying,
        isAudioMutedState,
        notificationHistory,
        refreshData,
        triggerTestPanic,
        acknowledgeIncident,
        updateIncidentStatus,
        dismissAlertBanner,
        toggleSirenAudio,
        toggleMute,
        playBuzzerSound,
        socketConnected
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
