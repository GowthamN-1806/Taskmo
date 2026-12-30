# Five-Minute Demo Script

1. **Architecture Overview (0:00–0:45):** Show monorepo layout (`apps/api`, `apps/web`, `apps/mobile`, `packages/shared`) and explain one NestJS backend + Supabase PostgreSQL serving both Web and Android.
2. **Web Authentication & Dashboard (0:45–1:45):** Log in on Web (`demo@taskflow.test`), highlight the minimal dark + lime green theme, theme toggle, completion overview, KPI cards, focus timer, and mini calendar.
3. **Projects & Tasks (1:45–3:00):** Create a project, add tasks, toggle completion checkbox (demonstrate instant optimistic update and live dashboard counter sync), switch between List and Kanban views, apply status/priority filters, and open `Ctrl+K` command palette.
4. **Android App (3:00–4:00):** Open Android app with the same account, show dashboard stats, projects, tasks, and pull-to-refresh.
5. **Cross-Platform Sync (4:00–5:00):** Mark a task completed on Android → refresh Web to verify update; edit/create a task on Web → pull-to-refresh on Android to confirm sync through the single NestJS API and PostgreSQL database.
