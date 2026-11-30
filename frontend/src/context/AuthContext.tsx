import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User } from '../types';
import { api } from '../services/api';
import { resolveCurrentMode, getBuildTargetMode, MODES_CONFIG } from '../config/appMode';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => void;
  switchDemoRole: (role: 'admin' | 'security' | 'student') => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('cs_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadUser() {
      const activeMode = resolveCurrentMode();
      const fixedTarget = getBuildTargetMode();

      // Determine default demo credentials for the mode
      let defaultCreds = { email: 'admin@campus.edu', password: 'Admin@123' };
      if (activeMode === 'security') {
        defaultCreds = { email: 'security@campus.edu', password: 'Security@123' };
      } else if (activeMode === 'student') {
        defaultCreds = { email: 'student@campus.edu', password: 'Campus@123' };
      }

      if (!token) {
        try {
          const res = await api.login(defaultCreds);
          localStorage.setItem('cs_token', res.token);
          setToken(res.token);
          setUser(res.user);
        } catch (e) {
          console.warn('Auto-login fallback skipped:', e);
        }
        setIsLoading(false);
        return;
      }

      try {
        const { user: profile } = await api.getMe();

        // If locked to a fixed build target (e.g. VITE_APP_MODE=admin),
        // ensure existing cached user matches the target allowed roles!
        if (fixedTarget !== 'all') {
          const config = MODES_CONFIG[fixedTarget];
          if (!config.allowedRoles.includes(profile.role)) {
            console.log(`[Auth] User role '${profile.role}' does not match fixed mode '${fixedTarget}'. Auto-switching...`);
            const res = await api.login(defaultCreds);
            localStorage.setItem('cs_token', res.token);
            setToken(res.token);
            setUser(res.user);
            setIsLoading(false);
            return;
          }
        }

        setUser(profile);
      } catch (err) {
        console.error('Session expired or invalid, logging out', err);
        localStorage.removeItem('cs_token');
        setToken(null);
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    }

    loadUser();
  }, [token]);

  const login = async (email: string, pass: string) => {
    setIsLoading(true);
    try {
      const res = await api.login({ email, password: pass });
      localStorage.setItem('cs_token', res.token);
      setToken(res.token);
      setUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: any) => {
    setIsLoading(true);
    try {
      const res = await api.register(data);
      localStorage.setItem('cs_token', res.token);
      setToken(res.token);
      setUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('cs_token');
    setToken(null);
    setUser(null);
  };

  // Quick 1-click Demo Role Switcher
  const switchDemoRole = async (targetRole: 'admin' | 'security' | 'student') => {
    setIsLoading(true);
    try {
      let credentials = { email: 'admin@campus.edu', password: 'Admin@123' };
      if (targetRole === 'security') {
        credentials = { email: 'security@campus.edu', password: 'Security@123' };
      } else if (targetRole === 'student') {
        credentials = { email: 'student@campus.edu', password: 'Campus@123' };
      }

      const res = await api.login(credentials);
      localStorage.setItem('cs_token', res.token);
      setToken(res.token);
      setUser(res.user);
    } catch (e) {
      console.error('Failed to switch demo role:', e);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, register, logout, switchDemoRole }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
