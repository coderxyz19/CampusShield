import React from 'react';
import { AlertOctagon, BellRing, MapPin, CheckCircle2, X } from 'lucide-react';
import { useEmergency } from '../context/EmergencyContext';
import { useAuth } from '../context/AuthContext';

interface EmergencyAlertBannerProps {
  onFocusMap?: (lat: number, lng: number) => void;
}

export const EmergencyAlertBanner: React.FC<EmergencyAlertBannerProps> = ({ onFocusMap }) => {
  const { activeAlert, dismissAlertBanner, acknowledgeIncident } = useEmergency();
  const { user } = useAuth();

  if (!activeAlert) return null;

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
              <div className="flex items-center space-x-2">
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

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-red-100 mt-1">
                <span className="flex items-center space-x-1 font-semibold text-white">
                  <MapPin className="w-3.5 h-3.5 text-yellow-300" />
                  <span>Location: {activeAlert.location}</span>
                </span>
                <span>•</span>
                <span>Device ID: <strong className="text-white font-mono">{activeAlert.deviceId}</strong></span>
                <span>•</span>
                <span>Status: <strong className="text-yellow-300 uppercase font-mono">{activeAlert.status}</strong></span>
              </div>

              <p className="text-xs font-medium text-yellow-200 mt-1">
                Action: {activeAlert.action}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2 self-end md:self-center">
            {onFocusMap && activeAlert.latitude && (
              <button
                onClick={() => onFocusMap(activeAlert.latitude, activeAlert.longitude)}
                className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-all border border-white/20 flex items-center space-x-1"
              >
                <MapPin className="w-3.5 h-3.5 text-yellow-300" />
                <span>Locate on Map</span>
              </button>
            )}

            <button
              onClick={() => acknowledgeIncident(activeAlert.incidentId, `${user?.name || 'User'} acknowledged emergency alert.`)}
              className="px-3.5 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-black transition-all shadow-md flex items-center space-x-1 active:scale-95"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Acknowledge</span>
            </button>

            <button
              onClick={dismissAlertBanner}
              className="p-1.5 rounded-lg bg-black/20 hover:bg-black/30 text-red-200 hover:text-white transition-colors"
              title="Dismiss alert banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
