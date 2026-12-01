import React from 'react';
import { ShieldX, Lock, KeyRound, ArrowRight, UserCheck, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AppMode } from '../config/appMode';
import { MODES_CONFIG } from '../config/appMode';

interface RoleGuardProps {
  mode: 'admin' | 'security' | 'student';
  children: React.ReactNode;
  onOpenLoginModal: () => void;
  onSwitchMode?: (targetMode: AppMode) => void;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  mode,
  children,
  onOpenLoginModal,
  onSwitchMode
}) => {
  const { user, isLoading, switchDemoRole } = useAuth();
  const modeConfig = MODES_CONFIG[mode];

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs uppercase font-mono tracking-widest text-slate-400">
          Verifying Role Clearance for {modeConfig.name}...
        </p>
      </div>
    );
  }

  // If user is not logged in
  if (!user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mx-auto text-indigo-400 shadow-xl">
            <Lock className="w-8 h-8" />
          </div>

          <div>
            <span className="text-[10px] font-mono uppercase font-bold tracking-widest px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              {modeConfig.badge} ACCESS
            </span>
            <h2 className="text-xl font-black text-white mt-2">Authentication Required</h2>
            <p className="text-xs text-slate-400 mt-1">
              Please sign in to access the {modeConfig.shortTitle}.
            </p>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              onClick={onOpenLoginModal}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white font-bold text-xs shadow-lg shadow-indigo-950/60 flex items-center justify-center space-x-2 transition-all"
            >
              <KeyRound className="w-4 h-4" />
              <span>Sign In / Register with College ID</span>
            </button>

            <button
              onClick={() => switchDemoRole(mode === 'admin' ? 'admin' : mode === 'security' ? 'security' : 'student')}
              className="w-full py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 flex items-center justify-center space-x-2 transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              <span>Try Demo Account ({modeConfig.defaultBadge})</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Check role authorization
  const isAuthorized = modeConfig.allowedRoles.includes(user.role);

  if (!isAuthorized) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-slate-900 border-2 border-red-900/60 rounded-3xl p-8 text-center space-y-6 shadow-2xl relative overflow-hidden">
          {/* Top alert ribbon */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-600 via-rose-500 to-red-600" />

          <div className="w-16 h-16 rounded-2xl bg-red-950/80 border border-red-700/80 flex items-center justify-center mx-auto text-red-400 shadow-xl shadow-red-950/50">
            <ShieldX className="w-8 h-8 animate-pulse" />
          </div>

          <div>
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-red-950 text-red-300 border border-red-800 text-xs font-mono font-bold">
              <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              <span>ROLE CLEARANCE RESTRICTION</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white mt-2">
              Access Restricted to {modeConfig.name}
            </h2>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              You are currently logged in as <strong className="text-white">{user.name}</strong>
              {user.college_id ? (
                <span className="font-mono text-slate-300"> ({user.college_id})</span>
              ) : null}{' '}
              with role{' '}
              <span className="font-mono px-1.5 py-0.5 rounded bg-slate-800 text-yellow-300 border border-slate-700 uppercase text-[11px]">
                {user.role}
              </span>
              . This portal strictly requires one of the following permissions:{' '}
              <strong className="text-slate-200">[{modeConfig.allowedRoles.join(', ')}]</strong>.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-left text-xs space-y-2 text-slate-300 font-mono">
            <div className="text-slate-500 uppercase tracking-widest text-[10px] font-bold">Security Audit Log</div>
            <div className="text-[11px]">Target App Mode: <span className="text-indigo-400">{mode.toUpperCase()}</span></div>
            <div className="text-[11px]">College ID: <span className="text-slate-200">{user.college_id || user.badge_number || user.email}</span></div>
            <div className="text-[11px]">Your Account Role: <span className="text-red-400">{user.role.toUpperCase()}</span></div>
            <div className="text-[11px]">Required Roles: <span className="text-emerald-400">{modeConfig.allowedRoles.join(' / ').toUpperCase()}</span></div>
          </div>

          <div className="space-y-2 pt-1">
            <button
              onClick={onOpenLoginModal}
              className="w-full py-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs shadow-lg shadow-red-900/40 flex items-center justify-center space-x-2 transition-all"
            >
              <KeyRound className="w-4 h-4" />
              <span>Sign In / Register {mode.toUpperCase()} College ID</span>
            </button>

            <button
              onClick={() => switchDemoRole(mode === 'admin' ? 'admin' : mode === 'security' ? 'security' : 'student')}
              className="w-full py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors"
            >
              Switch to Demo {mode.toUpperCase()} Account ({modeConfig.defaultBadge})
            </button>

            {onSwitchMode && (
              <button
                onClick={() => onSwitchMode(user.role === 'security' ? 'security' : 'student')}
                className="w-full py-2 rounded-2xl text-slate-400 hover:text-white text-xs flex items-center justify-center space-x-1"
              >
                <span>Navigate to your authorized {user.role.toUpperCase()} portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Authorized: render the mode view
  return <>{children}</>;
};
