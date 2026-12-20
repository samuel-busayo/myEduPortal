import { Metadata } from "next";
import Link from "next/link";
import { Lock, ShieldAlert, KeyRound, Database, FileArchive } from "lucide-react";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import { LEGAL_CONTACT_EMAIL } from "@/lib/legal-docs";

export const metadata: Metadata = {
    title: "Security & NDPA Posture | SchMgtPortal",
    description:
        "Technical safeguards across PostgreSQL Row Level Security, Private Storage, Field-Level Welfare Encryption, Immutable Audit Logs, and 2FA.",
    alternates: { canonical: "/security" },
};

const SAFEGUARD_CARDS = [
    {
        icon: Database,
        title: "Database Row Level Security (RLS)",
        detail:
            "All 56 public PostgreSQL tables enforce ENABLE ROW LEVEL SECURITY with anon/authenticated privileges revoked, plus session-variable tenant scoping (SET LOCAL app.current_school_id) on 55 tenant tables.",
    },
    {
        icon: Lock,
        title: "Private Buckets & Signed Asset Delivery",
        detail:
            "Student passports, e-notes, and CBT practical files live in private school-prefixed storage served only after session and school checks via HMAC proxy or short-lived signed URLs.",
    },
    {
        icon: ShieldAlert,
        title: "AES-256-GCM Welfare Encryption",
        detail:
            "Student medical allergies, genotypes, and disciplinary notes are isolated in dedicated tables, encrypted at field level before database storage, and restricted by Admin RBAC scopes.",
    },
    {
        icon: KeyRound,
        title: "RFC 6238 TOTP 2FA & Zero Staff Vault",
        detail:
            "Admin, Director, and SuperAdmin accounts support TOTP 2FA + single-use backup codes with optional Director enforcement. Plaintext staff passwords are never emailed or stored.",
    },
    {
        icon: FileArchive,
        title: "Append-Only Audit Trail & 72h Response",
        detail:
            "PostgreSQL triggers block UPDATE and DELETE mutations on AuditLog, while the SaaS Control Room includes direct 72-hour breach alert tools for affected School Controllers.",
    },
];

export default function SecurityPage() {
    return (
        <LegalDocumentShell
            currentPath="/security"
            badge="Security Architecture"
            title="Security & NDPA Compliance Posture"
            subtitle="Defense-in-depth engineering protecting every school tenant, offline UniPort database, and live CBT examination."
        >
            <div className="grid sm:grid-cols-2 gap-4">
                {SAFEGUARD_CARDS.map((card) => {
                    const Icon = card.icon;
                    return (
                        <div key={card.title} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                                <Icon className="h-4 w-4" />
                            </div>
                            <h2 className="text-sm font-bold text-slate-900">{card.title}</h2>
                            <p className="text-xs text-slate-600 leading-relaxed">{card.detail}</p>
                        </div>
                    );
                })}
            </div>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">Examination Integrity &amp; Zero Answer-Key Exposure</h2>
                <p>
                    During CBT exams (web and native), student APIs strictly project <code>STUDENT_EXAM_SELECT</code> and <code>SAFE_OPTION_SELECT</code>, omitting sensitive biodata PII and <code>Option.isCorrect</code>. Objective scoring is computed exclusively server-side upon submission.
                </p>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">Vulnerability Reporting &amp; Incident Desk</h2>
                <p>
                    To report a security issue or request a tenant compliance review under our{" "}
                    <Link href="/dpa" className="text-primary font-semibold underline">
                        DPA
                    </Link>
                    , email{" "}
                    <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="text-primary font-semibold underline">
                        {LEGAL_CONTACT_EMAIL}
                    </a>
                    .
                </p>
            </section>
        </LegalDocumentShell>
    );
}

