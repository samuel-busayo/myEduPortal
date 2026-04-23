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

## 4. Deployment Workflow

1. **Connect GitHub**: Push your local repository to a private GitHub repository.
2. **Import to Vercel**: Select the repository in Vercel.
3. **Set Root Directory**: Vercel will detect it as a Monorepo. Ensure the root is selected.
4. **Deploy**: Vercel will run `npm install` (triggering the Prisma client generation) and `npm run build`.

## 5. Security & Privacy Audit
- [x] **Secrets**: Verified that no API keys or local `.env` files are committed to version control.
- [x] **Data Integrity**: Passwords remain hashed via `bcryptjs` (implemented).
- [x] **SSL**: Vercel provides automatic SSL for all subdomains.

---
**Prepared by**: GenAlpha EdTech Solution Engineering Team
