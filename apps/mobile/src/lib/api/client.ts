import type {
  ApiErrorResponse,
  ApiResponse,
  AuthResponse,
} from '@taskflow/shared';
import {
  clearStoredTokens,
  getMemoryAccessToken,
  getStoredRefreshToken,
  saveTokens,
} from '../auth-storage';

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000/api'
).replace(/\/+$/, '');

export class ApiClientError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: string[];

  constructor(
    message: string,
    statusCode: number,
    code = 'REQUEST_FAILED',
    details?: string[],
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  get isNetworkError(): boolean {
    return this.code === 'NETWORK_ERROR' || this.statusCode === 0;
  }
}

const REQUEST_TIMEOUT_MS = 15_000;

let refreshInFlight: Promise<AuthResponse | null> | null = null;
let onSessionExpiredCallback: ((message?: string) => void) | null = null;

export function setOnSessionExpired(
  callback: ((message?: string) => void) | null,
): void {
  onSessionExpiredCallback = callback;
}

async function parseErrorResponse(res: Response): Promise<ApiClientError> {
  try {
    const body = (await res.json()) as Partial<ApiErrorResponse>;
    const message =
      typeof body.message === 'string' && body.message.trim().length > 0
        ? body.message
        : `Request failed with status ${res.status}`;
    return new ApiClientError(
      message,
      body.error?.statusCode ?? res.status,
      body.error?.code ?? 'HTTP_ERROR',
      body.error?.details,
    );
  } catch {
    return new ApiClientError(
      res.status >= 500
        ? 'The server encountered an error. Please try again.'
        : `Request failed with status ${res.status}`,
      res.status,
      'HTTP_ERROR',
    );
  }
}

/**
 * Single-flight refresh mutex: when multiple API requests receive 401
 * simultaneously, ONLY ONE POST /auth/refresh request is executed.
 * All callers await the same Promise, receive the newly rotated accessToken,
 * and retry their request safely without triggering backend reuse detection.
 */
export async function refreshSessionOnce(): Promise<AuthResponse | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const refreshToken = await getStoredRefreshToken();
      if (!refreshToken) {
        await clearStoredTokens();
        return null;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      let res: Response;
      try {
        res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (res.status === 401 || res.status === 403) {
        await clearStoredTokens();
        return null;
      }

      if (!res.ok) {
        return null;
      }

      const json = (await res.json()) as ApiResponse<AuthResponse>;
      if (!json?.data?.accessToken || !json?.data?.refreshToken) {
        await clearStoredTokens();
        return null;
      }

      await saveTokens(json.data.accessToken, json.data.refreshToken);
      return json.data;
    } catch {
      // Network failure during refresh should NOT wipe valid tokens unnecessarily.
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export interface RequestOptions extends Omit<RequestInit, 'headers'> {
  headers?: Record<string, string>;
  skipAuth?: boolean;
  skipRefresh?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { skipAuth = false, skipRefresh = false, headers = {}, ...init } = options;

  const requestHeaders: Record<string, string> = {
    ...headers,
  };

  if (init.body && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  const token = getMemoryAccessToken();
  if (!skipAuth && token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: requestHeaders,
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new ApiClientError(
      isAbort
        ? 'The request timed out. Please try again.'
        : 'Unable to reach the server. Check your network connection and try again.',
      0,
      isAbort ? 'TIMEOUT_ERROR' : 'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (res.status === 401 && !skipAuth && !skipRefresh) {
    const refreshed = await refreshSessionOnce();
    if (refreshed?.accessToken) {
      return apiRequest<T>(path, {
        ...options,
        skipRefresh: true,
      });
    }
    const stillHasRefresh = Boolean(await getStoredRefreshToken());
    if (!stillHasRefresh) {
      onSessionExpiredCallback?.('Your session has expired. Please sign in again.');
      throw new ApiClientError(
        'Your session has expired. Please sign in again.',
        401,
        'SESSION_EXPIRED',
      );
    }
    throw new ApiClientError(
      'Unable to verify your session right now. Check your network connection.',
      0,
      'NETWORK_ERROR',
    );
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const json = (await res.json()) as ApiResponse<T>;
  return json.data;
}

export function buildQueryString(
  params: Record<string, string | number | undefined | null>,
): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      parts.push(
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value).trim())}`,
      );
    }
  }
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}
