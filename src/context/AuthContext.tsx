/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Authentication Context
 * Manages authenticated session persistence, favourites sync, dataset lastUpdatedAt,
 * and clean logout.
 */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { AuthUser, DatasetMeta } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  meta: DatasetMeta | null;
  setUser: React.Dispatch<React.SetStateAction<AuthUser | null>>;
  setMeta: React.Dispatch<React.SetStateAction<DatasetMeta | null>>;
  refreshUser: () => Promise<void>;
  refreshMeta: () => Promise<void>;
  toggleFavourite: (locationId: string) => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [meta, setMeta] = useState<DatasetMeta | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMeta = useCallback(async () => {
    try {
      const res = await api.getMeta();
      setMeta(res.meta);
    } catch {
      // Non-fatal if unauthenticated or unavailable
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.me();
      setUser(res.user);
      await refreshMeta();
    } catch {
      setUser(null);
      setMeta(null);
    } finally {
      setLoading(false);
    }
  }, [refreshMeta]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const toggleFavourite = useCallback(
    async (locationId: string): Promise<boolean> => {
      if (!user) return false;
      const isFav = user.favourites.includes(locationId);
      if (isFav) {
        const res = await api.removeFavourite(locationId);
        setUser((prev) => (prev ? { ...prev, favourites: res.favourites } : null));
        return false;
      }
      const res = await api.addFavourite(locationId);
      setUser((prev) => (prev ? { ...prev, favourites: res.favourites } : null));
      return true;
    },
    [user]
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setMeta(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        meta,
        setUser,
        setMeta,
        refreshUser,
        refreshMeta,
        toggleFavourite,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
