# Data Flow

## Optimistic Task Completion Flow (Web & Mobile)

```mermaid
sequenceDiagram
    actor User
    participant UI as Web / Mobile UI
    participant QC as TanStack Query Cache
    participant API as NestJS API
    participant DB as PostgreSQL

    User->>UI: Click task completion checkbox
    UI->>QC: Cancel active queries & snapshot cache
    UI->>QC: Optimistically patch task, dashboard counts, project counts
    UI-->>User: Immediate visual update (checkbox, badge, counts)
    UI->>API: PUT /api/tasks/:id { status }
    API->>DB: Verify ownership & update row
    alt Success
        DB-->>API: Updated Task
        API-->>UI: 200 OK + TaskItem
        UI->>QC: Replace cached item & reconcile on settle
    else Failure
        API-->>UI: 4xx / 5xx / Network error
        UI->>QC: Rollback snapshot
        UI-->>User: Error toast / alert
    end
```

## Authentication & Single-Flight Refresh Flow

```mermaid
sequenceDiagram
    participant Client as Web / Mobile Client
    participant API as NestJS Auth
    participant DB as PostgreSQL (sessions)

    Client->>API: Protected API request (expired Bearer JWT)
    API-->>Client: 401 Unauthorized
    Note over Client: Concurrent 401s share ONE refresh Promise
    Client->>API: POST /api/auth/refresh (HttpOnly cookie or body token)
    API->>DB: Lookup SHA-256 hash in sessions
    alt Token valid & not revoked
        API->>DB: Transaction: create new session + revoke old
        API-->>Client: New accessToken (+ rotated refreshToken)
        Client->>API: Retry original request with new Bearer JWT
    else Token already revoked (reuse detected)
        API->>DB: Revoke entire token family
        API-->>Client: 401 Unauthorized
        Client-->>Client: Clear auth state & redirect to Login
    else Transient network / timeout error
        Client-->>Client: Keep stored session & show network error
    end
```
