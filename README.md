# TASKFLOW — Cross-Platform Project and Task Management System

> Branded **Taskmo** across the Web, Android, and API interfaces.

TaskFlow is a cross-platform project and task management system built as a **`pnpm` monorepo** with **one shared NestJS backend** and **one PostgreSQL database** hosted on Supabase. It lets users create projects, organize tasks, track completion progress, and stay synchronized across Web and Android.

---

## Project Overview

Managing personal work, coursework, or freelance deliverables often means juggling disconnected web tools and mobile lists. TaskFlow solves this with a focused, distraction-free workspace powered by a single source of truth — ideal for:

- **Students** organizing assignments, deadlines, and semester milestones.
- **Developers** tracking features, priorities, and sprint tasks across devices.
- **Freelancers** managing client deliverables and due dates.
- **Individuals & small personal workflows** needing fast list and Kanban views without team-collaboration bloat.

---

## Key Features

**Authentication**
- Registration, login, logout, and current-user profile (`/api/auth/me`)
- Unique email validation and `bcrypt` password hashing
- Short-lived JWT access tokens + rotating, SHA-256 hashed refresh tokens with reuse detection
- Single-flight token refresh and resilient offline handling

**Project Management**
- Create, view, edit, and delete projects (cascading task deletion)
- Project status tracking (`NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`)
- Start/end dates, task completion progress bars, search, filter, sort, and pagination

**Task Management**
- Create, edit, delete, and mark tasks completed with **optimistic UI updates and rollback**
- Priorities (`LOW`, `MEDIUM`, `HIGH`), statuses (`PENDING`, `IN_PROGRESS`, `COMPLETED`), due dates, and project association
- Combined search, status, priority, project, and due-date range filters with URL persistence

**Dashboard**
- Live totals: projects, in-progress projects, tasks, completed, pending, and in-progress tasks
- Segmented completion bar, upcoming deadlines, focus timer, and mini calendar

**Web Application (`apps/web`)**
- Dashboard, Projects (grid/table), Project details, Tasks (List + Kanban Board), Calendar, Timeline, Analytics, and Settings
- Global `Ctrl+K` command palette, removable filter chips, and persistent light/dark themes (Minimal Dark + Lime Green default)

**Android Application (`apps/mobile`)**
- Shared login/registration, dashboard, projects, tasks, search, and filters
- Secure refresh-token storage via `expo-secure-store`
- Pull-to-refresh synchronization and clear network/timeout error handling

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Web (`apps/web`)** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, TanStack Query, React Hook Form, Zod, Lucide React, Sonner |
| **Backend (`apps/api`)** | NestJS 11, TypeScript, Prisma ORM 6, JWT (`passport-jwt`), `bcrypt`, `class-validator`, `@nestjs/throttler`, Helmet, Swagger |
| **Database** | PostgreSQL (hosted exclusively on Supabase Cloud) |
| **Mobile (`apps/mobile`)** | React Native, Expo SDK 53, Expo Router, Expo SecureStore, TanStack Query, TypeScript |
| **Monorepo** | `pnpm@10.6.0` workspaces, shared `@taskflow/shared` TypeScript package |

> **Architecture rule:** Supabase is used **exclusively** for hosted PostgreSQL. There is no Supabase Auth, no Supabase Edge Functions, and no direct frontend/mobile database access.

---

## System Architecture

```mermaid
flowchart LR
    Web["Next.js Web App\n(apps/web)"]
    Mobile["React Native Expo Android\n(apps/mobile)"]
    API["NestJS 11 REST API\n(apps/api)"]
    Prisma["Prisma ORM 6"]
    DB[("Supabase Cloud PostgreSQL")]

    Web -->|"HTTPS REST\nIn-memory JWT + HttpOnly Cookie"| API
    Mobile -->|"HTTPS REST\nIn-memory JWT + SecureStore"| API
    API --> Prisma
    Prisma --> DB
```

See [docs/architecture/system-architecture.md](docs/architecture/system-architecture.md), [application-architecture.md](docs/architecture/application-architecture.md), and [data-flow.md](docs/architecture/data-flow.md).

---

## Project Structure

```text
TASKFLOW/
├── apps/
│   ├── api/          # NestJS 11 REST API + Prisma 6 + Supabase PostgreSQL
│   ├── web/          # Next.js 15 App Router web application
│   └── mobile/       # React Native + Expo SDK 53 Android application
├── packages/
│   └── shared/       # Shared TypeScript enums, types, labels, and design tokens
├── docs/             # Architecture, database, API, deployment, and dev docs
├── render.yaml       # Render Blueprint for apps/api
├── pnpm-workspace.yaml
├── package.json
└── pnpm-lock.yaml
```

---

## Installation & Setup

### Prerequisites

- Node.js `24.11.1` (engines: `>=20.0.0`)
- `pnpm@10.6.0`
- Git
- Supabase Cloud PostgreSQL connection URLs
- Expo tooling / Android Studio or Expo Go for mobile

### Commands

```bash
git clone https://github.com/GowthamN-1806/Taskmo.git
cd Taskmo
pnpm install
pnpm run build:shared

# Verify TypeScript across all workspaces
pnpm run typecheck

# Start each app in a separate terminal
pnpm --filter @taskflow/api dev      # http://localhost:4000/api (Swagger: /api/docs)
pnpm --filter @taskflow/web dev      # http://localhost:3000
pnpm --filter @taskflow/mobile start # Expo dev server
```

See [docs/development/installation.md](docs/development/installation.md) and [docs/deployment/environment-setup.md](docs/deployment/environment-setup.md).

---

## Environment Variables

Copy placeholders from [`.env.example`](.env.example) and [`apps/mobile/.env.example`](apps/mobile/.env.example). Never commit real `.env` files.

- **Backend (`apps/api/.env`):** `PORT`, `NODE_ENV`, `DATABASE_URL` (`:6543/postgres?pgbouncer=true`), `DIRECT_URL` (`:5432/postgres`), `JWT_SECRET` (32+ chars), `JWT_EXPIRES_IN`, `CORS_ORIGIN`, plus optional `REFRESH_TOKEN_TTL_DAYS`, `AUTH_RATE_LIMIT_TTL_MS`, `AUTH_RATE_LIMIT_LIMIT`, `COOKIE_SAMESITE`, `COOKIE_DOMAIN`.
- **Web (`apps/web/.env.local`):** `NEXT_PUBLIC_API_URL` (`http://localhost:4000/api` locally).
- **Mobile (`apps/mobile/.env`):** `EXPO_PUBLIC_API_URL` (`http://10.0.2.2:4000/api` for Android emulator, LAN IP for device, or HTTPS backend URL for production).

---

## API Documentation

Base prefix: `/api` · Swagger UI: `/api/docs` · OpenAPI JSON: `/api/docs-json`

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Users:** `GET /api/users/me`, `PUT /api/users/me`
- **Projects:** `GET /api/projects`, `GET /api/projects/:id`, `POST /api/projects`, `PUT /api/projects/:id`, `DELETE /api/projects/:id`
- **Tasks:** `GET /api/tasks`, `GET /api/tasks/:id`, `POST /api/tasks`, `PUT /api/tasks/:id`, `DELETE /api/tasks/:id`
- **Dashboard:** `GET /api/dashboard`
- **Health:** `GET /api/health`

Full details and examples: [docs/api/api-reference.md](docs/api/api-reference.md), [docs/api/authentication.md](docs/api/authentication.md), and [docs/api/request-response-examples.md](docs/api/request-response-examples.md).

---

## Database Documentation

Four Prisma models (`User`, `Session`, `Project`, `Task`) and four enums (`ProjectStatus`, `TaskPriority`, `TaskStatus`, `ClientType`).

- Schema & ownership constraints: [docs/database/database-schema.md](docs/database/database-schema.md)
- Mermaid ER diagram: [docs/database/er-diagram.md](docs/database/er-diagram.md)
- Migrations & seed info: [docs/database/prisma-schema.md](docs/database/prisma-schema.md)

---

## Security

- `bcrypt` password hashing and short-lived JWT access tokens
- Rotating refresh tokens stored strictly as SHA-256 hashes with family-based reuse revocation
- Route-level `JwtAuthGuard` and database-level composite FK `(project_id, user_id)` ownership enforcement
- Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`), Helmet headers, CORS allowlist (no `*` in production), auth rate limiting (`@nestjs/throttler`), and `Origin` validation on web cookie refresh/logout

---

## Testing

```bash
pnpm run typecheck
pnpm --filter @taskflow/api test
pnpm --filter @taskflow/web test
pnpm --filter @taskflow/mobile test
pnpm --filter @taskflow/web build
pnpm --filter @taskflow/mobile exec expo config --type public
```

Verified results: API **22/22**, Web **11/11**, Mobile **4/4**, workspace typecheck **passed**, Next.js production build **13/13 routes**, Expo config **valid** (`sdkVersion: 53.0.0`). See [docs/development/testing.md](docs/development/testing.md).

---

## Deployment

- **Backend (Render):** [docs/deployment/backend-deployment.md](docs/deployment/backend-deployment.md) (`render.yaml`)
- **Web (Vercel):** [docs/deployment/web-deployment.md](docs/deployment/web-deployment.md) (`apps/web/vercel.json`)
- **Android APK (Expo EAS):** [docs/deployment/android-build.md](docs/deployment/android-build.md) (`apps/mobile/eas.json`)

> Live production URLs and APK links are pending manual authentication on Render, Vercel, and Expo EAS.

---

## Screenshots

Genuine screenshots will be placed in [`docs/screenshots/`](docs/screenshots/README.md) (none are fabricated or generated).

---

## License

This repository currently has **no explicit open-source license**. All rights remain with the repository owner unless a license file is added.
