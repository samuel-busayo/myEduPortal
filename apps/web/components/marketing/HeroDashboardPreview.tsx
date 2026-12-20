"use client";

import React, { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  LayoutDashboard,
  Lock,
  MonitorPlay,
  Play,
  Users,
  Wifi,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SAMPLE_ROWS = [
  {
    subject: "Mathematics · SS 2A",
    assessment: "CBT Objective + 1st Term CA",
    completion: "42 / 42",
    status: "APPROVED",
    tone: "bg-emerald-50 text-[#21865B] border-emerald-200",
  },
  {
    subject: "ICT Practical · JSS 3B",
    assessment: "CBP Spreadsheet Task",
    completion: "38 / 40",
    status: "CBP READY",
    tone: "bg-[#FFF4CC] text-[#092957] border-[#F8C21A]/50",
  },
  {
    subject: "Biology Lesson Note · SS 1",
    assessment: "Week 4 · 5-Col Presentation",
    completion: "HOD Verified",
    status: "6-STAGE PDF",
    tone: "bg-sky-50 text-[#16477F] border-sky-200",
  },
];

export function HeroDashboardPreview() {
  const [viewMode, setViewMode] = useState<"preview" | "video">("preview");

  return (
    <div className="space-y-3">
      {/* Control Switch Bar */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl shadow-[#092957]/10 overflow-hidden">
        <div className="px-4 py-2.5 bg-[#F5F7FA] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-2.5 w-2.5 rounded-full bg-[#21865B] shrink-0" />
            <span className="text-xs font-[family-name:var(--font-marketing-mono)] text-[#172B4D] truncate font-medium">
              demo.schmgtportal.com/admin
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Hero showcase view"
            className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "preview"}
              onClick={() => setViewMode("preview")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer",
                viewMode === "preview"
                  ? "bg-[#092957] text-white"
                  : "text-[#607086] hover:text-[#092957]"
              )}
            >
              <LayoutDashboard className="h-3 w-3" />
              Interactive UI
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "video"}
              onClick={() => setViewMode("video")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer",
                viewMode === "video"
                  ? "bg-[#092957] text-white"
                  : "text-[#607086] hover:text-[#092957]"
              )}
            >
              <MonitorPlay className="h-3 w-3" />
              Walkthrough Clip
            </button>
          </div>
        </div>

        {viewMode === "preview" ? (
          <div className="grid grid-cols-12 bg-white">
            {/* Compact Mockup Sidebar */}
            <aside className="hidden sm:flex sm:col-span-4 lg:col-span-3 flex-col justify-between bg-[#092957] text-white p-3.5 space-y-4">
              <div className="space-y-3">
                <div className="pb-2.5 border-b border-[#16477F]">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#F8C21A]">
                    Sample School View
                  </p>
                  <p className="text-xs font-extrabold truncate mt-0.5">
                    Demo Academy
                  </p>
                </div>
                <nav className="space-y-1 text-[11px]" aria-label="Mockup portal menu">
                  {[
                    { icon: LayoutDashboard, label: "Overview", active: true },
                    { icon: Users, label: "Students (1,428)", active: false },
                    { icon: BookOpen, label: "Lesson Notes", active: false },
                    { icon: ClipboardCheck, label: "CBT / CBP / CBE", active: false },
                    { icon: FileSpreadsheet, label: "6-Stage Reports", active: false },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className={cn(
                          "flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold",
                          item.active
                            ? "bg-[#F8C21A] text-[#092957]"
                            : "text-slate-200/85 bg-white/5"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </div>
                    );
                  })}
                </nav>
              </div>
              <div className="rounded-lg bg-[#16477F]/60 border border-[#16477F] p-2.5 text-[10px] space-y-1">
                <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                  <Wifi className="h-3 w-3" />
                  UniPort Vault Synced
                </span>
                <p className="text-slate-300 leading-snug">
                  Offline scores &amp; lesson notes auto-merged.
                </p>
              </div>
            </aside>

            {/* Main Executive UI Preview */}
            <div className="col-span-12 sm:col-span-8 lg:col-span-9 p-4 sm:p-5 space-y-4 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-[family-name:var(--font-marketing-display)] text-sm sm:text-base font-extrabold text-[#092957]">
                    Academic Term Command Center
                  </h2>
                  <p className="text-[11px] text-[#607086]">
                    Second Term · Multi-Campus Oversight Snapshot
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[10px] font-bold text-[#21865B]">
                  <Lock className="h-3 w-3" />
                  NDPA Tenant Isolated
                </span>
              </div>

              {/* 4 KPI Strip with tabular-nums */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: "Active Students", val: "1,428", hint: "2 Campuses" },
                  { label: "Score Readiness", val: "94.2%", hint: "Verified CA+Exam" },
                  { label: "CBT Scripts", val: "612", hint: "Auto-Graded" },
                  { label: "Reports Ready", val: "18 / 18", hint: "Batch PDF" },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] p-2.5 space-y-0.5"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#607086]">
                      {kpi.label}
                    </p>
                    <p className="text-base sm:text-lg font-extrabold text-[#092957] tabular-nums">
                      {kpi.val}
                    </p>
                    <p className="text-[10px] text-[#21865B] font-semibold">{kpi.hint}</p>
                  </div>
                ))}
              </div>

              {/* Academic & Assessment Queue Table */}
              <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
                <div className="px-3.5 py-2 bg-[#F5F7FA] border-b border-[#E2E8F0] flex items-center justify-between text-[11px] font-bold text-[#172B4D]">
                  <span>Results, Lesson Notes &amp; Assessment Queue</span>
                  <span className="font-[family-name:var(--font-marketing-mono)] text-[10px] text-[#607086]">
                    Live Sync
                  </span>
                </div>
                <div className="divide-y divide-[#E2E8F0] text-xs">
                  {SAMPLE_ROWS.map((row) => (
                    <div
                      key={row.subject}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#172B4D] truncate">{row.subject}</p>
                        <p className="text-[11px] text-[#607086] truncate">{row.assessment}</p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="hidden sm:inline font-[family-name:var(--font-marketing-mono)] text-[11px] font-semibold text-[#172B4D] tabular-nums">
                          {row.completion}
                        </span>
                        <span
                          className={cn(
                            "rounded-md border px-2 py-0.5 text-[10px] font-extrabold",
                            row.tone
                          )}
                        >
                          {row.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-slate-950 p-2 sm:p-3 space-y-2.5">
            <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-slate-900">
              <video
                src="/videos/heroSection_video.mp4"
                poster="/adminView_Images/adminView1.webp"
                aria-label="Interactive walkthrough showing SchMgtPortal administrator workflows"
                controls
                autoPlay
                muted
                playsInline
                preload="none"
                className="w-full h-full object-contain"
              />
            </div>
            <p className="text-[11px] text-slate-300 px-1 flex items-center gap-2">
              <Play className="h-3 w-3 text-[#F8C21A] shrink-0" />
              <span>
                Walkthrough caption: School Administrator onboarding classes, publishing CA/exam scores, and managing campus records inside SchMgtPortal.
              </span>
            </p>
          </div>
        )}
      </div>

      {/* Supporting Trust / Feature Callout Strip under Hero Preview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] px-4 py-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-bold text-[#092957]">
            <CheckCircle2 className="h-4 w-4 text-[#21865B] shrink-0" />
            Web + Offline Windows/Android
          </span>
          <span className="text-[11px] font-semibold text-[#607086]">Zero Lock-in</span>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] px-4 py-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-bold text-[#092957]">
            <CheckCircle2 className="h-4 w-4 text-[#21865B] shrink-0" />
            Pre-loaded Live Sandbox
          </span>
          <span className="text-[11px] font-semibold text-[#607086]">No Signup Needed</span>
        </div>
      </div>
    </div>
  );
}

