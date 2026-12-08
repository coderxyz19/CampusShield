import React, { useState } from 'react';
import {
  Shield,
  AlertTriangle,
  LogOut,
  ChevronDown,
  LayoutGrid,
  Bell,
  HeartHandshake,
  Server,
  Volume2,
  VolumeX
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useEmergency } from '../../context/EmergencyContext';
import { isFixedBuildTarget } from '../../config/appMode';
import { BackgroundPushButton } from '../BackgroundPushButton';

interface StudentNavbarProps {
  onOpenReportModal: () => void;
  onOpenLoginModal: () => void;
  onOpenServerModal?: () => void;
  onNavigateHome?: () => void;
}

export const StudentNavbar: React.FC<StudentNavbarProps> = ({
  onOpenReportModal,
  onOpenLoginModal,
  onOpenServerModal,
  onNavigateHome
}) => {
  const { user, logout } = useAuth();
  const {
    activeIncidents,
    notificationHistory,
    socketConnected,
    isStandalone,
    isAudioMutedState,
    toggleMute,
    isSirenPlaying
  } = useEmergency();

  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);

  const activeCount = activeIncidents.filter(i =>
    ['ACTIVE', 'ACKNOWLEDGED', 'RESPONDING'].includes(i.status)
  ).length;
  const isFixed = isFixedBuildTarget();

  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur border-b border-emerald-900/40 text-white shadow-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand / Logo */}
        <div className="flex items-center space-x-3">
          <div className="relative">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 via-teal-700 to-slate-900 flex items-center justify-center shadow-lg shadow-emerald-950/60 border border-emerald-400/30">
              <Shield className="w-6 h-6 text-emerald-300" />
            </div>
            {activeCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-4 w-4 bg-red-600 text-[10px] font-bold text-white items-center justify-center">
                  {activeCount}
                </span>
              </span>
            )}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-lg sm:text-xl font-black tracking-tight text-white">
                CampusShield
              </span>
              <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center space-x-1">
                <HeartHandshake className="w-2.5 h-2.5" />
                <span>STUDENT SOS</span>
              </span>
            </div>
            <p className="text-[11px] text-emerald-200/80 font-medium hidden sm:block">
              Student & Faculty Personal Safety Companion
            </p>
          </div>
        </div>

        {/* Center / Return to Mode Hub only when unauthenticated */}
        {!isFixed && !user && onNavigateHome && (
          <div className="hidden md:flex items-center">
            <button
              onClick={onNavigateHome}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-[11px] font-semibold flex items-center space-x-1 transition-colors"
              title="Return to Mode Hub"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-emerald-400" />
              <span>Mode Hub</span>
            </button>
          </div>
        )}

        {/* Right Action Icons */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          <BackgroundPushButton mode="student" />
          <button
            type="button"
            onClick={toggleMute}
            className={`p-2 rounded-lg border transition-all ${
              isSirenPlaying
                ? 'bg-red-600 border-red-500 text-white animate-pulse'
                : isAudioMutedState
                ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                : 'bg-slate-800 border-slate-700 text-emerald-400 hover:text-emerald-300'
            }`}
            title={isAudioMutedState ? 'Emergency Buzzer Muted (Click to Arm)' : 'Emergency Buzzer Armed'}
          >
            {isAudioMutedState ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {!socketConnected && onOpenServerModal && (
            <button
              type="button"
              onClick={onOpenServerModal}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-amber-950/60 hover:bg-amber-900/70 border border-amber-600/80 text-amber-300 text-[11px] font-mono font-bold"
              title="Connect to shared server so Security & Admin receive your SOS alerts"
            >
              <Server className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{isStandalone ? 'LOCAL ONLY • SYNC SERVER' : 'SYNC SERVER'}</span>
              <span className="md:hidden">SYNC</span>
            </button>
          )}
          {/* Quick SOS Trigger Button */}
          <button
            onClick={onOpenReportModal}
            className="px-3 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white text-xs font-black shadow-lg shadow-red-900/40 flex items-center space-x-1.5 transition-all transform active:scale-95 border border-red-500/40 animate-pulse"
          >
            <AlertTriangle className="w-4 h-4 text-yellow-300" />
            <span>REPORT SOS</span>
          </button>

          {/* Notifications Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowNotifMenu(!showNotifMenu)}
              className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-colors relative"
            >
              <Bell className="w-4 h-4" />
              {notificationHistory.length > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
              )}
            </button>

            {showNotifMenu && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-3 z-50">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-2">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Campus Alerts</h4>
                  <span className="text-[10px] text-slate-400">{notificationHistory.length} alerts</span>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-2">
                  {notificationHistory.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-4">No campus alerts in your zone.</p>
                  ) : (
                    notificationHistory.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-slate-800/80 border border-red-900/40 text-xs text-slate-200 space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-red-400 flex items-center space-x-1">
                            <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
                            <span>{item.deviceId}</span>
                          </span>
                          <span className="text-[10px] text-slate-400">{item.timestamp}</span>
                        </div>
                        <p className="text-slate-300">{item.location}</p>
                        <div className="text-[11px] text-amber-300 font-medium">{item.action}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Student Profile Dropdown */}
          <div className="relative">
            {user ? (
              <div>
                <button
                  onClick={() => setShowUserDropdown(!showUserDropdown)}
                  className="flex items-center space-x-2 p-1.5 sm:px-3 sm:py-1.5 rounded-lg bg-slate-800 border border-slate-700 hover:border-slate-600 transition-colors"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-600 flex items-center justify-center text-xs font-bold text-white">
                    {user.name.charAt(0)}
                  </div>
                  <div className="hidden lg:block text-left text-xs">
                    <p className="font-semibold text-slate-200 truncate max-w-[120px]">{user.name}</p>
                    <p className="text-[10px] text-emerald-400 uppercase tracking-wider font-mono">
                      {user.college_id || user.badge_number || user.zone || 'Central Campus'}
                    </p>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {showUserDropdown && (
                  <div className="absolute right-0 mt-2 w-60 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-2 z-50">
                    <div className="px-3 py-2 border-b border-slate-800 text-xs">
                      <p className="font-bold text-white">{user.name}</p>
                      <p className="text-slate-400 text-[11px] truncate font-mono">
                        ID: {user.college_id || user.badge_number || user.email}
                      </p>
                      <div className="mt-1 flex items-center space-x-1.5">
                        <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-mono text-[10px]">
                          {user.department || user.role.toUpperCase()}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                          {user.zone}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 space-y-1">
                      {onOpenServerModal && (
                        <button
                          onClick={() => {
                            setShowUserDropdown(false);
                            onOpenServerModal();
                          }}
                          className="w-full text-left px-3 py-2 text-xs rounded hover:bg-slate-800 text-amber-300 flex items-center space-x-2"
                        >
                          <Server className="w-3.5 h-3.5" />
                          <span>Shared Server Sync</span>
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setShowUserDropdown(false);
                          onOpenLoginModal();
                        }}
                        className="w-full text-left px-3 py-2 text-xs rounded hover:bg-slate-800 text-emerald-300 flex items-center space-x-2"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Switch College ID / Role</span>
                      </button>
                      <button
                        onClick={() => {
                          logout();
                          setShowUserDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 text-xs rounded hover:bg-red-950/40 text-red-400 flex items-center space-x-2"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out of Student SOS</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={onOpenLoginModal}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
