import React, { useEffect, useState } from 'react';
import { BellRing, X, Loader2, Share2, CheckCircle2, Smartphone } from 'lucide-react';
import type { AppMode } from '../config/appMode';
import { isIOS, isStandalone } from '../pwa';
import {
  subscribePushState,
  enableBackgroundPush,
  isNativeAlarmSupported,
  getAndroidApkDownloadInfo,
  type PushClientState
} from '../services/pushClient';

interface BackgroundAlertBannerProps {
  mode: AppMode;
}

export const BackgroundAlertBanner: React.FC<BackgroundAlertBannerProps> = ({ mode }) => {
  const [pushState, setPushState] = useState<PushClientState>({
    status: 'checking',
    endpoint: null,
    error: null,
    isBusy: false
  });
  const [dismissed, setDismissed] = useState(
    () => typeof window !== 'undefined' && sessionStorage.getItem('cs_bg_push_banner_dismissed') === 'true'
  );
  const [justEnabled, setJustEnabled] = useState(false);

  useEffect(() => {
    return subscribePushState(setPushState);
  }, []);

  const iosNeedsInstall = isIOS() && !isStandalone();

  if (dismissed || justEnabled) {
    return null;
  }

  if (
    !iosNeedsInstall &&
    (pushState.status === 'checking' ||
      pushState.status === 'subscribed' ||
      pushState.status === 'unsupported')
  ) {
    return null;
  }

  const handleEnable = async () => {
    const res = await enableBackgroundPush(mode);
    if (res.ok) {
      setJustEnabled(true);
    }
  };

  const handleDismiss = () => {
    sessionStorage.setItem('cs_bg_push_banner_dismissed', 'true');
    setDismissed(true);
  };

  return (
    <aside
      aria-label="Enable Background Emergency Ring"
      className="mx-auto max-w-4xl px-4 pt-2 pb-1"
    >
      <div className="rounded-2xl bg-slate-900/95 border border-amber-500/50 p-3.5 shadow-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start sm:items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5 animate-pulse" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-black text-white">
              {iosNeedsInstall
                ? 'Install to Home Screen for Closed-App Ringing (iOS)'
                : pushState.status === 'denied'
                ? 'Background Emergency Alerts Are Blocked'
                : 'Ring Device Even When App Is Closed'}
            </h3>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {iosNeedsInstall ? (
                <>
                  On iPhone/iPad, tap <Share2 className="w-3 h-3 inline text-sky-400" /> <strong>Share</strong> →{' '}
                  <strong>Add to Home Screen</strong>, then open the installed icon to enable closed-app alerts.
                </>
              ) : pushState.status === 'denied' ? (
                'Notification permission is blocked. Enable Notifications in browser site settings so CampusShield can alert you when closed.'
              ) : (
                'Enable high-priority background push alerts so SOS emergencies ring & vibrate this device even if CampusShield is closed.'
              )}
            </p>
            {pushState.error && (
              <p className="text-[11px] text-rose-300 mt-1">{pushState.error}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
          {!isNativeAlarmSupported() && !isIOS() && (
            <a
              href={getAndroidApkDownloadInfo(mode).url}
              download={getAndroidApkDownloadInfo(mode).filename}
              className="px-3 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/50 text-emerald-300 font-bold text-xs flex items-center space-x-1.5"
              title="Install native Android APK for loud closed-app & screen-locked alarm ringing"
            >
              <Smartphone className="w-4 h-4" />
              <span>Android Alarm APK</span>
            </a>
          )}
          {!iosNeedsInstall && pushState.status !== 'denied' && (
            <button
              type="button"
              onClick={handleEnable}
              disabled={pushState.isBusy}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-black text-xs shadow-lg flex items-center space-x-1.5"
            >
              {pushState.isBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>Enable Background Ring</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Dismiss background alert banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
