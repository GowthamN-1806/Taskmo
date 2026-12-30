export enum NodeEnv {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

export type CookieSameSite = 'lax' | 'strict' | 'none';

export interface ValidatedEnv {
  PORT: number;
  NODE_ENV: NodeEnv;
  DATABASE_URL: string;
  DIRECT_URL: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  CORS_ORIGIN: string;
  REFRESH_TOKEN_TTL_DAYS: number;
  AUTH_RATE_LIMIT_TTL_MS: number;
  AUTH_RATE_LIMIT_LIMIT: number;
  COOKIE_SAMESITE: CookieSameSite;
  COOKIE_DOMAIN?: string;
}

const REQUIRED_KEYS: (keyof ValidatedEnv)[] = [
  'PORT',
  'NODE_ENV',
  'DATABASE_URL',
  'DIRECT_URL',
  'JWT_SECRET',
  'JWT_EXPIRES_IN',
  'CORS_ORIGIN',
];

/**
 * Validates required environment variables at startup without ever logging
 * or embedding secret values in error messages.
 */
export function validateEnv(config: Record<string, unknown>): ValidatedEnv {
  const errors: string[] = [];

  for (const key of REQUIRED_KEYS) {
    const raw = config[key];
    if (typeof raw !== 'string' && typeof raw !== 'number') {
      errors.push(`${key} is required`);
    } else if (String(raw).trim().length === 0) {
      errors.push(`${key} must not be empty`);
    }
  }

  const port = Number(config.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push('PORT must be a valid integer between 1 and 65535');
  }

  const nodeEnv = String(config.NODE_ENV ?? '').trim() as NodeEnv;
  if (!Object.values(NodeEnv).includes(nodeEnv)) {
    errors.push(
      `NODE_ENV must be one of: ${Object.values(NodeEnv).join(', ')}`,
    );
  }

  const jwtSecret = String(config.JWT_SECRET ?? '').trim();
  if (jwtSecret.length > 0 && jwtSecret.length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters long');
  }

  const databaseUrl = String(config.DATABASE_URL ?? '').trim();
  if (databaseUrl.length > 0 && !/^postgres(ql)?:\/\//i.test(databaseUrl)) {
    errors.push('DATABASE_URL must be a valid PostgreSQL connection URL');
  }

  const directUrl = String(config.DIRECT_URL ?? '').trim();
  if (directUrl.length > 0 && !/^postgres(ql)?:\/\//i.test(directUrl)) {
    errors.push('DIRECT_URL must be a valid PostgreSQL connection URL');
  }

  const corsOrigin = String(config.CORS_ORIGIN ?? '').trim();
  if (
    nodeEnv === NodeEnv.Production &&
    corsOrigin.split(',').some((o) => o.trim() === '*')
  ) {
    errors.push('CORS_ORIGIN must not use wildcard "*" in production');
  }

  const refreshTtlDays = config.REFRESH_TOKEN_TTL_DAYS
    ? Number(config.REFRESH_TOKEN_TTL_DAYS)
    : 7;
  if (
    !Number.isInteger(refreshTtlDays) ||
    refreshTtlDays < 1 ||
    refreshTtlDays > 90
  ) {
    errors.push('REFRESH_TOKEN_TTL_DAYS must be an integer between 1 and 90');
  }

  const authRateLimitTtlMs = config.AUTH_RATE_LIMIT_TTL_MS
    ? Number(config.AUTH_RATE_LIMIT_TTL_MS)
    : 60_000;
  if (!Number.isInteger(authRateLimitTtlMs) || authRateLimitTtlMs < 1000) {
    errors.push('AUTH_RATE_LIMIT_TTL_MS must be an integer >= 1000');
  }

  const authRateLimitLimit = config.AUTH_RATE_LIMIT_LIMIT
    ? Number(config.AUTH_RATE_LIMIT_LIMIT)
    : 10;
  if (!Number.isInteger(authRateLimitLimit) || authRateLimitLimit < 1) {
    errors.push('AUTH_RATE_LIMIT_LIMIT must be a positive integer');
  }

  const cookieSameSite = String(config.COOKIE_SAMESITE ?? 'lax')
    .trim()
    .toLowerCase() as CookieSameSite;
  if (!['lax', 'strict', 'none'].includes(cookieSameSite)) {
    errors.push('COOKIE_SAMESITE must be one of: lax, strict, none');
  }

  if (cookieSameSite === 'none' && nodeEnv !== NodeEnv.Production) {
    // Allowed only if HTTPS is used; warn via validation only in strict production cases.
  }

  const rawCookieDomain =
    typeof config.COOKIE_DOMAIN === 'string'
      ? config.COOKIE_DOMAIN.trim()
      : undefined;

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n- ${errors.join('\n- ')}`,
    );
  }

  return {
    PORT: port,
    NODE_ENV: nodeEnv,
    DATABASE_URL: databaseUrl,
    DIRECT_URL: directUrl,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: String(config.JWT_EXPIRES_IN).trim(),
    CORS_ORIGIN: corsOrigin,
    REFRESH_TOKEN_TTL_DAYS: refreshTtlDays,
    AUTH_RATE_LIMIT_TTL_MS: authRateLimitTtlMs,
    AUTH_RATE_LIMIT_LIMIT: authRateLimitLimit,
    COOKIE_SAMESITE: cookieSameSite,
    ...(rawCookieDomain ? { COOKIE_DOMAIN: rawCookieDomain } : {}),
  };
}

export function parseCorsOrigins(corsOrigin: string): string[] {
  return corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}
