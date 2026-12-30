# Installation

## Prerequisites

- **Node.js** `24.11.1` (engines: `>=20.0.0`)
- **pnpm** `10.6.0`
- **Git**
- **Supabase Cloud PostgreSQL** database (pooled + direct connection strings)
- **Expo / Android Studio or Expo Go** for mobile development

## Steps

```bash
git clone https://github.com/GowthamN-1806/Taskmo.git
cd Taskmo
pnpm install
pnpm --filter @taskflow/shared build
```

Configure environment files (see [environment-setup.md](../deployment/environment-setup.md)), then generate the Prisma client and check migrations:

```bash
pnpm --filter @taskflow/api prisma:generate
pnpm --filter @taskflow/api prisma:status
```

Run the apps in separate terminals:

```bash
pnpm --filter @taskflow/api dev      # http://localhost:4000/api (Swagger: /api/docs)
pnpm --filter @taskflow/web dev      # http://localhost:3000
pnpm --filter @taskflow/mobile start # Expo dev server
```
