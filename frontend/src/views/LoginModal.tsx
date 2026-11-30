import React, { useState, useEffect } from 'react';
import { X, ShieldAlert, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AppMode } from '../config/appMode';
import { MODES_CONFIG, resolveCurrentMode } from '../config/appMode';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: AppMode;
}

export const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose, mode }) => {
  const { login, register, switchDemoRole } = useAuth();
  const currentAppMode = mode || resolveCurrentMode();

  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [role, setRole] = useState<'student' | 'faculty' | 'security' | 'admin'>('student');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize form based on active mode
  useEffect(() => {
    if (currentAppMode === 'admin') {
      setEmail('admin@campus.edu');
      setPassword('Admin@123');
      setRole('admin');
    } else if (currentAppMode === 'security') {
      setEmail('security@campus.edu');
      setPassword('Security@123');
      setRole('security');
    } else if (currentAppMode === 'student') {
      setEmail('student@campus.edu');
      setPassword('Campus@123');
      setRole('student');
    }
  }, [currentAppMode, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      if (isRegistering) {
        await register({
          name,
          email,
          password,
          role,
          phone,
          department,
          zone: 'Central Campus'
        });
      } else {
        await login(email, password);
      }
      onClose();
    } catch (err: any) {
      if (err.message === 'Failed to fetch') {
        setError('Cannot connect to CampusShield server. Please ensure the backend is running on port 5000.');
      } else {
        setError(err.message || 'Authentication failed');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickDemo = async (targetRole: 'admin' | 'security' | 'student') => {
    await switchDemoRole(targetRole);
    onClose();
  };

  const title =
    currentAppMode === 'admin'
      ? 'Admin Console Sign In'
      : currentAppMode === 'security'
      ? 'SOC Security Sign In'
      : currentAppMode === 'student'
      ? 'Student Safety Sign In'
      : 'CampusShield Sign In';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl overflow-hidden text-slate-100 p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-red-600 flex items-center justify-center text-white">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">{isRegistering ? 'Create Account' : title}</h3>
              {currentAppMode !== 'all' && (
                <p className="text-[11px] text-slate-400">Target Mode: {currentAppMode.toUpperCase()}</p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Demo Fill Buttons */}
        <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Quick 1-Click Credentials
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleQuickDemo('admin')}
              className={`p-2 rounded-xl border text-xs font-bold transition-all text-center ${
                currentAppMode === 'admin'
                  ? 'bg-indigo-600 text-white border-indigo-400 shadow-md'
                  : 'bg-indigo-600/20 hover:bg-indigo-600/30 border-indigo-500/40 text-indigo-300'
              }`}
            >
              🛡️ Admin
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('security')}
              className={`p-2 rounded-xl border text-xs font-bold transition-all text-center ${
                currentAppMode === 'security'
                  ? 'bg-red-600 text-white border-red-400 shadow-md'
                  : 'bg-red-600/20 hover:bg-red-600/30 border-red-500/40 text-red-300'
              }`}
            >
              👮 Security
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('student')}
              className={`p-2 rounded-xl border text-xs font-bold transition-all text-center ${
                currentAppMode === 'student'
                  ? 'bg-emerald-600 text-white border-emerald-400 shadow-md'
                  : 'bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/40 text-emerald-300'
              }`}
            >
              🎓 Student
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-950/80 border border-red-800 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {isRegistering && (
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Dr. Robert Hayes / Priya Patel"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Campus Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="user@campus.edu"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {isRegistering && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Role</label>
                <select
                  value={role}
                  onChange={e => setRole(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white"
                >
                  <option value="student">Student</option>
                  <option value="faculty">Faculty</option>
                  <option value="security">Campus Security</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Department</label>
                <input
                  type="text"
                  value={department}
                  onChange={e => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-900/40 transition-all mt-2"
          >
            {isSubmitting ? 'Authenticating...' : isRegistering ? 'Register Account' : 'Sign In'}
          </button>
        </form>

        <div className="text-center pt-2 border-t border-slate-800 text-xs text-slate-400">
          {isRegistering ? (
            <span>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setIsRegistering(false)}
                className="text-indigo-400 font-bold hover:underline"
              >
                Sign In
              </button>
            </span>
          ) : (
            <span>
              New student or staff?{' '}
              <button
                type="button"
                onClick={() => setIsRegistering(true)}
                className="text-indigo-400 font-bold hover:underline"
              >
                Create Account
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
