import { ClientType, type AuthResponse, type UserSummary } from '@taskflow/shared';
import { apiRequest, refreshSessionOnce, setAccessToken } from './client';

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
      body: JSON.stringify({ ...payload, clientType: ClientType.WEB }),
    });
    setAccessToken(data.accessToken);
    return data;
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const data = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      skipAuth: true,
      skipRefresh: true,
      body: JSON.stringify({ ...payload, clientType: ClientType.WEB }),
    });
    setAccessToken(data.accessToken);
    return data;
  },

  refresh(): Promise<AuthResponse | null> {
    return refreshSessionOnce();
  },

  async logout(): Promise<void> {
    try {
      await apiRequest<{ loggedOut: true }>('/auth/logout', {
        method: 'POST',
        skipAuth: true,
        skipRefresh: true,
        body: JSON.stringify({}),
      });
    } finally {
      setAccessToken(null);
    }
  },

  me(): Promise<UserSummary> {
    return apiRequest<UserSummary>('/auth/me');
  },
};
