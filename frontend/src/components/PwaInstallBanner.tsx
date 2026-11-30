import React, { useState, useEffect } from 'react';
import { Download, Share2, PlusSquare, X, Smartphone, Check } from 'lucide-react';
import type { AppMode } from '../config/appMode';
import { MODES_CONFIG } from '../config/appMode';
import { isStandalone, isIOS, triggerNativeInstall, subscribeInstallState } from '../pwa';

interface PwaInstallBannerProps {
  mode: AppMode;
}

export const PwaInstallBanner: React.FC<PwaInstallBannerProps> = ({ mode }) => {
  const [canInstall, setCanInstall] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [installedSuccess, setInstalledSuccess] = useState(false);

  const activeMode = mode === 'all' ? 'student' : mode;
  const config = MODES_CONFIG[activeMode] || MODES_CONFIG.student;
  const ios = isIOS();
  const standalone = isStandalone();

  useEffect(() => {
    // Check if user already dismissed for this portal in this session
    const dismissed = sessionStorage.getItem(`cs_pwa_dismiss_${mode}`);
    if (dismissed) {
      setIsDismissed(true);
    }

    const unsubscribe = subscribeInstallState((available) => {
      setCanInstall(available);
    });

    return unsubscribe;
  }, [mode]);

  // Hide banner if running in standalone mode (already installed) or dismissed
  if (standalone || isDismissed) {
    return null;
  }

  // Only show if Android beforeinstallprompt is ready OR on iOS Safari
  if (!canInstall && !ios) {
    return null;
  }

  const handleInstallClick = async () => {
    if (ios) {
      setShowIosGuide(!showIosGuide);
      return;
    }

    const result = await triggerNativeInstall();
    if (result === 'accepted') {
      setInstalledSuccess(true);
      setTimeout(() => setIsDismissed(true), 2500);
    }
  };

  const handleDismiss = () => {
    sessionStorage.setItem(`cs_pwa_dismiss_${mode}`, 'true');
    setIsDismissed(true);
  };

  const themeStyles = {
    admin: {
      border: 'border-indigo-600/70',
      badge: 'bg-indigo-950 text-indigo-300 border-indigo-700/80',
      btn: 'bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 shadow-indigo-900/50',
      iconBg: 'bg-indigo-600/20 text-indigo-400'
    },
    security: {
      border: 'border-red-600/70',
      badge: 'bg-red-950 text-red-300 border-red-700/80',
      btn: 'bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 shadow-red-900/50',
      iconBg: 'bg-red-600/20 text-red-400'
    },
    student: {
      border: 'border-emerald-600/70',
      badge: 'bg-emerald-950 text-emerald-300 border-emerald-700/80',
      btn: 'bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 shadow-emerald-900/50',
      iconBg: 'bg-emerald-600/20 text-emerald-400'
    }
  }[activeMode];

  return (
    <aside
      aria-label="Install CampusShield App"
      className="mx-auto max-w-4xl px-4 pt-3 pb-1"
    >
      <div
        className={`relative overflow-hidden rounded-2xl bg-slate-900/95 p-4 border shadow-2xl backdrop-blur transition-all ${themeStyles.border}`}
      >
        {/* Success Feedback */}
        {installedSuccess ? (
          <div className="flex items-center space-x-3 py-1 text-emerald-400 font-bold text-xs">
            <Check className="w-5 h-5 text-emerald-400" />
            <span>CampusShield installed successfully! Look for it on your home screen.</span>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {/* Left: App Identity */}
            <div className="flex items-center space-x-3">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border border-white/10 ${themeStyles.iconBg}`}>
                <Smartphone className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-2">
                  <span className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${themeStyles.badge}`}>
                    {config.badge} PWA
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium hidden xs:inline">
                    Standalone Mobile App
                  </span>
                </div>
                <h3 className="text-sm font-black text-white truncate mt-0.5">
                  Install {config.name}
                </h3>
                <p className="text-xs text-slate-400">
                  {ios
                    ? 'Install directly on iOS home screen without App Store.'
                    : '1-tap install on your phone for instant panic trigger & offline alerts.'}
                </p>
              </div>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center space-x-2 shrink-0 self-end sm:self-center">
              <button
                onClick={handleInstallClick}
                className={`px-4 py-2 rounded-xl text-white font-bold text-xs shadow-lg flex items-center space-x-1.5 active:scale-95 transition-all ${themeStyles.btn}`}
              >
                {ios ? <Share2 className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                <span>{ios ? 'How to Install on iOS' : 'Install App'}</span>
              </button>

              <button
                onClick={handleDismiss}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                title="Dismiss"
                aria-label="Dismiss install banner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* iOS Step-by-Step Safari Instructions Drawer */}
        {ios && showIosGuide && (
          <div className="mt-3 pt-3 border-t border-slate-800 text-xs text-slate-300 space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
            <p className="font-bold text-white flex items-center space-x-1.5">
              <span>📱 How to install on your iPhone / iPad:</span>
            </p>
            <ol className="list-decimal list-inside space-y-1 text-slate-300 text-[11px] leading-relaxed">
              <li>
                Tap the <strong className="text-white">Share</strong> button{' '}
                <Share2 className="w-3.5 h-3.5 inline text-sky-400 -mt-0.5" /> at the bottom of Safari.
              </li>
              <li>
                Scroll down in the action sheet and tap{' '}
                <strong className="text-white">Add to Home Screen</strong>{' '}
                <PlusSquare className="w-3.5 h-3.5 inline text-emerald-400 -mt-0.5" />.
              </li>
              <li>
                Confirm the title <strong className="text-white">{config.shortTitle}</strong> and tap{' '}
                <strong className="text-indigo-400">Add</strong> in the top-right corner.
              </li>
            </ol>
          </div>
        )}
      </div>
    </aside>
  );
};
