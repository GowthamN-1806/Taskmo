# Development Workflow

## Common Scripts

From the repository root:

```bash
pnpm run build:shared    # Compile packages/shared
pnpm run build:api       # Build NestJS API
pnpm run build:web       # Build Next.js web app
pnpm run build           # Build shared + api + web
pnpm run typecheck       # Run tsc --noEmit across all workspaces
pnpm run dev:api         # Start NestJS API in watch mode
pnpm run dev:web         # Start Next.js dev server (:3000)
pnpm run dev:mobile      # Start Expo dev server
```

## Working Rules

- Build `packages/shared` after editing shared types, enums, or tokens.
- Keep `DATABASE_URL` (port `6543`, `?pgbouncer=true`) and `DIRECT_URL` (port `5432`) strictly in `apps/api/.env`.
- Always run `pnpm run typecheck` and unit tests before committing.
- Never commit `.env` files, build caches, or signing keys.
