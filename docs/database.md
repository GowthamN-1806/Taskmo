# TaskFlow Database Schema & ER Diagram

TaskFlow uses **Supabase Cloud PostgreSQL** exclusively as its hosted PostgreSQL database. All schema management uses **Prisma ORM (v6.19.3)** and **Prisma migrations** from the single NestJS backend (`apps/api`).

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : "owns"
    USERS ||--o{ TASKS : "owns"
    USERS ||--o{ SESSIONS : "authenticates"
    PROJECTS ||--o{ TASKS : "contains"

    USERS {
        uuid id PK
        varchar(120) full_name
        varchar(255) email UK
        varchar(255) password_hash
        timestamp created_at
        timestamp updated_at
    }

    SESSIONS {
        uuid id PK
        uuid user_id FK
        uuid family_id
        varchar(64) refresh_token_hash UK
        ClientType client_type "WEB | MOBILE"
        timestamp expires_at
        timestamp revoked_at "nullable"
        uuid replaced_by_session_id "nullable"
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

## Relationships & Ownership Guarantees

- **One user → many projects** (`projects.user_id -> users.id`, `ON DELETE CASCADE`).
- **One user → many sessions** (`sessions.user_id -> users.id`, `ON DELETE CASCADE`).
- **One project → many tasks** and **composite ownership FK**:
  - `projects` declares `UNIQUE (id, user_id)`.
  - `tasks` declares both `user_id -> users(id)` (`ON DELETE CASCADE`) and `(project_id, user_id) -> projects(id, user_id)` (`ON DELETE CASCADE`).
  - PostgreSQL itself prevents creating or moving a task under another user's project.
- Deleting a `User` cascades to all owned `Projects`, `Tasks`, and `Sessions`. Deleting a `Project` cascades to all contained `Tasks`.

## Enums

| Enum | Values |
|---|---|
| `ProjectStatus` | `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED` |
| `TaskPriority` | `LOW`, `MEDIUM`, `HIGH` |
| `TaskStatus` | `PENDING`, `IN_PROGRESS`, `COMPLETED` |
| `ClientType` | `WEB`, `MOBILE` |

## Indexes

| Table | Index | Purpose |
|---|---|---|
| `users` | `email` (unique) | Login lookup & unique email enforcement |
| `sessions` | `refresh_token_hash` (unique) | O(1) hashed refresh token lookup |
| `sessions` | `(user_id)`, `(family_id)`, `(user_id, revoked_at)`, `(expires_at)` | Session revocation & token-reuse family invalidation |
| `projects` | `(user_id)`, `(user_id, status)`, `(user_id, name)`, `(id, user_id)` (unique) | Owner scoping, dashboard counts, status filter, name search, composite FK |
| `tasks` | `(user_id)`, `(project_id)`, `(user_id, status)`, `(user_id, priority)`, `(project_id, status)`, `(project_id, priority)`, `(user_id, due_date)` | Owner/project scoping, dashboard aggregates, filtering, sorting |

## Applied Migrations

1. `20261230071616_init` — Creates `users`, `projects`, `tasks`, enums, composite ownership FK, and indexes.
2. `20261230085629_add_sessions_table` — Creates `ClientType` enum and `sessions` table for refresh-token rotation and revocation.

Verified status: `Database schema is up to date!` (Supabase PostgreSQL, `DIRECT_URL` port `5432` for migrations, `DATABASE_URL` port `6543` with `?pgbouncer=true` for runtime queries).
