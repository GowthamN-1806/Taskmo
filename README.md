# TaskFlow

A minimal, full-stack **Project Management System (Web + Android Mobile)** built as a `pnpm` monorepo with a single NestJS backend and Supabase-hosted PostgreSQL (accessed exclusively via Prisma ORM).

## Architecture Rules

- **Single Backend**: NestJS (`apps/api`) handles all business logic, custom auth (`bcrypt` + JWT), ownership authorization, validation, and database access.
- **Database Hosting**: **Supabase Cloud PostgreSQL** exclusively — **no** Supabase Auth, **no** Supabase Edge Functions, **no** direct DB access from web/mobile.
- **ORM & Migrations**: Prisma ORM with pooled (`DATABASE_URL`) and direct (`DIRECT_URL`) Supabase connections (configured in Phase 2).
- **Clients**:
  - `apps/web` — Next.js + TypeScript + Tailwind CSS
  - `apps/mobile` — React Native + Expo + TypeScript + `expo-secure-store`
  - `packages/shared` — Shared TypeScript enums & API contracts

See [docs/architecture.md](docs/architecture.md) for details.

## Monorepo Structure

```text
TASKFLOW/
├── apps/
│   ├── api/          # NestJS REST API + Prisma ORM
│   ├── web/          # Next.js web application
│   └── mobile/       # Expo (React Native) Android application
├── packages/
│   └── shared/       # Shared types, enums, and API contracts
├── docs/             # Architecture, ER diagram, and API documentation
├── .env.example      # Environment variable template
├── pnpm-workspace.yaml
└── package.json
```

## Database Setup (Supabase Cloud PostgreSQL + Prisma 6)

TaskFlow uses **Supabase exclusively as the cloud PostgreSQL host**. Do **not** enable Supabase Auth or Edge Functions, and never expose database credentials to `apps/web` or `apps/mobile`.

See [docs/database/er-diagram.md](docs/database/er-diagram.md) for the full ER diagram, constraints, and indexes.

### 1. Configure Environment Variables

Copy `apps/api/.env.example` to `apps/api/.env` and fill in your Supabase PostgreSQL connection strings from **Supabase Dashboard → Project Settings → Database**:

- `DATABASE_URL` — **Pooled** connection string (Transaction pooler, port `6543`, append `?pgbouncer=true`) for runtime Prisma Client queries.
- `DIRECT_URL` — **Direct/Session** connection string (port `5432`) for Prisma migrations.

### 2. Validate Schema & Generate Prisma Client

```bash
pnpm --filter @taskflow/api prisma:validate
pnpm --filter @taskflow/api prisma:generate
```

### 3. Run Migrations & Seed (requires live Supabase credentials)

```bash
pnpm --filter @taskflow/api prisma:migrate:dev --name init
pnpm --filter @taskflow/api prisma:seed
```

For production deployments, apply existing migrations with:

```bash
pnpm --filter @taskflow/api prisma:migrate:deploy
```

The seed script inserts **synthetic test data only** (`demo@taskflow.test` / `DemoPass123!` and `teammate@taskflow.test` / `SecondPass123!`).

## Development Phases

- **Phase 1**: Repository setup & monorepo scaffolding *(completed)*
- **Phase 2**: Prisma schema & Supabase PostgreSQL integration *(in progress — schema ready; live migrations pending Supabase credentials)*
- **Phase 3**: NestJS authentication & REST APIs
- **Phase 4**: Next.js web application
- **Phase 5**: React Native (Expo) Android application
- **Phase 6**: Shared API integration & cross-platform synchronization
- **Phase 7**: Testing & security verification
- **Phase 8**: Deployment, Android APK & documentation
