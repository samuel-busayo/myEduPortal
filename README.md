# SchMgtPortal — Next-Gen School Management OS

![GenAlpha EdTech Solution](https://img.shields.io/badge/Product%20of-GenAlpha%20EdTech%20Solution-blue?style=for-the-badge)
![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma)
![TailwindCSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC?style=for-the-badge&logo=tailwind-css)

**SchMgtPortal** is a premium, multi-tenant SaaS platform designed for modern academic institutions. It provides a comprehensive suite for student management, report sheet automation, and administrative control, featuring a split architecture for high-performance processing.

---

## 🚀 Key Features

- **Multi-Tenant Architecture**: Dynamic subdomains for every school (e.g., `school.schmgtportal.com`).
- **Desktop CBT Engine**: An integrated, offline-capable computer-based testing application for secure student exams.
- **Automated Report Sheets**: Dynamic PDF generation with academic logic, grading rules, and graphical performance analysis.
- **SaaS Control Room**: Global dashboard for GenAlpha admins to manage school registrations, subscriptions, and system-wide analytics.
- **Institutional Branding**: Support for custom school logos, physical emails, and institutional contact data.
- **Secure Authentication**: NextAuth integration with role-based access (SuperAdmin, Admin, Teacher, Student).

---

## 🏗️ Architecture

The system uses a modern **Monorepo** structure powered by **Turborepo**:

- **`apps/web`**: The main Next.js frontend and dashboard (Deployed on **Vercel**).
- **`apps/api`**: Specialized Node/Express backend for Puppeteer-based heavy PDF processing (Deployed on **Render**).
- **`packages/db`**: Shared Prisma schema and database client used across the workspace.
- **`packages/ui`**: Shared design system components.

---

## 🛠️ Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Database & Storage**: Supabase (PostgreSQL + Storage Buckets)
- **Styling**: Tailwind CSS + Shadcn UI
- **Processing**: Puppeteer (Headless Chrome for Reports)
- **Deployment**: Vercel (Frontend) + Render (PDF Engine)

---

## 🚦 Getting Started

### 1. Prerequisites
- Docker (optional but recommended for API)
- Node.js 18+
- A PostgreSQL database instance

### 2. Installation
```bash
# Install dependencies
npm install

# Setup environment variables
cp .env.example .env
```

### 3. Database Setup
```bash
# Synchronize schema and generate client
npm run db:migrate
npm run db:generate
```

### 4. Running Locally
```bash
# Start both frontend and backend
npm run dev
```

The frontend will be at `http://localhost:3000` and the API at `http://localhost:3001`.

---

## 🛡️ Security
- All passwords are hashed using `bcryptjs`.
- Internal service-to-service communication is protected via a shared `INTERNAL_API_SECRET` handshake.
- Database is protected by Prisma's strict type safety and migration history.

---

## 📄 License
This product is property of **GenAlpha EdTech Solution**. All rights reserved.
