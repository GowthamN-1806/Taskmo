# TaskFlow Architecture

## High-Level Architecture

```text
+-----------------------+       +-------------------------+
|  Next.js Web App      |       |  Expo Mobile App        |
|  (apps/web)           |       |  (apps/mobile, Android) |
|  No DB credentials    |       |  No DB credentials      |
|  REST + JWT           |       |  REST + JWT (SecureStore)|
+-----------+-----------+       +------------+------------+
            |                                |
            +---------------+----------------+
                            |
                            v
            +-------------------------------+
            |  Single NestJS REST API       |
            |  (apps/api)                   |
            |  - Custom Auth (bcrypt + JWT) |
            |  - Ownership Authorization    |
            |  - Request Validation         |
            |  - Auth Rate Limiting         |
            |  - Prisma ORM                 |
            +---------------+---------------+
                            |
          Pooled (DATABASE_URL) / Direct (DIRECT_URL)
                            |
                            v
            +-------------------------------+
            |  Supabase Cloud PostgreSQL    |
            |  (PostgreSQL hosting ONLY)    |
            +-------------------------------+
```

## Non-Negotiable Architecture Rules

1. **Single Backend**: NestJS (`apps/api`) is the only backend handling all business logic, authentication, authorization, and database operations.
2. **Supabase = PostgreSQL Host Only**: Supabase is used exclusively to host the cloud PostgreSQL database.
   - **No** Supabase Auth.
   - **No** Supabase Edge Functions as the application backend.
   - **No** direct database or Supabase client connections from Next.js or React Native.
3. **Database Access**: Only NestJS accesses PostgreSQL, via **Prisma ORM** and **Prisma migrations**.
   - `DATABASE_URL` uses the Supabase **pooled** connection (PgBouncer / Transaction pooler, port `6543`, `?pgbouncer=true`) for runtime queries.
   - `DIRECT_URL` uses the Supabase **direct** connection (port `5432`) for Prisma migrations (`prisma migrate dev` / `prisma migrate deploy`).
4. **Custom Authentication**: Implemented in NestJS using `bcrypt` password hashing and JWT tokens.
5. **Secrets Isolation**: Database credentials and `JWT_SECRET` live only in the backend environment and are never exposed in web or mobile code.
