"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, FileSpreadsheet, Plus, Sparkles, X } from "lucide-react";
import * as XLSX from "xlsx";
import {
    analyzeSchemeDiagnostics,
    parseSchemeExcelRows,
    type SchemeWeekSeed,
} from "@/lib/curriculum/diagnostics";
import type { ComputedTermSchedule } from "@/lib/curriculum/calendar";

interface SchemeBuilderModalProps {
    open: boolean;
    initialScheme: any | null;
    sessions: any[];
    activeSessionId: string | null;
    activeTermId: string | null;
    classes: any[];
    subjects: any[];
    frameworks: any[];
    existingSchemes: any[];
    schedule: ComputedTermSchedule | null;
    campusId?: string;
    onClose: () => void;
    onSaved: () => void;
    onToast: (msg: string) => void;
}

export function SchemeBuilderModal({
    open,
    initialScheme,
    sessions,
    activeSessionId,
    activeTermId,
    classes,
    subjects,
    frameworks,
    existingSchemes,
    schedule,
    campusId,
    onClose,
    onSaved,
    onToast,
}: SchemeBuilderModalProps) {
    const isRevisionMode = Boolean(initialScheme && initialScheme.status === "APPROVED");

    const [sessionId, setSessionId] = useState(initialScheme?.sessionId || activeSessionId || "");
    const [termId, setTermId] = useState(initialScheme?.termId || activeTermId || "");
    const [classId, setClassId] = useState(initialScheme?.classId || classes[0]?.id || "");
    const [subjectId, setSubjectId] = useState(initialScheme?.subjectId || "");
    const [appliesToAllArms, setAppliesToAllArms] = useState<boolean>(
        initialScheme ? initialScheme.appliesToAllClassArms !== false : true
    );
    const [classArmId, setClassArmId] = useState<string>(initialScheme?.classArmId || "");
    const [frameworkId, setFrameworkId] = useState<string>(
        initialScheme?.curriculumFrameworkId || ""
    );
    const [totalWeeks, setTotalWeeks] = useState<number>(
        Number(initialScheme?.totalWeeks || schedule?.plannedTeachingWeeks || 12)
    );
    const [revisionSummary, setRevisionSummary] = useState("");
    const [saving, setSaving] = useState(false);

    const buildDefaultWeeks = (count: number, seed?: any[]): SchemeWeekSeed[] =>
        Array.from({ length: count }, (_, idx) => {
            const wkNum = idx + 1;
            const match = seed?.find((s) => s.weekNumber === wkNum);
            return {
                id: match?.id,
                weekNumber: wkNum,
                topic: match?.topic || "",
                subtopic: match?.subtopic || "",
                learningObjectives: Array.isArray(match?.learningObjectives)
                    ? match.learningObjectives
                    : [],
                contentOutline: match?.contentOutline || "",
                suggestedActivities: match?.suggestedActivities || "",
                teachingResources: match?.teachingResources || "",
                evaluationPrompt: match?.evaluationPrompt || "",
                curriculumTopicItemId: match?.curriculumTopicItemId || null,
                isMilestoneWeek: Boolean(match?.isMilestoneWeek),
            };
        });

    const [weeks, setWeeks] = useState<SchemeWeekSeed[]>(() =>
        buildDefaultWeeks(
            Number(initialScheme?.totalWeeks || schedule?.plannedTeachingWeeks || 12),
            initialScheme?.weeks
        )
    );

    const selectedClass = classes.find((c) => c.id === classId);
    const arms: any[] = selectedClass?.arms || [];
    const filteredSubjects = subjects.filter((s) => !classId || s.classId === classId);
    const selectedFramework = frameworks.find((f) => f.id === frameworkId) || null;

    const diagnostics = useMemo(
        () =>
            analyzeSchemeDiagnostics({
                weeks,
                plannedTeachingWeeks: totalWeeks,
                curriculumTopics: selectedFramework?.topics || null,
            }),
        [weeks, totalWeeks, selectedFramework]
    );

    if (!open) return null;

    const handleWeekCountChange = (nextCount: number) => {
        const clamped = Math.max(1, Math.min(20, nextCount || 12));
        setTotalWeeks(clamped);
        setWeeks((prev) => buildDefaultWeeks(clamped, prev));
    };

    const handleDistribute = async () => {
        if (!frameworkId) {
            onToast("Select a Curriculum Framework first to distribute topics.");
            return;
        }
        try {
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "DISTRIBUTE_TOPICS",
                    campusId,
                    curriculumFrameworkId: frameworkId,
                    totalWeeks,
                    existingWeeks: weeks,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error || "Distribution failed.");
            setWeeks(data.weeks);
            onToast("Curriculum topics distributed into open teaching weeks.");
        } catch (err: any) {
            onToast(err?.message || "Failed to distribute curriculum topics.");
        }
    };

    const handleExcelImport = async (file: File) => {
        try {
            const buf = await file.arrayBuffer();
            const wb = XLSX.read(buf, { type: "array" });
            const sheet = wb.Sheets[wb.SheetNames[0]!];
            const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet!);
            const parsed = parseSchemeExcelRows(rows, totalWeeks);
            if (parsed.length === 0) {
                onToast("No valid rows found. Ensure columns like Week and Topic exist.");
                return;
            }
            const nextCount = Math.max(
                totalWeeks,
                ...parsed.map((p) => p.weekNumber)
            );
            setTotalWeeks(nextCount);
            setWeeks(buildDefaultWeeks(nextCount, parsed));
            onToast(`Loaded ${parsed.length} weekly entries from ${file.name}.`);
        } catch (err: any) {
            onToast(err?.message || "Could not parse Excel/CSV file.");
        }
    };

    const handleCopyFromScheme = (sourceId: string) => {
        const src = existingSchemes.find((s) => s.id === sourceId);
        if (!src) return;
        setWeeks(buildDefaultWeeks(totalWeeks, src.weeks));
        onToast(`Copied weekly syllabus from "${src.title}".`);
    };

    const handleSave = async (submitForReview: boolean) => {
        if (!sessionId || !termId || !classId || !subjectId) {
            onToast("Select Session, Term, Class, and Subject.");
            return;
        }
        setSaving(true);
        try {
            const action = isRevisionMode
                ? "INITIATE_SCHEME_REVISION"
                : submitForReview
                  ? "SUBMIT_SCHEME"
                  : "SAVE_SCHEME";
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action,
                    campusId,
                    id: initialScheme?.id,
                    sessionId,
                    termId,
                    classId,
                    subjectId,
                    appliesToAllClassArms: appliesToAllArms,
                    classArmId: appliesToAllArms ? null : classArmId || null,
                    curriculumFrameworkId: frameworkId || null,
                    totalWeeks,
                    weeks,
                    submitForReview,
                    initiateRevision: isRevisionMode,
                    revisionSummary,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error || "Failed to save scheme.");
            onToast(
                isRevisionMode
                    ? "Controlled Amendment created cleanly (prior version archived in history)."
                    : submitForReview
                      ? "Scheme submitted for academic review."
                      : "Scheme draft saved."
            );
            onSaved();
            onClose();
        } catch (err: any) {
            onToast(err?.message || "Failed to save scheme.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h3 className="text-base font-black text-slate-900">
                            {isRevisionMode
                                ? `Amend Approved Scheme (${initialScheme.title} · v${initialScheme.currentVersion} → v${initialScheme.currentVersion + 1})`
                                : initialScheme
                                  ? `Edit Scheme of Work (${initialScheme.title})`
                                  : "Create Termly Scheme of Work"}
                        </h3>
                        <p className="text-xs text-slate-500">
                            Author once per class/subject across all arms cleanly; teachers track delivery individually per arm.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-5 overflow-y-auto space-y-4 text-xs">
                    {/* Metadata & Tools */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <label className="space-y-1">
                            <span className="font-bold text-slate-600 block">Session</span>
                            <select
                                value={sessionId}
                                disabled={Boolean(initialScheme)}
                                onChange={(e) => setSessionId(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white disabled:bg-slate-50"
                            >
                                {sessions.map((s) => (
                                    <option key={s.id} value={s.id}>{s.name}</option>
                                ))}
                            </select>
                        </label>
                        <label className="space-y-1">
                            <span className="font-bold text-slate-600 block">Class</span>
                            <select
                                value={classId}
                                disabled={Boolean(initialScheme)}
                                onChange={(e) => {
                                    setClassId(e.target.value);
                                    setSubjectId("");
                                }}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white disabled:bg-slate-50"
                            >
                                {classes.map((c) => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                        </label>
                        <label className="space-y-1">
                            <span className="font-bold text-slate-600 block">Subject</span>
                            <select
                                value={subjectId}
                                disabled={Boolean(initialScheme)}
                                onChange={(e) => setSubjectId(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white disabled:bg-slate-50"
                            >
                                <option value="">Select Subject</option>
                                {filteredSubjects.map((s) => (
                                    <option key={s.id} value={s.id}>{s.name}</option>
                                ))}
                            </select>
                        </label>
                        <label className="space-y-1">
                            <span className="font-bold text-slate-600 block">Teaching Weeks</span>
                            <input
                                type="number"
                                min={1}
                                max={20}
                                value={totalWeeks}
                                onChange={(e) => handleWeekCountChange(Number(e.target.value))}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200"
                            />
                        </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end bg-slate-50 border border-slate-200 rounded-xl p-3">
                        <label className="space-y-1">
                            <span className="font-bold text-slate-600 block">Link Source Curriculum</span>
                            <select
                                value={frameworkId}
                                onChange={(e) => setFrameworkId(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                            >
                                <option value="">Optional — Standalone Scheme</option>
                                {frameworks.map((f) => (
                                    <option key={f.id} value={f.id}>{f.title}</option>
                                ))}
                            </select>
                        </label>

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => void handleDistribute()}
                                className="px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold inline-flex items-center gap-1.5 hover:bg-indigo-100"
                            >
                                <Sparkles className="w-3.5 h-3.5" /> Auto-Distribute Topics
                            </button>
                            <label className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold text-slate-700 cursor-pointer inline-flex items-center gap-1.5 hover:bg-slate-100">
                                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                                Import Excel
                                <input
                                    type="file"
                                    accept=".xlsx,.xls,.csv"
                                    className="hidden"
                                    onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (f) void handleExcelImport(f);
                                    }}
                                />
                            </label>
                        </div>

                        <div className="space-y-1">
                            <span className="font-bold text-slate-600 block">Class Arm Scope / Copy</span>
                            <div className="flex items-center gap-2">
                                <select
                                    value={appliesToAllArms ? "ALL" : classArmId}
                                    onChange={(e) => {
                                        if (e.target.value === "ALL") {
                                            setAppliesToAllArms(true);
                                            setClassArmId("");
                                        } else {
                                            setAppliesToAllArms(false);
                                            setClassArmId(e.target.value);
                                        }
                                    }}
                                    className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white flex-1"
                                >
                                    <option value="ALL">All Arms Shared Scope</option>
                                    {arms.map((a) => (
                                        <option key={a.id} value={a.id}>{a.name} Only</option>
                                    ))}
                                </select>
                                {existingSchemes.length > 0 && (
                                    <select
                                        defaultValue=""
                                        onChange={(e) => {
                                            if (e.target.value) handleCopyFromScheme(e.target.value);
                                            e.target.value = "";
                                        }}
                                        className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white max-w-[140px]"
                                    >
                                        <option value="">Copy From...</option>
                                        {existingSchemes.map((es) => (
                                            <option key={es.id} value={es.id}>{es.title}</option>
                                        ))}
                                    </select>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Non-blocking Planning Diagnostics */}
                    {diagnostics.hasWarnings && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-1.5 text-amber-900">
                            <div className="font-bold flex items-center gap-1.5">
                                <AlertTriangle className="w-4 h-4 text-amber-600" /> Smart Scheme Planning Insights
                            </div>
                            {diagnostics.emptyTeachingWeeks.length > 0 && (
                                <p className="text-[11px]">
                                    • Weeks with no planned topic yet:{" "}
                                    <span className="font-bold">
                                        {diagnostics.emptyTeachingWeeks.map((w) => `Wk ${w}`).join(", ")}
                                    </span>
                                </p>
                            )}
                            {diagnostics.unallocatedCurriculumTopics.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span>• Unallocated source topics ({diagnostics.unallocatedCurriculumTopics.length}):</span>
                                    {diagnostics.unallocatedCurriculumTopics.slice(0, 4).map((ut, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            onClick={() => {
                                                const emptyIdx = weeks.findIndex((w) => !w.topic.trim());
                                                if (emptyIdx === -1) return;
                                                setWeeks((prev) =>
                                                    prev.map((w, idx) =>
                                                        idx === emptyIdx
                                                            ? { ...w, topic: ut.topic, curriculumTopicItemId: ut.id || null }
                                                            : w
                                                    )
                                                );
                                            }}
                                            className="px-2 py-0.5 rounded-full bg-white border border-amber-300 font-bold hover:bg-amber-100 inline-flex items-center gap-1"
                                        >
                                            <Plus className="w-2.5 h-2.5" /> {ut.topic}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {diagnostics.overloadedWeeks.map((ow) => (
                                <p key={ow.weekNumber} className="text-[11px]">
                                    • Week {ow.weekNumber} ({ow.topic}): {ow.reason}
                                </p>
                            ))}
                        </div>
                    )}

                    {/* Weekly Grid */}
                    <div className="space-y-2.5">
                        {weeks.map((wk, idx) => {
                            const eff = schedule?.weeks.find((sw) => sw.weekNumber === wk.weekNumber);
                            return (
                                <div key={wk.weekNumber} className="rounded-xl border border-slate-200 p-3 space-y-2 bg-white">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white font-black text-[11px]">
                                                Week {wk.weekNumber}
                                            </span>
                                            {eff && (
                                                <span className="text-[11px] font-semibold text-slate-500">
                                                    {eff.effectiveStartDate} to {eff.effectiveEndDate}
                                                </span>
                                            )}
                                        </div>
                                        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={Boolean(wk.isMilestoneWeek)}
                                                onChange={(e) =>
                                                    setWeeks((prev) =>
                                                        prev.map((row, rIdx) =>
                                                            rIdx === idx ? { ...row, isMilestoneWeek: e.target.checked } : row
                                                        )
                                                    )
                                                }
                                            />
                                            Milestone / CA Assessment Week
                                        </label>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                        <input
                                            type="text"
                                            value={wk.topic}
                                            placeholder={`Week ${wk.weekNumber} Topic`}
                                            onChange={(e) =>
                                                setWeeks((prev) =>
                                                    prev.map((row, rIdx) =>
                                                        rIdx === idx ? { ...row, topic: e.target.value } : row
                                                    )
                                                )
                                            }
                                            className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold"
                                        />
                                        <input
                                            type="text"
                                            value={wk.subtopic || ""}
                                            placeholder="Subtopic / Lesson Focus"
                                            onChange={(e) =>
                                                setWeeks((prev) =>
                                                    prev.map((row, rIdx) =>
                                                        rIdx === idx ? { ...row, subtopic: e.target.value } : row
                                                    )
                                                )
                                            }
                                            className="px-3 py-1.5 rounded-lg border border-slate-200"
                                        />
                                        <input
                                            type="text"
                                            value={wk.learningObjectives.join("; ")}
                                            placeholder="Learning Objectives (; separated)"
                                            onChange={(e) =>
                                                setWeeks((prev) =>
                                                    prev.map((row, rIdx) =>
                                                        rIdx === idx
                                                            ? {
                                                                  ...row,
                                                                  learningObjectives: e.target.value
                                                                      .split(";")
                                                                      .map((s) => s.trim())
                                                                      .filter(Boolean),
                                                              }
                                                            : row
                                                    )
                                                )
                                            }
                                            className="px-3 py-1.5 rounded-lg border border-slate-200"
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                        <input
                                            type="text"
                                            value={wk.contentOutline || ""}
                                            placeholder="Content Outline"
                                            onChange={(e) =>
                                                setWeeks((prev) =>
                                                    prev.map((row, rIdx) =>
                                                        rIdx === idx ? { ...row, contentOutline: e.target.value } : row
                                                    )
                                                )
                                            }
                                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px]"
                                        />
                                        <input
                                            type="text"
                                            value={wk.suggestedActivities || ""}
                                            placeholder="Suggested Activities"
                                            onChange={(e) =>
                                                setWeeks((prev) =>
                                                    prev.map((row, rIdx) =>
                                                        rIdx === idx ? { ...row, suggestedActivities: e.target.value } : row
                                                    )
                                                )
                                            }
                                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px]"
                                        />
                                        <input
                                            type="text"
                                            value={wk.teachingResources || ""}
                                            placeholder="Teaching Resources"
                                            onChange={(e) =>
                                                setWeeks((prev) =>
                                                    prev.map((row, rIdx) =>
                                                        rIdx === idx ? { ...row, teachingResources: e.target.value } : row
                                                    )
                                                )
                                            }
                                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px]"
                                        />
                                        <input
                                            type="text"
                                            value={wk.evaluationPrompt || ""}
                                            placeholder="Evaluation / Assignment"
                                            onChange={(e) =>
                                                setWeeks((prev) =>
                                                    prev.map((row, rIdx) =>
                                                        rIdx === idx ? { ...row, evaluationPrompt: e.target.value } : row
                                                    )
                                                )
                                            }
                                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px]"
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {isRevisionMode && (
                        <input
                            type="text"
                            value={revisionSummary}
                            onChange={(e) => setRevisionSummary(e.target.value)}
                            placeholder="Summarize reason for amending this approved Scheme (logged in version history)..."
                            className="w-full px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50/40 font-semibold"
                        />
                    )}
                </div>

                <div className="px-5 py-3.5 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2 bg-slate-50">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSave(false)}
                        className="px-4 py-2 rounded-xl border border-primary/30 bg-primary/10 text-primary text-xs font-bold disabled:opacity-50"
                    >
                        Save Draft
                    </button>
                    <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSave(true)}
                        className="px-5 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:opacity-95 disabled:opacity-50"
                    >
                        {saving
                            ? "Submitting..."
                            : isRevisionMode
                              ? "Submit Amendment for Re-Approval"
                              : "Submit for Review"}
                    </button>
                </div>
            </div>
        </div>
    );
}

