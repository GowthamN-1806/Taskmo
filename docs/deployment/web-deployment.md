# Web Deployment (`apps/web` — Vercel)

[`apps/web/vercel.json`](../../apps/web/vercel.json) is preconfigured for the `pnpm` monorepo.

## Steps

1. Import the GitHub repository in Vercel.
2. Set **Root Directory** to `apps/web`.
3. Add environment variable:
   - `NEXT_PUBLIC_API_URL=https://<your-backend-domain>/api`
4. Deploy. `vercel.json` automatically runs:
   - **Install:** `cd ../.. && pnpm install --frozen-lockfile`
   - **Build:** `cd ../.. && pnpm --filter @taskflow/shared build && pnpm --filter @taskflow/web build`
5. Update `CORS_ORIGIN` on Render to match the exact deployed Vercel URL and redeploy the API so cookie-based refresh and CORS work over HTTPS.
