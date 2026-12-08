import React, { useState } from 'react';
import { AlertOctagon, BellRing, MapPin, CheckCircle2, X, PowerOff, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { useEmergency } from '../context/EmergencyContext';
import { useAuth } from '../context/AuthContext';

interface EmergencyAlertBannerProps {
  onFocusMap?: (lat: number, lng: number) => void;
  onOpenLoginModal?: () => void;
}

export const EmergencyAlertBanner: React.FC<EmergencyAlertBannerProps> = ({
  onFocusMap,
  onOpenLoginModal
}) => {
  const {
    activeAlert,
    resolvedNotice,
    dismissAlertBanner,
    dismissResolvedNotice,
    acknowledgeIncident,
    resolveEmergency,
    isSirenPlaying,
    toggleSirenAudio
  } = useEmergency();
  const { user } = useAuth();
  const [isTurningOff, setIsTurningOff] = useState(false);

  if (!activeAlert && resolvedNotice) {
    return (
      <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800 text-white border-b border-emerald-500 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-2.5 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5 text-xs sm:text-sm font-bold">
            <ShieldCheck className="w-5 h-5 text-emerald-200 shrink-0" />
            <span>{resolvedNotice}</span>
          </div>
          <button
            onClick={dismissResolvedNotice}
            className="p-1 rounded-lg bg-black/20 hover:bg-black/30 text-emerald-100 hover:text-white"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (!activeAlert) return null;

  const canTurnOffSos =
    Boolean(user) &&
    (['security', 'admin'].includes(user!.role) ||
      (activeAlert.reportedByUserId != null && activeAlert.reportedByUserId === user!.id));

  const handleTurnOffSos = async () => {
    setIsTurningOff(true);
    try {
      await resolveEmergency(
        activeAlert.incidentId,
        `Emergency attended to and SOS turned off by ${user?.name || 'Responder'} (${user?.college_id || user?.role || ''}).`
      );
    } finally {
      setIsTurningOff(false);
    }
  };

  return (
    <div className="bg-gradient-to-r from-red-700 via-rose-700 to-red-800 text-white border-b-2 border-red-500 shadow-2xl emergency-glow transition-all">
      <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          {/* Alert Header & Content */}
          <div className="flex items-start space-x-3">
            <div className="p-2 rounded-xl bg-white/10 backdrop-blur border border-white/20 animate-bounce">
              <AlertOctagon className="w-6 h-6 text-yellow-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs uppercase tracking-widest font-black bg-white/20 px-2 py-0.5 rounded text-white border border-white/30 flex items-center space-x-1">
                  <BellRing className="w-3 h-3 text-yellow-300 animate-pulse" />
                  <span>CAMPUS EMERGENCY ALERT</span>
                </span>
                {activeAlert.isSimulated && (
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-400 text-slate-900 px-1.5 py-0.5 rounded font-mono">
                    DEMO SIMULATION
                  </span>
                )}
                <span className="text-xs text-red-200 font-mono">
                  {activeAlert.timestamp || new Date(activeAlert.activatedAt).toLocaleTimeString()}
                </span>
              </div>

              <h3 className="text-base sm:text-lg font-black tracking-tight text-white mt-0.5">
                {activeAlert.heading || 'Emergency Button Activated!'}
              </h3>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-red-100 mt-1">
                <span className="flex items-center space-x-1 font-semibold text-white">
                  <MapPin className="w-3.5 h-3.5 text-yellow-300" />
                  <span>Location: {activeAlert.location}</span>
                </span>
                <span>•</span>
                <span>
                  Source: <strong className="text-white font-mono">{activeAlert.deviceId}</strong>
                </span>
                {activeAlert.reporterName && (
                  <>
                    <span>•</span>
                    <span>
                      Reported by: <strong className="text-white">{activeAlert.reporterName}</strong>
                    </span>
                  </>
                )}
                <span>•</span>
                <span>
                  Status: <strong className="text-yellow-300 uppercase font-mono">{activeAlert.status}</strong>
                </span>
              </div>

              <p className="text-xs font-medium text-yellow-200 mt-1">
                Action: {activeAlert.action}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 self-end md:self-center">
            <button
              type="button"
              onClick={toggleSirenAudio}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all border flex items-center space-x-1.5 active:scale-95 ${
                isSirenPlaying
                  ? 'bg-red-950/70 hover:bg-red-900 border-red-300/60 text-white'
                  : 'bg-white text-red-700 hover:bg-red-50 border-white shadow-md animate-pulse'
              }`}
              title={isSirenPlaying ? 'Mute buzzer on this device' : 'Tap to ring loud emergency buzzer on this device'}
            >
              {isSirenPlaying ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{isSirenPlaying ? 'Silence Buzzer' : 'Ring Buzzer'}</span>
            </button>

            {onFocusMap && activeAlert.latitude && (
              <button
                onClick={() => onFocusMap(activeAlert.latitude, activeAlert.longitude)}
                className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-all border border-white/20 flex items-center space-x-1"
              >
                <MapPin className="w-3.5 h-3.5 text-yellow-300" />
                <span>Locate on Map</span>
              </button>
            )}

            {user ? (
              <button
                onClick={() =>
                  acknowledgeIncident(
                    activeAlert.incidentId,
                    `${user.name} acknowledged emergency alert.`
                  )
                }
                className="px-3.5 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-black transition-all shadow-md flex items-center space-x-1 active:scale-95"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Acknowledge</span>
              </button>
            ) : onOpenLoginModal ? (
              <button
                onClick={onOpenLoginModal}
                className="px-3.5 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-black transition-all shadow-md flex items-center space-x-1 active:scale-95"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Sign In to Acknowledge</span>
              </button>
            ) : null}

            {canTurnOffSos && (
              <button
                onClick={handleTurnOffSos}
                disabled={isTurningOff}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 text-xs font-black transition-all shadow-md flex items-center space-x-1 active:scale-95"
                title="Mark this emergency as attended and turn off the SOS alert and siren for everyone"
              >
                <PowerOff className="w-3.5 h-3.5" />
                <span>{isTurningOff ? 'Turning Off...' : 'Turn Off SOS (Attended)'}</span>
              </button>
            )}

            <button
              onClick={dismissAlertBanner}
              className="p-1.5 rounded-lg bg-black/20 hover:bg-black/30 text-red-200 hover:text-white transition-colors"
              title="Hide banner on this screen only"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
