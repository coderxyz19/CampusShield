import React, { useEffect, useState } from 'react';
import { BellRing, BellOff, Volume2, CheckCircle2, AlertCircle, Loader2, Smartphone } from 'lucide-react';
import type { AppMode } from '../config/appMode';
import {
  subscribePushState,
  enableBackgroundPush,
  disableBackgroundPush,
  sendTestBackgroundPush,
  isNativeAlarmSupported,
  getNativeMonitorDiagnostics,
  getAndroidApkDownloadInfo,
  type NativeMonitorStatus,
  type PushClientState
} from '../services/pushClient';
import { startEmergencySiren, stopEmergencySiren } from '../services/soundService';

interface BackgroundPushButtonProps {
  mode: AppMode;
}

export const BackgroundPushButton: React.FC<BackgroundPushButtonProps> = ({ mode }) => {
  const [pushState, setPushState] = useState<PushClientState>({
    status: 'checking',
    endpoint: null,
    error: null,
    isBusy: false
  });
  const [showMenu, setShowMenu] = useState(false);
  const [testFeedback, setTestFeedback] = useState<string | null>(null);
  const [nativeDiagnostics, setNativeDiagnostics] = useState<NativeMonitorStatus | null>(null);

  useEffect(() => {
    return subscribePushState(setPushState);
  }, []);

  useEffect(() => {
    if (!showMenu || !isNativeAlarmSupported()) return;
    void getNativeMonitorDiagnostics().then(setNativeDiagnostics);
  }, [showMenu]);

  if (pushState.status === 'unsupported' || pushState.status === 'checking') {
    return null;
  }

  const isSubscribed = pushState.status === 'subscribed';
  const isDenied = pushState.status === 'denied';

  const handleEnable = async () => {
    setTestFeedback(null);
    const res = await enableBackgroundPush(mode);
    if (res.ok) {
      setTestFeedback('Background ring enabled! Close or minimize app and tap Test Ring.');
    }
  };

  const handleTest = async () => {
    // Start audible buzzer synchronously inside click handler BEFORE awaiting network fetch
    startEmergencySiren();
    const stopTimer = setTimeout(() => stopEmergencySiren(), 4500);
    setTestFeedback('Ringing test buzzer & sending background alert...');

    const res = await sendTestBackgroundPush();
    if (res.ok) {
      setTestFeedback('Test buzzer burst started (3 alerts over ~8s). Lock or minimize screen now to hear it repeat.');
    } else {
      clearTimeout(stopTimer);
      stopEmergencySiren();
      setTestFeedback(res.error || 'Test push failed.');
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          if (!isSubscribed && !isDenied) {
            void handleEnable();
          } else {
            setShowMenu(prev => !prev);
          }
        }}
        disabled={pushState.isBusy}
        className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
          isSubscribed
            ? 'bg-emerald-950/60 border-emerald-700/70 text-emerald-300 hover:bg-emerald-950'
            : isDenied
            ? 'bg-red-950/60 border-red-700/70 text-red-300 hover:bg-red-900/70'
            : 'bg-amber-950/60 border-amber-600/80 text-amber-300 hover:bg-amber-900/70 animate-pulse'
        }`}
        title={
          isSubscribed
            ? 'Background Push Alerts & Device Ring active (even when app is closed)'
            : 'Enable background push alerts so this device rings even when the app is closed'
        }
      >
        {pushState.isBusy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : isDenied ? (
          <BellOff className="w-3.5 h-3.5 text-red-400" />
        ) : (
          <BellRing className={`w-3.5 h-3.5 ${isSubscribed ? 'text-emerald-400' : 'text-amber-400'}`} />
        )}
        <span className="hidden md:inline">
          {isSubscribed ? 'BG Ring ON' : isDenied ? 'Alerts Blocked' : 'Enable BG Ring'}
        </span>
      </button>

      {showMenu && (
        <div className="absolute right-0 mt-2 w-72 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-3.5 z-50 text-left space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-xs font-black text-white flex items-center space-x-1.5">
              <BellRing className="w-4 h-4 text-emerald-400" />
              <span>Closed-App Ring & Alerts</span>
            </span>
            <button
              type="button"
              onClick={() => setShowMenu(false)}
              className="text-[11px] text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>

          {isDenied ? (
            <div className="p-2.5 rounded-lg bg-red-950/50 border border-red-800/70 text-[11px] text-red-200 flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>
                Notifications are blocked in your browser/device settings. Enable notifications for this site in Chrome/Safari settings, then reload.
              </span>
            </div>
          ) : (
            <>
              <div className="p-2 rounded-lg bg-emerald-950/40 border border-emerald-800/60 text-[11px] text-emerald-200 flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  {isNativeAlarmSupported()
                    ? 'Native Android Alarm Service is active. Rings continuously on the Alarm channel & vibrates even when app is closed.'
                    : 'Web Push notifications are active. For continuous alarm ringing when the browser is closed, install the Android APK below.'}
                </span>
              </div>

              {isNativeAlarmSupported() && nativeDiagnostics && (
                <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-slate-300 space-y-0.5">
                  <div>
                    Service: <strong className={nativeDiagnostics.running ? 'text-emerald-400' : 'text-amber-400'}>{nativeDiagnostics.running ? 'RUNNING' : 'STOPPED'}</strong>
                    {' • '}
                    Poll: <strong className={nativeDiagnostics.lastPollOk ? 'text-emerald-400' : 'text-amber-300'}>{nativeDiagnostics.lastPollOk ? 'OK' : nativeDiagnostics.lastPollError || 'WAITING'}</strong>
                  </div>
                  <div className="truncate text-slate-400">{nativeDiagnostics.backendUrl}</div>
                </div>
              )}

              <p className="text-[10px] text-slate-400 leading-relaxed">
                {isNativeAlarmSupported()
                  ? 'Keep Alarm volume up and set Battery to Unrestricted in Android App Info if needed.'
                  : 'Keep notification volume up in browser; open/minimized tabs play the continuous buzzer WAV.'}
              </p>

              <div className="flex items-center space-x-2 pt-1">
                <button
                  type="button"
                  onClick={handleTest}
                  className="flex-1 py-2 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center space-x-1.5"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Test Ring</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void disableBackgroundPush();
                    setShowMenu(false);
                  }}
                  className="py-2 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Turn Off
                </button>
              </div>
            </>
          )}

          {(testFeedback || pushState.error) && (
            <p className="text-[11px] text-amber-300 bg-slate-950/70 border border-slate-800 rounded-lg p-2">
              {testFeedback || pushState.error}
            </p>
          )}

          {!isNativeAlarmSupported() && (
            <a
              href={getAndroidApkDownloadInfo(mode).url}
              download={getAndroidApkDownloadInfo(mode).filename}
              className="w-full py-2 px-2.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold flex items-center justify-center space-x-1.5"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Download {getAndroidApkDownloadInfo(mode).label}</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
};
