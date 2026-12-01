import React, { useState } from 'react';
import {
  ShieldAlert,
  AlertOctagon,
  MapPin,
  Clock,
  CheckCircle2,
  PhoneCall,
  Volume2,
  VolumeX,
  Radio,
  UserCheck,
  Navigation,
  FileCheck2,
  History
} from 'lucide-react';
import { useEmergency } from '../context/EmergencyContext';
import { useAuth } from '../context/AuthContext';
import { CampusMap } from '../components/CampusMap';
import type { Incident } from '../types';

export const SecurityDashboard: React.FC = () => {
  const {
    activeIncidents,
    allDevices,
    activeBuzzers,
    acknowledgeIncident,
    updateIncidentStatus,
    triggerTestPanic,
    isSirenPlaying,
    toggleSirenAudio
  } = useEmergency();
  const { user } = useAuth();

  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolveType, setResolveType] = useState<'RESOLVED' | 'FALSE_ALARM'>('RESOLVED');
  const [mapFocusCoords, setMapFocusCoords] = useState<[number, number] | null>(null);

  const activeEmergencies = activeIncidents.filter(i =>
    ['ACTIVE', 'ACKNOWLEDGED', 'RESPONDING'].includes(i.status)
  );

  const handleOpenResolveModal = (incident: Incident, type: 'RESOLVED' | 'FALSE_ALARM') => {
    setResolvingId(incident.id);
    setResolveType(type);
    setResolutionNotes(type === 'RESOLVED' ? 'Officer attended on site. Scene secured.' : 'Verified as accidental press by staff.');
  };

  const handleConfirmResolve = async () => {
    if (!resolvingId) return;
    await updateIncidentStatus(resolvingId, resolveType, resolutionNotes);
    setResolvingId(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* SOC Top Emergency Status Banner */}
      <div
        className={`p-6 rounded-3xl border-2 transition-all shadow-2xl flex flex-col md:flex-row md:items-center md:justify-between gap-4 ${
          activeEmergencies.length > 0
            ? 'bg-gradient-to-r from-red-950 via-red-900 to-rose-950 border-red-600 emergency-glow text-white'
            : 'bg-slate-900/90 border-emerald-900/60 text-slate-100'
        }`}
      >
        <div className="flex items-center space-x-4">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-xl ${
              activeEmergencies.length > 0
                ? 'bg-red-600 text-white animate-bounce'
                : 'bg-emerald-950 border border-emerald-700 text-emerald-400'
            }`}
          >
            {activeEmergencies.length > 0 ? (
              <AlertOctagon className="w-8 h-8" />
            ) : (
              <ShieldAlert className="w-8 h-8" />
            )}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-mono uppercase tracking-widest font-black px-2 py-0.5 rounded bg-black/40 text-yellow-300 border border-white/20">
                SOC COMMAND OPERATIONAL
              </span>
              <span className="text-xs text-slate-300 font-mono">
                Officer {user?.name || 'Vance'} (ID: {user?.college_id || user?.badge_number || 'SEC-101'})
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight mt-1">
              {activeEmergencies.length > 0
                ? `🚨 ${activeEmergencies.length} ACTIVE EMERGENCY IN PROGRESS`
                : 'All Campus Sectors Clear & Monitored'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Target response SLA: 90 seconds. Radio Channel 3 (Tactical QRT).
            </p>
          </div>
        </div>

        {/* Quick Siren Toggle */}
        <div className="flex items-center space-x-3">
          <button
            onClick={toggleSirenAudio}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center space-x-2 transition-all shadow-lg ${
              isSirenPlaying
                ? 'bg-yellow-400 hover:bg-yellow-300 text-slate-950 animate-pulse'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
            }`}
          >
            {isSirenPlaying ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{isSirenPlaying ? 'Mute Station Siren' : 'Test Siren Horn'}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Active Incidents Dispatch on Left, Map & Camera on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Live Incident Cards */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black uppercase tracking-wider text-slate-200 flex items-center space-x-2">
              <span className="w-3 h-3 rounded-full bg-red-500 animate-ping"></span>
              <span>Emergency Dispatch Queue ({activeEmergencies.length})</span>
            </h3>
            <span className="text-xs text-slate-400">Updates live via Socket.IO</span>
          </div>

          {activeEmergencies.length === 0 ? (
            <div className="p-12 text-center bg-slate-900/60 rounded-3xl border border-slate-800 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-950/80 border border-emerald-800 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-white">No Active Alerts</h4>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                All physical panic stations and mobile SOS feeds are quiet. When a station is triggered, it will
                instantly pop up here with siren and camera coordinates.
              </p>
              <button
                onClick={() => triggerTestPanic('PB002')}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-lg shadow-red-900/30"
              >
                Trigger Test Drill (PB002)
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {activeEmergencies.map(inc => {
                const isBuzzerBlaring = inc.device_id && activeBuzzers[inc.device_id];
                return (
                  <div
                    key={inc.id}
                    className="p-5 rounded-3xl bg-slate-900 border-2 border-red-700/80 shadow-2xl space-y-4 relative overflow-hidden"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-red-600 text-white font-mono text-xs font-black">
                            {inc.id}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 font-mono text-xs font-bold border border-amber-500/40">
                            {inc.status}
                          </span>
                          {inc.is_simulated ? (
                            <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                              DRILL SIMULATION
                            </span>
                          ) : null}
                        </div>

                        <h4 className="text-base sm:text-lg font-black text-white mt-1">
                          {inc.location_name}
                        </h4>
                        <div className="flex items-center space-x-2 text-xs text-slate-400">
                          <MapPin className="w-3.5 h-3.5 text-red-400" />
                          <span>
                            {inc.building} • {inc.floor} • Zone: <strong className="text-slate-200">{inc.zone}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="flex items-center space-x-1 text-red-400 font-mono text-xs font-bold">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{new Date(inc.activated_at).toLocaleTimeString()}</span>
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono">
                          Device: {inc.device_id || 'MOBILE SOS'}
                        </span>
                      </div>
                    </div>

                    {/* Incident details box */}
                    <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs text-slate-200">
                      <strong>Incident Description:</strong> {inc.description}
                    </div>

                    {/* Status Stepper Progression */}
                    <div className="grid grid-cols-4 gap-2 pt-1 text-center font-mono text-[10px] font-bold">
                      <div
                        className={`p-1.5 rounded-lg border ${
                          inc.status === 'ACTIVE'
                            ? 'bg-red-600 text-white border-red-500 animate-pulse'
                            : 'bg-slate-800/60 text-slate-400 border-slate-700'
                        }`}
                      >
                        1. ACTIVE
                      </div>
                      <div
                        className={`p-1.5 rounded-lg border ${
                          inc.status === 'ACKNOWLEDGED'
                            ? 'bg-yellow-500 text-slate-950 border-yellow-400'
                            : ['RESPONDING', 'RESOLVED'].includes(inc.status)
                            ? 'bg-emerald-950 text-emerald-400 border-emerald-800'
                            : 'bg-slate-800/60 text-slate-400 border-slate-700'
                        }`}
                      >
                        2. ACKNOWLEDGED
                      </div>
                      <div
                        className={`p-1.5 rounded-lg border ${
                          inc.status === 'RESPONDING'
                            ? 'bg-blue-600 text-white border-blue-500 animate-pulse'
                            : inc.status === 'RESOLVED'
                            ? 'bg-emerald-950 text-emerald-400 border-emerald-800'
                            : 'bg-slate-800/60 text-slate-400 border-slate-700'
                        }`}
                      >
                        3. RESPONDING
                      </div>
                      <div
                        className={`p-1.5 rounded-lg border ${
                          inc.status === 'RESOLVED'
                            ? 'bg-emerald-600 text-white border-emerald-500'
                            : 'bg-slate-800/60 text-slate-400 border-slate-700'
                        }`}
                      >
                        4. RESOLVED
                      </div>
                    </div>

                    {/* Response Action Buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                      <div className="flex items-center space-x-2">
                        {inc.status === 'ACTIVE' && (
                          <button
                            onClick={() => acknowledgeIncident(inc.id, `Officer ${user?.name} acknowledged alert.`)}
                            className="px-3.5 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-black text-xs shadow"
                          >
                            Acknowledge Alert
                          </button>
                        )}

                        {inc.latitude && inc.longitude && (
                          <button
                            onClick={() => setMapFocusCoords([inc.latitude, inc.longitude])}
                            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center space-x-1"
                            title="Focus on Map"
                          >
                            <MapPin className="w-3.5 h-3.5 text-red-400" />
                            <span>Locate</span>
                          </button>
                        )}
                        {inc.status !== 'RESPONDING' && (
                          <button
                            onClick={() => updateIncidentStatus(inc.id, 'RESPONDING', 'Security patrol en route to station.')}
                            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow flex items-center space-x-1"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            <span>En Route / Responding</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => handleOpenResolveModal(inc, 'FALSE_ALARM')}
                          className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                        >
                          False Alarm
                        </button>
                        <button
                          onClick={() => handleOpenResolveModal(inc, 'RESOLVED')}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow flex items-center space-x-1"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                          <span>Mark Resolved</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Tactical Map & Camera Feed */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black uppercase tracking-wider text-slate-200 flex items-center space-x-2">
              <Navigation className="w-4 h-4 text-indigo-400" />
              <span>Tactical Campus Map</span>
            </h3>
            <span className="text-xs text-slate-400">SOC Checkpoints & Stations</span>
          </div>

          <CampusMap
            devices={allDevices}
            activeIncidents={activeIncidents}
            onTriggerTest={deviceId => triggerTestPanic(deviceId)}
            focusCoords={mapFocusCoords}
            heightClass="h-[460px]"
          />

          {/* Quick Reaction Contacts */}
          <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Emergency Dispatch Speed Dials
            </h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <a
                href="tel:5559110001"
                className="p-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 flex items-center space-x-2 text-slate-200"
              >
                <PhoneCall className="w-4 h-4 text-red-400" />
                <div>
                  <div className="font-bold">SOC Command</div>
                  <div className="text-[10px] text-slate-400">Ext 101</div>
                </div>
              </a>

              <a
                href="tel:5559110003"
                className="p-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 flex items-center space-x-2 text-slate-200"
              >
                <PhoneCall className="w-4 h-4 text-emerald-400" />
                <div>
                  <div className="font-bold">Campus EMT</div>
                  <div className="text-[10px] text-slate-400">Ext 108</div>
                </div>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Resolve Incident Modal */}
      {resolvingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-white">
              {resolveType === 'RESOLVED' ? 'Complete Incident Resolution' : 'Log False Alarm / Accidental Press'}
            </h3>
            <p className="text-xs text-slate-400">
              This action will reset the station buzzer, archive the camera recording, and record response metrics.
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Resolution Summary Notes *</label>
              <textarea
                rows={3}
                value={resolutionNotes}
                onChange={e => setResolutionNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                onClick={() => setResolvingId(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmResolve}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                Confirm Resolution
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
