import { Metadata } from "next";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import {
    LEGAL_CONTACT_EMAIL,
    LEGAL_DPA_VERSION,
    LEGAL_EFFECTIVE_DATE,
    LEGAL_ENTITY_NAME,
    SUB_PROCESSORS,
} from "@/lib/legal-docs";

export const metadata: Metadata = {
    title: "Data Processing Agreement (DPA) | SchMgtPortal",
    description:
        "Standard NDPA Data Processing Agreement confirming School Data Controller status, sub-processors, cross-border safeguards, and 72-hour breach protocols.",
    alternates: { canonical: "/dpa" },
};

export default function DpaPage() {
    return (
        <LegalDocumentShell
            currentPath="/dpa"
            badge="NDPA Standard DPA"
            title="Data Processing Agreement (DPA)"
            subtitle="Contractual data protection addendum between the School (Data Controller) and GenAlpha EdTech Solution LTD (Data Processor) under the Nigeria Data Protection Act (NDPA) 2023."
            versionLabel={`DPA ${LEGAL_DPA_VERSION} · Effective ${LEGAL_EFFECTIVE_DATE}`}
        >
            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">1. Roles of the Parties</h2>
                <p>
                    For all Personal Data uploaded to or generated within a school portal on SchMgtPortal or SchMgt UniPort:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
                    <li>
                        <strong>Data Controller:</strong> The subscribing School or Multi-Campus Educational Group, which determines the purposes and means of processing student, parent, staff, welfare, billing, and assessment records.
                    </li>
                    <li>
                        <strong>Data Processor:</strong> <strong>{LEGAL_ENTITY_NAME}</strong>, which processes such Personal Data exclusively on the documented instructions of the Controller as configured by authorized School Directors and Administrators.
                    </li>
                </ul>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">2. Processor Confidentiality &amp; AI/Commercial Binding Guarantees</h2>
                <p>{LEGAL_ENTITY_NAME} warrants that it shall:</p>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
                    <li>Process institutional data strictly to provide the academic, CBT, messaging, reporting, and archival features selected by the School.</li>
                    <li><strong>Never sell, rent, disclose for third-party advertising, or monetize</strong> student, guardian, or staff Personal Data.</li>
                    <li><strong>Never use student records, CBT scripts, welfare notes, or institutional assets to train public or third-party AI/ML models.</strong></li>
                    <li>Ensure all personnel authorized to maintain platform infrastructure are bound by enforceable confidentiality obligations and strictly audited administrative access controls.</li>
                </ul>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">3. Technical &amp; Organizational Security Measures</h2>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
                    <li>
                        <strong>Database Multi-Tenant Isolation:</strong> PostgreSQL Row Level Security enabled across 56 public tables denying public Data API reads, paired with session-variable tenant isolation (<code>SET LOCAL app.current_school_id</code>) under a non-superuser role (<code>myportal_tenant_rls</code>).
                    </li>
                    <li>
                        <strong>Least-Privilege RBAC &amp; Welfare Encryption:</strong> Role capability scopes (<code>FINANCE_BILLS</code>, <code>ACADEMICS_EXAMS</code>, <code>USERS_MANAGE</code>, <code>WELFARE_HEALTH</code>, <code>COMPLIANCE_EXPORT</code>, <code>FULL_ADMIN</code>) isolate student medical/disciplinary records encrypted with AES-256-GCM.
                    </li>
                    <li>
                        <strong>Private File Buckets &amp; Short-Lived Access:</strong> Student passport photographs, e-notes, and practical attachments reside in private tenant-prefixed storage (<code>{`{schoolId}/...`}</code>) delivered via authenticated proxies and short-lived HMAC or Supabase signed URLs.
                    </li>
                    <li>
                        <strong>Immutable Compliance Ledger &amp; 2FA:</strong> Append-only <code>AuditLog</code> protected by PostgreSQL <code>UPDATE</code>/<code>DELETE</code> triggers, alongside RFC 6238 TOTP 2FA and school-wide Admin 2FA enforcement policies.
                    </li>
                </ul>
            </section>

            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">4. Authorized Sub-Processors &amp; Cross-Border Transfers (NDPA Part VIII)</h2>
                <p>
                    To deliver reliable low-latency access and automated backups, the Controller authorizes the following vetted sub-processors located in the European Union (adequate European data protection standards) and the United States (governed by Standard Contractual Clauses and encryption-in-transit/at-rest safeguards):
                </p>
                <div className="space-y-3">
                    {SUB_PROCESSORS.map((sp) => (
                        <div key={sp.name} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-slate-900">{sp.name}</span>
                                <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                                    {sp.region}
                                </span>
                            </div>
                            <p className="text-xs font-semibold text-primary">{sp.role}</p>
                            <p className="text-xs text-slate-600"><strong>Data Handled:</strong> {sp.dataHandled}</p>
                            <p className="text-xs text-slate-600"><strong>Safeguards:</strong> {sp.safeguards}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">5. 72-Hour Breach Notification Protocol</h2>
                <p>
                    In the event of a confirmed Personal Data breach affecting Controller data, {LEGAL_ENTITY_NAME} will notify affected School Directors and Campus Administrators <strong>without undue delay and well within the 72-hour regulatory window</strong> required under the NDPA to support the School&apos;s timely filing with the <strong>Nigeria Data Protection Commission (NDPC)</strong>. Notifications include discovery timestamp, 72-hour NDPC deadline calculation, affected data categories, and recommended containment steps.
                </p>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">6. Return, Portability &amp; Secure Deletion Upon Termination</h2>
                <p>
                    Before or upon termination, Controllers can export all institutional tables via self-service ZIP downloads (JSON + CSV). Triggering offboarding permanently deletes database rows, private storage buckets, and connected UniPort offline SQLite stores following a 14-day review window (with encrypted automated daily snapshots expiring on a rolling 30-day schedule).
                </p>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">7. Executed Agreement Contact</h2>
                <p>
                    Electronic acceptance during school onboarding records `dpaAcceptedAt` and `dpaVersion` (`{LEGAL_DPA_VERSION}`) in our tenant database. For signed PDF counterparties or DPCO inquiries, contact{" "}
                    <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="text-primary font-semibold underline">
                        {LEGAL_CONTACT_EMAIL}
                    </a>
                    .
                </p>
            </section>
        </LegalDocumentShell>
    );
}

