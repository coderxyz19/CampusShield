import React, { useState, useEffect } from 'react';
import {
  Shield,
  AlertTriangle,
  Cpu,
  MapPin,
  Users,
  Film,
  History,
  BarChart3,
  Settings,
  Download,
  Plus,
  Radio,
  Battery,
  Wifi,
  Volume2,
  VolumeX,
  CheckCircle2,
  Eye,
  RefreshCw,
  Search,
  Filter,
  FileText,
  Key,
  Trash2
} from 'lucide-react';
import { useEmergency } from '../context/EmergencyContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { CampusMap } from '../components/CampusMap';
import { NewDeviceModal } from '../components/NewDeviceModal';
import { RecordingPlayerModal } from '../components/RecordingPlayerModal';
import type { PanicButtonDevice, Incident, Recording, AuditLog, User, SystemStats } from '../types';

export const AdminDashboard: React.FC = () => {
  const {
    allDevices,
    activeIncidents,
    activeBuzzers,
    refreshData,
    triggerTestPanic,
    acknowledgeIncident,
    updateIncidentStatus
  } = useEmergency();
  const { user } = useAuth();

  const [activeSection, setActiveSection] = useState<'overview' | 'devices' | 'map' | 'recordings' | 'incidents' | 'users' | 'audit' | 'settings'>('overview');
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [allIncidents, setAllIncidents] = useState<Incident[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Modals & Map Focus
  const [isNewDeviceOpen, setIsNewDeviceOpen] = useState(false);
  const [selectedRecording, setSelectedRecording] = useState<Recording | null>(null);
  const [mapFocusCoords, setMapFocusCoords] = useState<[number, number] | null>(null);
  const [pickedMapCoords, setPickedMapCoords] = useState<[number, number] | null>(null);

  // Filters & Loading
  const [incidentFilterStatus, setIncidentFilterStatus] = useState<string>('');
  const [incidentSearchQuery, setIncidentSearchQuery] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Load auxiliary admin data
  const loadAdminData = async () => {
    setIsRefreshing(true);
    try {
      const [statsRes, recRes, usersRes, incRes, auditRes] = await Promise.all([
        api.getStats(),
        api.getRecordings(),
        api.getUsers(),
        api.getIncidents({ limit: 100 }),
        api.getAllAuditLogs()
      ]);

      setStats(statsRes.metrics);
      setRecordings(recRes.recordings);
      setUsersList(usersRes.users);
      setAllIncidents(incRes.incidents);
      setAuditLogs(auditRes.logs);
    } catch (e) {
      console.warn('Failed to load admin auxiliary data:', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [activeSection, activeIncidents]);

  const handleDeviceCreated = async (newDev: PanicButtonDevice) => {
    await refreshData();
    await loadAdminData();
  };

  const handleDeleteDevice = async (id: string) => {
    if (confirm(`Are you sure you want to decommission panic station ${id}?`)) {
      await api.deleteDevice(id);
      await refreshData();
      await loadAdminData();
    }
  };

  const handleToggleBuzzer = async (deviceId: string) => {
    const currentState = Boolean(activeBuzzers[deviceId]);
    await api.setDeviceBuzzer(deviceId, !currentState);
  };

  const activeEmergenciesList = activeIncidents.filter(i =>
    ['ACTIVE', 'ACKNOWLEDGED', 'RESPONDING'].includes(i.status)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Welcome & Sub-Nav Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-900/80 border border-slate-800 p-5 rounded-3xl backdrop-blur shadow-xl">
        <div>
          <div className="flex items-center space-x-2">
            <span className="p-1.5 rounded-lg bg-indigo-600/30 text-indigo-400 border border-indigo-500/40">
              <Shield className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Campus Security Command & Administration
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Logged in as <strong className="text-slate-200">{user?.name}</strong> •{' '}
            {user?.college_id || user?.badge_number || 'ADMIN'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              refreshData();
              loadAdminData();
            }}
            disabled={isRefreshing}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          <a
            href={api.getExportCsvUrl()}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center space-x-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            <span>Export CSV</span>
          </a>

          <button
            onClick={() => setIsNewDeviceOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-900/40 flex items-center space-x-1.5 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Panic Station</span>
          </button>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center space-x-1 bg-slate-900/60 p-1 rounded-2xl border border-slate-800 overflow-x-auto">
        {[
          { id: 'overview', label: 'Overview & Live SOS', icon: BarChart3 },
          { id: 'devices', label: 'Panic Button Stations', icon: Cpu },
          { id: 'map', label: 'Campus Map', icon: MapPin },
          { id: 'recordings', label: 'Encrypted Vault', icon: Film },
          { id: 'incidents', label: 'Incident History', icon: History },
          { id: 'users', label: 'Personnel & Roster', icon: Users },
          { id: 'audit', label: 'Audit Trail', icon: FileText }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-2 whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.id === 'overview' && activeEmergenciesList.length > 0 && (
                <span className="w-2 h-2 rounded-full bg-red-400 animate-ping ml-1" />
              )}
            </button>
          );
        })}
      </div>

      {/* SECTION: OVERVIEW */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          {/* Top 5 Stat Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-xl">
              <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider">
                <span>Total Stations</span>
                <Cpu className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="text-2xl font-black text-white mt-2">{allDevices.length}</div>
              <span className="text-[11px] text-slate-400 mt-1 block">Registered across campus</span>
            </div>

            <div className={`p-4 rounded-2xl border shadow-xl transition-all ${
              activeEmergenciesList.length > 0
                ? 'bg-red-950/40 border-red-800 emergency-glow'
                : 'bg-slate-900/80 border-slate-800'
            }`}>
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-red-400">
                <span>Active Emergencies</span>
                <AlertTriangle className={`w-4 h-4 ${activeEmergenciesList.length > 0 ? 'animate-bounce text-red-500' : 'text-slate-500'}`} />
              </div>
              <div className="text-2xl font-black text-white mt-2 flex items-center space-x-2">
                <span>{activeEmergenciesList.length}</span>
                {activeEmergenciesList.length > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-red-500 text-white font-mono animate-pulse">
                    CRITICAL
                  </span>
                )}
              </div>
              <span className="text-[11px] text-red-300 mt-1 block">
                {activeEmergenciesList.length > 0 ? 'Requires immediate response' : 'Zero ongoing emergencies'}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-xl">
              <div className="flex items-center justify-between text-emerald-400 text-xs font-bold uppercase tracking-wider">
                <span>Operational</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-black text-white mt-2">
                {allDevices.filter(d => d.status === 'OPERATIONAL').length}
              </div>
              <span className="text-[11px] text-emerald-400/80 mt-1 block">Online & Heartbeat OK</span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-xl">
              <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider">
                <span>Offline Nodes</span>
                <Radio className="w-4 h-4 text-slate-500" />
              </div>
              <div className="text-2xl font-black text-white mt-2">
                {allDevices.filter(d => d.status === 'OFFLINE').length}
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">Lost connection in watchdog</span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-xl">
              <div className="flex items-center justify-between text-indigo-400 text-xs font-bold uppercase tracking-wider">
                <span>Avg Response Time</span>
                <History className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="text-2xl font-black text-white mt-2">
                {stats?.avgResponseSec || 68} <span className="text-sm font-normal text-slate-400">sec</span>
              </div>
              <span className="text-[11px] text-indigo-300 mt-1 block">Target: &lt; 90 seconds</span>
            </div>
          </div>

          {/* Active Emergencies Action Room */}
          {activeEmergenciesList.length > 0 && (
            <div className="p-5 rounded-3xl bg-red-950/30 border-2 border-red-800/80 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 rounded-full bg-red-500 animate-ping"></span>
                  <h3 className="text-base font-black uppercase tracking-wider text-red-400">
                    Live Emergency Incidents Dispatch
                  </h3>
                </div>
                <span className="text-xs font-mono text-red-200">
                  {activeEmergenciesList.length} incident(s) awaiting completion
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeEmergenciesList.map(inc => (
                  <div
                    key={inc.id}
                    className="p-4 rounded-2xl bg-slate-900/90 border border-red-700/60 shadow-xl space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-red-600 text-white">
                            {inc.id}
                          </span>
                          <span className="text-xs font-bold text-amber-400 uppercase font-mono">
                            {inc.status}
                          </span>
                        </div>
                        <h4 className="text-sm font-black text-white mt-1">{inc.location_name}</h4>
                        <p className="text-xs text-slate-400">
                          Building: {inc.building} • Floor: {inc.floor} • Device: {inc.device_id || 'MOBILE'}
                        </p>
                      </div>

                      <span className="text-xs font-mono text-slate-400">
                        {new Date(inc.activated_at).toLocaleTimeString()}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-950/60 text-xs text-slate-300">
                      {inc.description || 'Physical panic station actuator pressed.'}
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                      <div className="flex items-center space-x-2">
                        {inc.latitude && (
                          <button
                            onClick={() => {
                              setMapFocusCoords([inc.latitude, inc.longitude]);
                              setActiveSection('map');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center space-x-1"
                          >
                            <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                            <span>Locate</span>
                          </button>
                        )}
                        {inc.device_id && (
                          <button
                            onClick={() => handleToggleBuzzer(inc.device_id!)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center space-x-1"
                          >
                            {activeBuzzers[inc.device_id] ? (
                              <VolumeX className="w-3.5 h-3.5 text-red-400" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                            )}
                            <span>{activeBuzzers[inc.device_id] ? 'Silence Buzzer' : 'Sound Buzzer'}</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center space-x-1.5">
                        {inc.status === 'ACTIVE' && (
                          <button
                            onClick={() => acknowledgeIncident(inc.id, `${user?.name || 'Admin'} acknowledged incident.`)}
                            className="px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-black shadow"
                          >
                            Acknowledge
                          </button>
                        )}
                        <button
                          onClick={() => updateIncidentStatus(inc.id, 'RESOLVED', 'Cleared by administrative security')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow"
                        >
                          Mark Resolved
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Map Preview on Overview */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-indigo-400" />
                <span>Live Campus Panic Station Radar</span>
              </h3>
              <span className="text-xs text-slate-400">Click any marker to trigger test panic or inspect telemetry</span>
            </div>
            <CampusMap
              devices={allDevices}
              activeIncidents={activeIncidents}
              onTriggerTest={deviceId => triggerTestPanic(deviceId)}
              focusCoords={mapFocusCoords}
              heightClass="h-[420px]"
            />
          </div>
        </div>
      )}

      {/* SECTION: PANIC BUTTON DEVICES */}
      {activeSection === 'devices' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">Panic Button Device Registry</h3>
              <p className="text-xs text-slate-400">
                Manage hardware IoT nodes, location registrations, and live connectivity telemetry
              </p>
            </div>
            <button
              onClick={() => setIsNewDeviceOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center space-x-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Register New Station</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allDevices.map(device => {
              const isBuzzerActive = activeBuzzers[device.id];
              const isOffline = device.status === 'OFFLINE';
              return (
                <div
                  key={device.id}
                  className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all shadow-xl space-y-3 relative overflow-hidden"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-sm font-black text-indigo-400 bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-800">
                          {device.id}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            device.status === 'OPERATIONAL'
                              ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800'
                              : isOffline
                              ? 'bg-slate-800 text-slate-400 border border-slate-700'
                              : 'bg-red-950/80 text-red-400 border border-red-800'
                          }`}
                        >
                          {device.status}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-white mt-1.5">{device.name}</h4>
                      <p className="text-xs text-slate-400">{device.location_name}</p>
                    </div>

                    <button
                      onClick={() => handleDeleteDevice(device.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-950/30 transition-colors"
                      title="Decommission Station"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Telemetry row */}
                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-950/60 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-bold">Battery</span>
                      <span className="text-slate-200 font-mono font-bold flex items-center space-x-1">
                        <Battery className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{device.battery_level}%</span>
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-bold">Signal</span>
                      <span className="text-slate-200 font-mono font-bold flex items-center space-x-1">
                        <Wifi className="w-3.5 h-3.5 text-indigo-400" />
                        <span>{device.signal_strength} dBm</span>
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-bold">Zone</span>
                      <span className="text-slate-300 truncate block text-[11px] font-semibold">{device.zone}</span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400 flex items-center justify-between font-mono">
                    <span>IP: {device.ip_address}</span>
                    <span>Last Ping: {new Date(device.last_heartbeat || '').toLocaleTimeString()}</span>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center space-x-2 pt-2 border-t border-slate-800">
                    <button
                      onClick={() => triggerTestPanic(device.id)}
                      className="flex-1 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow flex items-center justify-center space-x-1"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Test Button</span>
                    </button>
                    <button
                      onClick={() => handleToggleBuzzer(device.id)}
                      className={`p-2 rounded-lg border text-xs font-bold transition-all ${
                        isBuzzerActive
                          ? 'bg-amber-500 text-slate-950 border-amber-400 animate-pulse'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                      }`}
                      title="Test Buzzer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION: CAMPUS MAP */}
      {activeSection === 'map' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">Full Campus Emergency Map & Coordinates Editor</h3>
              <p className="text-xs text-slate-400">
                Live OpenStreetMap rendering with spatial coordinates and response routing
              </p>
            </div>
            <button
              onClick={() => setIsNewDeviceOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center space-x-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Register Station at Coordinates</span>
            </button>
          </div>

          <CampusMap
            devices={allDevices}
            activeIncidents={activeIncidents}
            onTriggerTest={deviceId => triggerTestPanic(deviceId)}
            onRegisterCoordinates={(lat, lng) => {
              setPickedMapCoords([lat, lng]);
              setIsNewDeviceOpen(true);
            }}
            focusCoords={mapFocusCoords}
            heightClass="h-[600px]"
          />
        </div>
      )}

      {/* SECTION: RECORDINGS VAULT */}
      {activeSection === 'recordings' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">Encrypted Incident Recordings Vault</h3>
              <p className="text-xs text-slate-400">
                Restricted evidence footage captured automatically during emergency panic triggers
              </p>
            </div>
            <span className="text-xs font-mono text-emerald-400 bg-emerald-950/60 px-3 py-1 rounded-xl border border-emerald-800">
              AES-256 GCM Storage Enforced
            </span>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] tracking-wider font-bold border-b border-slate-800">
                  <tr>
                    <th className="px-5 py-3.5">Recording ID</th>
                    <th className="px-5 py-3.5">Incident ID</th>
                    <th className="px-5 py-3.5">Location</th>
                    <th className="px-5 py-3.5">Station</th>
                    <th className="px-5 py-3.5">Duration</th>
                    <th className="px-5 py-3.5">Size</th>
                    <th className="px-5 py-3.5">Timestamp</th>
                    <th className="px-5 py-3.5 text-right">Playback</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {recordings.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-5 py-8 text-center text-slate-500">
                        No surveillance recordings stored in vault yet.
                      </td>
                    </tr>
                  ) : (
                    recordings.map(rec => (
                      <tr key={rec.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="px-5 py-4 font-mono font-bold text-indigo-400">{rec.id}</td>
                        <td className="px-5 py-4 font-mono text-slate-200">{rec.incident_id}</td>
                        <td className="px-5 py-4 font-semibold text-white">{rec.location_name || 'Campus Station'}</td>
                        <td className="px-5 py-4 font-mono text-slate-300">{rec.device_id || 'SOS-MOBILE'}</td>
                        <td className="px-5 py-4">{rec.duration_seconds || 180}s</td>
                        <td className="px-5 py-4 font-mono">
                          {((rec.file_size_bytes || 25400000) / (1024 * 1024)).toFixed(1)} MB
                        </td>
                        <td className="px-5 py-4 text-slate-400">
                          {new Date(rec.created_at).toLocaleString()}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <button
                            onClick={() => setSelectedRecording(rec)}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center space-x-1.5 ml-auto shadow"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Footage</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: INCIDENT HISTORY */}
      {activeSection === 'incidents' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">Campus Incident Log Archive</h3>
              <p className="text-xs text-slate-400">Historical records of all physical panic alerts and mobile SOS triggers</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Search ID, location, or type..."
                  value={incidentSearchQuery}
                  onChange={e => setIncidentSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <select
                value={incidentFilterStatus}
                onChange={e => setIncidentFilterStatus(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
                <option value="RESPONDING">RESPONDING</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="FALSE_ALARM">FALSE ALARM</option>
              </select>

              <a
                href={api.getExportCsvUrl()}
                className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center space-x-1.5 shadow"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </a>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] tracking-wider font-bold border-b border-slate-800">
                  <tr>
                    <th className="px-5 py-3.5">Incident ID</th>
                    <th className="px-5 py-3.5">Type</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Location</th>
                    <th className="px-5 py-3.5">Station</th>
                    <th className="px-5 py-3.5">Response Time</th>
                    <th className="px-5 py-3.5">Triggered At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {allIncidents
                    .filter(i => {
                      const matchesStatus = incidentFilterStatus ? i.status === incidentFilterStatus : true;
                      const matchesSearch = incidentSearchQuery
                        ? i.id.toLowerCase().includes(incidentSearchQuery.toLowerCase()) ||
                          i.location_name.toLowerCase().includes(incidentSearchQuery.toLowerCase()) ||
                          i.incident_type.toLowerCase().includes(incidentSearchQuery.toLowerCase())
                        : true;
                      return matchesStatus && matchesSearch;
                    })
                    .map(inc => (
                      <tr key={inc.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="px-5 py-4 font-mono font-bold text-white">{inc.id}</td>
                        <td className="px-5 py-4">
                          <span className="font-semibold text-slate-200">{inc.incident_type}</span>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                              inc.status === 'RESOLVED'
                                ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800'
                                : inc.status === 'FALSE_ALARM'
                                ? 'bg-slate-800 text-slate-400'
                                : 'bg-red-950/80 text-red-400 border border-red-800'
                            }`}
                          >
                            {inc.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 font-medium text-white">{inc.location_name}</td>
                        <td className="px-5 py-4 font-mono text-slate-400">{inc.device_id || 'SOS-MOBILE'}</td>
                        <td className="px-5 py-4 font-mono">
                          {inc.response_time_seconds ? `${inc.response_time_seconds}s` : '—'}
                        </td>
                        <td className="px-5 py-4 text-slate-400">
                          {new Date(inc.activated_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: PERSONNEL & USERS */}
      {activeSection === 'users' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">Campus Security & User Accounts</h3>
              <p className="text-xs text-slate-400">Role-based access control for students, faculty, and security</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {usersList.map(u => (
              <div
                key={u.id}
                className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-white text-sm">
                      {u.name.charAt(0)}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white leading-tight">{u.name}</h4>
                      <p className="text-xs text-slate-400 truncate max-w-[170px] font-mono">
                        {u.college_id || u.badge_number || u.email}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded bg-slate-800 text-indigo-400 border border-slate-700">
                    {u.role}
                  </span>
                </div>

                <div className="text-xs text-slate-400 space-y-1 pt-1 border-t border-slate-800">
                  <div>College ID: <strong className="text-slate-200 font-mono">{u.college_id || u.badge_number || 'N/A'}</strong></div>
                  <div>Department: <span className="text-slate-200">{u.department || 'General Campus'}</span></div>
                  <div>Zone: <span className="text-slate-200">{u.zone}</span></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: AUDIT TRAIL */}
      {activeSection === 'audit' && (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-white">Administrative Compliance Audit Trail</h3>
            <p className="text-xs text-slate-400">
              Immutable log of footage playback, device reconfigurations, and emergency resolutions
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] tracking-wider font-bold border-b border-slate-800">
                  <tr>
                    <th className="px-5 py-3.5">Timestamp</th>
                    <th className="px-5 py-3.5">User / Agent</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Action</th>
                    <th className="px-5 py-3.5">Target</th>
                    <th className="px-5 py-3.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {auditLogs.map(log => (
                    <tr key={log.id} className="hover:bg-slate-800/50">
                      <td className="px-5 py-3.5 text-slate-400 whitespace-nowrap font-mono">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="px-5 py-3.5 font-bold text-white">{log.user_name || 'System Engine'}</td>
                      <td className="px-5 py-3.5 font-mono text-indigo-400">{log.user_role}</td>
                      <td className="px-5 py-3.5 font-mono font-bold text-yellow-300">{log.action}</td>
                      <td className="px-5 py-3.5 font-mono text-slate-400">{log.target_id || '—'}</td>
                      <td className="px-5 py-3.5 text-slate-300">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      <NewDeviceModal
        isOpen={isNewDeviceOpen}
        onClose={() => setIsNewDeviceOpen(false)}
        onDeviceCreated={handleDeviceCreated}
        initialCoords={pickedMapCoords}
      />

      <RecordingPlayerModal
        recording={selectedRecording}
        onClose={() => setSelectedRecording(null)}
      />
    </div>
  );
};
