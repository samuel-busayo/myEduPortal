"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
    CheckCircle2,
    Download,
    Eye,
    Laptop,
    RotateCcw,
    ShieldCheck,
    Smartphone,
    Sparkles,
    X,
} from "lucide-react";
import { PortalHeroHeader } from "@/components/portal-hero-header";
import {
    LessonNoteDocumentPreview,
    LessonNoteItemData,
    LessonNoteSectionPreviewDef,
} from "./LessonNoteDocumentPreview";

export function WebTeacherLessonNoteNotice({
    schoolName,
    teacherName,
}: {
    schoolName: string;
    teacherName: string;
}) {
    const [loading, setLoading] = useState(true);
    const [isHod, setIsHod] = useState(false);
    const [hodDepartments, setHodDepartments] = useState<Array<{ id: string; name: string }>>([]);
    const [hodQueue, setHodQueue] = useState<LessonNoteItemData[]>([]);
    const [defaultSections, setDefaultSections] = useState<LessonNoteSectionPreviewDef[]>([]);
    const [activeNote, setActiveNote] = useState<LessonNoteItemData | null>(null);
    const [comment, setComment] = useState("");
    const [submittingDecision, setSubmittingDecision] = useState(false);

    const loadHodState = useCallback(async () => {
        try {
            setLoading(true);
            const res = await fetch("/api/portal/lesson-notes?scope=hod_queue", {
                cache: "no-store",
            });
            if (!res.ok) return;
            const data = await res.json();
            if (data?.teacherProfile?.isHod) {
                setIsHod(true);
                setHodDepartments(data.teacherProfile.hodDepartments || []);
                setHodQueue(Array.isArray(data.notes) ? data.notes : []);
                const tpl = (data.templates || []).find((t: any) => t.isDefault) || data.templates?.[0];
                setDefaultSections(tpl?.sections || []);
            }
        } catch {
            // Non-blocking check for optional HOD review tab
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadHodState();
    }, [loadHodState]);

    async function handleHodDecision(noteId: string, decision: "APPROVE" | "RETURN") {
        if (decision === "RETURN" && !comment.trim()) {
            toast.error("Please enter clear correction feedback before returning a lesson note.");
            return;
        }
        try {
            setSubmittingDecision(true);
            const res = await fetch("/api/portal/lesson-notes", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "REVIEW_NOTE",
                    noteId,
                    decision,
                    comment: comment.trim() || undefined,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data?.error || "Review action failed");
            }
            toast.success(
                decision === "APPROVE"
                    ? "Lesson note approved and forwarded cleanly."
                    : "Lesson note returned to teacher with review comments."
            );
            setActiveNote(null);
            setComment("");
            await loadHodState();
        } catch (err: any) {
            toast.error(err?.message || "Unable to submit review decision");
        } finally {
            setSubmittingDecision(false);
        }
    }

    return (
        <div className="space-y-6 pb-12">
            <PortalHeroHeader
                badge="Academic Productivity"
                badgeIcon={<Sparkles className="h-3.5 w-3.5" />}
                title="Lesson Note Studio"
                subtitle={
                    <>
                        Prepared lesson workspace for <span className="font-bold text-primary">{teacherName}</span> at{" "}
                        <span className="font-semibold text-slate-800">{schoolName}</span>
                    </>
                }
            />

            {/* Mandatory UniPort-Only Teacher Notice Card */}
            <div className="rounded-2xl border-2 border-primary/20 bg-linear-to-br from-white via-slate-50 to-indigo-50/40 p-6 sm:p-8 shadow-sm">
                <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                    <div className="space-y-3 max-w-2xl">
                        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-primary">
                            <Laptop className="h-3.5 w-3.5" />
                            SchMgt UniPort App Required
                        </div>
                        <h2 className="text-2xl font-black tracking-tight text-slate-900">
                            Lesson Note Studio Only Supported in UniPort
                        </h2>
                        <p className="text-sm text-slate-600 leading-relaxed">
                            To guarantee uninterrupted Nigerian 5-column lesson note authoring, local draft
                            recovery, diagram compression, offline sync queues, and zero mobile-data loss
                            when school internet fluctuates, teachers create, edit, and submit lesson notes
                            directly inside the <strong>SchMgt UniPort</strong> app on Windows or Android.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                                <p className="font-bold text-slate-900">Offline Drafting &amp; Sync</p>
                                <p className="text-slate-500 mt-0.5">Prepare and save anytime; auto-syncs online.</p>
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                                <p className="font-bold text-slate-900">Nigerian Presentation Table</p>
                                <p className="text-slate-500 mt-0.5">Built-in 5-column layout, math &amp; diagrams.</p>
                            </div>
                            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
                                <p className="font-bold text-slate-900">HOD &amp; Principal Tracking</p>
                                <p className="text-slate-500 mt-0.5">Instant review comments &amp; Word/PDF export.</p>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 w-full lg:w-64">
                        <Link
                            href="/uniport"
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white shadow-md hover:opacity-95 transition-opacity"
                        >
                            <Download className="h-4 w-4" />
                            Get SchMgt UniPort
                        </Link>
                        <Link
                            href="/uniport"
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            <Smartphone className="h-4 w-4 text-primary" />
                            Windows (x64/x86) &amp; Android APK
                        </Link>
                    </div>
                </div>
            </div>

            {/* Optional Departmental HOD Supervision Queue (Read & Review Only) */}
            {!loading && isHod && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                                <ShieldCheck className="h-4 w-4" />
                                Departmental HOD Supervision ({hodDepartments.map((d) => d.name).join(", ")})
                            </div>
                            <h3 className="text-lg font-black text-slate-900 mt-0.5">
                                Submitted Departmental Lesson Notes ({hodQueue.filter((n) => n.status === "SUBMITTED_HOD").length} Pending)
                            </h3>
                        </div>
                    </div>

                    {hodQueue.length === 0 ? (
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-center text-sm text-slate-500">
                            No departmental lesson notes have been submitted for review yet.
                        </div>
                    ) : (
                        <div className="overflow-x-auto border border-slate-200 rounded-xl">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-bold uppercase text-slate-500">
                                    <tr>
                                        <th className="p-3">Week</th>
                                        <th className="p-3">Teacher</th>
                                        <th className="p-3">Subject &amp; Class</th>
                                        <th className="p-3">Topic</th>
                                        <th className="p-3">Status</th>
                                        <th className="p-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {hodQueue.map((note) => (
                                        <tr key={note.id} className="hover:bg-slate-50/70">
                                            <td className="p-3 font-bold text-slate-800">Wk {note.weekNumber}</td>
                                            <td className="p-3 font-medium text-slate-800">{note.teacherName}</td>
                                            <td className="p-3 text-slate-700">
                                                {note.subjectName} • {note.className}
                                            </td>
                                            <td className="p-3 font-semibold text-slate-900 max-w-xs truncate">
                                                {note.topic}
                                            </td>
                                            <td className="p-3">
                                                <span className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold bg-slate-100 text-slate-700">
                                                    {note.status.replace(/_/g, " ")}
                                                </span>
                                            </td>
                                            <td className="p-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setActiveNote(note);
                                                        setComment("");
                                                    }}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                                                >
                                                    <Eye className="h-3.5 w-3.5" />
                                                    Inspect &amp; Review
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* Inspect & HOD Review Drawer / Modal */}
            {activeNote && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
                    <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-100 p-5 sm:p-6 shadow-2xl space-y-5">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <h3 className="text-base font-black text-slate-900">
                                    HOD Lesson Note Review — {activeNote.subjectName} ({activeNote.className})
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Prepared by {activeNote.teacherName} • Week {activeNote.weekNumber}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setActiveNote(null)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <LessonNoteDocumentPreview
                            note={activeNote}
                            sections={defaultSections}
                            schoolName={schoolName}
                        />

                        {activeNote.status === "SUBMITTED_HOD" && (
                            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                                <label className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                                    HOD Review Comment (Required when returning)
                                </label>
                                <textarea
                                    rows={3}
                                    value={comment}
                                    onChange={(e) => setComment(e.target.value)}
                                    placeholder="Provide constructive notes on objectives, lesson flow, or evaluation questions..."
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-primary focus:outline-none"
                                />
                                <div className="flex flex-wrap items-center justify-end gap-2">
                                    <button
                                        type="button"
                                        disabled={submittingDecision}
                                        onClick={() => handleHodDecision(activeNote.id, "RETURN")}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                                    >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        Return for Correction
                                    </button>
                                    <button
                                        type="button"
                                        disabled={submittingDecision}
                                        onClick={() => handleHodDecision(activeNote.id, "APPROVE")}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                    >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        Approve Note
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

