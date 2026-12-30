# Prisma Schema & Migrations

The canonical schema lives at [`apps/api/prisma/schema.prisma`](../../apps/api/prisma/schema.prisma).

## Connection Setup (Supabase PostgreSQL)

- `DATABASE_URL`: Supabase **Transaction Pooler** (port `6543`, append `?pgbouncer=true`) used by NestJS at runtime.
- `DIRECT_URL`: Supabase **Session Pooler / Direct** (port `5432`) used by Prisma CLI migrations.

## Applied Migrations

Located in `apps/api/prisma/migrations/`:

1. `20261230071616_init` — Creates `users`, `projects`, `tasks`, enums, composite ownership FK, and indexes.
2. `20261230085629_add_sessions_table` — Adds `sessions` table and `ClientType` enum for refresh-token rotation and reuse detection.

## Commands

```bash
pnpm --filter @taskflow/api prisma:validate
pnpm --filter @taskflow/api prisma:generate
pnpm --filter @taskflow/api prisma:status
pnpm --filter @taskflow/api prisma:migrate:deploy   # safe for production
pnpm --filter @taskflow/api prisma:migrate:dev      # local development
pnpm --filter @taskflow/api prisma:seed             # synthetic dev/demo data only
```

## Synthetic Seed Data

`apps/api/prisma/seed.ts` is idempotent and hashes passwords with `bcrypt`:
- `demo@taskflow.test` — 3 projects, 6 tasks
- `teammate@taskflow.test` — 1 project, 1 task
