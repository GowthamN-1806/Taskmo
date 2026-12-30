import type {
  ApiErrorResponse,
  ApiResponse,
  AuthResponse,
} from '@taskflow/shared';

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api'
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
}

// Access token lives STRICTLY in JavaScript memory (never localStorage/sessionStorage).
let memoryAccessToken: string | null = null;
let refreshInFlight: Promise<AuthResponse | null> | null = null;
let onSessionExpiredCallback: (() => void) | null = null;

export function getAccessToken(): string | null {
  return memoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  memoryAccessToken = token;
}

export function setOnSessionExpired(cb: (() => void) | null): void {
  onSessionExpiredCallback = cb;
}

async function parseErrorResponse(res: Response): Promise<ApiClientError> {
  try {
    const body = (await res.json()) as Partial<ApiErrorResponse>;
    const msg =
      typeof body.message === 'string' && body.message.trim().length > 0
        ? body.message
        : `Request failed with status ${res.status}`;
    return new ApiClientError(
      msg,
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
 * Deduplicates simultaneous refresh calls using a shared in-flight Promise
 * so concurrent 401 responses never replay a rotated refresh token.
 */
export async function refreshSessionOnce(): Promise<AuthResponse | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        setAccessToken(null);
        return null;
      }

      const json = (await res.json()) as ApiResponse<AuthResponse>;
      if (!json?.data?.accessToken) {
        setAccessToken(null);
        return null;
      }

      setAccessToken(json.data.accessToken);
      return json.data;
    } catch {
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

  if (!skipAuth && memoryAccessToken) {
    requestHeaders.Authorization = `Bearer ${memoryAccessToken}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: requestHeaders,
      credentials: 'include',
    });
  } catch {
    throw new ApiClientError(
      'Unable to reach the server. Check your connection and try again.',
      0,
      'NETWORK_ERROR',
    );
  }

  if (res.status === 401 && !skipAuth && !skipRefresh) {
    const refreshed = await refreshSessionOnce();
    if (refreshed?.accessToken) {
      return apiRequest<T>(path, {
        ...options,
        skipRefresh: true,
      });
    }
    onSessionExpiredCallback?.();
    throw new ApiClientError(
      'Your session has expired. Please sign in again.',
      401,
      'SESSION_EXPIRED',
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
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      search.set(key, String(value).trim());
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}
