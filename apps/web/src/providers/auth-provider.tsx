'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import type { UserSummary } from '@taskflow/shared';
import { toast } from 'sonner';
import { authApi, type LoginPayload, type RegisterPayload } from '@/lib/api/auth.api';
import { setOnSessionExpired } from '@/lib/api/client';

interface AuthContextValue {
  user: UserSummary | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (user: UserSummary) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    setOnSessionExpired(() => {
      setUser(null);
      queryClient.clear();
      toast.error('Your session has expired. Please sign in again.');
      router.replace('/login');
    });
    return () => setOnSessionExpired(null);
  }, [queryClient, router]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const refreshed = await authApi.refresh();
        if (active && refreshed?.user) {
          setUser(refreshed.user);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const result = await authApi.login(payload);
      queryClient.clear();
      setUser(result.user);
    },
    [queryClient],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const result = await authApi.register(payload);
      queryClient.clear();
      setUser(result.user);
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
    queryClient.clear();
    router.replace('/login');
  }, [queryClient, router]);

  const updateUser = useCallback((next: UserSummary) => {
    setUser(next);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
