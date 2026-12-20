"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
    ArrowRight,
    Building2,
    CheckCircle2,
    Download,
    FileSpreadsheet,
    GraduationCap,
    ShieldCheck,
    Users,
} from "lucide-react";
import { AdminDashboardSlider } from "@/components/admin-dashboard-slider";
import { BrowserVideo } from "@/components/browser-video";
import { MARKETING_CONTACT } from "@/lib/marketing-contact";
import { cn } from "@/lib/utils";

type RoleId = "director" | "admin" | "teacher" | "parent" | "student";

interface RoleSpec {
    id: RoleId;
    label: string;
    badge: string;
    headline: string;
    description: string;
    highlights: string[];
    ctaLabel: string;
    ctaHref: string;
    external?: boolean;
    icon: React.ComponentType<{ className?: string }>;
}

const ROLES: RoleSpec[] = [
    {
        id: "director",
        label: "School Director",
        badge: "Executive Multi-Campus View",
        headline: "Oversee every branch and campus from one dashboard",
        description:
            "Switch smoothly between Primary, Secondary, or regional campuses, review cross-campus analytics, approve administrators, inspect Lesson Note compliance, and audit broadsheets and fee collections.",
        highlights: [
            "Unified executive overview across multiple school campuses",
            "Real-time CBT analytics, Lesson Note supervision & broadsheet exports",
            "Role-scoped staff approvals, announcements & campus controls",
        ],
        ctaLabel: "Launch Multi-Campus Portal",
        ctaHref: "/register",
        icon: Building2,
    },
    {
        id: "admin",
        label: "Principal / Admin",
        badge: "Operations & 6-Stage Reports",
        headline: "Eliminate manual broadsheets and term-end paperwork",
        description:
            "Bulk-onboard students via CSV or Excel, configure Nigerian CA/Exam grading templates, manage term billing, review departmental Lesson Notes, and publish verified digital report cards in six structured stages.",
        highlights: [
            "Excel & CSV bulk student/teacher enrollment and updates",
            "Automated 1st, 2nd & 3rd-term cumulative grading engines",
            "Instant batch PDF report export & fee statement tracking",
        ],
        ctaLabel: "Explore Live Demo",
        ctaHref: MARKETING_CONTACT.demoUrl,
        external: true,
        icon: ShieldCheck,
    },
    {
        id: "teacher",
        label: "Teachers & HODs",
        badge: "Score Uploads · Lesson Note Studio · CBT",
        headline: "Author structured Lesson Notes offline and publish scores fast",
        description:
            "Subject teachers prepare Nigerian 5-column Lesson Notes in SchMgt UniPort (with HOD/Principal review), upload Continuous Assessment spreadsheets in seconds, and author CBT, CBP & CBE exams.",
        highlights: [
            "Lesson Note Studio in SchMgt UniPort with offline draft sync & DOCX/PDF export",
            "Bulk Word/Excel MCQ, formula/equation & practical task authoring",
            "Spreadsheet score upload with instant validation & attempt resets",
        ],
        ctaLabel: "Try Demo Portal",
        ctaHref: MARKETING_CONTACT.demoUrl,
        external: true,
        icon: FileSpreadsheet,
    },
    {
        id: "parent",
        label: "Parents",
        badge: "Multi-Ward Visibility Hub",
        headline: "Track all your children across campuses from one login",
        description:
            "Sign in from any campus where a child is enrolled, link siblings across primary and secondary sections, inspect test/exam performance analytics, review fee bills, and view published report cards.",
        highlights: [
            "Link multiple wards across different campuses under one account",
            "Detailed CBT, CBP & CBE performance charts for every assessment",
            "View published official term report cards & itemized fee bills",
        ],
        ctaLabel: "Install SchMgt UniPort",
        ctaHref: "/uniport",
        icon: Users,
    },
    {
        id: "student",
        label: "Students",
        badge: "Isolated Exam Room & Portal",
        headline: "Write secure CBT, practical & combined exams anywhere",
        description:
            "Launch directly into scheduled objective (CBT), rich document/spreadsheet practical (CBP), or combined (CBE) assessments with fullscreen anti-cheat and automatic offline backup.",
        highlights: [
            "Runs on Web CBT PWA (/cbt-app), Windows PCs & Android tablets",
            "Built-in Word, Spreadsheet & Presentation practical workspaces",
            "Instant access to subject e-notes and published term reports",
        ],
        ctaLabel: "Try Demo CBT Room",
        ctaHref: MARKETING_CONTACT.demoCbtUrl,
        external: true,
        icon: GraduationCap,
    },
];

export function RoleWorkflowExplorer() {
    const [activeId, setActiveId] = useState<RoleId>("director");
    const activeRole = ROLES.find((r) => r.id === activeId) ?? ROLES[0]!;

    return (
        <div className="space-y-8">
            {/* Role Selector Pills */}
            <div
                role="tablist"
                aria-label="Explore workflows by school role"
                className="flex items-center gap-2.5 overflow-x-auto pb-2 no-scrollbar sm:flex-wrap sm:justify-center"
            >
                {ROLES.map((role) => {
                    const Icon = role.icon;
                    const isSelected = role.id === activeId;
                    return (
                        <button
                            key={role.id}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            onClick={() => setActiveId(role.id)}
                            className={cn(
                                "inline-flex min-h-[44px] items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap border transition-all cursor-pointer shrink-0",
                                isSelected
                                    ? "bg-[#092957] text-white border-[#092957] shadow-sm"
                                    : "bg-white text-[#172B4D] border-[#E2E8F0] hover:border-[#092957]/40 hover:bg-[#F5F7FA]"
                            )}
                        >
                            <Icon
                                className={cn(
                                    "h-4 w-4",
                                    isSelected ? "text-[#F8C21A]" : "text-[#607086]"
                                )}
                            />
                            <span>{role.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Role Content + Visual Stage */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center bg-[#F5F7FA] border border-[#E2E8F0] rounded-2xl p-5 sm:p-8 lg:p-10">
                <div className="lg:col-span-5 space-y-5">
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF4CC] border border-[#F8C21A]/40 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#092957]">
                        {activeRole.badge}
                    </div>

                    <h3 className="font-[family-name:var(--font-marketing-display)] text-2xl sm:text-3xl font-bold text-[#092957] tracking-tight leading-snug">
                        {activeRole.headline}
                    </h3>

                    <p className="text-sm sm:text-base text-[#607086] leading-relaxed">
                        {activeRole.description}
                    </p>

                    <ul className="space-y-2.5 pt-1">
                        {activeRole.highlights.map((point) => (
                            <li
                                key={point}
                                className="flex items-start gap-2.5 text-sm text-[#172B4D] font-medium"
                            >
                                <CheckCircle2 className="h-4 w-4 text-[#21865B] shrink-0 mt-0.5" />
                                <span>{point}</span>
                            </li>
                        ))}
                    </ul>

                    <div className="pt-2">
                        {activeRole.external ? (
                            <a
                                href={activeRole.ctaHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#092957] hover:bg-[#061C3D] px-5 py-2.5 text-sm font-bold text-white transition-colors"
                            >
                                {activeRole.ctaLabel}
                                <ArrowRight className="h-4 w-4 text-[#F8C21A]" />
                            </a>
                        ) : (
                            <Link
                                href={activeRole.ctaHref}
                                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#092957] hover:bg-[#061C3D] px-5 py-2.5 text-sm font-bold text-white transition-colors"
                            >
                                {activeRole.ctaLabel}
                                <ArrowRight className="h-4 w-4 text-[#F8C21A]" />
                            </Link>
                        )}
                    </div>
                </div>

                <div className="lg:col-span-7">
                    {(activeId === "director" || activeId === "admin") && <AdminDashboardSlider />}

                    {activeId === "teacher" && (
                        <BrowserVideo
                            src="/videos/scoreUpload.mp4"
                            title="Teacher View · CA & Exam Score Spreadsheet Upload"
                        />
                    )}

                    {activeId === "parent" && (
                        <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-xl shadow-[#092957]/5 overflow-hidden">
                            <div className="min-h-[44px] bg-[#F5F7FA] border-b border-[#E2E8F0] flex items-center justify-between px-4 py-1.5 gap-3">
                                <span className="text-xs font-semibold text-[#172B4D]">
                                    Official Nigerian 3-Term Cumulative Report Card Preview
                                </span>
                                <a
                                    href="/report_sheetView/demo_reportSheet.pdf"
                                    download
                                    className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-bold text-[#092957] hover:underline"
                                >
                                    <Download className="h-3.5 w-3.5" />
                                    Sample Broadsheet/Report PDF
                                </a>
                            </div>
                            <div className="relative aspect-[16/10] bg-white overflow-hidden">
                                <Image
                                    src="/report_sheetView/demo_reportSheet.webp"
                                    alt="SchMgtPortal official 3-term Nigerian cumulative report card sample layout"
                                    fill
                                    sizes="(max-width: 1024px) 100vw, 620px"
                                    className="object-contain p-2"
                                />
                            </div>
                        </div>
                    )}

                    {activeId === "student" && (
                        <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-xl shadow-[#092957]/5 overflow-hidden">
                            <div className="min-h-[44px] bg-[#F5F7FA] border-b border-[#E2E8F0] flex items-center justify-between px-4 py-1.5 gap-3">
                                <span className="text-xs font-semibold text-[#172B4D]">
                                    CBT, CBP &amp; CBE Secure Assessment Room
                                </span>
                                <span className="text-[11px] font-mono text-[#21865B] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md font-semibold">
                                    Offline Sync Ready
                                </span>
                            </div>
                            <div className="relative aspect-[16/10] bg-slate-900 overflow-hidden">
                                <Image
                                    src="/images/cbt-computer-lab.jpg"
                                    alt="Nigerian students sitting for a digital CBT assessment inside a computer lab"
                                    fill
                                    sizes="(max-width: 1024px) 100vw, 620px"
                                    className="object-cover"
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
