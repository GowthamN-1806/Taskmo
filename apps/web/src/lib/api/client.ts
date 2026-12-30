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

const REQUEST_TIMEOUT_MS = 15_000;

type RefreshOutcome =
  | { status: 'ok'; data: AuthResponse }
  | { status: 'invalid' }
  | { status: 'network_error' };

// Access token lives STRICTLY in JavaScript memory (never localStorage/sessionStorage).
let memoryAccessToken: string | null = null;
let refreshOutcomeInFlight: Promise<RefreshOutcome> | null = null;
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
 * Distinguishes invalid/revoked sessions from transient network/timeout errors.
 */
async function refreshSessionOutcome(): Promise<RefreshOutcome> {
  if (refreshOutcomeInFlight) {
    return refreshOutcomeInFlight;
  }

  refreshOutcomeInFlight = (async (): Promise<RefreshOutcome> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
        signal: controller.signal,
      });

      if (res.status === 401 || res.status === 403) {
        setAccessToken(null);
        return { status: 'invalid' };
      }

      if (!res.ok) {
        return { status: 'network_error' };
      }

      const json = (await res.json()) as ApiResponse<AuthResponse>;
      if (!json?.data?.accessToken) {
        setAccessToken(null);
        return { status: 'invalid' };
      }

      setAccessToken(json.data.accessToken);
      return { status: 'ok', data: json.data };
    } catch {
      // Transient network error or timeout must NOT wipe a valid session.
      return { status: 'network_error' };
    } finally {
      clearTimeout(timeoutId);
      refreshOutcomeInFlight = null;
    }
  })();

  return refreshOutcomeInFlight;
}

export async function refreshSessionOnce(): Promise<AuthResponse | null> {
  const outcome = await refreshSessionOutcome();
  return outcome.status === 'ok' ? outcome.data : null;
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

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  if (init.signal) {
    if (init.signal.aborted) controller.abort();
    else init.signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: requestHeaders,
      credentials: 'include',
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new ApiClientError(
      isAbort
        ? 'The request timed out. Please try again.'
        : 'Unable to reach the server. Check your connection and try again.',
      0,
      isAbort ? 'TIMEOUT_ERROR' : 'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (res.status === 401 && !skipAuth && !skipRefresh) {
    const outcome = await refreshSessionOutcome();
    if (outcome.status === 'ok') {
      return apiRequest<T>(path, {
        ...options,
        skipRefresh: true,
      });
    }
    if (outcome.status === 'invalid') {
      onSessionExpiredCallback?.();
      throw new ApiClientError(
        'Your session has expired. Please sign in again.',
        401,
        'SESSION_EXPIRED',
      );
    }
    throw new ApiClientError(
      'Unable to verify your session right now. Check your connection and try again.',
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
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      search.set(key, String(value).trim());
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}
