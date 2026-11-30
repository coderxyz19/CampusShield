import React from 'react';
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

  // Default to AdminNavbar for admin mode or fallback
  return (
    <AdminNavbar
      onOpenSimulator={onOpenSimulator}
      onOpenLoginModal={onOpenLoginModal}
      onNavigateHome={onNavigateHome}
    />
  );
};
