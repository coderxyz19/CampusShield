import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User } from '../types';
import { api } from '../services/api';
import { getBuildTargetMode, MODES_CONFIG } from '../config/appMode';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (identifier: string, pass: string, role?: string) => Promise<User>;
  register: (data: {
    name: string;
    collegeId: string;
    email?: string;
    password: string;
    role: User['role'];
    phone?: string;
    department?: string;
    zone?: string;
  }) => Promise<User>;
  logout: () => void;
  switchDemoRole: (role: 'admin' | 'security' | 'student') => Promise<User | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('cs_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadUser() {
      const fixedTarget = getBuildTargetMode();

      if (!token) {
        setUser(null);
        setIsLoading(false);
        return;
      }

      try {
        const { user: profile } = await api.getMe();

        // If locked to a fixed build target (e.g. VITE_APP_MODE=admin),
        // ensure existing cached user matches the target allowed roles.
        if (fixedTarget !== 'all') {
          const config = MODES_CONFIG[fixedTarget];
          if (!config.allowedRoles.includes(profile.role)) {
            console.log(`[Auth] User role '${profile.role}' does not match fixed mode '${fixedTarget}'. Clearing session.`);
            localStorage.removeItem('cs_token');
            setToken(null);
            setUser(null);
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

  const login = async (identifier: string, pass: string, role?: string): Promise<User> => {
    setIsLoading(true);
    try {
      const res = await api.login({ identifier, password: pass, role });
      localStorage.setItem('cs_token', res.token);
      setToken(res.token);
      setUser(res.user);
      return res.user;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: {
    name: string;
    collegeId: string;
    email?: string;
    password: string;
    role: User['role'];
    phone?: string;
    department?: string;
    zone?: string;
  }): Promise<User> => {
    setIsLoading(true);
    try {
      const res = await api.register(data);
      localStorage.setItem('cs_token', res.token);
      setToken(res.token);
      setUser(res.user);
      return res.user;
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
  const switchDemoRole = async (targetRole: 'admin' | 'security' | 'student'): Promise<User | null> => {
    setIsLoading(true);
    try {
      let credentials = { identifier: 'ADM-001', password: 'Admin@123', role: 'admin' };
      if (targetRole === 'security') {
        credentials = { identifier: 'SEC-101', password: 'Security@123', role: 'security' };
      } else if (targetRole === 'student') {
        credentials = { identifier: 'STU-2024-512', password: 'Campus@123', role: 'student' };
      }

      const res = await api.login(credentials);
      localStorage.setItem('cs_token', res.token);
      setToken(res.token);
      setUser(res.user);
      return res.user;
    } catch (e) {
      console.error('Failed to switch demo role:', e);
      return null;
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
