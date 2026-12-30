# Entity-Relationship Diagram

Generated from the actual Prisma schema at `apps/api/prisma/schema.prisma`.

```mermaid
erDiagram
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
        ClientType client_type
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
        ProjectStatus status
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
        TaskPriority priority
        TaskStatus status
        date due_date "nullable"
        timestamp created_at
        timestamp updated_at
    }

    USERS ||--o{ SESSIONS : "owns (CASCADE)"
    USERS ||--o{ PROJECTS : "owns (CASCADE)"
    USERS ||--o{ TASKS : "owns (CASCADE)"
    PROJECTS ||--o{ TASKS : "contains via (project_id, user_id) (CASCADE)"
```
