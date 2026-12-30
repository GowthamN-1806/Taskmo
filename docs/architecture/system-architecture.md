# System Architecture

TaskFlow (branded **Taskmo** in the UI) is a cross-platform project and task management system built as a `pnpm` monorepo with **one shared NestJS backend** and **one PostgreSQL database** hosted on Supabase.

## High-Level Topology

```mermaid
flowchart LR
    Web["Web App\nNext.js 15 + React 19\n(apps/web)"]
    Mobile["Android App\nReact Native + Expo SDK 53\n(apps/mobile)"]
    API["NestJS 11 REST API\n/api prefix + Swagger\n(apps/api)"]
    Prisma["Prisma ORM 6"]
    DB[("Supabase Cloud PostgreSQL\nPooler :6543 / Direct :5432")]

    Web -->|"HTTPS REST\nIn-memory JWT + HttpOnly Cookie"| API
    Mobile -->|"HTTPS REST\nIn-memory JWT + SecureStore Refresh"| API
    API --> Prisma
    Prisma -->|"DATABASE_URL (runtime)"| DB
    Prisma -.->|"DIRECT_URL (migrations)"| DB
```

## Architectural Principles

1. **Single Backend (`apps/api`):** All business logic, validation, password hashing (`bcrypt`), JWT signing, refresh-token rotation, rate limiting, ownership authorization, and database access live exclusively in NestJS.
2. **PostgreSQL Hosting Only:** Supabase is used exclusively as a hosted PostgreSQL database. Supabase Auth, Supabase Edge Functions, and direct frontend-to-database connections are **not** used.
3. **Shared Contracts (`packages/shared`):** Enums (`ProjectStatus`, `TaskStatus`, `TaskPriority`, `ClientType`), labels, API response shapes, and design tokens are compiled once and imported by `api`, `web`, and `mobile`.
4. **Cross-Platform Synchronization:** Web and Android authenticate against the same user records and read/write the same `projects` and `tasks` tables through the same NestJS API.

## Security Boundaries

- **Web client:** Holds short-lived access tokens strictly in JavaScript memory. Refresh tokens are stored in a backend-issued `HttpOnly` cookie (`taskflow_refresh_token`) with Origin checking on refresh/logout.
- **Mobile client:** Holds short-lived access tokens in memory and stores rotated refresh tokens securely via `expo-secure-store`.
- **Database layer:** Foreign keys with `ON DELETE CASCADE` and a composite FK `(project_id, user_id) -> projects(id, user_id)` enforce ownership integrity inside PostgreSQL itself.
