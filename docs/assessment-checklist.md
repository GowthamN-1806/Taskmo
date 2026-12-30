# Assessment Checklist

| Area | Requirement | Status |
|---|---|---|
| Architecture | Single NestJS backend + single Supabase PostgreSQL + Prisma ORM | Done |
| Monorepo | `pnpm` workspace (`api`, `web`, `mobile`, `shared`) | Done |
| Auth | Register, login, logout, `me`, `bcrypt`, JWT, refresh-token rotation | Done |
| Projects | CRUD, status, start/end dates, search, filter, sort, pagination | Done |
| Tasks | CRUD, completion toggle, priority, status, due dates, search, filters, Kanban | Done |
| Dashboard | Project/task totals, completed/pending/in-progress counts | Done |
| Mobile | Auth, dashboard, projects, tasks, filters, pull-to-refresh, SecureStore, offline handling | Done |
| Security | Ownership FK + guards, validation, throttling, Helmet, CORS, origin check | Done |
| Docs | README, architecture, ER diagram, API reference, deployment guides | Done |
| Deployment | Render/Vercel/EAS live URLs & APK | Pending manual platform auth |
| Demo | 5-minute cross-platform recording | Ready to record once deployed |
