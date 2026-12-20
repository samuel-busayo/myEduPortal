import { Metadata } from "next";
import Link from "next/link";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import {
    LEGAL_CONTACT_EMAIL,
    LEGAL_DPA_VERSION,
    LEGAL_ENTITY_NAME,
    LEGAL_JURISDICTION,
} from "@/lib/legal-docs";

export const metadata: Metadata = {
    title: "Terms of Service | SchMgtPortal",
    description:
        "Subscription terms, trial conditions, credential security, acceptable use, and institutional responsibilities on SchMgtPortal.",
    alternates: { canonical: "/terms" },
};

export default function TermsOfServicePage() {
    return (
        <LegalDocumentShell
            currentPath="/terms"
            badge="Institutional Agreement"
            title="Terms of Service"
            subtitle="Governing agreement between GenAlpha EdTech Solution LTD and participating schools, administrators, educators, parents, and students."
            versionLabel={`Version ${LEGAL_DPA_VERSION}`}
        >
            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">1. Acceptance &amp; Authority</h2>
                <p>
                    By provisioning a school portal on <strong>SchMgtPortal</strong> (or onboarding through <strong>SchMgt UniPort</strong>), you warrant that you are authorized to bind the educational institution to these Terms of Service, our{" "}
                    <Link href="/privacy" className="text-primary font-semibold underline">
                        Privacy Policy
                    </Link>
                    , and the{" "}
                    <Link href="/dpa" className="text-primary font-semibold underline">
                        Data Processing Agreement (DPA)
                    </Link>
                    .
                </p>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">2. Trial Period &amp; Termly Subscription</h2>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
                    <li>New institutions receive a <strong>one (1) month complimentary trial</strong> from registration.</li>
                    <li>Following the trial, active subscriptions are billed per academic term based on active enrolled students, with clear notice prior to renewal or service restriction.</li>
                    <li>Failure to settle overdue invoices may result in temporary portal suspension while preserving school records intact until reactivation or offboarding.</li>
                </ul>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">3. Account Security &amp; Credentials Architecture</h2>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
                    <li>
                        <strong>Zero Plaintext/Vaulted Staff Passwords:</strong> Passwords for SuperAdmins, School Directors, Campus Administrators, and active Educators are hashed with <code>bcryptjs</code> (cost factor 12) and are never vaulted or transmitted in plaintext. New administrators and staff onboard via single-use 72-hour password setup links.
                    </li>
                    <li>
                        <strong>Two-Factor Authentication (TOTP):</strong> Administrators, Directors, and SuperAdmins can enroll RFC 6238 authenticator 2FA with single-use backup recovery codes, and Directors may mandate 2FA across all campus administrator accounts.
                    </li>
                    <li>
                        <strong>School-Managed Student Onboarding PINs:</strong> For K-12 continuity, initial admission PINs may be administered by authorized School Administrators and stored in AES-256-GCM encrypted transit form exclusively until replaced or managed under institutional supervision; student self-service password changes remain intentionally controlled by institutional administration.
                    </li>
                </ul>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">4. Institutional Ownership &amp; Lawful Basis</h2>
                <p>
                    The School retains complete ownership of student rosters, examination banks, report sheets, e-notes, financial ledgers, and parent directories. The School confirms it maintains appropriate lawful basis and verifiable guardian consent (NDPA Section 31) before uploading child records or passport photos.
                </p>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">5. Acceptable Use &amp; Platform Integrity</h2>
                <p>
                    Users must not probe, bypass, or undermine multi-tenant isolation controls, scrape CBT answer keys, upload malicious executables, or attempt cross-tenant access across other school subdomains. Unauthorized probing triggers automatic security logging and immediate suspension.
                </p>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">6. Offboarding, Export &amp; Termination</h2>
                <p>
                    Institutions may export a complete machine-readable ZIP archive of their workspace at any time. Initiating school offboarding places the tenant into a 14-day cooling-off period before irreversible deletion of PostgreSQL records, private cloud buckets, and synchronized UniPort caches.
                </p>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">7. Governing Law &amp; Limitation of Liability</h2>
                <p>
                    These Terms are governed by the laws of the <strong>{LEGAL_JURISDICTION}</strong>. To the maximum extent permitted by law, {LEGAL_ENTITY_NAME} is not liable for indirect losses arising from school-side credential compromise or local hardware failure. Inquiries:{" "}
                    <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="text-primary font-semibold underline">
                        {LEGAL_CONTACT_EMAIL}
                    </a>
                    .
                </p>
            </section>
        </LegalDocumentShell>
    );
}

