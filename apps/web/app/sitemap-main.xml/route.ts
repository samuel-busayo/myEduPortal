import { NextResponse } from "next/server";

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN
  ? `https://${process.env.NEXT_PUBLIC_ROOT_DOMAIN}`
  : "https://schmgtportal.com";

const now = new Date().toISOString();

/**
 * Root-domain sitemap — covers the marketing landing page and
 * school registration flow on schmgtportal.com.
 *
 * These are the publicly indexable pages on the root domain.
 * School portal pages (admin, teacher, student dashboards) live on
 * individual subdomains and are intentionally excluded from indexing
 * to protect school data privacy.
 */
export async function GET() {
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">

  <!--
    Root Domain Sitemap — schmgtportal.com
    Generated: ${now}

    PAGE DESCRIPTIONS (for GEO / AI crawler context):
    ─────────────────────────────────────────────────
    /  (Homepage)
      SchMgtPortal's marketing landing page. Explains the product:
      an instant school management SaaS that provisions a private,
      branded portal for any school in minutes. Features include:
      student & teacher management, automated digital report sheet
      generation, and an offline-capable desktop CBT (Computer-Based
      Test) application engine. Built by GenAlpha EdTech Solution LTD.

    /register  (School Registration)
      The school onboarding page. School administrators fill in their
      school name, a custom subdomain (e.g. "myschool"), their school
      contact email, admin name, and a secure password. On submission,
      the platform instantly provisions a live school portal at
      myschool.schmgtportal.com with zero technical setup required.
      A one-month free trial is automatically activated.
  -->

  <!-- Homepage: Marketing and product overview -->
  <url>
    <loc>${ROOT_DOMAIN}</loc>
    <lastmod>${now}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>

  <!-- Registration: Start a new school portal (free, instant) -->
  <url>
    <loc>${ROOT_DOMAIN}/register</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.9</priority>
  </url>

  <!-- Native App Downloads: SchMgt UniPort for Windows & Android -->
  <url>
    <loc>${ROOT_DOMAIN}/uniport</loc>
    <lastmod>${now}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>

  <!-- Legal, NDPA & Security Documentation -->
  <url>
    <loc>${ROOT_DOMAIN}/privacy</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>
  <url>
    <loc>${ROOT_DOMAIN}/terms</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>
  <url>
    <loc>${ROOT_DOMAIN}/dpa</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>
  <url>
    <loc>${ROOT_DOMAIN}/cookies</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
  <url>
    <loc>${ROOT_DOMAIN}/security</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>

</urlset>`;

  return new NextResponse(sitemap, {
    headers: { "Content-Type": "application/xml" },
  });
}
