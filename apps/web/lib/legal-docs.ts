export const LEGAL_EFFECTIVE_DATE = "December 20, 2026";
export const LEGAL_DPA_VERSION = "2026-12-20-v1";
export const LEGAL_ENTITY_NAME = "GenAlpha EdTech Solution LTD";
export const LEGAL_PRODUCT_NAME = "SchMgtPortal & SchMgt UniPort";
export const LEGAL_CONTACT_EMAIL = "genalphaedtechltd@gmail.com";
export const LEGAL_JURISDICTION = "Federal Republic of Nigeria (Nigeria Data Protection Act 2023)";

export interface SubProcessorRecord {
    name: string;
    role: string;
    region: string;
    dataHandled: string;
    safeguards: string;
    scope: string;
}

export const SUB_PROCESSORS: SubProcessorRecord[] = [
    {
        name: "Supabase Inc.",
        role: "Managed PostgreSQL Database, Connection Pooler & Private Encrypted File Storage",
        region: "AWS eu-north-1 (Stockholm, EU)",
        dataHandled:
            "Isolated school academic records, student profiles, encrypted welfare notes, audit ledger, passport photos, e-notes, CBT attachments, and encrypted platform backups.",
        safeguards:
            "TLS 1.2+ in transit, AES encryption at rest, PostgreSQL Row Level Security (56 tables locked against public Data API), session-variable tenant isolation (SET LOCAL app.current_school_id), and private storage buckets served strictly via HMAC-signed proxy or short-lived URLs.",
        scope: "All School Portals, UniPort Apps & Web CBT Engine",
    },
    {
        name: "Vercel Inc.",
        role: "Application Edge/Serverless Hosting, Speed Insights & Institutional Logo Asset Store",
        region: "Washington, D.C., USA East (iad1)",
        dataHandled:
            "Authenticated Next.js SSR/API request processing, Speed Insights web telemetry, and public school emblem assets.",
        safeguards:
            "TLS 1.2+ in transit, strict origin CORS allowlists, HMAC-SHA256 JWT authentication, and Standard Contractual Clauses (SCCs) / DPA governance for Part VIII NDPA cross-border transfers.",
        scope: "Web Portals, Control Room & Informational Marketing Site",
    },
    {
        name: "Render Services, Inc.",
        role: "Dedicated Offline CBT Sync Backend (apps/api)",
        region: "Frankfurt, Germany (EU Central)",
        dataHandled:
            "Authorized CBT exam metadata, student submission payloads, and grading synchronization (without shipping correct-answer keys to student exam clients).",
        safeguards:
            "Signed Bearer JWT verification, CORS origin allowlisting, TLS in transit, and EU data residency with Standard Contractual Clauses.",
        scope: "Legacy Desktop/Mobile CBT & Offline Sync Workflows",
    },
    {
        name: "Resend, Inc.",
        role: "Transactional Portal & Compliance Email Delivery (noreply@schmgtportal.com)",
        region: "US / EU Encrypted SMTP/API Relay",
        dataHandled:
            "Recipient email address, display name, school subdomain login links, 72-hour single-use password setup links, suspension/offboarding confirmations, and 72-hour security incident advisories. Never used for student bulk storage or plaintext staff passwords.",
        safeguards:
            "TLS encrypted transit, minimal payload scoping, and Data Processing Addendum.",
        scope: "All Transactional Security & School Lifecycle Notifications",
    },
    {
        name: "Google LLC (Google AdSense)",
        role: "Advertising Network (ca-pub-4201620230386890)",
        region: "Global CDN",
        dataHandled:
            "Advertising measurement / cookies ONLY on public informational pages (schmgtportal.com and /uniport) subject to visitor consent preferences.",
        safeguards:
            "Hard-isolated to the public marketing layout group and governed by Google Consent Mode v2 (ad personalization defaults to denied until explicit visitor opt-in). Strictly excluded from all school tenant subdomains, login routes, student portals, parent portals, CBT rooms, and SchMgt UniPort native apps.",
        scope: "Public Apex Marketing Pages Only (Zero Portal / Zero Student Data Exposure)",
    },
];

export const LEGAL_NAV_LINKS = [
    { href: "/privacy", label: "Privacy Policy" },
    { href: "/terms", label: "Terms of Service" },
    { href: "/dpa", label: "Data Processing Agreement (DPA)" },
    { href: "/cookies", label: "Cookie Policy" },
    { href: "/security", label: "Security & NDPA Posture" },
];

