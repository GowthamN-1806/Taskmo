# Troubleshooting

## Hoisted React 19 mismatch between Next.js and Expo 53

**Symptom:** `TS2786` errors or `useRef` null during `next build` on `/404`.
**Fix:** Root `package.json` pins `react`, `react-dom`, `@types/react`, and `@types/react-dom` via `pnpm.overrides` (`19.0.0` / `~19.0.10` / `~19.0.4`).

## Stale Next.js webpack runtime cache

**Symptom:** `TypeError: a[d] is not a function` during `next build`.
**Fix:** Delete `apps/web/.next` before rebuilding:
```powershell
Remove-Item -Recurse -Force "apps/web/.next" -ErrorAction SilentlyContinue
pnpm --filter @taskflow/web build
```

## NestJS 11 `LegacyRouteConverter` warning

**Symptom:** Startup warning on `forRoutes('*')`.
**Fix:** Use `forRoutes('{*path}')` in `AppModule`.

## Prisma `errorCode` vs `code` narrowing (TS2339)

**Symptom:** Type error in `prisma-error.util.ts`.
**Fix:** Narrow `PrismaClientKnownRequestError` (`.code`) separately from `PrismaClientInitializationError` (`.errorCode`).

## Supabase Transaction Pooler errors

**Symptom:** Prepared statement errors on runtime queries.
**Fix:** Ensure `DATABASE_URL` uses port `6543` with `?pgbouncer=true`, while `DIRECT_URL` uses port `5432` for Prisma migrations.
