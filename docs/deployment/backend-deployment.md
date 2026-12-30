# Backend Deployment (`apps/api` — Render)

A ready-to-use Render Blueprint is provided at [`render.yaml`](../../render.yaml).

## Steps

1. In Render, choose **New → Blueprint** and connect the GitHub repository.
2. Render reads `render.yaml`, which runs:
   - **Build:** `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @taskflow/shared build && pnpm --filter @taskflow/api prisma:generate && pnpm --filter @taskflow/api build`
   - **Start:** `pnpm --filter @taskflow/api start:prod`
   - **Health check:** `/api/health`
3. Configure the `sync: false` secrets in the Render dashboard:
   - `DATABASE_URL` (Supabase Transaction pooler, port `6543`, with `?pgbouncer=true`)
   - `DIRECT_URL` (Supabase Session pooler / direct, port `5432`)
   - `JWT_SECRET` (minimum 32-character random secret)
   - `CORS_ORIGIN` (your deployed Vercel HTTPS URL, no trailing slash)
4. Verify migrations are applied against Supabase:
   ```bash
   pnpm --filter @taskflow/api prisma:status
   ```
5. Verify live endpoints:
   - `https://<your-backend-domain>/api/health`
   - `https://<your-backend-domain>/api/docs`
