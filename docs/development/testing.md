# Testing

## Commands

```bash
pnpm run typecheck                          # Typecheck all 4 workspaces
pnpm --filter @taskflow/api test            # Backend unit tests (node:test + tsx)
pnpm --filter @taskflow/api test:integration # Live Supabase API integration tests
pnpm --filter @taskflow/web test            # Web unit tests (API helpers, task cache, Zod schemas)
pnpm --filter @taskflow/mobile test         # Mobile unit tests (format helpers)
pnpm --filter @taskflow/web build           # Next.js production build check
pnpm --filter @taskflow/mobile exec expo config --type public
```

## Verified Results

- `@taskflow/shared` build: **Passed**
- `pnpm run typecheck`: **Passed** (`shared`, `api`, `web`, `mobile`)
- `@taskflow/api` unit tests: **22/22 passed** (8 suites)
- `@taskflow/web` unit tests: **11/11 passed** (3 suites, including optimistic `task-cache` tests)
- `@taskflow/mobile` unit tests: **4/4 passed** (1 suite)
- `@taskflow/api` production build: **Passed**
- `@taskflow/web` production build: **13/13 routes** compiled cleanly
- `@taskflow/mobile` Expo config: **Valid** (`sdkVersion: '53.0.0'`, `name: 'Taskmo'`)
