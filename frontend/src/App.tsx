import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { EmergencyProvider } from './context/EmergencyContext';
import { useAppRouter } from './config/router';
import { getModeForRole } from './config/appMode';
import { Navbar } from './components/Navbar';
import { EmergencyAlertBanner } from './components/EmergencyAlertBanner';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { BackgroundAlertBanner } from './components/BackgroundAlertBanner';
import { HardwareSimulator } from './components/HardwareSimulator';
import { syncExistingPushSubscription, setupPushWakeBehavior } from './services/pushClient';
import { RoleGuard } from './components/RoleGuard';
import { AdminDashboard } from './views/AdminDashboard';
import { SecurityDashboard } from './views/SecurityDashboard';
import { StudentView } from './views/StudentView';
import { ModeLandingHub } from './views/ModeLandingHub';
import { LoginModal } from './views/LoginModal';
import { ReportIncidentModal } from './components/ReportIncidentModal';
import { ServerConnectionModal } from './components/ServerConnectionModal';

const AppContent: React.FC = () => {
  const { user, isLoading } = useAuth();
  const { mode, isFixedTarget, switchMode } = useAppRouter();
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isServerModalOpen, setIsServerModalOpen] = useState(false);

  // Strictly route authenticated users to their role's dedicated portal only
  useEffect(() => {
    if (isLoading || !user || isFixedTarget) return;
    const roleMode = getModeForRole(user.role);
    if (mode !== roleMode) {
      switchMode(roleMode);
    }
  }, [user, isLoading, mode, isFixedTarget, switchMode]);

  // Dynamic document title based on active mode
  useEffect(() => {
    if (mode === 'admin') {
      document.title = 'CampusShield – Administrator Console';
    } else if (mode === 'security') {
      document.title = 'CampusShield – Security Operations Center (SOC)';
    } else if (mode === 'student') {
      document.title = 'CampusShield – Student & Faculty SOS';
    } else {
      document.title = 'CampusShield – Campus Emergency Response Suite';
    }
  }, [mode]);

  // Hook closed-app Web Push wake & deep-link ringing once on mount
  useEffect(() => {
    setupPushWakeBehavior();
  }, []);

  // Keep already-granted device Web Push subscription synced with active portal & logged-in user
  useEffect(() => {
    if (isLoading) return;
    void syncExistingPushSubscription(mode);
  }, [isLoading, user?.id, user?.role, mode]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-red-600 selection:text-white">
      {/* Mode-Specific Navbar */}
      <Navbar
        activeMode={mode}
        onOpenSimulator={() => setIsSimulatorOpen(true)}
        onOpenLoginModal={() => setIsLoginModalOpen(true)}
        onOpenReportModal={() => setIsReportModalOpen(true)}
        onOpenServerModal={() => setIsServerModalOpen(true)}
        onNavigateHome={() => switchMode('all')}
      />

      {/* Real-time Emergency Alert Banner (Active Across All App Modes) */}
      <EmergencyAlertBanner onOpenLoginModal={() => setIsLoginModalOpen(true)} />

      {/* In-App PWA Install Banner (Android / Chrome & iOS Safari) */}
      <PwaInstallBanner mode={mode} />

      {/* Closed-App Background Ring / Web Push Prompt Banner */}
      <BackgroundAlertBanner mode={mode} />

      {/* Main Content Area: Enforce Role Guard per Mode */}
      <main className="flex-1">
        {mode === 'admin' ? (
          <RoleGuard
            mode="admin"
            onOpenLoginModal={() => setIsLoginModalOpen(true)}
            onSwitchMode={switchMode}
          >
            <AdminDashboard />
          </RoleGuard>
        ) : mode === 'security' ? (
          <RoleGuard
            mode="security"
            onOpenLoginModal={() => setIsLoginModalOpen(true)}
            onSwitchMode={switchMode}
          >
            <SecurityDashboard />
          </RoleGuard>
        ) : mode === 'student' ? (
          <RoleGuard
            mode="student"
            onOpenLoginModal={() => setIsLoginModalOpen(true)}
            onSwitchMode={switchMode}
          >
            <StudentView />
          </RoleGuard>
        ) : (
          /* Landing Hub for 'all' mode / route '/' */
          <ModeLandingHub
            onSelectMode={targetMode => switchMode(targetMode)}
            onOpenSimulator={() => setIsSimulatorOpen(true)}
            onOpenLoginModal={() => setIsLoginModalOpen(true)}
          />
        )}
      </main>

      {/* Floating Bottom Quick Panic Test Button (Signed-in Admin/Security only) */}
      {user && ['admin', 'security'].includes(user.role) && (
        <div className="fixed bottom-4 right-4 z-30">
          <button
            onClick={() => setIsSimulatorOpen(true)}
            className="p-3.5 rounded-full bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white shadow-2xl shadow-red-900/60 border-2 border-red-400/60 flex items-center space-x-2 font-black text-xs uppercase tracking-wider transform hover:scale-105 active:scale-95 transition-all"
            title="Open Virtual Panic Button Hardware Box"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-300 animate-ping" />
            <span className="hidden sm:inline">TEST HARDWARE PANIC BUTTON</span>
            <span className="sm:hidden">PANIC BOX</span>
          </button>
        </div>
      )}

      {/* Virtual IoT Panic Button Box Modal */}
      <HardwareSimulator
        isOpen={isSimulatorOpen}
        onClose={() => setIsSimulatorOpen(false)}
        defaultDeviceId="PB002"
      />

      {/* Sign In / Sign Up Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        mode={mode}
        onOpenServerModal={() => setIsServerModalOpen(true)}
        onAuthenticated={loggedInUser => {
          if (!isFixedTarget) {
            switchMode(getModeForRole(loggedInUser.role));
          }
        }}
      />

      {/* Student SOS Incident Report Modal */}
      <ReportIncidentModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
      />

      {/* Shared Backend Server Sync Modal */}
      <ServerConnectionModal
        isOpen={isServerModalOpen}
        onClose={() => setIsServerModalOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <EmergencyProvider>
        <AppContent />
      </EmergencyProvider>
    </AuthProvider>
  );
}
