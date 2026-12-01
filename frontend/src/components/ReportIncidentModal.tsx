import React, { useState } from 'react';
import {
  X,
  AlertTriangle,
  Send,
  HeartPulse,
  UserX,
  ShieldAlert,
  Flame,
  HelpCircle,
  MapPin
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useEmergency } from '../context/EmergencyContext';

interface ReportIncidentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReportIncidentModal: React.FC<ReportIncidentModalProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { refreshData } = useEmergency();

  const [incidentType, setIncidentType] = useState('HARASSMENT');
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState(user?.zone ? `Near ${user.zone}` : 'Central Plaza');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const categories = [
    { id: 'HARASSMENT', label: 'Harassment & Stalking', icon: UserX, color: 'text-rose-400 border-rose-500/40 bg-rose-500/10' },
    { id: 'RAGGING', label: 'Ragging & Intimidation', icon: ShieldAlert, color: 'text-amber-400 border-amber-500/40 bg-amber-500/10' },
    { id: 'PHYSICAL_THREAT', label: 'Physical Threat / Assault', icon: AlertTriangle, color: 'text-red-400 border-red-500/40 bg-red-500/10' },
    { id: 'MEDICAL', label: 'Medical Emergency', icon: HeartPulse, color: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10' },
    { id: 'FIRE', label: 'Fire / Structural Hazard', icon: Flame, color: 'text-orange-400 border-orange-500/40 bg-orange-500/10' },
    { id: 'OTHER', label: 'Other Unsafe Situation', icon: HelpCircle, color: 'text-blue-400 border-blue-500/40 bg-blue-500/10' }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalDescription =
      description.trim() ||
      `Urgent ${incidentType.replace(/_/g, ' ')} SOS triggered at ${locationName} by ${user?.name || 'Campus User'}.`;

    setIsSubmitting(true);
    setError(null);

    try {
      await api.reportMobileIncident({
        incidentType,
        description: finalDescription,
        locationName,
        zone: user?.zone || 'Central Campus',
        latitude: 18.5204 + (Math.random() - 0.5) * 0.002,
        longitude: 73.8567 + (Math.random() - 0.5) * 0.002
      });

      await refreshData();
      setDescription('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to dispatch emergency incident report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="relative w-full max-w-lg bg-slate-900 border-2 border-red-900/60 rounded-3xl shadow-2xl overflow-hidden text-slate-100">
        <div className="flex items-center justify-between px-6 py-4 bg-red-950/40 border-b border-red-900/60">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center shadow-lg shadow-red-900/40">
              <AlertTriangle className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">Emergency Incident Report</h3>
              <p className="text-xs text-red-200">Alerts Campus Security and nearby patrol units immediately</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-950/80 border border-red-800 text-xs text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-2">Select Situation Category *</label>
            <div className="grid grid-cols-2 gap-2">
              {categories.map(c => {
                const Icon = c.icon;
                const isSelected = incidentType === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setIncidentType(c.id)}
                    className={`p-3 rounded-xl border text-left flex items-start space-x-2.5 transition-all ${
                      isSelected
                        ? 'border-red-500 bg-red-600/20 text-white shadow-md shadow-red-950'
                        : 'border-slate-800 bg-slate-800/40 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                    <div>
                      <div className="text-xs font-bold leading-tight">{c.label}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Current Location / Landmark *</label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={locationName}
                onChange={e => setLocationName(e.target.value)}
                placeholder="e.g. Science Block 2nd floor restroom corridor"
                required
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-red-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Incident Details & Description <span className="text-slate-500 font-normal">(Optional for 1-tap SOS)</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Optional: describe what is happening, people involved, or leave blank to send immediate SOS..."
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-red-500 placeholder-slate-500"
            />
          </div>

          <div className="pt-2 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center space-x-1.5 shadow-lg shadow-red-900/50"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Transmitting SOS...' : 'Transmit Emergency SOS'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
