import React from 'react';
import { ShieldAlert, UserCheck, Cpu } from 'lucide-react';
import type { AppMode } from '../config/appMode';
import { AdminNavbar } from './navigation/AdminNavbar';
import { SecurityNavbar } from './navigation/SecurityNavbar';
import { StudentNavbar } from './navigation/StudentNavbar';

interface NavbarProps {
  activeMode: AppMode;
  onOpenSimulator: () => void;
  onOpenLoginModal: () => void;
  onOpenReportModal: () => void;
  onNavigateHome?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeMode,
  onOpenSimulator,
  onOpenLoginModal,
  onOpenReportModal,
  onNavigateHome
}) => {
  if (activeMode === 'security') {
    return (
      <SecurityNavbar
        onOpenSimulator={onOpenSimulator}
        onOpenLoginModal={onOpenLoginModal}
        onNavigateHome={onNavigateHome}
      />
    );
  }

  if (activeMode === 'student') {
    return (
      <StudentNavbar
        onOpenReportModal={onOpenReportModal}
        onOpenLoginModal={onOpenLoginModal}
        onNavigateHome={onNavigateHome}
      />
    );
  }

  if (activeMode === 'admin') {
    return (
      <AdminNavbar
        onOpenSimulator={onOpenSimulator}
        onOpenLoginModal={onOpenLoginModal}
        onNavigateHome={onNavigateHome}
      />
    );
  }

  // Neutral Landing Hub navbar when unauthenticated on '/'
  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur border-b border-slate-800 text-white shadow-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-rose-600 to-emerald-600 flex items-center justify-center shadow-lg border border-white/20">
            <ShieldAlert className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-lg sm:text-xl font-black tracking-tight text-white">
                CampusShield
              </span>
              <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                CAMPUS SAFETY SUITE
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium hidden sm:block">
              Sign in with your College ID to access your role portal
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={onOpenSimulator}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white text-xs font-bold shadow-lg shadow-red-900/30 flex items-center space-x-1.5 border border-red-500/40"
          >
            <Cpu className="w-4 h-4" />
            <span className="hidden sm:inline">Hardware Simulator</span>
          </button>

          <button
            onClick={onOpenLoginModal}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center space-x-1.5"
          >
            <UserCheck className="w-4 h-4" />
            <span>Sign In (College ID)</span>
          </button>
        </div>
      </div>
    </header>
  );
};
