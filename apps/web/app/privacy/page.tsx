import { Metadata } from "next";
import Link from "next/link";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import {
    LEGAL_CONTACT_EMAIL,
    LEGAL_EFFECTIVE_DATE,
    LEGAL_ENTITY_NAME,
    SUB_PROCESSORS,
} from "@/lib/legal-docs";

export const metadata: Metadata = {
    title: "Privacy Policy | SchMgtPortal",
    description:
        "How GenAlpha EdTech Solution LTD processes and protects institutional and student data under the Nigeria Data Protection Act (NDPA) 2023.",
    alternates: { canonical: "/privacy" },
};

export default function PrivacyPolicyPage() {
    return (
        <LegalDocumentShell
            currentPath="/privacy"
            badge="NDPA Privacy Governance"
            title="Privacy Policy"
            subtitle="Transparent privacy practices for Nigerian and international K-12 institutions using SchMgtPortal, Web CBT, and SchMgt UniPort."
        >
            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">1. Who We Are &amp; Controller Relationship</h2>
                <p>
                    <strong>SchMgtPortal</strong> (including the web portal, dedicated Web CBT engine, and{" "}
                    <strong>SchMgt UniPort</strong> desktop and mobile applications) is operated by{" "}
                    <strong>{LEGAL_ENTITY_NAME}</strong> (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;). Effective{" "}
                    <strong>{LEGAL_EFFECTIVE_DATE}</strong>, when a school provisions a workspace on SchMgtPortal:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
                    <li>
                        <strong>The School / Educational Institution</strong> acts as the{" "}
                        <strong>Data Controller</strong> under the Nigeria Data Protection Act (NDPA) 2023 for student, parent, staff, assessment, attendance, fee, and welfare records.
                    </li>
                    <li>
                        <strong>{LEGAL_ENTITY_NAME}</strong> acts strictly as a <strong>Data Processor</strong> hosting, isolating, and processing institutional data exclusively on the documented instructions of the School, except for limited platform billing, support, and informational marketing interactions on our apex website (<code>schmgtportal.com</code>) where we act as Controller.
                    </li>
                </ul>
            </section>

            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">2. Categories of Data Processed</h2>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
                    <li>
                        <strong>Institutional &amp; Account Registration Data:</strong> School name, campus structure, subdomain identifier, official email address, and administrator/director names and emails.
                    </li>
                    <li>
                        <strong>Academic &amp; Student Directory Records:</strong> Student names, admission numbers, class/arm assignments, scores, exam submissions, report sheet remarks, promotions, e-notes, fee bill ledgers, and passport photographs uploaded by authorized school personnel.
                    </li>
                    <li>
                        <strong>Restricted Welfare &amp; Conduct Records:</strong> Student medical/allergy records (blood group, genotype, allergies, emergency conditions) and disciplinary notes are stored in isolated tables with AES-256-GCM field-level encryption and restricted exclusively to authorized Welfare/Health administrators, Directors, assigned Class Teachers, and linked Parents.
                    </li>
                    <li>
                        <strong>Security &amp; Compliance Audit Telemetry:</strong> Append-only authentication logs, export actions, consent changes, IP addresses, and truncated browser user-agent strings stored in an immutable PostgreSQL audit ledger.
                    </li>
                </ul>
            </section>

            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">3. Strict Prohibitions on Student Data</h2>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-slate-800 space-y-1.5">
                    <p className="font-bold text-emerald-950">Zero Commercial Monetization Guarantee</p>
                    <p className="text-xs sm:text-sm leading-relaxed">
                        {LEGAL_ENTITY_NAME} <strong>never sells, rents, or brokers student, parent, or staff records</strong>, never displays advertising inside authenticated school portals, login pages, CBT rooms, or SchMgt UniPort apps, and <strong>never uses institutional or child data to train third-party or generative AI models</strong>.
                    </p>
                </div>
            </section>

            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">4. Children&apos;s Privacy &amp; NDPA Section 31 Parental Consents</h2>
                <p>
                    In compliance with Section 31 of the Nigeria Data Protection Act (NDPA), schools verify guardian authorization during student enrollment and parents/guardians maintain direct self-service visibility and control over optional consent flags from the Parent Portal and UniPort <strong>Privacy &amp; Consents</strong> section:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
                    <li><strong>Core Educational Processing</strong> (enabling academic grades, attendance, CBT assessments, and report sheets)</li>
                    <li><strong>School Media &amp; Publicity</strong> (optional school gallery/yearbook or passport display outside core academic ID records)</li>
                    <li><strong>Third-Party EdTech Tools</strong> (optional external learning integrations when enabled by a school)</li>
                    <li><strong>Learning &amp; Performance Analytics</strong> (personalized assessment diagnostics for parents and educators)</li>
                </ul>
                <p className="text-xs text-slate-500">
                    Every consent update appends an immutable timestamped record to <code>ParentalConsentEvent</code> and <code>AuditLog</code>.
                </p>
            </section>

            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">5. Infrastructure Hosting, Sub-Processors &amp; Cross-Border Transfers (Part VIII NDPA)</h2>
                <p>
                    SchMgtPortal operates on modern encrypted cloud infrastructure hosted in the EU (Stockholm and Frankfurt) and US East (Washington, D.C.), protected under NDPA Part VIII cross-border safeguards including vendor Data Processing Addenda and Standard Contractual Clauses:
                </p>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                                <th className="p-3 font-bold">Sub-Processor</th>
                                <th className="p-3 font-bold">Function</th>
                                <th className="p-3 font-bold">Region</th>
                                <th className="p-3 font-bold">Scope</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {SUB_PROCESSORS.map((sp) => (
                                <tr key={sp.name}>
                                    <td className="p-3 font-bold text-slate-900 whitespace-nowrap">{sp.name}</td>
                                    <td className="p-3 text-slate-600">{sp.role}</td>
                                    <td className="p-3 font-mono text-xs text-slate-700 whitespace-nowrap">{sp.region}</td>
                                    <td className="p-3 text-slate-600">{sp.scope}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p className="text-xs text-slate-500">
                    Full technical transfer terms and deletion mechanics are documented in our{" "}
                    <Link href="/dpa" className="text-primary font-semibold underline">
                        Data Processing Agreement (DPA)
                    </Link>
                    .
                </p>
            </section>

            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">6. Data Retention, Portability &amp; Hard-Delete Purge</h2>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
                    <li>
                        <strong>One-Click Portability Export:</strong> School Directors and authorized Compliance Administrators can download a complete institutional ZIP export (structured JSON + formula-safe CSV tables) at any time from Settings or Audit Logs.
                    </li>
                    <li>
                        <strong>Offboarding &amp; Hard-Delete Purge:</strong> Directors or single-campus Full Administrators can schedule permanent tenant deletion with a 14-day cooling-off review window. On purge execution, all database records, private Supabase buckets, Blob files, and local SQLite workspaces (via <code>TENANT_PURGED</code> signal in SchMgt UniPort) are erased cleanly.
                    </li>
                    <li>
                        <strong>Automated Platform Backups:</strong> Daily integrity snapshots are compressed, encrypted with AES-256-GCM, stored in private buckets, and expire on a 30-day rolling lifecycle.
                    </li>
                </ul>
            </section>

            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">7. Data Subject Rights &amp; Contact</h2>
                <p>
                    Parents, students, and school personnel may request access, correction, restriction, consent withdrawal, or erasure through their School Administrator, or contact {LEGAL_ENTITY_NAME} directly at{" "}
                    <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="text-primary font-semibold underline">
                        {LEGAL_CONTACT_EMAIL}
                    </a>
                    .
                </p>
            </section>
        </LegalDocumentShell>
    );
}

