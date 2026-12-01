import React from 'react';
import { ShieldAlert, UserCheck } from 'lucide-react';
import type { AppMode } from '../config/appMode';
import { useAuth } from '../context/AuthContext';
import { AdminNavbar } from './navigation/AdminNavbar';
import { SecurityNavbar } from './navigation/SecurityNavbar';
import { StudentNavbar } from './navigation/StudentNavbar';

interface NavbarProps {
  activeMode: AppMode;
  onOpenSimulator: () => void;
  onOpenLoginModal: () => void;
  onOpenReportModal: () => void;
  onOpenServerModal?: () => void;
  onNavigateHome?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeMode,
  onOpenSimulator,
  onOpenLoginModal,
  onOpenReportModal,
  onOpenServerModal,
  onNavigateHome
}) => {
  const { user } = useAuth();

  if (user && activeMode === 'security') {
    return (
      <SecurityNavbar
        onOpenSimulator={onOpenSimulator}
        onOpenLoginModal={onOpenLoginModal}
        onOpenServerModal={onOpenServerModal}
        onNavigateHome={onNavigateHome}
      />
    );
  }

  if (user && activeMode === 'student') {
    return (
      <StudentNavbar
        onOpenReportModal={onOpenReportModal}
        onOpenLoginModal={onOpenLoginModal}
        onOpenServerModal={onOpenServerModal}
        onNavigateHome={onNavigateHome}
      />
    );
  }

  if (user && activeMode === 'admin') {
    return (
      <AdminNavbar
        onOpenSimulator={onOpenSimulator}
        onOpenLoginModal={onOpenLoginModal}
        onOpenServerModal={onOpenServerModal}
        onNavigateHome={onNavigateHome}
      />
    );
  }

  // Clean unauthenticated header (shown on sign-out and before login; no role badges, Mode Hub, or Report SOS)
  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur border-b border-slate-800 text-white shadow-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-rose-600 to-emerald-600 flex items-center justify-center shadow-lg border border-white/20">
            <ShieldAlert className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="text-lg sm:text-xl font-black tracking-tight text-white">
              CampusShield
            </span>
            <p className="text-[11px] text-slate-400 font-medium hidden sm:block">
              Sign in with your College ID to access your portal
            </p>
          </div>
        </div>

        <button
          onClick={onOpenLoginModal}
          className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center space-x-1.5"
        >
          <UserCheck className="w-4 h-4" />
          <span>Sign In (College ID)</span>
        </button>
      </div>
    </header>
  );
};
