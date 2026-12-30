import {
  ClientType,
  type AuthResponse,
  type UserSummary,
} from '@taskflow/shared';
import {
  clearStoredTokens,
  getStoredRefreshToken,
  saveTokens,
} from '../auth-storage';
import { apiRequest, refreshSessionOnce } from './client';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
}

export const authApi = {
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      skipAuth: true,
      skipRefresh: true,
      body: JSON.stringify({ ...payload, clientType: ClientType.MOBILE }),
    });
    await saveTokens(data.accessToken, data.refreshToken);
    return data;
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      skipAuth: true,
      skipRefresh: true,
      body: JSON.stringify({ ...payload, clientType: ClientType.MOBILE }),
    });
    await saveTokens(data.accessToken, data.refreshToken);
    return data;
  },

  refresh(): Promise<AuthResponse | null> {
    return refreshSessionOnce();
  },

  async logout(): Promise<void> {
    const refreshToken = await getStoredRefreshToken();
    try {
      await apiRequest<{ loggedOut: true }>('/auth/logout', {
        method: 'POST',
        skipAuth: true,
        skipRefresh: true,
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
      });
    } catch {
      // Clear local credentials even if the network is unavailable during logout.
    } finally {
      await clearStoredTokens();
    }
  },

  me(): Promise<UserSummary> {
    return apiRequest<UserSummary>('/auth/me');
  },
};
