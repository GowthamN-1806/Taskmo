# Environment Setup

Never commit `.env`, `.env.local`, or `.env.production` files. Use placeholders from `.env.example` and `apps/mobile/.env.example`.

## Backend (`apps/api/.env`)

| Variable | Required | Notes |
|---|---|---|
| `PORT` | Yes | Local default `4000` |
| `NODE_ENV` | Yes | `development`, `production`, or `test` |
| `DATABASE_URL` | Yes | Supabase pooled PostgreSQL URL (`:6543/postgres?pgbouncer=true`) |
| `DIRECT_URL` | Yes | Supabase session/direct PostgreSQL URL (`:5432/postgres`) |
| `JWT_SECRET` | Yes | Random string, minimum 32 characters |
| `JWT_EXPIRES_IN` | Yes | e.g. `15m` (short-lived access token) |
| `CORS_ORIGIN` | Yes | Comma-separated allowed origin(s); wildcard `*` blocked in production |
| `REFRESH_TOKEN_TTL_DAYS` | Optional | Integer `1–90` (default `7`) |
| `AUTH_RATE_LIMIT_TTL_MS` | Optional | Window in ms (default `60000`) |
| `AUTH_RATE_LIMIT_LIMIT` | Optional | Max requests per window (default `10`) |
| `COOKIE_SAMESITE` | Optional | `lax`, `strict`, or `none` (use `none` for cross-origin HTTPS) |
| `COOKIE_DOMAIN` | Optional | Explicit cookie domain if needed |

## Web (`apps/web/.env.local`)

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_API_URL` | Local: `http://localhost:4000/api` · Production: `https://<backend>/api` |

## Mobile (`apps/mobile/.env`)

| Variable | Notes |
|---|---|
| `EXPO_PUBLIC_API_URL` | Android emulator: `http://10.0.2.2:4000/api` · Physical device: `http://<LAN-IP>:4000/api` · Production: `https://<backend>/api` |
