# Project Structure

```text
TASKFLOW/
├── apps/
│   ├── api/                 # NestJS 11 REST API + Prisma 6 + Supabase PostgreSQL
│   │   ├── prisma/          # schema.prisma, migrations/, seed.ts
│   │   ├── src/             # auth, users, projects, tasks, dashboard, health, prisma, config, common
│   │   └── test/            # live integration tests
│   ├── web/                 # Next.js 15 App Router + React 19 + Tailwind CSS 4
│   │   ├── src/app/         # (auth), (dashboard): dashboard, projects, tasks, calendar, timeline, analytics, settings
│   │   ├── src/components/  # layout, dashboard, tasks, projects, ui
│   │   ├── src/lib/         # api, query-keys, task-cache, validation, utils
│   │   └── src/providers/   # app, auth, theme
│   └── mobile/              # React Native + Expo SDK 53 + Expo Router
│       ├── app/             # (auth), (tabs), project/[id]
│       ├── assets/          # icon, adaptive-icon, splash-icon
│       └── src/             # components, lib (api, auth-storage, query-keys, task-cache), providers, theme
├── packages/
│   └── shared/              # Shared TypeScript enums, API types, labels, and design tokens
├── docs/                    # Architecture, database, API, deployment, and development docs
├── render.yaml              # Render Blueprint for apps/api
├── pnpm-workspace.yaml
├── package.json
└── pnpm-lock.yaml
```
