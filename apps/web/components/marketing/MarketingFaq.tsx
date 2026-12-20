"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface FaqItem {
    question: string;
    answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
    {
        question: "What happens if school internet drops during a CBT exam or score upload?",
        answer:
            "Both SchMgt UniPort (Windows & Android) and the Web CBT Exam Room queue answers, score edits, attendance, lesson notes, and report remarks locally inside encrypted device storage. Once connectivity returns, queued submissions sync automatically without losing student or teacher work.",
    },
    {
        question: "Can we manage Primary and Secondary sections—or multiple branches—under one school?",
        answer:
            "Yes. Select Multi-Campus during registration and your institution receives unified School Director oversight across all branches. Each campus keeps its own classes, grading templates, administrators, and term billing while Directors compare performance globally.",
    },
    {
        question: "How does Lesson Note Studio work for teachers, HODs, and Principals?",
        answer:
            "Teachers prepare structured Nigerian 5-column Lesson Notes offline or online inside SchMgt UniPort using school-approved templates. HODs, Principals, and Directors review submissions, approve or return notes with feedback, track termly compliance reports, and export branded A4 PDFs, editable Word (.docx) documents, or Excel summaries across both Web Portal and UniPort.",
    },
    {
        question: "Do your report sheets support Nigerian 3-term cumulative computation and broadsheets?",
        answer:
            "Yes. First, Second, and Third Term report cards aggregate configured CA components and Exam totals automatically, compute Third Term First + Second + Current Term cumulative averages, track Days Present/Absent/School Opened, and export branded school broadsheets alongside digital report cards.",
    },
    {
        question: "How does parent multi-ward linking work if siblings attend different campuses?",
        answer:
            "Parents sign in from any campus where a child is enrolled and link siblings across Primary and Secondary campuses using admission numbers. They see every linked ward's attendance, term bills, e-notes, view-only published report sheets, and per-assessment CBT/CBP/CBE analytics from one hub.",
    },
    {
        question: "Which devices can run SchMgt UniPort and the CBT Exam Room?",
        answer:
            "SchMgt UniPort runs natively on Windows 64-bit, legacy Windows 32-bit (x86) lab PCs, and Android phones or tablets via APK. Students on Chromebooks, macOS, iPads, or browsers can also take CBT, CBP, and CBE assessments in the Web CBT PWA at /cbt-app without installing native software.",
    },
    {
        question: "How do the 1-month free trial, domain activation, and NDPA compliance work?",
        answer:
            "During onboarding, a 6-digit verification code (valid for 10 minutes) confirms your school email before provisioning your dedicated *.schmgtportal.com domain. New schools start a full-featured 1-month free trial (subject to platform onboarding review), while ongoing term billing scales by active students with zero extra charges per teacher. Multi-tenant database isolation, audit logs, parental consent toggles, and private storage signed URLs help schools meet NDPA obligations.",
    },
];

export function MarketingFaq() {
    const [openIndex, setOpenIndex] = useState<number | null>(0);

    return (
        <div className="divide-y divide-[#E2E8F0] bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-xs">
            {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openIndex === idx;
                return (
                    <div key={item.question} className="transition-colors">
                        <button
                            type="button"
                            onClick={() => setOpenIndex(isOpen ? null : idx)}
                            aria-expanded={isOpen}
                            className="w-full min-h-[56px] px-5 sm:px-7 py-4 sm:py-5 text-left flex items-center justify-between gap-4 hover:bg-[#F5F7FA] transition-colors cursor-pointer"
                        >
                            <span className="font-[family-name:var(--font-marketing-display)] text-sm sm:text-base font-bold text-[#092957] leading-snug">
                                {item.question}
                            </span>
                            <ChevronDown
                                className={cn(
                                    "h-4 w-4 text-[#607086] shrink-0 transition-transform duration-200",
                                    isOpen && "rotate-180 text-[#092957]"
                                )}
                            />
                        </button>
                        {isOpen && (
                            <div className="px-5 sm:px-7 pb-5 text-sm text-[#607086] leading-relaxed">
                                {item.answer}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
