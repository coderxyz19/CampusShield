import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Volume2,
  VolumeX,
  Camera,
  Mic,
  Wifi,
  WifiOff,
  AlertOctagon,
  Sparkles,
  Zap,
  Radio,
  RefreshCw,
  HardDrive
} from 'lucide-react';
import { useEmergency } from '../context/EmergencyContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { PanicButtonDevice } from '../types';

interface HardwareSimulatorProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDeviceId?: string;
}

export const HardwareSimulator: React.FC<HardwareSimulatorProps> = ({
  isOpen,
  onClose,
  defaultDeviceId = 'PB002'
}) => {
  const { allDevices, activeIncidents, playBuzzerSound, activeBuzzers, refreshData } = useEmergency();
  const { user } = useAuth();

  const [selectedDeviceId, setSelectedDeviceId] = useState(defaultDeviceId);
  const [isPressing, setIsPressing] = useState(false);
  const [isTriggering, setIsTriggering] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [offlineBuffer, setOfflineBuffer] = useState<any[]>([]);
  const [useRealWebcam, setUseRealWebcam] = useState(false);
  const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [triggerCount, setTriggerCount] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const currentDevice = allDevices.find(d => d.id === selectedDeviceId) || allDevices[0] || {
    id: 'PB002',
    name: 'Academic Block Emergency Hub',
    location_name: 'Academic Block, Second Floor',
    building: 'Academic Block A',
    floor: 'Second Floor Corridor',
    zone: 'Academic Zone',
    status: 'OPERATIONAL',
    battery_level: 92,
    signal_strength: -62,
    ip_address: '192.168.10.102'
  };

  const isBuzzerOn = Boolean(activeBuzzers[currentDevice.id]);
  const activeIncidentForDevice = activeIncidents.find(
    i => i.device_id === currentDevice.id && ['ACTIVE', 'ACKNOWLEDGED', 'RESPONDING'].includes(i.status)
  );

  // Send heartbeat when station is selected in simulator
  useEffect(() => {
    if (isOpen && selectedDeviceId && !isOfflineMode) {
      api.sendDeviceHeartbeat(selectedDeviceId, {
        batteryLevel: currentDevice.battery_level || 95,
        signalStrength: currentDevice.signal_strength || -60,
        ipAddress: currentDevice.ip_address || '192.168.10.102',
        firmwareVersion: 'v2.4.1-esp32'
      }).then(() => refreshData()).catch(e => console.warn(e));
    }
  }, [selectedDeviceId, isOpen, isOfflineMode]);

  // Handle real webcam start/stop
  useEffect(() => {
    if (useRealWebcam && isOpen) {
      navigator.mediaDevices
        ?.getUserMedia({ video: true, audio: true })
        .then(stream => {
          setWebcamStream(stream);
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        })
        .catch(err => {
          console.warn('Webcam permission denied, using simulated camera feed:', err);
          setUseRealWebcam(false);
        });
    } else {
      if (webcamStream) {
        webcamStream.getTracks().forEach(t => t.stop());
        setWebcamStream(null);
      }
    }

    return () => {
      if (webcamStream) {
        webcamStream.getTracks().forEach(t => t.stop());
      }
    };
  }, [useRealWebcam, isOpen]);

  if (!isOpen) return null;

  // Handle Physical Panic Button Press
  const handleButtonPress = async () => {
    setIsPressing(true);
    playBuzzerSound();

    if (isOfflineMode) {
      // Simulate local hardware flash buffer storage (SPIFFS / SD Card)
      const bufferedItem = {
        deviceId: currentDevice.id,
        timestamp: new Date().toISOString(),
        location: currentDevice.location_name,
        footageBufferReady: true
      };
      setOfflineBuffer(prev => [bufferedItem, ...prev]);
      setTimeout(() => setIsPressing(false), 300);
      return;
    }

    setIsTriggering(true);
    try {
      // Send authentic hardware panic trigger to backend
      await api.triggerHardwarePanic(currentDevice.id, {
        isSimulated: true,
        source: 'VIRTUAL_HARDWARE_SIMULATOR',
        customNotes: `Physical Panic Station ${currentDevice.id} triggered via IoT Hardware Simulator by ${user?.name || 'Authorized Operator'}.`
      });

      setTriggerCount(prev => prev + 1);
      await refreshData();
    } catch (err: any) {
      console.error('Trigger panic button error:', err);
    } finally {
      setIsTriggering(false);
      setTimeout(() => setIsPressing(false), 200);
    }
  };

  // Sync Offline Buffer when network restored
  const handleSyncOfflineBuffer = async () => {
    if (offlineBuffer.length === 0) return;
    setIsSyncing(true);
    try {
      for (const item of offlineBuffer) {
        await api.triggerHardwarePanic(item.deviceId, {
          isSimulated: true,
          source: 'OFFLINE_BUFFER_SYNC',
          customNotes: `Synchronized from ESP32 local Flash buffer (Recorded at: ${item.timestamp}).`
        });
      }
      setOfflineBuffer([]);
      await refreshData();
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-gradient-to-b from-slate-900 to-slate-950 border-2 border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden text-slate-100 my-8">
        {/* Top Metallic Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-800/90 border-b border-slate-700/80">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center shadow-lg shadow-red-900/40">
              <Zap className="w-5 h-5 text-white animate-pulse" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-black uppercase tracking-wider text-white">
                  ESP32 Panic Button Hardware Station
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                  SIMULATOR v2.4
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Interactive IoT node emulator with Camera, Mic, Buzzer & Offline flash buffer
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Simulator Body */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT: 3D Hardware Panic Box */}
          <div className="lg:col-span-7 flex flex-col items-center justify-center">
            {/* The Physical Device Casing */}
            <div className="w-full max-w-md bg-gradient-to-b from-amber-400 via-amber-500 to-yellow-600 p-6 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] border-4 border-yellow-300 relative">
              {/* Industrial warning stripes banner */}
              <div
                className="w-full h-4 rounded-t-xl mb-4 border border-black/20"
                style={{
                  background: 'repeating-linear-gradient(45deg, #000, #000 12px, #facc15 12px, #facc15 24px)'
                }}
              />

              {/* Corner industrial rivets */}
              <div className="absolute top-3 left-3 w-3 h-3 rounded-full bg-slate-700 border border-slate-400 shadow-inner" />
              <div className="absolute top-3 right-3 w-3 h-3 rounded-full bg-slate-700 border border-slate-400 shadow-inner" />
              <div className="absolute bottom-3 left-3 w-3 h-3 rounded-full bg-slate-700 border border-slate-400 shadow-inner" />
              <div className="absolute bottom-3 right-3 w-3 h-3 rounded-full bg-slate-700 border border-slate-400 shadow-inner" />

              {/* Hardware Header on Box */}
              <div className="bg-slate-900/90 text-white p-3 rounded-xl border border-slate-800 flex items-center justify-between mb-4">
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    CAMPUS EMERGENCY STATION
                  </div>
                  <div className="text-sm font-black text-amber-400 font-mono flex items-center space-x-1.5">
                    <span>{currentDevice.id}</span>
                    <span className="text-[11px] text-slate-300 font-sans font-normal">
                      • {currentDevice.location_name}
                    </span>
                  </div>
                </div>
                {/* Flashing Strobe LED Indicator */}
                <div className="flex flex-col items-center">
                  <div
                    className={`w-5 h-5 rounded-full border-2 border-white transition-all ${
                      isBuzzerOn || activeIncidentForDevice
                        ? 'bg-red-600 animate-ping shadow-[0_0_20px_#ef4444]'
                        : 'bg-emerald-500 shadow-[0_0_8px_#10b981]'
                    }`}
                  />
                  <span className="text-[9px] font-bold text-slate-400 mt-0.5">
                    {isBuzzerOn || activeIncidentForDevice ? 'STROBE' : 'READY'}
                  </span>
                </div>
              </div>

              {/* OLED 0.96" SSD1306 Display Simulation */}
              <div className="w-full bg-cyan-950/90 border-2 border-cyan-700/80 rounded-xl p-3 mb-6 shadow-inner font-mono text-[11px] text-cyan-300 leading-tight space-y-0.5">
                <div className="flex items-center justify-between border-b border-cyan-800 pb-1 mb-1 text-[10px] text-cyan-400 font-bold">
                  <span>ESP32-CAM v2.4</span>
                  <span>{isOfflineMode ? 'DISCONNECTED' : 'WIFI: OK (-58dB)'}</span>
                </div>
                <div className="flex justify-between">
                  <span>DEV: {currentDevice.id}</span>
                  <span>IP: {isOfflineMode ? '0.0.0.0' : currentDevice.ip_address}</span>
                </div>
                <div className="flex justify-between">
                  <span>BAT: {currentDevice.battery_level}%</span>
                  <span>
                    STATE:{' '}
                    <strong
                      className={
                        activeIncidentForDevice ? 'text-red-400 uppercase font-black' : 'text-emerald-400'
                      }
                    >
                      {activeIncidentForDevice ? '🚨 EMERGENCY' : 'OPERATIONAL'}
                    </strong>
                  </span>
                </div>
                {activeIncidentForDevice && (
                  <div className="text-[10px] text-yellow-300 font-bold animate-pulse pt-1">
                    &gt;&gt; BUZZER ON | CAM RECORDING &lt;&lt;
                  </div>
                )}
              </div>

              {/* BIG RED PHYSICAL PANIC BUTTON */}
              <div className="flex flex-col items-center justify-center my-4">
                <div className="p-3 bg-slate-900 rounded-full border-4 border-slate-700 shadow-2xl relative">
                  {/* Outer yellow ring */}
                  <div className="p-2 bg-yellow-400 rounded-full border-2 border-black/40">
                    {/* The Button element */}
                    <button
                      onClick={handleButtonPress}
                      disabled={isTriggering}
                      className={`w-36 h-36 rounded-full bg-gradient-to-b from-red-500 via-red-600 to-red-800 border-4 border-red-300 flex flex-col items-center justify-center text-white cursor-pointer select-none transition-all ${
                        isPressing ? 'pressed' : 'panic-button-shadow'
                      } ${activeIncidentForDevice ? 'animate-pulse' : ''}`}
                    >
                      <AlertOctagon className="w-10 h-10 text-white drop-shadow-md mb-1" />
                      <span className="text-lg font-black tracking-wider uppercase drop-shadow">EMERGENCY</span>
                      <span className="text-[10px] font-bold text-red-200 uppercase tracking-widest">
                        PRESS FOR HELP
                      </span>
                    </button>
                  </div>
                </div>

                <p className="text-xs font-black uppercase tracking-wider text-slate-900 mt-3 drop-shadow">
                  Physical Tactile Actuator
                </p>
              </div>

              {/* Buzzer Speaker Grill */}
              <div className="mt-4 pt-3 border-t-2 border-black/20 flex items-center justify-between text-xs text-slate-900 font-bold">
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-slate-900 flex items-center justify-center text-white">
                    <Volume2 className={`w-3.5 h-3.5 ${isBuzzerOn ? 'text-red-400 animate-ping' : 'text-slate-400'}`} />
                  </div>
                  <span>105dB Piezo Siren: {isBuzzerOn ? '🔊 BLARING' : 'ARMED'}</span>
                </div>
                <div className="text-[10px] font-mono bg-black/20 px-2 py-0.5 rounded">
                  MIC + CAMERA READY
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Live Camera HUD & Hardware Controls */}
          <div className="lg:col-span-5 space-y-4 flex flex-col justify-between">
            {/* Camera Viewport & HUD */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Camera className="w-4 h-4 text-red-400" />
                  <span className="text-xs font-bold text-slate-200">ESP32-CAM Live Sensor View</span>
                </div>
                {/* Red REC Indicator */}
                <div className="flex items-center space-x-1.5 px-2 py-0.5 rounded bg-red-950/80 border border-red-800 text-red-400 text-[10px] font-bold font-mono">
                  <span
                    className={`w-2 h-2 rounded-full bg-red-500 ${
                      activeIncidentForDevice ? 'animate-ping' : ''
                    }`}
                  />
                  <span>{activeIncidentForDevice ? 'REC [ACTIVE]' : 'STANDBY'}</span>
                </div>
              </div>

              {/* Camera Video Area */}
              <div className="relative aspect-video bg-slate-900 flex items-center justify-center overflow-hidden">
                {useRealWebcam ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                ) : (
                  // Simulated Security Camera View
                  <div className="w-full h-full relative bg-slate-800 flex flex-col items-center justify-center text-slate-400">
                    <img
                      src="https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?w=800&q=80"
                      alt="Campus corridor surveillance feed"
                      className="w-full h-full object-cover opacity-60 filter contrast-125"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/40" />

                    {/* Camera HUD Grid */}
                    <div className="absolute inset-0 pointer-events-none p-3 flex flex-col justify-between font-mono text-[10px] text-emerald-400">
                      <div className="flex justify-between">
                        <span>CAM: {currentDevice.id} [1080p 30fps]</span>
                        <span>{new Date().toLocaleTimeString()}</span>
                      </div>
                      <div className="flex justify-center items-center">
                        <div className="w-16 h-16 border border-emerald-400/40 rounded-full flex items-center justify-center">
                          <div className="w-2 h-2 bg-emerald-400/60 rounded-full" />
                        </div>
                      </div>
                      <div className="flex justify-between">
                        <span>LOC: {currentDevice.building}</span>
                        <span>STATUS: {activeIncidentForDevice ? 'ALERT ACTIVE' : 'MONITORING'}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Webcam toggle overlay button */}
                <button
                  onClick={() => setUseRealWebcam(!useRealWebcam)}
                  className="absolute bottom-2 right-2 px-2.5 py-1 rounded bg-black/70 hover:bg-black/90 text-white text-[11px] font-semibold border border-white/20 backdrop-blur"
                >
                  {useRealWebcam ? 'Switch to Synthetic HUD' : 'Use My WebCam'}
                </button>
              </div>

              {/* Microphone audio visualizer */}
              <div className="p-3 bg-slate-900/60 border-t border-slate-800 flex items-center space-x-3">
                <Mic className="w-4 h-4 text-slate-400" />
                <div className="flex-1 flex items-center space-x-1 h-3">
                  {[40, 65, 80, 45, 95, 30, 70, 85, 60, 90, 50, 75, 40].map((height, i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded-sm transition-all ${
                        activeIncidentForDevice
                          ? 'bg-red-500 animate-pulse'
                          : 'bg-emerald-600'
                      }`}
                      style={{ height: `${activeIncidentForDevice ? height : 25}%` }}
                    />
                  ))}
                </div>
                <span className="text-[10px] text-slate-400 font-mono">MIC 48kHz</span>
              </div>
            </div>

            {/* Hardware Controls & Device Selector */}
            <div className="p-4 bg-slate-900/70 border border-slate-800 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-300">Station ID Selector:</label>
                <select
                  value={selectedDeviceId}
                  onChange={e => setSelectedDeviceId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-white focus:outline-none focus:border-red-500"
                >
                  {allDevices.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.id} – {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Offline Resiliency Mode Toggle */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <div className="flex items-center space-x-2">
                  {isOfflineMode ? (
                    <WifiOff className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Wifi className="w-4 h-4 text-emerald-400" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-slate-200">
                      {isOfflineMode ? 'Offline Disconnected Mode' : 'Wi-Fi Network Online'}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {isOfflineMode
                        ? 'Simulates network outage. Triggers queue in local flash memory.'
                        : 'Connected directly to CampusShield Backend.'}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setIsOfflineMode(!isOfflineMode)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    isOfflineMode
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                  }`}
                >
                  {isOfflineMode ? 'Offline [ACTIVE]' : 'Go Offline'}
                </button>
              </div>

              {/* Offline buffer sync bar */}
              {offlineBuffer.length > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-800/80 flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-xs text-amber-300">
                    <HardDrive className="w-4 h-4 text-amber-400" />
                    <span>
                      <strong>{offlineBuffer.length}</strong> buffered offline alerts in flash
                    </span>
                  </div>
                  <button
                    onClick={handleSyncOfflineBuffer}
                    disabled={isSyncing || isOfflineMode}
                    className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold disabled:opacity-50 flex items-center space-x-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>{isSyncing ? 'Syncing...' : 'Sync to Server'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer info bar */}
        <div className="px-6 py-3 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-400">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>ESP32 Firmware: {currentDevice.firmware_version || 'v2.4.1-esp32'}</span>
            <span>•</span>
            <span>MAC: {currentDevice.mac_address || '24:0A:C4:02:PB:02'}</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs transition-colors"
          >
            Close Simulator
          </button>
        </div>
      </div>
    </div>
  );
};
