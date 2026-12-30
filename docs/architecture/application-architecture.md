# Application Architecture

## Backend (`apps/api` — NestJS 11)

Modular NestJS structure with global `/api` prefix, Swagger UI (`/api/docs`), Helmet headers, configurable CORS, global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`), and centralized `AllExceptionsFilter`.

| Module | Responsibility |
|---|---|
| `PrismaModule` / `PrismaService` | Global Prisma 6 client lifecycle (`$connect`, `$disconnect`), safe error mapping (`P1001`, `P1002`, `P1003`, `P1008`, `P1017`), lightweight `SELECT 1` health check |
| `HealthModule` | Public `GET /api/health` returning API + database connectivity status (`200` / `503`) |
| `AuthModule` | Registration, login, JWT access tokens, SHA-256 hashed refresh-token rotation, family-based reuse detection, logout, throttling, `GET /api/auth/me` |
| `UsersModule` | Authenticated profile read/update (`GET/PUT /api/users/me`) |
| `ProjectsModule` | User-scoped project CRUD, search, status filter, sorting, pagination, grouped task completion counts |
| `TasksModule` | User-scoped task CRUD, search, project/status/priority/due-date filters, sorting, pagination, parent project ownership checks |
| `DashboardModule` | Aggregated user-scoped counts using 2 parallel `groupBy(['status'])` queries |

## Web Application (`apps/web` — Next.js 15 App Router)

- **Auth group `(auth)`:** `/login`, `/register`
- **Dashboard group `(dashboard)`:** `/dashboard`, `/projects`, `/projects/[id]`, `/tasks` (List + Kanban Board), `/calendar`, `/timeline`, `/analytics`, `/settings`
- **State management:** TanStack Query v5 (`staleTime: 30s`, `gcTime: 5m`, smart retry skipping `4xx/429`, `mutations: { retry: 0 }`) with centralized query keys (`src/lib/query-keys.ts`) and optimistic update + rollback helpers (`src/lib/task-cache.ts`).
- **Forms & validation:** React Hook Form + Zod (`src/lib/validation/schemas.ts`).
- **Styling & UX:** Tailwind CSS 4, Lucide React, Sonner toasts, persistent light/dark theme (`ThemeProvider`), global `Ctrl+K` command palette.

## Android Mobile Application (`apps/mobile` — React Native + Expo SDK 53)

- **Navigation:** Expo Router (`(auth)/login`, `(auth)/register`, `(tabs)/dashboard`, `(tabs)/projects`, `(tabs)/tasks`, `(tabs)/settings`, `project/[id]`).
- **Token storage:** `expo-secure-store` (`src/lib/auth-storage.ts`) with in-memory access token and single-flight refresh mutex (`src/lib/api/client.ts`).
- **State management:** TanStack Query v5 with centralized keys (`src/lib/query-keys.ts`), optimistic task completion with rollback (`src/lib/task-cache.ts`), and pull-to-refresh.

## Shared Package (`packages/shared`)

Compiles TypeScript enums, response/entity interfaces, status/priority labels, and design tokens (`taskflowPalette`, `taskflowTypography`, `taskflowSpacing`, `taskflowRadius`) consumed by all three apps.
