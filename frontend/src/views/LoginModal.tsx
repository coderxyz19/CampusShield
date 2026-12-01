import React, { useState, useEffect } from 'react';
import { X, ShieldAlert, Lock, Mail, User, IdCard, Phone, Building2, MapPin, Server, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AppMode } from '../config/appMode';
import { resolveCurrentMode } from '../config/appMode';
import { getSavedBackendUrl, resolveBackendUrl, setSavedBackendUrl } from '../services/api';
import type { User as CampusUser, UserRole } from '../types';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: AppMode;
  initialRegister?: boolean;
  onAuthenticated?: (user: CampusUser) => void;
  onOpenServerModal?: () => void;
}

const ROLE_OPTIONS: { id: UserRole; label: string; badge: string; activeClass: string }[] = [
  {
    id: 'student',
    label: 'Student',
    badge: '🎓 Student',
    activeClass: 'bg-emerald-600 text-white border-emerald-400 shadow-md shadow-emerald-950/60'
  },
  {
    id: 'security',
    label: 'Security',
    badge: '👮 Security',
    activeClass: 'bg-red-600 text-white border-red-400 shadow-md shadow-red-950/60'
  },
  {
    id: 'admin',
    label: 'Admin',
    badge: '🛡️ Admin',
    activeClass: 'bg-indigo-600 text-white border-indigo-400 shadow-md shadow-indigo-950/60'
  },
  {
    id: 'faculty',
    label: 'Faculty',
    badge: '👨‍🏫 Faculty',
    activeClass: 'bg-teal-600 text-white border-teal-400 shadow-md shadow-teal-950/60'
  }
];

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  mode,
  initialRegister = false,
  onAuthenticated,
  onOpenServerModal
}) => {
  const { login, register, switchDemoRole } = useAuth();
  const currentAppMode = mode || resolveCurrentMode();

  const [isRegistering, setIsRegistering] = useState(initialRegister);
  const [collegeId, setCollegeId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [zone, setZone] = useState('Central Campus');
  const [loginRoleFilter, setLoginRoleFilter] = useState<'auto' | UserRole>('auto');
  const [registerRole, setRegisterRole] = useState<UserRole>('student');
  const [error, setError] = useState<string | null>(null);
  const [isNetworkError, setIsNetworkError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync default role selection with current portal when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setIsNetworkError(false);
    if (currentAppMode === 'admin') {
      setRegisterRole('admin');
      setLoginRoleFilter('auto');
    } else if (currentAppMode === 'security') {
      setRegisterRole('security');
      setLoginRoleFilter('auto');
    } else {
      setRegisterRole('student');
      setLoginRoleFilter('auto');
    }
  }, [currentAppMode, isOpen]);

  useEffect(() => {
    setIsRegistering(initialRegister);
  }, [initialRegister, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setIsNetworkError(false);

    try {
      let authenticatedUser: CampusUser;
      if (isRegistering) {
        authenticatedUser = await register({
          name: name.trim(),
          collegeId: collegeId.trim(),
          email: email.trim() || undefined,
          password,
          role: registerRole,
          phone: phone.trim() || undefined,
          department: department.trim() || undefined,
          zone
        });
      } else {
        authenticatedUser = await login(
          collegeId.trim(),
          password,
          loginRoleFilter === 'auto' ? undefined : loginRoleFilter
        );
      }
      onClose();
      onAuthenticated?.(authenticatedUser);
    } catch (err: any) {
      if (err.message === 'Failed to fetch') {
        setIsNetworkError(true);
        const target = resolveBackendUrl() || 'port 5000';
        setError(
          `Cannot connect to CampusShield server (${target}). Ensure the backend + HTTPS tunnel are running, or switch to Local Mode.`
        );
      } else {
        setError(err.message || 'Authentication failed');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickDemo = async (targetRole: 'admin' | 'security' | 'student') => {
    setError(null);
    setIsNetworkError(false);
    try {
      const demoUser = await switchDemoRole(targetRole);
      onClose();
      if (demoUser) {
        onAuthenticated?.(demoUser);
      }
    } catch (err: any) {
      if (err.message === 'Failed to fetch') {
        setIsNetworkError(true);
        const target = resolveBackendUrl() || 'port 5000';
        setError(`Cannot connect to CampusShield server (${target}).`);
      } else {
        setError(err.message || 'Demo login failed');
      }
    }
  };

  const title =
    currentAppMode === 'admin'
      ? 'Admin Console Sign In'
      : currentAppMode === 'security'
      ? 'SOC Security Sign In'
      : currentAppMode === 'student'
      ? 'Student & Faculty Sign In'
      : 'CampusShield Sign In';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden text-slate-100 p-6 space-y-4 my-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center text-white shadow-lg shadow-red-950/60">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">
                {isRegistering ? 'Register with College ID' : title}
              </h3>
              <p className="text-[11px] text-slate-400">
                {currentAppMode !== 'all'
                  ? `Portal: ${currentAppMode.toUpperCase()} • College ID Authentication`
                  : 'Sign in with your College ID as Student, Security, or Admin'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
            aria-label="Close login modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-950 border border-slate-800">
          <button
            type="button"
            onClick={() => {
              setIsRegistering(false);
              setError(null);
            }}
            className={`py-2 rounded-xl text-xs font-bold transition-all ${
              !isRegistering
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In (Existing ID)
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRegistering(true);
              setError(null);
            }}
            className={`py-2 rounded-xl text-xs font-bold transition-all ${
              isRegistering
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Create New ID Account
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-950/80 border border-red-800 text-xs text-red-300 space-y-2">
            <div>{error}</div>
            {isNetworkError && (
              <div className="flex flex-wrap gap-2 pt-1">
                {onOpenServerModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenServerModal();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] flex items-center space-x-1"
                  >
                    <Server className="w-3 h-3" />
                    <span>Update Sync Server URL</span>
                  </button>
                )}
                {getSavedBackendUrl() && (
                  <button
                    type="button"
                    onClick={() => {
                      setSavedBackendUrl('');
                      window.location.reload();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-[11px] flex items-center space-x-1 border border-slate-700"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset to Local Mode</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Role Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              {isRegistering ? 'Select Your Role *' : 'Login As (Role)'}
            </label>
            {isRegistering ? (
              <div className="grid grid-cols-4 gap-1.5">
                {ROLE_OPTIONS.map(r => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRegisterRole(r.id)}
                    className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold transition-all text-center ${
                      registerRole === r.id
                        ? r.activeClass
                        : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {r.badge}
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => setLoginRoleFilter('auto')}
                  className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold transition-all text-center ${
                    loginRoleFilter === 'auto'
                      ? 'bg-slate-700 text-white border-slate-400 shadow'
                      : 'bg-slate-800/60 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Auto
                </button>
                {ROLE_OPTIONS.slice(0, 3).map(r => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setLoginRoleFilter(r.id)}
                    className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold transition-all text-center ${
                      loginRoleFilter === r.id
                        ? r.activeClass
                        : 'bg-slate-800/60 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {r.badge}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isRegistering && (
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Full Name *</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Srushti Chavan"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          )}

          {/* College ID / Identifier Input */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              {isRegistering ? 'Your College ID *' : 'College ID or Campus Email *'}
            </label>
            <div className="relative">
              <IdCard className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                required
                value={collegeId}
                onChange={e => setCollegeId(e.target.value)}
                placeholder={
                  isRegistering
                    ? 'e.g. 22CS045, STU-2024-512, SEC-101, ADM-001'
                    : 'e.g. 22CS045 or user@campus.edu'
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>
            {isRegistering && (
              <p className="text-[10px] text-slate-400 mt-1">
                Enter your Student Roll No., Security Badge ID, or Admin Employee ID.
              </p>
            )}
          </div>

          {isRegistering && (
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Campus Email <span className="text-slate-500 font-normal">(Optional)</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@college.edu (optional)"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Password *</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {isRegistering && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Department / Unit</label>
                <div className="relative">
                  <Building2 className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={department}
                    onChange={e => setDepartment(e.target.value)}
                    placeholder="e.g. CSE / SOC"
                    className="w-full pl-8 pr-2.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Campus Zone</label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                  <select
                    value={zone}
                    onChange={e => setZone(e.target.value)}
                    className="w-full pl-7 pr-2 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Central Campus">Central Campus</option>
                    <option value="Academic Zone">Academic Zone</option>
                    <option value="Hostel Zone">Hostel Zone</option>
                    <option value="Perimeter Zone">Perimeter Zone</option>
                  </select>
                </div>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Phone Number <span className="text-slate-500 font-normal">(Optional)</span>
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold text-xs shadow-lg shadow-indigo-900/40 transition-all mt-1"
          >
            {isSubmitting
              ? 'Authenticating...'
              : isRegistering
              ? `Create ${registerRole.toUpperCase()} Account`
              : 'Sign In with College ID'}
          </button>
        </form>

        {/* Optional Quick Demo Credentials */}
        <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            <span>Quick Demo IDs (1-Click)</span>
            <span className="font-mono text-slate-500">ADM-001 • SEC-101 • STU-2024-512</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleQuickDemo('admin')}
              className="p-2 rounded-xl border text-xs font-bold transition-all text-center bg-indigo-600/20 hover:bg-indigo-600/30 border-indigo-500/40 text-indigo-300"
            >
              🛡️ Admin
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('security')}
              className="p-2 rounded-xl border text-xs font-bold transition-all text-center bg-red-600/20 hover:bg-red-600/30 border-red-500/40 text-red-300"
            >
              👮 Security
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('student')}
              className="p-2 rounded-xl border text-xs font-bold transition-all text-center bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/40 text-emerald-300"
            >
              🎓 Student
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
