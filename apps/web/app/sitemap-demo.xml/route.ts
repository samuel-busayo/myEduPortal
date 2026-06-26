import { NextResponse } from "next/server";

const DEMO_DOMAIN = "https://demo.schmgtportal.com";
const now = new Date().toISOString();

/**
 * Demo subdomain sitemap — covers the live interactive demo portal
 * at demo.schmgtportal.com, which lets prospective schools explore
 * the full SchMgtPortal experience without registration.
 *
 * This sitemap is listed in the root sitemap index so that search
 * engines and GEO/AI crawlers can discover and understand the demo
 * portal's purpose, structure, and role-based access model.
 */
export async function GET() {
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">

  <!--
    Demo Subdomain Sitemap — demo.schmgtportal.com
    Generated: ${now}

    ══════════════════════════════════════════════════════════════════
    ABOUT THE DEMO PORTAL
    ══════════════════════════════════════════════════════════════════

    demo.schmgtportal.com is a fully functional, live instance of the
    SchMgtPortal school management system, pre-loaded with sample data
    so that school administrators, teachers, and decision-makers can
    explore the platform before registering their own school.

    The demo portal demonstrates the EXACT same platform that registered
    schools use — it is not a mock or static preview. Visitors can log
    in using publicly available demo credentials to explore three
    distinct role-based dashboards:

    ROLE 1 — School Administrator (Principal / Owner)
      Credentials: admin@demo.com / Demo@1234
      Access: Full school management dashboard including:
        • Student enrollment and profile management
        • Teacher onboarding and assignment
        • Academic class and subject configuration
        • Digital report sheet generation (PDF export)
        • Score/grade upload oversight
        • CBT (Computer-Based Test) exam management
        • School settings (branding, logo, theme colours)

    ROLE 2 — Teacher
      Credentials: teacher@demo.com / Demo@1234
      Access: Teacher-specific dashboard including:
        • Subject assignment overview
        • Score upload for Continuous Assessment (CA) and Exams
        • Student class lists
        • e-Notes management
        • CBT exam creation and result monitoring

    ROLE 3 — Student
      Credentials: (use student admission number) / Demo@1234
      Access: Student portal including:
        • Personal academic dashboard
        • Subject-level score and grade overview
        • Digital report sheet access and PDF download
        • CBT exam participation interface

    ══════════════════════════════════════════════════════════════════
    PLATFORM TECHNOLOGY
    ══════════════════════════════════════════════════════════════════

    SchMgtPortal uses a multi-tenant subdomain architecture. Each school
    registered on the platform receives its own isolated subdomain (e.g.
    myschool.schmgtportal.com) with completely separate data, branding,
    and user access. The demo subdomain is one such tenant, maintained
    by GenAlpha EdTech Solution LTD as a permanent public showcase.

    The CBT (Computer-Based Test) module is supported by a downloadable
    offline-capable desktop application for Windows, enabling schools to
    conduct secure, timed, automated exams without requiring internet
    connectivity during the exam session.

    ══════════════════════════════════════════════════════════════════
    INTENDED AUDIENCE
    ══════════════════════════════════════════════════════════════════

    • School principals and proprietors evaluating school management software
    • EdTech decision-makers comparing platforms
    • Teachers curious about digital score upload and report generation
    • Developers and investors reviewing the SchMgtPortal product
    ══════════════════════════════════════════════════════════════════
  -->

  <!-- Demo portal login — entry point, shows role-selector & demo credentials -->
  <url>
    <loc>${DEMO_DOMAIN}/login</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>1.0</priority>
  </url>

  <!-- Demo admin dashboard — full school management overview (login as Admin) -->
  <url>
    <loc>${DEMO_DOMAIN}/admin</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.9</priority>
  </url>

  <!-- Demo teacher dashboard — score upload and class management (login as Teacher) -->
  <url>
    <loc>${DEMO_DOMAIN}/teacher</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>

  <!-- Demo student dashboard — grades and report sheet access (login as Student) -->
  <url>
    <loc>${DEMO_DOMAIN}/student</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>

</urlset>`;

  return new NextResponse(sitemap, {
    headers: { "Content-Type": "application/xml" },
  });
}
