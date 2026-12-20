import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
    ArrowRight,
    BookOpenCheck,
    Building2,
    CheckCircle2,
    Download,
    ExternalLink,
    FileCheck2,
    Laptop,
    Lock,
    Mail,
    MessageCircle,
    ShieldCheck,
    Users,
} from "lucide-react";
import { HeroDashboardPreview } from "@/components/marketing/HeroDashboardPreview";
import { TrustPillarsStrip } from "@/components/marketing/TrustPillarsStrip";
import { RoleWorkflowExplorer } from "@/components/marketing/RoleWorkflowExplorer";
import { UniPortSmartDownload } from "@/components/marketing/UniPortSmartDownload";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { SchoolSignInButton } from "@/components/marketing/SchoolSignInButton";
import { MARKETING_CONTACT } from "@/lib/marketing-contact";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";

export const metadata: Metadata = {
    title: "SchMgtPortal | School Management, Automated Report Cards & Offline CBT",
    description:
        "All-in-one Nigerian K-12 school management platform by GenAlpha EdTech. Automate 6-stage report cards, run offline-resilient CBT/CBP/CBE exams, author Lesson Notes in SchMgt UniPort, and oversee multi-campus operations.",
    alternates: {
        canonical: "/",
    },
};

const ECOSYSTEM_PILLARS = [
    {
        icon: FileCheck2,
        eyebrow: "Automated Computation",
        title: "Zero manual broadsheet or result errors",
        description:
            "Configure CA weights and exam totals once per campus. Generate First, Second, and Third Term cumulative report cards with Days Present/Absent tracking and branded school PDF broadsheets in seconds.",
    },
    {
        icon: Laptop,
        eyebrow: "CBT · CBP · CBE Engine",
        title: "Offline-resilient exams without malpractice",
        description:
            "Deliver objective MCQs (CBT), interactive Word/Spreadsheet/Coding practicals (CBP), and combined papers (CBE) with shuffled question banks, fullscreen lock, and automatic offline script backup.",
    },
    {
        icon: BookOpenCheck,
        eyebrow: "Multi-Campus & Lesson Notes",
        title: "Unified Director oversight across every branch",
        description:
            "Switch Primary, Secondary, and regional branches from one dashboard. Teachers author Nigerian 5-column Lesson Notes inside SchMgt UniPort while HODs and Principals review, approve, and export DOCX/PDF.",
    },
    {
        icon: Users,
        eyebrow: "Parents & Fee Transparency",
        title: "One family account across campuses",
        description:
            "Parents link siblings across campuses under a single sign-in to review itemized term bills, view published report cards safely, monitor attendance, and inspect test & exam analytics.",
    },
];

const BROADSHEET_SAMPLE_ROWS = [
    {
        id: "STD/26/0142",
        student: "Adebayo Toluwanimi",
        ca1: 18,
        ca2: 19,
        exam: 55,
        total: 92,
        grade: "A1",
    },
    {
        id: "STD/26/0158",
        student: "Chukwuemeka Chisom",
        ca1: 17,
        ca2: 18,
        exam: 51,
        total: 86,
        grade: "A1",
    },
    {
        id: "STD/26/0174",
        student: "Ibrahim Zainab",
        ca1: 16,
        ca2: 17,
        exam: 48,
        total: 81,
        grade: "B2",
    },
    {
        id: "STD/26/0191",
        student: "Okafor Chinedu",
        ca1: 15,
        ca2: 16,
        exam: 44,
        total: 75,
        grade: "B3",
    },
];

const ONBOARDING_STEPS = [
    {
        step: "STEP 01",
        title: "Verify School Email & Subdomain",
        body: "Enter your school profile and confirm a 6-digit email verification code (valid 10 minutes) to unlock your dedicated *.schmgtportal.com address.",
    },
    {
        step: "STEP 02",
        title: "Upload Students & Staff",
        body: "Import existing student lists, parent links, and teacher subject assignments via Excel (.xlsx) or CSV templates in minutes.",
    },
    {
        step: "STEP 03",
        title: "Configure Terms & Grading",
        body: "Set Nigerian CA/Exam weights, Fee Items, Lesson Note templates, and 6-Stage Report Card rules per campus.",
    },
    {
        step: "STEP 04",
        title: "Go Live Across Web & UniPort",
        body: "Run Web Portal, Web CBT PWA, and offline-capable SchMgt UniPort across Windows laptops and Android tablets immediately.",
    },
];

const STRUCTURED_DATA = {
    "@context": "https://schema.org",
    "@graph": [
        {
            "@type": "Organization",
            "@id": "https://schmgtportal.com/#organization",
            name: MARKETING_CONTACT.companyName,
            url: "https://schmgtportal.com",
            logo: "https://schmgtportal.com/schmgt-uniport-logo.png",
            email: MARKETING_CONTACT.email,
            telephone: MARKETING_CONTACT.whatsappE164,
            sameAs: ["https://schmgtportal.com", "https://schmgtportal.com/uniport"],
        },
        {
            "@type": "SoftwareApplication",
            name: MARKETING_CONTACT.productPrimary,
            applicationCategory: "EducationalApplication",
            operatingSystem: "Web, Windows, Android",
            url: "https://schmgtportal.com",
            offers: {
                "@type": "Offer",
                price: "0",
                priceCurrency: "NGN",
                description: "1-Month Free Institutional Trial with per-term active student scaling afterward",
            },
            publisher: {
                "@id": "https://schmgtportal.com/#organization",
            },
        },
    ],
};

export default function MarketingHomePage() {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
            />

            {/* 1. Split Hero Section (5 / 7 Editorial Grid) */}
            <section className="relative overflow-hidden bg-white border-b border-[#E2E8F0]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                        {/* Left Column: Focused Message + Clear CTAs */}
                        <div className="lg:col-span-5 space-y-6">
                            <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF4CC] border border-[#F8C21A]/50 px-3.5 py-1.5 text-xs font-bold text-[#092957]">
                                <ShieldCheck className="h-3.5 w-3.5 text-[#092957]" />
                                <span>Built for Nigerian K&ndash;12 Schools &amp; Campuses</span>
                            </div>

                            <h1 className="font-[family-name:var(--font-marketing-display)] text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-tight text-[#092957] leading-[1.12]">
                                Run Exams, Grades &amp; Campuses.
                                <span className="block text-[#16477F] mt-1">
                                    Without the Term-End Chaos.
                                </span>
                            </h1>

                            <p className="text-base text-[#607086] leading-relaxed max-w-xl">
                                Unite 6-stage report sheets, offline-resilient CBT/CBP/CBE assessments, teacher Lesson Note Studio, and parent multi-ward billing inside one NDPA-ready school platform.
                            </p>

                            {/* Primary Action Stack (Min 44px-48px Touch Targets) */}
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                                <Link
                                    href="/register"
                                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#F8C21A] hover:bg-[#e5b012] px-6 py-3 text-sm font-extrabold text-[#092957] shadow-sm transition-colors"
                                >
                                    <span>Start Free 1-Month Trial</span>
                                    <ArrowRight className="h-4 w-4 shrink-0" />
                                </Link>

                                <a
                                    href={MARKETING_CONTACT.demoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F5F7FA] px-5 py-3 text-sm font-bold text-[#092957] transition-colors"
                                >
                                    <span>Try Live Demo</span>
                                    <ExternalLink className="h-3.5 w-3.5 text-[#607086]" />
                                </a>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs sm:text-sm">
                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#21865B]">
                                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                                    Live Demo: No signup needed
                                </span>
                                <SchoolSignInButton
                                    label="School Sign In"
                                    className="text-[#092957] font-bold hover:text-[#16477F]"
                                />
                                <a
                                    href={MARKETING_CONTACT.whatsappHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 font-semibold text-[#092957] hover:text-[#16477F] underline underline-offset-4 decoration-[#CBD5E1]"
                                >
                                    <MessageCircle className="h-3.5 w-3.5 text-[#21865B]" />
                                    <span>WhatsApp: {MARKETING_CONTACT.whatsappDisplay}</span>
                                </a>
                            </div>
                        </div>

                        {/* Right Column: Interactive Executive UI Mockup + Lazy Video Toggle */}
                        <div className="lg:col-span-7">
                            <HeroDashboardPreview />
                        </div>
                    </div>
                </div>
            </section>

            {/* 2. Institutional Capability Pillars */}
            <TrustPillarsStrip />

            {/* 3. Connected School Ecosystem (2x2 Pain-Point Grid) */}
            <section id="platform" className="py-16 sm:py-20 bg-white border-b border-[#E2E8F0]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="max-w-2xl space-y-3 mb-10 sm:mb-12">
                        <span className="inline-block font-mono text-xs font-bold uppercase tracking-widest text-[#16477F]">
                            CONNECTED SCHOOL ECOSYSTEM
                        </span>
                        <h2 className="font-[family-name:var(--font-marketing-display)] text-2xl sm:text-4xl font-extrabold text-[#092957] tracking-tight">
                            Built specifically for how schools actually operate
                        </h2>
                        <p className="text-base text-[#607086] leading-relaxed">
                            Replace scattered spreadsheets, handwritten broadsheets, and unstable exam portals with one structured workflow across academic, exam, and financial operations.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {ECOSYSTEM_PILLARS.map((item) => {
                            const Icon = item.icon;
                            return (
                                <div
                                    key={item.title}
                                    className="rounded-2xl border border-[#E2E8F0] bg-[#F5F7FA]/60 hover:bg-white p-6 sm:p-8 transition-colors shadow-xs"
                                >
                                    <div className="flex items-start gap-4">
                                        <div className="h-12 w-12 rounded-xl bg-[#FFF4CC] border border-[#F8C21A]/40 flex items-center justify-center shrink-0">
                                            <Icon className="h-6 w-6 text-[#092957]" />
                                        </div>
                                        <div className="space-y-2">
                                            <span className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#16477F]">
                                                {item.eyebrow}
                                            </span>
                                            <h3 className="font-[family-name:var(--font-marketing-display)] text-lg sm:text-xl font-bold text-[#092957]">
                                                {item.title}
                                            </h3>
                                            <p className="text-sm text-[#607086] leading-relaxed">
                                                {item.description}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* 4. Product Evidence: Broadsheet Table + Report Preview & Live Exam Lab */}
            <section id="evidence" className="py-16 sm:py-20 bg-[#F5F7FA] border-b border-[#E2E8F0]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
                    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
                        <div className="max-w-2xl space-y-2">
                            <span className="inline-block font-mono text-xs font-bold uppercase tracking-widest text-[#16477F]">
                                VERIFIED SCHOOL WORKFLOWS
                            </span>
                            <h2 className="font-[family-name:var(--font-marketing-display)] text-2xl sm:text-4xl font-extrabold text-[#092957] tracking-tight">
                                Automated Broadsheets, 3-Term Reports &amp; Live Exam Room
                            </h2>
                        </div>
                        <a
                            href="/report_sheetView/demo_reportSheet.pdf"
                            download
                            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#092957] hover:text-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#092957] transition-colors shrink-0"
                        >
                            <Download className="h-4 w-4" />
                            <span>Download Sample Report Card PDF</span>
                        </a>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                        {/* Left 6 Cols: Broadsheet Data + Real Report Preview */}
                        <div className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-5">
                            <div className="space-y-4">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#16477F]">
                                            6-STAGE RESULT ENGINE
                                        </span>
                                        <h3 className="font-[family-name:var(--font-marketing-display)] text-lg sm:text-xl font-bold text-[#092957]">
                                            Automated Broadsheet &amp; Branded Report Sheet
                                        </h3>
                                    </div>
                                    <span className="rounded-full bg-[#FFF4CC] px-2.5 py-1 text-[11px] font-bold text-[#092957]">
                                        Cumulative Ready
                                    </span>
                                </div>

                                <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-[#F5F7FA] text-[#607086] font-mono uppercase">
                                            <tr>
                                                <th className="py-2.5 px-3">Student</th>
                                                <th className="py-2.5 px-2 text-right">CA1</th>
                                                <th className="py-2.5 px-2 text-right">CA2</th>
                                                <th className="py-2.5 px-2 text-right">Exam</th>
                                                <th className="py-2.5 px-2 text-right">Total</th>
                                                <th className="py-2.5 px-3 text-right">Grade</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[#E2E8F0] text-[#172B4D] tabular-nums">
                                            {BROADSHEET_SAMPLE_ROWS.map((row) => (
                                                <tr key={row.id}>
                                                    <td className="py-2.5 px-3 font-medium">
                                                        {row.student}
                                                    </td>
                                                    <td className="py-2.5 px-2 text-right text-[#607086]">
                                                        {row.ca1}
                                                    </td>
                                                    <td className="py-2.5 px-2 text-right text-[#607086]">
                                                        {row.ca2}
                                                    </td>
                                                    <td className="py-2.5 px-2 text-right text-[#607086]">
                                                        {row.exam}
                                                    </td>
                                                    <td className="py-2.5 px-2 text-right font-bold text-[#092957]">
                                                        {row.total}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right font-bold text-[#21865B]">
                                                        {row.grade}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="relative aspect-[16/9] rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] overflow-hidden">
                                <Image
                                    src="/report_sheetView/demo_reportSheet.webp"
                                    alt="SchMgtPortal official branded Nigerian 3-term student report card layout"
                                    fill
                                    sizes="(max-width: 1024px) 100vw, 560px"
                                    className="object-contain p-2"
                                />
                            </div>
                        </div>

                        {/* Right 6 Cols: Real CBT Lab & Exam Mode Showcase */}
                        <div className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-5">
                            <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#16477F]">
                                            SECURE CBT · CBP · CBE LABS
                                        </span>
                                        <h3 className="font-[family-name:var(--font-marketing-display)] text-lg sm:text-xl font-bold text-[#092957]">
                                            Objective, Practical &amp; Combined Assessments
                                        </h3>
                                    </div>
                                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-[#21865B]">
                                        Fullscreen Lock
                                    </span>
                                </div>
                                <p className="text-sm text-[#607086] leading-relaxed">
                                    Run Computer-Based Tests (MCQs with auto-shuffled lettered options), Computer-Based Practicals (document, spreadsheet, presentation &amp; code workspaces), and Combined Exams seamlessly in the Web CBT PWA or SchMgt UniPort.
                                </p>
                            </div>

                            <div className="relative aspect-[16/9] rounded-xl border border-[#E2E8F0] bg-slate-900 overflow-hidden">
                                <Image
                                    src="/images/cbt-computer-lab.jpg"
                                    alt="Students writing supervised computer-based tests on desktop systems inside a modern school CBT laboratory"
                                    fill
                                    sizes="(max-width: 1024px) 100vw, 560px"
                                    className="object-cover"
                                />
                            </div>

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                                <a
                                    href={MARKETING_CONTACT.demoCbtUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#092957] hover:bg-[#061C3D] px-5 py-2.5 text-sm font-bold text-white transition-colors"
                                >
                                    <span>Launch Live Web CBT Demo</span>
                                    <ExternalLink className="h-4 w-4 text-[#F8C21A]" />
                                </a>
                                <Link
                                    href="/uniport"
                                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 text-sm font-bold text-[#092957] hover:text-[#16477F] underline underline-offset-4"
                                >
                                    <span>See Desktop &amp; Android Offline Specs</span>
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 5. Interactive Role Explorer + Leadership & NDPA Privacy */}
            <section id="roles" className="py-16 sm:py-20 bg-white border-b border-[#E2E8F0]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
                    <div className="text-center max-w-2xl mx-auto space-y-3">
                        <span className="inline-block font-mono text-xs font-bold uppercase tracking-widest text-[#16477F]">
                            EVERY STAKEHOLDER CONNECTED
                        </span>
                        <h2 className="font-[family-name:var(--font-marketing-display)] text-2xl sm:text-4xl font-extrabold text-[#092957] tracking-tight">
                            Inspect what each role sees inside your portal
                        </h2>
                        <p className="text-base text-[#607086]">
                            Switch across Directors, Principals, Teachers, Parents, and Students to preview the real workspace built for each team member.
                        </p>
                    </div>

                    <RoleWorkflowExplorer />

                    {/* Governance & NDPA Security Proof */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-2xl border border-[#E2E8F0] bg-[#F5F7FA] p-6 sm:p-8 lg:p-10">
                        <div className="lg:col-span-6 relative aspect-[16/10] rounded-xl overflow-hidden border border-[#E2E8F0] bg-white">
                            <Image
                                src="/images/school-leadership.jpg"
                                alt="School principal and academic leadership reviewing multi-campus student analytics and term reports"
                                fill
                                sizes="(max-width: 1024px) 100vw, 560px"
                                className="object-cover"
                            />
                        </div>
                        <div className="lg:col-span-6 space-y-4">
                            <div className="inline-flex items-center gap-2 rounded-full bg-white border border-[#E2E8F0] px-3 py-1 text-xs font-bold text-[#092957]">
                                <Lock className="h-3.5 w-3.5 text-[#21865B]" />
                                <span>NDPA-Aligned Multi-Tenant Privacy</span>
                            </div>
                            <h3 className="font-[family-name:var(--font-marketing-display)] text-2xl sm:text-3xl font-bold text-[#092957]">
                                Institutional governance built for multi-campus accountability
                            </h3>
                            <p className="text-sm sm:text-base text-[#607086] leading-relaxed">
                                Every school&apos;s student records, biodata, medical notes, and uploaded scripts live inside strict tenant-isolated database scopes with immutable audit logs, private signed document URLs, parental consent toggles, and optional admin 2FA.
                            </p>
                            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs sm:text-sm font-bold text-[#092957]">
                                <Link href="/dpa" className="underline underline-offset-4 hover:text-[#16477F]">
                                    Read Data Processing Agreement (DPA)
                                </Link>
                                <Link href="/security" className="underline underline-offset-4 hover:text-[#16477F]">
                                    Security Architecture
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 6. SchMgt UniPort Companion Band (Deep Navy #061C3D) */}
            <section id="uniport" className="py-16 sm:py-20 bg-[#061C3D] text-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
                    <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
                        <div className="max-w-2xl space-y-3">
                            <div className="inline-flex items-center gap-2.5 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-xs font-bold text-[#F8C21A]">
                                <Building2 className="h-3.5 w-3.5" />
                                <span>UNIFIED DESKTOP &amp; ANDROID WORKSPACE</span>
                            </div>
                            <h2 className="font-[family-name:var(--font-marketing-display)] text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                                SchMgt UniPort keeps classes &amp; exams running offline
                            </h2>
                            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                                Purpose-built for Windows school computers (`x64` &amp; legacy `x86`) and Android tablets. Teachers draft Lesson Notes offline, CBT exams sync safely when internet flickers, and background updates pull fresh campus records automatically.
                            </p>
                        </div>

                        <Link
                            href="/uniport"
                            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/15 px-5 py-2.5 text-sm font-bold text-white transition-colors shrink-0"
                        >
                            <span>Full Release v{UNIPORT_RELEASE.version} &amp; Checksums</span>
                            <ArrowRight className="h-4 w-4 text-[#F8C21A]" />
                        </Link>
                    </div>

                    <UniPortSmartDownload variant="dark" />
                </div>
            </section>

            {/* 7. 4-Step Launch & Transparent Trial / WhatsApp Concierge */}
            <section id="onboarding" className="py-16 sm:py-20 bg-white border-b border-[#E2E8F0]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
                    <div className="text-center max-w-2xl mx-auto space-y-3">
                        <span className="inline-block font-mono text-xs font-bold uppercase tracking-widest text-[#16477F]">
                            LAUNCH IN DAYS, NOT MONTHS
                        </span>
                        <h2 className="font-[family-name:var(--font-marketing-display)] text-2xl sm:text-4xl font-extrabold text-[#092957] tracking-tight">
                            From registration to published broadsheets in 4 steps
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {ONBOARDING_STEPS.map((item) => (
                            <div
                                key={item.step}
                                className="rounded-2xl border border-[#E2E8F0] bg-[#F5F7FA]/70 p-6 space-y-3"
                            >
                                <span className="inline-block font-mono text-xs font-extrabold tracking-widest text-[#092957] bg-[#FFF4CC] px-2.5 py-1 rounded-md">
                                    {item.step}
                                </span>
                                <h3 className="font-[family-name:var(--font-marketing-display)] text-lg font-bold text-[#092957]">
                                    {item.title}
                                </h3>
                                <p className="text-sm text-[#607086] leading-relaxed">
                                    {item.body}
                                </p>
                            </div>
                        ))}
                    </div>

                    {/* Transparent Trial & Direct Onboarding Strip */}
                    <div className="rounded-2xl border border-[#E2E8F0] bg-[#F5F7FA] p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                        <div className="lg:col-span-7 space-y-3">
                            <span className="inline-block rounded-full bg-[#FFF4CC] border border-[#F8C21A]/40 px-3 py-1 text-xs font-bold text-[#092957]">
                                Clear Term-Based Scaling · Zero Per-Teacher Fees
                            </span>
                            <h3 className="font-[family-name:var(--font-marketing-display)] text-2xl sm:text-3xl font-extrabold text-[#092957]">
                                Start with a full 1-Month Free School Trial
                            </h3>
                            <p className="text-sm sm:text-base text-[#607086] leading-relaxed">
                                Every verified school gets immediate portal provisioning and full multi-campus, CBT, Lesson Note, and 6-Stage Report Sheet access during the 1-month trial. Ongoing subscriptions scale transparently per term based on active students &mdash; teachers, HODs, admins, and parents are never billed per seat.
                            </p>
                        </div>

                        <div className="lg:col-span-5 flex flex-col gap-3">
                            <Link
                                href="/register"
                                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#F8C21A] hover:bg-[#e5b012] px-6 py-3 text-sm font-extrabold text-[#092957] shadow-sm transition-colors"
                            >
                                <span>Create Free School Portal</span>
                                <ArrowRight className="h-4 w-4" />
                            </Link>

                            <a
                                href={MARKETING_CONTACT.whatsappHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#21865B]/30 bg-white hover:bg-emerald-50 px-5 py-3 text-sm font-bold text-[#092957] transition-colors"
                            >
                                <MessageCircle className="h-4 w-4 text-[#21865B]" />
                                <span>Talk on WhatsApp ({MARKETING_CONTACT.whatsappDisplay})</span>
                            </a>

                            <a
                                href={MARKETING_CONTACT.emailHref}
                                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-[#607086] hover:text-[#092957]"
                            >
                                <Mail className="h-4 w-4" />
                                <span>Request Guided Walkthrough ({MARKETING_CONTACT.email})</span>
                            </a>
                        </div>
                    </div>
                </div>
            </section>

            {/* 8. Frequently Asked Questions */}
            <section id="faq" className="py-16 sm:py-20 bg-[#F5F7FA] border-b border-[#E2E8F0]">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
                    <div className="text-center space-y-2">
                        <span className="inline-block font-mono text-xs font-bold uppercase tracking-widest text-[#16477F]">
                            ANSWERS FOR SCHOOL OWNERS &amp; IT LEADS
                        </span>
                        <h2 className="font-[family-name:var(--font-marketing-display)] text-2xl sm:text-3xl font-extrabold text-[#092957] tracking-tight">
                            Frequently asked questions
                        </h2>
                    </div>

                    <MarketingFaq />
                </div>
            </section>

            {/* 9. Final CTA Band */}
            <section className="py-16 sm:py-20 bg-[#061C3D] text-white">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
                    <h2 className="font-[family-name:var(--font-marketing-display)] text-2xl sm:text-4xl font-extrabold tracking-tight">
                        Ready to digitize exams, report sheets &amp; every campus?
                    </h2>
                    <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
                        Launch your school&apos;s dedicated subdomain in minutes or explore the live sandbox portal before creating an account.
                    </p>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
                        <Link
                            href="/register"
                            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#F8C21A] hover:bg-[#e5b012] px-7 py-3 text-sm font-extrabold text-[#092957] transition-colors"
                        >
                            <span>Start Free 1-Month Trial</span>
                            <ArrowRight className="h-4 w-4" />
                        </Link>
                        <a
                            href={MARKETING_CONTACT.demoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/15 px-6 py-3 text-sm font-bold text-white transition-colors"
                        >
                            <span>Try Live Demo</span>
                            <ExternalLink className="h-4 w-4 text-[#F8C21A]" />
                        </a>
                        <a
                            href={MARKETING_CONTACT.whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/25 bg-transparent hover:bg-white/10 px-6 py-3 text-sm font-bold text-white transition-colors"
                        >
                            <MessageCircle className="h-4 w-4 text-[#F8C21A]" />
                            <span>WhatsApp Onboarding</span>
                        </a>
                    </div>
                    <div className="pt-2">
                        <SchoolSignInButton
                            label="Already registered? Find your school portal sign-in →"
                            className="text-slate-300 hover:text-[#F8C21A] decoration-white/30"
                        />
                    </div>
                </div>
            </section>
        </>
    );
}
