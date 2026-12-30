# Database Schema

Database engine: **PostgreSQL** hosted on **Supabase Cloud**.
ORM: **Prisma 6** (`apps/api/prisma/schema.prisma`).

## Enums

| Enum | Values |
|---|---|
| `ProjectStatus` | `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED` |
| `TaskPriority` | `LOW`, `MEDIUM`, `HIGH` |
| `TaskStatus` | `PENDING`, `IN_PROGRESS`, `COMPLETED` |
| `ClientType` | `WEB`, `MOBILE` |

## Tables

### `users` (`User`)

| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | PK, default `uuid()` |
| `full_name` | `VARCHAR(120)` | NOT NULL |
| `email` | `VARCHAR(255)` | UNIQUE, NOT NULL |
| `password_hash` | `VARCHAR(255)` | NOT NULL (`bcrypt`) |
| `created_at` | `TIMESTAMP` | NOT NULL, default `now()` |
| `updated_at` | `TIMESTAMP` | NOT NULL, auto-updated |

### `sessions` (`Session`)

Tracks server-side refresh token rotation and reuse detection. Raw refresh tokens are never stored.

| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | PK, default `uuid()` |
| `user_id` | `UUID` | FK → `users.id` (`ON DELETE CASCADE`) |
| `family_id` | `UUID` | Token family ID for reuse revocation |
| `refresh_token_hash` | `VARCHAR(64)` | UNIQUE, SHA-256 hex digest |
| `client_type` | `ClientType` | `WEB` or `MOBILE` |
| `expires_at` | `TIMESTAMP` | NOT NULL |
| `revoked_at` | `TIMESTAMP` | Nullable |
| `replaced_by_session_id` | `UUID` | Nullable |
| `created_at` / `updated_at` | `TIMESTAMP` | Timestamps |

Indexes: `(user_id)`, `(family_id)`, `(user_id, revoked_at)`, `(expires_at)`.

### `projects` (`Project`)

| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | PK, default `uuid()` |
| `user_id` | `UUID` | FK → `users.id` (`ON DELETE CASCADE`) |
| `name` | `VARCHAR(150)` | NOT NULL |
| `description` | `TEXT` | Nullable |
| `status` | `ProjectStatus` | Default `NOT_STARTED` |
| `start_date` | `DATE` | Nullable |
| `end_date` | `DATE` | Nullable |
| `created_at` / `updated_at` | `TIMESTAMP` | Timestamps |

Constraints & Indexes: `UNIQUE (id, user_id)` (supports composite task FK), `(user_id)`, `(user_id, status)`, `(user_id, name)`.

### `tasks` (`Task`)

| Column | Type | Constraints |
|---|---|---|
| `id` | `UUID` | PK, default `uuid()` |
| `user_id` | `UUID` | FK → `users.id` (`ON DELETE CASCADE`) |
| `project_id` | `UUID` | Composite FK `(project_id, user_id)` → `projects(id, user_id)` (`ON DELETE CASCADE`) |
| `name` | `VARCHAR(150)` | NOT NULL |
| `description` | `TEXT` | Nullable |
| `priority` | `TaskPriority` | Default `MEDIUM` |
| `status` | `TaskStatus` | Default `PENDING` |
| `due_date` | `DATE` | Nullable |
| `created_at` / `updated_at` | `TIMESTAMP` | Timestamps |

Indexes: `(user_id)`, `(project_id)`, `(user_id, status)`, `(user_id, priority)`, `(project_id, status)`, `(project_id, priority)`, `(user_id, due_date)`.

## Ownership Integrity

The composite foreign key `(project_id, user_id) -> projects(id, user_id)` makes it structurally impossible at the PostgreSQL level for a task to belong to one user while referencing another user's project.
