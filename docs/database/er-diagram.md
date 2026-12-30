# TaskFlow Database Schema & ER Diagram

TaskFlow uses **Supabase Cloud PostgreSQL** exclusively as its hosted PostgreSQL database. All schema management uses **Prisma ORM (v6)** and **Prisma migrations** from the single NestJS backend (`apps/api`).

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : "owns"
    USERS ||--o{ TASKS : "owns"
    PROJECTS ||--o{ TASKS : "contains"

    USERS {
        uuid id PK
        varchar(120) full_name
        varchar(255) email UK
        varchar(255) password_hash
        timestamp created_at
        timestamp updated_at
    }

    PROJECTS {
        uuid id PK
        uuid user_id FK
        varchar(150) name
        text description "nullable"
        ProjectStatus status "NOT_STARTED | IN_PROGRESS | COMPLETED"
        date start_date "nullable"
        date end_date "nullable"
        timestamp created_at
        timestamp updated_at
    }

    TASKS {
        uuid id PK
        uuid user_id FK
        uuid project_id FK
        varchar(150) name
        text description "nullable"
        TaskPriority priority "LOW | MEDIUM | HIGH"
        TaskStatus status "PENDING | IN_PROGRESS | COMPLETED"
        date due_date "nullable"
        timestamp created_at
        timestamp updated_at
    }
```

## Ownership Consistency Guarantee

To guarantee that a task can never belong to a different user than its parent project — even at the database level:

- `projects` declares a composite unique constraint: `UNIQUE (id, user_id)`.
- `tasks` declares:
  - A direct foreign key `user_id -> users(id)` with `ON DELETE CASCADE`.
  - A composite foreign key `(project_id, user_id) -> projects(id, user_id)` with `ON DELETE CASCADE`.

Deleting a `User` cascades to all owned `Projects` and `Tasks`. Deleting a `Project` cascades to all contained `Tasks`.

## Indexes

| Table | Index | Purpose |
|---|---|---|
| `users` | `email` (unique) | Fast login lookup & unique email enforcement |
| `projects` | `(user_id)` | List projects owned by a user |
| `projects` | `(user_id, status)` | Dashboard "Projects In Progress" & status filter |
| `projects` | `(user_id, name)` | Project name search scoped to owner |
| `tasks` | `(user_id)` | List all tasks owned by a user |
| `tasks` | `(project_id)` | List tasks under a project |
| `tasks` | `(user_id, status)` | Dashboard counts & status filtering |
| `tasks` | `(user_id, priority)` | Priority filtering across user tasks |
| `tasks` | `(project_id, status)` | Project-scoped task status filtering |
| `tasks` | `(project_id, priority)` | Project-scoped task priority filtering |
| `tasks` | `(user_id, due_date)` | Sorting / upcoming due-date queries |

## Connection Strategy (Prisma 6 + Supabase)

- `DATABASE_URL` — Supabase **pooled** connection (PgBouncer Transaction pooler, port `6543`, `?pgbouncer=true`) used by Prisma Client at runtime.
- `DIRECT_URL` — Supabase **direct/session** PostgreSQL connection (port `5432`) used by Prisma CLI (`prisma migrate dev` / `prisma migrate deploy`).

> **Note:** Supabase Auth, Supabase Edge Functions, and direct frontend/mobile database connections are intentionally **not** used.
