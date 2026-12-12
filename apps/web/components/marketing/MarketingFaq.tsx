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
    question: "What happens if school internet drops during a CBT or CA upload session?",
    answer:
      "Both SchMgt UniPort (Windows & Android) and the Web CBT Exam Room queue answers, score edits, attendance, and report remarks safely inside local encrypted/device storage. Once connectivity returns, queued submissions and gradebook changes sync automatically without losing student work.",
  },
  {
    question: "Can we manage Primary and Secondary sections—or multiple branches—under one institution?",
    answer:
      "Yes. Choose Multi-Campus during registration and your institution receives unified School Director oversight across all campuses. Each campus keeps its own classes, grading templates, schedules, administrators, and term billing, while Directors switch campuses or compare performance globally.",
  },
  {
    question: "Do your report sheets support Nigerian 3-term cumulative computation and broadsheets?",
    answer:
      "Yes. First, Second, and Third Term report cards natively aggregate configured CA components and Exam totals, support Third Term First + Second + Current Term cumulative averages, track Days Present/Absent/School Opened, and export branded batch PDFs alongside class broadsheets.",
  },
  {
    question: "How does parent multi-ward linking work if siblings attend different campuses?",
    answer:
      "Parents register or log in from any campus where they have an enrolled ward, then link siblings by admission number across other campuses of the same institution. They see every linked ward's attendance, term bills, e-notes, PDF reports, and per-assessment CBT/CBP/CBE analytics from one hub.",
  },
  {
    question: "Which devices can run SchMgt UniPort and the CBT Exam Room?",
    answer:
      "SchMgt UniPort runs natively on Windows 64-bit, legacy Windows 32-bit (x86) school computer labs, and Android phones or tablets via universal APK. Students can also take CBT, CBP, and CBE assessments directly inside any modern browser via the Web CBT PWA at /cbt-app.",
  },
  {
    question: "How do the 1-month free trial and ongoing institutional billing work?",
    answer:
      "Every registered school receives immediate subdomain provisioning and a full-featured 1-month free trial with zero setup fees. Afterward, institutional billing scales strictly per term based on active students rather than charging extra per teacher account or parent login.",
  },
];

export function MarketingFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-slate-200 border-y border-slate-200 bg-white rounded-2xl border overflow-hidden shadow-xs">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.question} className="transition-colors">
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="w-full px-5 sm:px-7 py-5 text-left flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors cursor-pointer"
            >
              <span className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                {item.question}
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 text-slate-500 shrink-0 transition-transform duration-200",
                  isOpen && "rotate-180 text-primary"
                )}
              />
            </button>
            {isOpen && (
              <div className="px-5 sm:px-7 pb-5 text-sm text-slate-600 leading-relaxed">
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

