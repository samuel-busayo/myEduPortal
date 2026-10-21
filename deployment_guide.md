# Deployment Guide: myEduPortal

This guide outlines the recommended path for deploying the **myEduPortal** SaaS platform to production.

## 1. Recommended Hosting Stack

| Component | Choice | Rationale |
| :--- | :--- | :--- |
| **Frontend (Next.js)** | [Vercel](https://vercel.com) | Logic-heavy UI, subdomains, and lightning-fast edge delivery. |
| **Heavy API (Express)** | [Render](https://render.com) | Long-running tasks and Puppeteer (PDFs). Supports persistent binaries. |
| **Database & Storage** | [Supabase](https://supabase.com) | Unified PostgreSQL and S3-compatible Storage buckets for student passports. |

## 2. Pre-Deployment Configuration

### Vercel (Frontend) Variables
```bash
NEXT_PUBLIC_BACKEND_URL="https://your-api-url.onrender.com"
INTERNAL_API_SECRET="your-secure-shared-secret"
DATABASE_URL="postgresql://postgres:password@db.your-project.supabase.co:5432/postgres"
NEXT_PUBLIC_SUPABASE_URL="https://your-proj.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
```

### Render (Backend) Variables
```bash
INTERNAL_API_SECRET="your-secure-shared-secret"
PORT="3001"
# Ensure the Render environment has Chrome/Chromium installed
```

> [!TIP]
> Generate a strong `NEXTAUTH_SECRET` using `openssl rand -base64 32` in your terminal.

## 3. Database Preparation

The codebase is already configured to generate the Prisma client automatically during installation (`postinstall` script).

**First Time Migration:**
Before your first build, run the following command to provision the production database:
```bash
npx prisma migrate deploy --schema=packages/db/prisma/schema.prisma
```

### 3.1 Supabase Data API & Breaking Change (Supabase Discussion #45329)

> [!NOTE]
> **Summary of Supabase Breaking Change:**
> Supabase is stopping automatic default privileges on new tables in schema `public` for the Data API (PostgREST / GraphQL):
> - **April 28, 2026**: Opt-in checkbox ("Automatically expose new tables") available during project creation.
> - **May 30, 2026**: Unchecked by default for all newly created Supabase projects.
> - **October 30, 2026**: Enforced across all existing Supabase projects.

#### Why myEduPortal is Structurally Safe:
1. **Direct Connection via Prisma ORM:**
   - Both `apps/web` (Next.js Server Actions & API Routes) and `apps/api` (Express backend) communicate with PostgreSQL via standard TCP direct connection strings (`DATABASE_URL="postgresql://postgres:password@db...:5432/postgres"`).
   - As officially clarified by Supabase: *"If your app reads and writes Postgres over a direct connection (via psql, ORM or an app server with a connection string), this change will not affect you."*
   - Queries connect directly as the table owner (`postgres`) and bypass PostgREST completely.
2. **Supabase Storage Exemption:**
   - The Supabase client (`@supabase/supabase-js` in `apps/web/lib/supabase.ts`) is exclusively used for file storage (`storage.objects` buckets: student passports, e-notes, logos, signatures).
   - Supabase Storage operates within the internal `storage` schema, which has its own managed grants and is completely unaffected by `public` schema changes.
3. **CBT App Exemption:**
   - The desktop CBT application operates on a local embedded SQLite database and synchronizes with `apps/api` over custom REST endpoints, never contacting the Supabase Data API directly.

#### Forward Compatibility & API Grants Script:
If you or any external tool query tables via the Supabase Data API / PostgREST (`supabase.from(...)`), use GraphQL, or integrate external systems using `SUPABASE_SERVICE_ROLE_KEY`:
1. Execute the provided compatibility migration script directly in the **Supabase Dashboard SQL Editor**:
   - File location: `packages/db/prisma/supabase_data_api_compatibility.sql`
2. Or execute via Node with active database credentials:
   ```bash
   node scripts/apply-supabase-grants.js
   ```
This script explicitly grants `ALL PRIVILEGES` on all tables, sequences, and routines in `public` to `service_role` and configures future default privileges so new tables created by Prisma are immediately accessible to the Data API.

## 4. Deployment Workflow

1. **Connect GitHub**: Push your local repository to a private GitHub repository.
2. **Import to Vercel**: Select the repository in Vercel.
3. **Set Root Directory**: Vercel will detect it as a Monorepo. Ensure the root is selected.
4. **Deploy**: Vercel will run `npm install` (triggering the Prisma client generation) and `npm run build`.

## 5. Security & Privacy Audit
- [x] **Secrets**: Verified that no API keys or local `.env` files are committed to version control.
- [x] **Data Integrity**: Passwords remain hashed via `bcryptjs` (implemented).
- [x] **SSL**: Vercel provides automatic SSL for all subdomains.

## 6. Optimizing Deployment Triggers (Monorepo Filters)

To prevent unnecessary redeployments when making changes that do not affect the backend (like Tauri `cbt-app` changes) or the frontend, configure build filters on both platforms:

### A. Vercel (Next.js Frontend — `apps/web`)
Vercel supports Turborepo's native build exclusion. This prevents Vercel from building if only the backend API or the desktop app has changed.

1. Go to your project on the **Vercel Dashboard** -> **Settings** -> **Git**.
2. Scroll to the **Ignored Build Step** section.
3. Select **Custom** and enter the following command:
   ```bash
   npx turbo-ignore
   ```
4. Save the changes. Vercel will now query Turborepo on every commit and skip the build if the `web` application and its dependencies (like `ui` or `db`) have no changes.

### B. Render (Express API — `apps/api`)
Render supports path-based build filters to only build the API when relevant files are modified.

#### Option 1: Dashboard UI (Recommended)
1. Go to your Web Service on the **Render Dashboard** -> **Settings**.
2. Scroll down to the **Build Filter** section.
3. Add the following file glob patterns under the inclusion list (one per line):
   - `apps/api/**`
   - `packages/db/**`
   - `package.json`
   - `package-lock.json`
   - `.render-build.sh`
4. Save the settings. Render will now ignore pushes that only modify `apps/web` or `apps/cbt-app`.

#### Option 2: Infrastructure as Code (`render.yaml`)
If you use a blueprint configuration, you can define a `buildFilter` block inside a `render.yaml` file in your root folder:
```yaml
services:
  - type: web
    name: my-edu-portal-api
    env: node
    buildCommand: ./.render-build.sh
    startCommand: cd apps/api && npm run start
    buildFilter:
      paths:
        - apps/api/**
        - packages/db/**
        - package.json
        - package-lock.json
        - .render-build.sh
```

---
**Prepared by**: GenAlpha EdTech Solution Engineering Team
