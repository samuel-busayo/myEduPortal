# Implementation Plan: Architectural Split (Vercel + Render)

To ensure stability and performance, we will split the **myEduPortal** system into two core services: a high-performance frontend on **Vercel** and a robust processing backend on **Render**.

## Proposed Changes

### 1. New Standalone API (`apps/api`) [NEW]
We will create a dedicated Node/Express service designed for long-running and heavy-computing tasks.
- **Components**: Express server, Prisma (shared package), and Puppeteer.
- **Endpoints**: Migration of the `/api/export/report-pdf` logic.
- **Hosting**: **Render** (via Docker or Web Service) to allow for persistent binaries and long timeouts.

### 2. Shared Database Layer (`packages/db`)
- The existing Prisma layer will be shared between `apps/web` and `apps/api`.
- Both will point to the same **Neon.tech** database URL.

### 3. Frontend Optimization (`apps/web`)
- **Cleanup**: Remove `puppeteer` dependency and the local `/api/export/report-pdf` route.
- **Integration**: Update the Report Sheets dashboard to point to the new external API URL (e.g., `https://api.myeduportal.app/export/pdf`).
- **Subdomains**: Vercel continues to handle the dynamic portal subdomains.

## Implementation Steps

1. **Initialize `apps/api`**:
   - Create `package.json`, `tsconfig.json`, and `server.ts`.
   - Setup CORS to allow requests from `*.myeduportal.app` and `localhost`.
2. **Migrate PDF Logic**:
   - Move the Puppeteer logic from the Next.js route to an Express controller.
   - Optimize for Docker (Ensuring Chrome binaries are available).
3. **Frontend Redirect**:
   - Update environment variables to include `NEXT_PUBLIC_BACKEND_URL`.
   - Refactor calling code in `report-sheets-dashboard.tsx`.
4. **Cleanup**:
   - Prune unused dependencies from `apps/web`.

## Open Questions
- [ ] Do you want the Backend to use JWT authentication, or should we pass a secret "API Key" from the Frontend to the Backend for internal service calls?
- [ ] Should the Backend also handle the `db:backup` and `restore` scripts, or keep those in the root?

## Verification Plan
1. **Local Test**: Run both `web` and `api` locally and verify PDF generation works across the boundary.
2. **Docker Test**: Build the `api` Docker image locally to ensure Puppeteer launches correctly.
