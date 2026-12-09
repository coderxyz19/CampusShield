import React from 'react';
import {
  ShieldAlert,
  Shield,
  Siren,
  ArrowRight,
  Activity,
  Cpu,
  Radio,
  IdCard,
  LogOut,
  UserCheck,
  Smartphone,
  Download
} from 'lucide-react';
import { useEmergency } from '../context/EmergencyContext';
import { useAuth } from '../context/AuthContext';
import { getModeForRole, type AppMode } from '../config/appMode';
import { isNativeAlarmSupported } from '../services/pushClient';

interface ModeLandingHubProps {
  onSelectMode: (mode: AppMode) => void;
  onOpenSimulator: () => void;
  onOpenLoginModal: () => void;
}

export const ModeLandingHub: React.FC<ModeLandingHubProps> = ({
  onSelectMode,
  onOpenSimulator,
  onOpenLoginModal
}) => {
  const { allDevices, activeIncidents, socketConnected, isStandalone } = useEmergency();
  const { user, logout } = useAuth();
  const standalone = isStandalone;
  const allowedRoleMode = user ? getModeForRole(user.role) : null;

  const activeEmergencies = activeIncidents.filter(i =>
    ['ACTIVE', 'ACKNOWLEDGED', 'RESPONDING'].includes(i.status)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Hero Banner */}
      <div className="text-center space-y-4 max-w-3xl mx-auto">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-xs font-mono text-slate-300">
          <Activity className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
          <span>MULTI-MODE CAMPUS EMERGENCY ARCHITECTURE</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
          CampusShield Response Suite
        </h1>

        <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
          Select an application mode below to launch the dedicated portal with its specific landing route,
          navigation, and role-based access guard. All modes share the unified real-time backend and database.
        </p>

        {/* Live System Status Strip */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-xs font-mono text-slate-400">
          <span className="flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-slate-900 border border-slate-800">
            <Radio className={`w-3.5 h-3.5 ${socketConnected ? 'text-emerald-400 animate-pulse' : standalone ? 'text-indigo-400' : 'text-amber-400'}`} />
            <span>{standalone ? 'Mode: STANDALONE BROWSER' : `WebSocket: ${socketConnected ? 'ONLINE' : 'CONNECTING'}`}</span>
          </span>
          <span className="flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-slate-900 border border-slate-800">
            <Cpu className="w-3.5 h-3.5 text-indigo-400" />
            <span>Stations: {allDevices.length} Registered</span>
          </span>
          <span className={`flex items-center space-x-1.5 px-3 py-1 rounded-xl border ${
            activeEmergencies.length > 0
              ? 'bg-red-950/60 border-red-800 text-red-300 animate-pulse'
              : 'bg-slate-900 border-slate-800 text-slate-300'
          }`}>
            <span>Emergencies: {activeEmergencies.length} Active</span>
          </span>
        </div>

        {/* College ID Authentication Banner */}
        <div className="pt-2">
          {user ? (
            <div className="inline-flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-emerald-700/50 text-xs shadow-lg">
              <div className="flex items-center space-x-2 text-emerald-300 font-semibold">
                <UserCheck className="w-4 h-4 text-emerald-400" />
                <span>
                  Signed in as <strong className="text-white">{user.name}</strong>
                </span>
                <span className="font-mono px-2 py-0.5 rounded bg-slate-800 text-indigo-300 border border-slate-700">
                  ID: {user.college_id || user.badge_number || user.email}
                </span>
                <span className="font-mono uppercase px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                  {user.role}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={onOpenLoginModal}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold border border-slate-700"
                >
                  Switch ID
                </button>
                <button
                  onClick={logout}
                  className="px-2.5 py-1 rounded-lg bg-red-950/60 hover:bg-red-900/60 text-red-300 font-semibold border border-red-800/60 flex items-center space-x-1"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={onOpenLoginModal}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-950/70 transition-all"
            >
              <IdCard className="w-4 h-4" />
              <span>Sign In or Register with Your College ID (Student / Security / Admin)</span>
            </button>
          )}
        </div>
      </div>

      {/* ROLE-FILTERED APP MODES GRID */}
      <div className={`grid grid-cols-1 ${allowedRoleMode ? 'max-w-md mx-auto' : 'md:grid-cols-3'} gap-6`}>
        {/* MODE 1: ADMIN */}
        {(!allowedRoleMode || allowedRoleMode === 'admin') && (
        <div className="bg-slate-900/90 border-2 border-indigo-900/60 hover:border-indigo-500 rounded-3xl p-6 shadow-2xl flex flex-col justify-between transition-all hover:scale-[1.02] group relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
              ROUTE: /admin
            </span>
          </div>

          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-700 to-purple-800 flex items-center justify-center shadow-lg shadow-indigo-950/80 border border-indigo-400/40 text-white">
              <ShieldAlert className="w-7 h-7" />
            </div>

            <div>
              <span className="text-xs font-mono font-bold text-indigo-400 uppercase tracking-widest">
                Target: Administrators
              </span>
              <h2 className="text-xl font-black text-white mt-1 group-hover:text-indigo-300 transition-colors">
                Administrator Portal
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Centralized campus security operations: register physical panic buttons, set GPS map coordinates,
                access AES-256 encrypted recordings vault, review audit logs, and export incident CSVs.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 text-xs space-y-1.5 text-slate-300 font-mono">
              <div className="text-[11px] text-slate-500 uppercase tracking-wider font-bold">Access & Role Guard</div>
              <div>Allowed: <span className="text-indigo-400 font-bold">role: 'admin'</span></div>
              <div>Login: <span className="text-slate-200">Your Admin College ID</span></div>
              <div>Demo ID: <span className="text-slate-200">ADM-001 (Dr. Robert Hayes)</span></div>
            </div>
          </div>

          <div className="pt-6">
            <button
              onClick={() => onSelectMode('admin')}
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black tracking-wide shadow-lg shadow-indigo-950/80 flex items-center justify-center space-x-2 transition-all"
            >
              <span>Launch Administrator Mode</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        )}

        {/* MODE 2: SECURITY */}
        {(!allowedRoleMode || allowedRoleMode === 'security') && (
        <div className="bg-slate-900/90 border-2 border-red-900/60 hover:border-red-500 rounded-3xl p-6 shadow-2xl flex flex-col justify-between transition-all hover:scale-[1.02] group relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/40">
              ROUTE: /security
            </span>
          </div>

          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-red-600 to-rose-700 flex items-center justify-center shadow-lg shadow-red-950/80 border border-red-400/40 text-white">
              <Siren className="w-7 h-7 animate-pulse" />
            </div>

            <div>
              <span className="text-xs font-mono font-bold text-red-400 uppercase tracking-widest">
                Target: Security / Dispatch
              </span>
              <h2 className="text-xl font-black text-white mt-1 group-hover:text-red-300 transition-colors">
                SOC Command Center
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                High-urgency response console for patrol units and dispatchers: acoustic siren alerts, live incident
                stopwatch timer, response stepper (Active &rarr; Responding &rarr; Resolved), and tactical radar.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 text-xs space-y-1.5 text-slate-300 font-mono">
              <div className="text-[11px] text-slate-500 uppercase tracking-wider font-bold">Access & Role Guard</div>
              <div>Allowed: <span className="text-red-400 font-bold">role: 'security'</span></div>
              <div>Login: <span className="text-slate-200">Your Security College ID</span></div>
              <div>Demo ID: <span className="text-slate-200">SEC-101 (Officer Marcus Vance)</span></div>
            </div>
          </div>

          <div className="pt-6">
            <button
              onClick={() => onSelectMode('security')}
              className="w-full py-3.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white text-xs font-black tracking-wide shadow-lg shadow-red-950/80 flex items-center justify-center space-x-2 transition-all"
            >
              <span>Launch SOC Security Mode</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        )}

        {/* MODE 3: STUDENT / FACULTY */}
        {(!allowedRoleMode || allowedRoleMode === 'student') && (
        <div className="bg-slate-900/90 border-2 border-emerald-900/60 hover:border-emerald-500 rounded-3xl p-6 shadow-2xl flex flex-col justify-between transition-all hover:scale-[1.02] group relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
              ROUTE: /student
            </span>
          </div>

          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-700 to-slate-900 flex items-center justify-center shadow-lg shadow-emerald-950/80 border border-emerald-400/40 text-emerald-300">
              <Shield className="w-7 h-7" />
            </div>

            <div>
              <span className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-widest">
                Target: Students & Staff
              </span>
              <h2 className="text-xl font-black text-white mt-1 group-hover:text-emerald-300 transition-colors">
                Student & Faculty SOS
              </h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Mobile-first personal safety companion: 1-touch emergency SOS trigger, harassment/ragging/threat
                reporting, safe confirmation acknowledgements, emergency contacts directory, and safety SOPs.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 text-xs space-y-1.5 text-slate-300 font-mono">
              <div className="text-[11px] text-slate-500 uppercase tracking-wider font-bold">Access & Role Guard</div>
              <div>Allowed: <span className="text-emerald-400 font-bold">role: 'student', 'faculty'</span></div>
              <div>Login: <span className="text-slate-200">Your Student College ID</span></div>
              <div>Demo ID: <span className="text-slate-200">STU-2024-512 (Priya Patel)</span></div>
            </div>
          </div>

          <div className="pt-6">
            <button
              onClick={() => onSelectMode('student')}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black tracking-wide shadow-lg shadow-emerald-950/80 flex items-center justify-center space-x-2 transition-all"
            >
              <span>Launch Student SOS Mode</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        )}
      </div>

      {/* Android Native Closed-App Alarm APK Downloads */}
      {!isNativeAlarmSupported() && (
        <div className="p-6 rounded-3xl bg-gradient-to-br from-emerald-950/50 via-slate-900 to-slate-900 border border-emerald-700/50 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start space-x-3">
              <div className="p-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 shrink-0">
                <Smartphone className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-white">
                  Install Android Alarm APK (Rings Even When App Is Closed or Screen Locked)
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Browser PWAs cannot loop an alarm sound when completely closed. Install the native Android APK on
                  helper/guard/student phones so SOS alerts ring on the Android Alarm channel and vibrate continuously
                  until attended.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <a
              href="/downloads/CampusShield-Security.apk"
              download="CampusShield-Security.apk"
              className="py-2.5 px-4 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/50 text-red-200 text-xs font-bold flex items-center justify-center space-x-2"
            >
              <Download className="w-4 h-4 text-red-400" />
              <span>Security / Guard APK</span>
            </a>
            <a
              href="/downloads/CampusShield-Student.apk"
              download="CampusShield-Student.apk"
              className="py-2.5 px-4 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/50 text-emerald-200 text-xs font-bold flex items-center justify-center space-x-2"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>Student / Peer APK</span>
            </a>
            <a
              href="/downloads/CampusShield-Admin.apk"
              download="CampusShield-Admin.apk"
              className="py-2.5 px-4 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/50 text-indigo-200 text-xs font-bold flex items-center justify-center space-x-2"
            >
              <Download className="w-4 h-4 text-indigo-400" />
              <span>Admin APK</span>
            </a>
          </div>
        </div>
      )}

      {/* Hardware Simulator & Standalone Build Instructions Banner */}
      <div className="p-6 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start space-x-3">
            <div className="p-2.5 rounded-2xl bg-red-600/20 border border-red-500/40 text-red-400 shrink-0">
              <Cpu className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Virtual Hardware Panic Station Box (IoT Emulator)</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Simulate a physical button press on PB001–PB006 with Web Audio alarm siren, strobe, OLED display, and
                offline buffer.
              </p>
            </div>
          </div>

          <button
            onClick={onOpenSimulator}
            className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-lg shadow-red-950/60 flex items-center space-x-2 shrink-0 self-start md:self-auto"
          >
            <Cpu className="w-4 h-4" />
            <span>Open Virtual Hardware Box</span>
          </button>
        </div>

        {/* CLI instructions */}
        <div className="pt-3 border-t border-slate-800/80 text-xs font-mono text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span>Run individual build targets:</span>
          <div className="flex flex-wrap gap-2 text-[11px]">
            <code className="px-2 py-0.5 rounded bg-slate-950 text-indigo-300 border border-indigo-900/40">npm run dev:admin</code>
            <code className="px-2 py-0.5 rounded bg-slate-950 text-red-300 border border-red-900/40">npm run dev:security</code>
            <code className="px-2 py-0.5 rounded bg-slate-950 text-emerald-300 border border-emerald-900/40">npm run dev:student</code>
          </div>
        </div>
      </div>
    </div>
  );
};
