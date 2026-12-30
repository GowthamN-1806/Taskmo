# API Reference

Base prefix: `/api`
Interactive Swagger UI: `/api/docs` (JSON spec at `/api/docs-json`)

All successful responses follow the envelope:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

## Endpoints

### Health

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | API status + lightweight `SELECT 1` DB check (`200` healthy / `503` degraded) |

### Authentication

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public (throttled) | Create user account and issue session |
| `POST` | `/api/auth/login` | Public (throttled) | Authenticate user (`clientType`: `web` or `mobile`) |
| `POST` | `/api/auth/refresh` | Cookie / Body token (throttled) | Rotate refresh token and issue new access token |
| `POST` | `/api/auth/logout` | Cookie / Body token | Revoke current session and clear cookie |
| `GET` | `/api/auth/me` | Bearer JWT | Return current authenticated user |

### Users

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/users/me` | Bearer JWT | Fetch current user profile |
| `PUT` | `/api/users/me` | Bearer JWT | Update `fullName` |

### Projects

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/projects` | Bearer JWT | List user projects (`search`, `status`, `sortBy`, `order`, `page`, `limit`) |
| `GET` | `/api/projects/:id` | Bearer JWT | Get single project with task counts |
| `POST` | `/api/projects` | Bearer JWT | Create project (`name`, optional `description`, `status`, `startDate`, `endDate`) |
| `PUT` | `/api/projects/:id` | Bearer JWT | Update project (validates `endDate >= startDate`) |
| `DELETE` | `/api/projects/:id` | Bearer JWT | Delete project and cascade its tasks |

### Tasks

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/tasks` | Bearer JWT | List user tasks (`search`, `projectId`, `status`, `priority`, `dueDateFrom`, `dueDateTo`, `sortBy`, `order`, `page`, `limit`) |
| `GET` | `/api/tasks/:id` | Bearer JWT | Get single task with parent project summary |
| `POST` | `/api/tasks` | Bearer JWT | Create task under an owned project |
| `PUT` | `/api/tasks/:id` | Bearer JWT | Update task fields (status, priority, dueDate, projectId, etc.) |
| `DELETE` | `/api/tasks/:id` | Bearer JWT | Delete task |

### Dashboard

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/dashboard` | Bearer JWT | User-scoped summary counts via 2 parallel `groupBy(['status'])` queries |
