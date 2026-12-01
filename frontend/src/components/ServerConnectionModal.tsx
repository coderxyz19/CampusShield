import React, { useState, useEffect } from 'react';
import { X, Server, CheckCircle2, AlertTriangle, Copy, Check, RefreshCw, Unplug } from 'lucide-react';
import {
  getSavedBackendUrl,
  setSavedBackendUrl,
  testBackendConnection,
  isStandaloneMode,
  resolveBackendUrl
} from '../services/api';

interface ServerConnectionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ServerConnectionModal: React.FC<ServerConnectionModalProps> = ({ isOpen, onClose }) => {
  const [urlInput, setUrlInput] = useState('');
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const standalone = isStandaloneMode();
  const activeBackend = resolveBackendUrl();
  const savedBackend = getSavedBackendUrl();

  useEffect(() => {
    if (isOpen) {
      setUrlInput(savedBackend || activeBackend || '');
      setError(null);
      setSuccessMsg(null);
    }
  }, [isOpen, savedBackend, activeBackend]);

  if (!isOpen) return null;

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setTesting(true);
    setError(null);
    setSuccessMsg(null);

    const clean = urlInput.trim().replace(/\/+$/, '');
    const isHttpsPage = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const isPlainHttpNonLocal =
      /^http:\/\//i.test(clean) && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(clean);

    if (isHttpsPage && isPlainHttpNonLocal) {
      setError(
        'Browsers block plain http:// IP addresses from HTTPS sites (Vercel). Expose port 5000 over HTTPS using Cloudflare Tunnel (cloudflared tunnel --url http://localhost:5000) or host backend/ on Render/Railway and paste the https:// URL.'
      );
      setTesting(false);
      return;
    }

    const result = await testBackendConnection(clean);
    if (!result.ok) {
      const isFetchFailure = !result.error || result.error.includes('Failed to fetch');
      setError(
        isFetchFailure
          ? `${result.error || 'Cannot reach server.'} Ensure backend is running and use an https:// URL (e.g. from cloudflared tunnel --url http://localhost:5000).`
          : result.error || 'Unable to connect to server.'
      );
      setTesting(false);
      return;
    }

    setSavedBackendUrl(result.normalizedUrl || clean);
    setSuccessMsg('Connected! Reloading to sync live alerts across Mobile, Security, and Admin...');
    setTesting(false);
    setTimeout(() => {
      window.location.reload();
    }, 600);
  };

  const handleDisconnect = () => {
    setSavedBackendUrl('');
    window.location.reload();
  };

  const shareUrl =
    typeof window !== 'undefined' && (savedBackend || activeBackend)
      ? `${window.location.origin}/student?backend=${encodeURIComponent(savedBackend || activeBackend)}`
      : '';

  const handleCopyShareUrl = () => {
    if (!shareUrl) return;
    navigator.clipboard?.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden text-slate-100 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">Shared Server Sync</h3>
              <p className="text-[11px] text-slate-400">Sync SOS alerts across Mobile, Security & Admin</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
            aria-label="Close server settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {standalone ? (
          <div className="p-3.5 rounded-2xl bg-amber-950/50 border border-amber-700/60 text-xs text-amber-200 space-y-1.5">
            <div className="flex items-center space-x-1.5 font-bold text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Running in Local Device Only Mode</span>
            </div>
            <p className="text-[11px] text-amber-100/90 leading-relaxed">
              Without a shared backend server URL, SOS alerts stay inside this device&apos;s browser storage and
              cannot reach Security or Admin on another phone or computer.
            </p>
          </div>
        ) : (
          <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-300 flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span className="truncate">
              Connected to shared server:{' '}
              <strong className="font-mono text-white">{activeBackend || window.location.origin}</strong>
            </span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-950/80 border border-red-800 text-xs text-red-300">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-800 text-xs text-emerald-300">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleConnect} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              CampusShield Backend Server URL
            </label>
            <input
              type="url"
              required
              value={urlInput}
              onChange={e => setUrlInput(e.target.value)}
              placeholder="https://your-campusshield-backend.onrender.com"
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              Host <code className="text-slate-300">backend/</code> (Render, Railway, or a{' '}
              <code className="text-slate-300">cloudflared</code>/<code className="text-slate-300">ngrok</code> HTTPS
              tunnel to port 5000) and connect both Mobile and Desktop to that URL.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="submit"
              disabled={testing}
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center space-x-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
              <span>{testing ? 'Testing Connection...' : 'Test & Connect Server'}</span>
            </button>

            {savedBackend && (
              <button
                type="button"
                onClick={handleDisconnect}
                className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 flex items-center space-x-1"
                title="Clear custom server URL"
              >
                <Unplug className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </form>

        {shareUrl && (
          <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Mobile Auto-Sync Link (Open on Phone)
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300"
              />
              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center space-x-1"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
