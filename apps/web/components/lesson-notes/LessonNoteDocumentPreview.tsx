"use client";

import React, { useMemo } from "react";
import DOMPurify from "dompurify";
import katex from "katex";
import "katex/dist/katex.min.css";
import { CheckCircle2, Clock, FileDown, FileText, History, Printer } from "lucide-react";

export interface LessonNoteSectionPreviewDef {
    key: string;
    label: string;
    kind: "text" | "presentation_table";
    enabled: boolean;
    required: boolean;
    order: number;
}

export interface PresentationRowItem {
    id: string;
    step: string;
    durationMinutes: number;
    teacherActivity: string;
    studentActivity: string;
    learningPoints: string;
}

export interface LessonNoteItemData {
    id: string;
    schoolId: string;
    teacherId: string;
    teacherName: string;
    sessionId: string;
    sessionName: string;
    termId: string;
    termName: string;
    classId: string;
    className: string;
    classArmId?: string | null;
    classArmName?: string | null;
    subjectId: string;
    subjectName: string;
    departmentId?: string | null;
    departmentName?: string | null;
    templateId?: string | null;
    weekNumber: number;
    lessonDate?: string | null;
    durationMinutes: number;
    periodLabel?: string | null;
    topic: string;
    subtopic?: string | null;
    status: string;
    currentVersion: number;
    submittedAt?: string | null;
    approvedAt?: string | null;
    content: {
        sections: Record<string, string>;
        presentationRows: PresentationRowItem[];
        diagrams?: Array<{ url: string; caption?: string; sectionKey?: string }>;
    };
    reviews?: Array<{
        id: string;
        reviewerName: string;
        reviewerRoleLabel: string;
        action: string;
        comment?: string | null;
        sectionKey?: string | null;
        versionNumber: number;
        createdAt: string;
    }>;
}

function renderSafeHtmlWithFormulas(rawHtml: string): string {
    if (!rawHtml) return "<p class='text-slate-400 italic'>No entry recorded.</p>";
    const hydrated = rawHtml.replace(
        /<span[^>]*data-(?:formula|value)="([^"]*)"[^>]*>[\s\S]*?<\/span>/gi,
        (_m, encodedLatex) => {
            try {
                const latex = encodedLatex
                    .replace(/&quot;/g, '"')
                    .replace(/&amp;/g, "&")
                    .replace(/&lt;/g, "<")
                    .replace(/&gt;/g, ">");
                return `<span class="inline-block px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 align-middle">${katex.renderToString(
                    latex,
                    { throwOnError: false, displayMode: false }
                )}</span>`;
            } catch {
                return `<code>${encodedLatex}</code>`;
            }
        }
    );
    return DOMPurify.sanitize(hydrated, {
        ADD_ATTR: ["target", "rel", "colspan", "rowspan"],
    });
}

export function LessonNoteDocumentPreview({
    note,
    sections,
    schoolName,
    campusId,
}: {
    note: LessonNoteItemData;
    sections: LessonNoteSectionPreviewDef[];
    schoolName?: string;
    campusId?: string;
}) {
    const enabledSections = useMemo(
        () => [...sections].filter((s) => s.enabled).sort((a, b) => a.order - b.order),
        [sections]
    );

    const campusQuery = campusId ? `&campusId=${encodeURIComponent(campusId)}` : "";

    return (
        <div className="space-y-5">
            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 print:hidden">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">
                        Week {note.weekNumber}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-bold">
                        v{note.currentVersion}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-bold">
                        {note.status.replace(/_/g, " ")}
                    </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <a
                        href={`/api/export/lesson-note-pdf?noteId=${encodeURIComponent(note.id)}${campusQuery}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
                    >
                        <FileDown className="h-3.5 w-3.5" />
                        Download A4 PDF
                    </a>
                    <a
                        href={`/api/export/lesson-note-docx?noteId=${encodeURIComponent(note.id)}${campusQuery}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                        <FileText className="h-3.5 w-3.5" />
                        Export Word (.docx)
                    </a>
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                        <Printer className="h-3.5 w-3.5" />
                        Print
                    </button>
                </div>
            </div>

            {/* A4 Document Sheet */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 md:p-8 shadow-xs space-y-5">
                <div className="text-center border-b-2 border-primary pb-4">
                    <h2 className="text-lg font-black uppercase tracking-wide text-primary">
                        {schoolName || "Lesson Note Document"}
                    </h2>
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-500 mt-1">
                        Weekly Lesson Plan • Week {note.weekNumber} • {note.termName} ({note.sessionName})
                    </p>
                </div>

                {/* Sections 1-6 Metadata Block */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs">
                    <div>
                        <span className="text-[10px] font-bold uppercase text-slate-500 block">
                            Subject &amp; Department
                        </span>
                        <span className="font-bold text-slate-900">
                            {note.subjectName}
                            {note.departmentName ? ` (${note.departmentName})` : ""}
                        </span>
                    </div>
                    <div>
                        <span className="text-[10px] font-bold uppercase text-slate-500 block">
                            Class / Arm
                        </span>
                        <span className="font-bold text-slate-900">
                            {note.className}
                            {note.classArmName ? ` — ${note.classArmName}` : ""}
                        </span>
                    </div>
                    <div>
                        <span className="text-[10px] font-bold uppercase text-slate-500 block">
                            Subject Teacher
                        </span>
                        <span className="font-bold text-slate-900">{note.teacherName}</span>
                    </div>
                    <div>
                        <span className="text-[10px] font-bold uppercase text-slate-500 block">
                            Duration &amp; Period
                        </span>
                        <span className="font-semibold text-slate-800 flex items-center gap-1">
                            <Clock className="h-3 w-3 text-slate-400" />
                            {note.durationMinutes} mins
                            {note.periodLabel ? ` • ${note.periodLabel}` : ""}
                        </span>
                    </div>
                    <div className="sm:col-span-2">
                        <span className="text-[10px] font-bold uppercase text-slate-500 block">
                            Topic &amp; Sub-Topic
                        </span>
                        <span className="font-bold text-slate-900">{note.topic}</span>
                        {note.subtopic && (
                            <span className="text-slate-600 ml-2">— {note.subtopic}</span>
                        )}
                    </div>
                </div>

                {/* Ordered Template Sections */}
                <div className="space-y-5">
                    {enabledSections.map((sec) => (
                        <div key={sec.key} className="space-y-2">
                            <h3 className="text-xs font-black uppercase tracking-wider text-primary border-b border-slate-200 pb-1">
                                {sec.label}
                            </h3>
                            {sec.kind === "presentation_table" ? (
                                <div className="overflow-x-auto rounded-lg border border-slate-300">
                                    <table className="w-full text-xs border-collapse">
                                        <thead>
                                            <tr className="bg-primary text-white text-left">
                                                <th className="p-2.5 font-bold w-[16%] border-r border-white/20">Step</th>
                                                <th className="p-2.5 font-bold w-[9%] border-r border-white/20">Time</th>
                                                <th className="p-2.5 font-bold w-[28%] border-r border-white/20">Teacher&apos;s Activity</th>
                                                <th className="p-2.5 font-bold w-[27%] border-r border-white/20">Students&apos; Activity</th>
                                                <th className="p-2.5 font-bold w-[20%]">Learning Points</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(note.content.presentationRows || []).map((row, idx) => (
                                                <tr key={row.id || idx} className="border-t border-slate-200 align-top">
                                                    <td className="p-2.5 font-bold text-slate-900 border-r border-slate-200">
                                                        {row.step}
                                                    </td>
                                                    <td className="p-2.5 text-slate-700 border-r border-slate-200 whitespace-nowrap">
                                                        {row.durationMinutes} min
                                                    </td>
                                                    <td
                                                        className="p-2.5 text-slate-800 border-r border-slate-200 prose prose-xs max-w-none"
                                                        dangerouslySetInnerHTML={{
                                                            __html: renderSafeHtmlWithFormulas(row.teacherActivity),
                                                        }}
                                                    />
                                                    <td
                                                        className="p-2.5 text-slate-800 border-r border-slate-200 prose prose-xs max-w-none"
                                                        dangerouslySetInnerHTML={{
                                                            __html: renderSafeHtmlWithFormulas(row.studentActivity),
                                                        }}
                                                    />
                                                    <td
                                                        className="p-2.5 text-slate-800 prose prose-xs max-w-none"
                                                        dangerouslySetInnerHTML={{
                                                            __html: renderSafeHtmlWithFormulas(row.learningPoints),
                                                        }}
                                                    />
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div
                                    className="prose prose-sm max-w-none text-slate-800 leading-relaxed"
                                    dangerouslySetInnerHTML={{
                                        __html: renderSafeHtmlWithFormulas(
                                            note.content.sections?.[sec.key] || ""
                                        ),
                                    }}
                                />
                            )}
                        </div>
                    ))}
                </div>

                {/* Approval Stamp */}
                {note.status === "APPROVED" && (
                    <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500">
                            Prepared by {note.teacherName}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-emerald-600 px-3 py-1 text-xs font-black uppercase tracking-wider text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" />
                            Approved{" "}
                            {note.approvedAt
                                ? `• ${new Date(note.approvedAt).toLocaleDateString("en-GB")}`
                                : ""}
                        </span>
                    </div>
                )}
            </div>

            {/* Review History Trail */}
            {note.reviews && note.reviews.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 print:hidden">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <History className="h-3.5 w-3.5 text-slate-500" />
                        Submission &amp; Review Audit Log
                    </h4>
                    <div className="space-y-2">
                        {note.reviews.map((rev) => (
                            <div
                                key={rev.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs"
                            >
                                <div>
                                    <span className="font-bold text-slate-900">{rev.reviewerName}</span>{" "}
                                    <span className="text-slate-500">({rev.reviewerRoleLabel})</span>{" "}
                                    <span className="font-bold text-indigo-700 ml-1">
                                        {rev.action.replace(/_/g, " ")}
                                    </span>
                                    {rev.comment && (
                                        <p className="text-slate-700 mt-1">{rev.comment}</p>
                                    )}
                                </div>
                                <span className="text-[11px] text-slate-400 shrink-0">
                                    v{rev.versionNumber} •{" "}
                                    {new Date(rev.createdAt).toLocaleString("en-GB", {
                                        day: "numeric",
                                        month: "short",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                    })}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
