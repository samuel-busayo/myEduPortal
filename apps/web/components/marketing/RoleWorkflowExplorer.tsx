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
import { Button } from "@/components/ui/button";
import { AdminDashboardSlider } from "@/components/admin-dashboard-slider";
import { BrowserVideo } from "@/components/browser-video";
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
      "Switch smoothly between Primary, Secondary, or regional campuses, review cross-campus analytics, approve administrators, and monitor terminal broadsheets and fee collections.",
    highlights: [
      "Unified executive overview across multiple school campuses",
      "Real-time CBT analytics, report-card audit & broadsheet exports",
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
      "Bulk-onboard students via CSV or Excel, configure Nigerian CA/Exam grading templates, manage term billing, and publish verified digital report cards in six structured stages.",
    highlights: [
      "Excel & CSV bulk student/teacher enrollment and updates",
      "Automated 1st, 2nd & 3rd-term cumulative grading engines",
      "Instant batch PDF report export & fee statement tracking",
    ],
    ctaLabel: "Explore Live Demo",
    ctaHref: "https://demo.schmgtportal.com",
    external: true,
    icon: ShieldCheck,
  },
  {
    id: "teacher",
    label: "Teachers",
    badge: "Score Uploads & CBT Hub",
    headline: "Record CA scores and author CBT, CBP & CBE papers fast",
    description:
      "Subject and class teachers upload continuous assessment spreadsheets in seconds, post rich formatted e-notes, enter attendance summaries, and schedule online or offline exams.",
    highlights: [
      "Spreadsheet score upload with instant validation checks",
      "Bulk Word/Excel MCQ, formula/equation & practical task authoring",
      "One-click attempt reset & class-level performance breakdown",
    ],
    ctaLabel: "Try Demo Portal",
    ctaHref: "https://demo.schmgtportal.com",
    external: true,
    icon: FileSpreadsheet,
  },
  {
    id: "parent",
    label: "Parents",
    badge: "Multi-Ward Visibility Hub",
    headline: "Track all your children across campuses from one login",
    description:
      "Sign in from any campus where a child is enrolled, link siblings across primary and secondary sections, inspect test/exam performance analytics, review fee bills, and save PDF reports.",
    highlights: [
      "Link multiple wards across different campuses under one account",
      "Detailed CBT, CBP & CBE performance charts for every assessment",
      "Download official term report cards & view itemized fee bills",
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
    ctaHref: "https://demo.schmgtportal.com/cbt-app/index.html",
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
        className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar sm:flex-wrap sm:justify-center"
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
                "inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap border transition-all cursor-pointer shrink-0",
                isSelected
                  ? "bg-primary text-white border-primary shadow-sm"
                  : "bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
              )}
            >
              <Icon className={cn("h-4 w-4", isSelected ? "text-secondary" : "text-slate-500")} />
              <span>{role.label}</span>
            </button>
          );
        })}
      </div>

      {/* Role Content + Visual Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center bg-[#FAF9F5] border border-slate-200/90 rounded-2xl p-5 sm:p-8 lg:p-10">
        <div className="lg:col-span-5 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary">
            {activeRole.badge}
          </div>

          <h3 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight leading-snug">
            {activeRole.headline}
          </h3>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {activeRole.description}
          </p>

          <ul className="space-y-2.5 pt-1">
            {activeRole.highlights.map((point) => (
              <li key={point} className="flex items-start gap-2.5 text-sm text-slate-700 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2">
            {activeRole.external ? (
              <Button asChild className="h-10 px-5 rounded-xl bg-primary text-white hover:bg-primary/90 font-semibold text-sm">
                <a href={activeRole.ctaHref} target="_blank" rel="noopener noreferrer">
                  {activeRole.ctaLabel}
                  <ArrowRight className="h-4 w-4 ml-2" />
                </a>
              </Button>
            ) : (
              <Button asChild className="h-10 px-5 rounded-xl bg-primary text-white hover:bg-primary/90 font-semibold text-sm">
                <Link href={activeRole.ctaHref}>
                  {activeRole.ctaLabel}
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Link>
              </Button>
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
            <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/5 overflow-hidden">
              <div className="h-11 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between px-4">
                <span className="text-xs font-semibold text-slate-700">
                  Official Nigerian 3-Term Cumulative Report Card
                </span>
                <a
                  href="/report_sheetView/demo_reportSheet.pdf"
                  download
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  Sample PDF
                </a>
              </div>
              <div className="relative aspect-[16/10] bg-white overflow-hidden">
                <Image
                  src="/report_sheetView/demo_reportSheet.webp"
                  alt="SchMgtPortal 3-Term Student Report Sheet Preview"
                  fill
                  sizes="(max-width: 1024px) 100vw, 620px"
                  className="object-contain p-2"
                />
              </div>
            </div>
          )}

          {activeId === "student" && (
            <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/5 overflow-hidden">
              <div className="h-11 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between px-4">
                <span className="text-xs font-semibold text-slate-700">
                  CBT, CBP &amp; CBE Secure Assessment Room
                </span>
                <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md font-semibold">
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

