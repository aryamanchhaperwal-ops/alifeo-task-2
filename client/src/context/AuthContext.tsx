import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from '../lib/api';
import { User, UserRole, VenuePartner } from '../types';

interface AuthContextValue {
  user: User | null;
  partnerProfile: VenuePartner | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ user: User; partnerProfile: VenuePartner | null }>;
  register: (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: 'customer' | 'partner';
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [partnerProfile, setPartnerProfile] = useState<VenuePartner | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setPartnerProfile(null);
      setLoading(false);
      return;
    }

    try {
      const res = await apiFetch<{ user: User; partnerProfile: VenuePartner | null }>('/api/auth/me');
      setUser(res.data.user);
      setPartnerProfile(res.data.partnerProfile ?? null);
    } catch {
      setStoredToken(null);
      setUser(null);
      setPartnerProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{
      user: User;
      partnerProfile?: VenuePartner | null;
      accessToken: string;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setStoredToken(res.data.accessToken);
    setUser(res.data.user);
    setPartnerProfile(res.data.partnerProfile ?? null);
    return {
      user: res.data.user,
      partnerProfile: res.data.partnerProfile ?? null
    };
  };

  const register = async (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: 'customer' | 'partner';
  }) => {
    const res = await apiFetch<{ user: User; accessToken: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    setStoredToken(res.data.accessToken);
    setUser(res.data.user);
    setPartnerProfile(null);
    return res.data.user;
  };

  const logout = async () => {
    try {
      if (getStoredToken()) {
        await apiFetch('/api/auth/logout', { method: 'POST', skipAuthRefresh: true });
      }
    } catch {
      // Ignore logout network failures
    } finally {
      setStoredToken(null);
      setUser(null);
      setPartnerProfile(null);
    }
  };

  const hasRole = (...roles: UserRole[]) => Boolean(user && roles.includes(user.role));

  return (
    <AuthContext.Provider
      value={{
        user,
        partnerProfile,
        loading,
        login,
        register,
        logout,
        refreshProfile,
        hasRole
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
