# Request & Response Examples

## Login (`POST /api/auth/login`)

Request:
```json
{
  "email": "demo@taskflow.test",
  "password": "your-password",
  "clientType": "web"
}
```

Response (`200 OK`):
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "<jwt>",
    "expiresIn": "15m",
    "user": {
      "id": "<uuid>",
      "fullName": "Demo User",
      "email": "demo@taskflow.test",
      "createdAt": "2026-12-30T00:00:00.000Z"
    }
  }
}
```

For `"clientType": "mobile"`, `data` also includes `"refreshToken": "<opaque-token>"`.

## Dashboard (`GET /api/dashboard`)

Response (`200 OK`):
```json
{
  "success": true,
  "message": "Dashboard summary retrieved",
  "data": {
    "totalProjects": 3,
    "inProgressProjects": 2,
    "totalTasks": 6,
    "completedTasks": 2,
    "pendingTasks": 2,
    "inProgressTasks": 2
  }
}
```

## Create Task (`POST /api/tasks`)

Request:
```json
{
  "projectId": "<project-uuid>",
  "name": "Prepare release checklist",
  "description": "Verify environment variables and CORS",
  "priority": "HIGH",
  "status": "PENDING",
  "dueDate": "2026-12-31"
}
```

## Health (`GET /api/health`)

Response (`200 OK`):
```json
{
  "success": true,
  "message": "Taskmo API is healthy",
  "data": {
    "status": "ok",
    "service": "taskflow-api",
    "database": "connected"
  }
}
```
