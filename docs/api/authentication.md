# Authentication & Session Architecture

TaskFlow uses **custom NestJS authentication** (`bcrypt` + JWT + PostgreSQL-backed refresh sessions). Supabase Auth is not used.

## Client Flows

- **Web (`clientType: "web"`):**
  - Short-lived JWT `accessToken` is kept strictly in JavaScript memory.
  - Refresh token is stored in an `HttpOnly` cookie (`taskflow_refresh_token`), with `SameSite` configurable via `COOKIE_SAMESITE` (`lax` locally, `none` + `Secure` for cross-origin HTTPS production).
  - Cookie-based refresh/logout validates the `Origin` header against `CORS_ORIGIN`.
- **Mobile (`clientType: "mobile"`):**
  - Short-lived JWT `accessToken` is kept in memory.
  - Refresh token is returned in the auth JSON body and persisted securely via `expo-secure-store`.

## Refresh Token Rotation & Reuse Detection

1. Every session row stores only the **SHA-256 hash** (`refresh_token_hash`) of the random refresh token.
2. `POST /api/auth/refresh` atomically (inside a Prisma `$transaction`) creates a new session row in the same `familyId`, revokes the previous row, and links `replacedBySessionId`.
3. If an **already revoked** refresh token is presented again, all active sessions sharing that `familyId` are revoked immediately and `401 Unauthorized` is returned.

## Rate Limiting

Auth routes use `@nestjs/throttler`, configured by `AUTH_RATE_LIMIT_TTL_MS` (default `60000`) and `AUTH_RATE_LIMIT_LIMIT` (default `10`).

## Client Single-Flight Refresh & Resilience

Both Web and Mobile share a single in-flight refresh Promise when concurrent requests receive `401`, preventing accidental replay of a rotated refresh token. Transient network errors or timeouts do **not** clear a valid session.
