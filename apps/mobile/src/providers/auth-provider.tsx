import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import type { UserSummary } from '@taskflow/shared';
import { authApi, type LoginPayload, type RegisterPayload } from '@/lib/api/auth.api';
import { ApiClientError, setOnSessionExpired } from '@/lib/api/client';
import { clearStoredTokens, loadStoredTokens } from '@/lib/auth-storage';

interface AuthContextValue {
  user: UserSummary | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (user: UserSummary) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    setOnSessionExpired((message) => {
      setUser(null);
      queryClient.clear();
      setSessionNotice(
        message ?? 'Your session has expired. Please sign in again.',
      );
      router.replace('/(auth)/login');
    });
    return () => setOnSessionExpired(null);
  }, [queryClient, router]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const { accessToken, refreshToken } = await loadStoredTokens();
        if (!accessToken && !refreshToken) {
          return;
        }
        if (accessToken) {
          try {
            const me = await authApi.me();
            if (active) setUser(me);
            return;
          } catch (err) {
            // Do not wipe SecureStore tokens when offline/timed out.
            if (err instanceof ApiClientError && err.isNetworkError) {
              return;
            }
          }
        }
        if (refreshToken) {
          const refreshed = await authApi.refresh();
          if (active && refreshed?.user) {
            setUser(refreshed.user);
            return;
          }
        }
        const remaining = await loadStoredTokens();
        if (!remaining.refreshToken) {
          await clearStoredTokens();
        }
      } catch {
        // Keep app usable and show login screen on startup failure.
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const result = await authApi.login(payload);
      queryClient.clear();
      setSessionNotice(null);
      setUser(result.user);
    },
    [queryClient],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const result = await authApi.register(payload);
      queryClient.clear();
      setSessionNotice(null);
      setUser(result.user);
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
    queryClient.clear();
    router.replace('/(auth)/login');
  }, [queryClient, router]);

  const updateUser = useCallback((next: UserSummary) => {
    setUser(next);
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        sessionNotice,
        clearSessionNotice,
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
