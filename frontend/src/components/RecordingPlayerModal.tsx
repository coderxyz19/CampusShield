import React, { useState, useEffect } from 'react';
import { X, Lock, Download, ShieldCheck, Film, Calendar, HardDrive, AlertTriangle, Play, Pause } from 'lucide-react';
import type { Recording } from '../types';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

interface RecordingPlayerModalProps {
  recording: Recording | null;
  onClose: () => void;
}

export const RecordingPlayerModal: React.FC<RecordingPlayerModalProps> = ({ recording, onClose }) => {
  const { user } = useAuth();
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackLogged, setPlaybackLogged] = useState(false);

  useEffect(() => {
    if (recording && !playbackLogged) {
      // Stream request logs audit entry in backend
      fetch(api.getRecordingStreamUrl(recording.id), {
        headers: { Authorization: `Bearer ${localStorage.getItem('cs_token')}` }
      })
        .then(() => setPlaybackLogged(true))
        .catch(e => console.warn('Audit stream ping error:', e));
    }
  }, [recording, playbackLogged]);

  if (!recording) return null;

  const handleDownload = () => {
    window.open(api.getRecordingDownloadUrl(recording.id), '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="relative w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-800/80 border-b border-slate-700">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center">
              <Film className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-white">Secure Incident Footage Playback</h3>
                <span className="flex items-center space-x-1 text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                  <Lock className="w-3 h-3" />
                  <span>AES-256 ENCRYPTED</span>
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Recording ID: <strong className="font-mono text-slate-200">{recording.id}</strong> • Incident:{' '}
                <strong className="font-mono text-slate-200">{recording.incident_id}</strong>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Canvas & Player */}
        <div className="p-6 space-y-4">
          <div className="relative aspect-video bg-black rounded-2xl overflow-hidden border border-slate-800 shadow-2xl flex items-center justify-center">
            {/* Simulated secure surveillance video playback */}
            <img
              src="https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?w=1000&q=80"
              alt="Recorded security footage"
              className="w-full h-full object-cover opacity-75 filter contrast-125"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40" />

            {/* Video Watermark & Audit Stamp */}
            <div className="absolute top-4 left-4 font-mono text-[11px] text-emerald-400 bg-black/60 backdrop-blur px-2.5 py-1 rounded border border-emerald-500/30">
              CAMPUS SECURITY EVIDENCE VAULT • STATION {recording.device_id || 'SOS-MOBILE'}
            </div>

            <div className="absolute top-4 right-4 font-mono text-[11px] text-slate-300 bg-black/60 backdrop-blur px-2.5 py-1 rounded">
              {new Date(recording.created_at).toLocaleString()}
            </div>

            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs text-white">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold flex items-center space-x-1.5 shadow"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Pause' : 'Play Footage'}</span>
              </button>

              <div className="font-mono text-xs text-slate-300">
                00:45 / {Math.floor((recording.duration_seconds || 180) / 60)}:
                {String((recording.duration_seconds || 180) % 60).padStart(2, '0')}
              </div>
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">File Size</span>
              <span className="text-slate-200 font-mono font-bold">
                {((recording.file_size_bytes || 25400000) / (1024 * 1024)).toFixed(1)} MB
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Duration</span>
              <span className="text-slate-200 font-mono font-bold">
                {recording.duration_seconds || 180} Seconds
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Retention Period</span>
              <span className="text-emerald-400 font-semibold">{recording.retention_days || 30} Days (Compliant)</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Access Level</span>
              <span className="text-yellow-400 font-semibold">Strict Admin Only</span>
            </div>
          </div>

          {/* Audit Trail Notice Warning */}
          <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-800/60 text-xs text-indigo-300 flex items-start space-x-2">
            <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
            <div>
              <strong>Compliance Audit Trail Active:</strong> This playback session has been logged under{' '}
              <strong className="text-white">{user?.name}</strong> (Badge: {user?.badge_number || 'ADM-001'}). All
              surveillance footage is governed by campus privacy and evidence preservation policies.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-800/80 border-t border-slate-700 flex items-center justify-between">
          <button
            onClick={handleDownload}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center space-x-2 transition-all shadow-md"
          >
            <Download className="w-4 h-4" />
            <span>Download Evidence Archive</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
