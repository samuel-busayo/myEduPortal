import { Metadata } from "next";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import { CookiePreferencesPanel } from "@/components/marketing/MarketingCookieBanner";
import { LEGAL_CONTACT_EMAIL, LEGAL_ENTITY_NAME } from "@/lib/legal-docs";

export const metadata: Metadata = {
    title: "Cookie Policy | SchMgtPortal",
    description:
        "Cookie transparency for SchMgtPortal public informational pages vs ad-free authenticated school workspaces.",
    alternates: { canonical: "/cookies" },
};

export default function CookiePolicyPage() {
    return (
        <LegalDocumentShell
            currentPath="/cookies"
            badge="Cookie Transparency"
            title="Cookie & Tracking Policy"
            subtitle="Clear separation between ad-free authenticated school portals and consent-governed marketing pages."
        >
            <CookiePreferencesPanel />

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">1. Zero Advertising Inside Student, Parent &amp; School Workspaces</h2>
                <p>
                    When students, parents, teachers, administrators, or directors sign in on a school subdomain (<code>yourschool.schmgtportal.com</code>), Web CBT (<code>/cbt-app</code>), or the <strong>SchMgt UniPort</strong> desktop/mobile application, <strong>no advertising cookies or third-party ad networks are ever loaded</strong>. Only strictly necessary security session cookies and local offline synchronization caches are used.
                </p>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">2. Cookies Used on Public Marketing Pages</h2>
                <p>
                    On our public informational root pages (<code>schmgtportal.com</code> and <code>/uniport</code>), {LEGAL_ENTITY_NAME} utilizes Google AdSense (<code>ca-pub-4201620230386890</code>) under Google Consent Mode defaults:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-600">
                    <li>
                        <strong>Essential Functional Cookies / Storage:</strong> Authentication CSRF tokens, session routing, and saving your cookie consent decision (<code>schmgt_cookie_consent_v1</code>).
                    </li>
                    <li>
                        <strong>Advertising &amp; Measurement Cookies (Opt-In Only):</strong> Ad personalization signals (<code>ad_storage</code>, <code>ad_user_data</code>, <code>ad_personalization</code>, <code>analytics_storage</code>) remain <code>denied</code> unless you click <strong>Accept All Marketing Cookies</strong>.
                    </li>
                </ul>
            </section>

            <section className="space-y-2.5">
                <h2 className="text-lg font-bold text-slate-900">3. How to Withdraw or Change Consent</h2>
                <p>
                    Use the preference selector at the top of this page at any time, adjust your browser cookie settings, or contact us at{" "}
                    <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="text-primary font-semibold underline">
                        {LEGAL_CONTACT_EMAIL}
                    </a>
                    .
                </p>
            </section>
        </LegalDocumentShell>
    );
}

