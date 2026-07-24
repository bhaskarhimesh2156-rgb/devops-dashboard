import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../lib/api';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  is_active: boolean;
  is_verified: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, fullName?: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function extractErrorMessage(err: any): string {
  const data = err?.response?.data;
  if (data?.error?.message) return data.error.message;
  if (data?.error?.details && Array.isArray(data.error.details) && data.error.details[0]?.msg) {
    return data.error.details[0].msg;
  }
  return 'Something went wrong. Please try again.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMe = useCallback(async () => {
    try {
      const { data } = await api.get<AuthUser>('/users/me');
      setUser(data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const login = useCallback(async (email: string, password: string) => {
    setError(null);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      setUser(data.user);
    } catch (err) {
      setError(extractErrorMessage(err));
      throw err;
    }
  }, []);

  const signup = useCallback(async (email: string, password: string, fullName?: string) => {
    setError(null);
    try {
      const { data } = await api.post('/auth/signup', {
        email,
        password,
        full_name: fullName || undefined,
      });
      setUser(data.user);
    } catch (err) {
      setError(extractErrorMessage(err));
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  }, []);

  const logoutAll = useCallback(async () => {
    try {
      await api.post('/auth/logout-all');
    } finally {
      setUser(null);
    }
  }, []);

  const deleteAccount = useCallback(async (password: string) => {
    setError(null);
    try {
      await api.delete('/users/me', { data: { password, confirm: true } });
      setUser(null);
    } catch (err) {
      setError(extractErrorMessage(err));
      throw err;
    }
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    setError(null);
    try {
      await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      // token_version bumped server-side — the session cookie we had is
      // now invalid, so reflect that immediately rather than waiting for
      // the next 401 to surface it.
      setUser(null);
    } catch (err) {
      setError(extractErrorMessage(err));
      throw err;
    }
  }, []);

  const forgotPassword = useCallback(async (email: string) => {
    setError(null);
    try {
      await api.post('/auth/forgot-password', { email });
    } catch (err) {
      setError(extractErrorMessage(err));
      throw err;
    }
  }, []);

  const resetPassword = useCallback(async (token: string, newPassword: string) => {
    setError(null);
    try {
      await api.post('/auth/reset-password', { token, new_password: newPassword });
    } catch (err) {
      setError(extractErrorMessage(err));
      throw err;
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return (
    <AuthContext.Provider value={{ user, loading, error, login, signup, logout, logoutAll, deleteAccount, changePassword, forgotPassword, resetPassword, clearError }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
