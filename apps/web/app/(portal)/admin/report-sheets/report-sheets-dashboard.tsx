"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { cn, formatStudentListName, formatStudentFullName } from "@/lib/utils";
import { ReportSheetTemplate } from "./report-sheet-template";

interface Props {
    classes: any[];
    sessions: any[];
    activeSessionId: string | null;
    activeTermId: string | null;
    promotionThreshold: number;
}

function formatOrdinal(pos: number | null | undefined): string {
    if (!pos) return "—";
    const s = ["th", "st", "nd", "rd"];
    const v = pos % 100;
    return `${pos}${s[(v - 20) % 10] || s[v] || s[0]!}`;
}

export function ReportSheetsDashboard({
    classes,
    sessions,
    activeSessionId,
    activeTermId,
    promotionThreshold,
}: Props) {
    const [selectedClassId, setSelectedClassId] = useState("");
    const [selectedArmId, setSelectedArmId] = useState("");
    const [selectedSessionId, setSelectedSessionId] = useState(
        activeSessionId ?? ""
    );
    const [selectedTermId, setSelectedTermId] = useState(activeTermId ?? "");

    const [search, setSearch] = useState("");
    const [publishFilter, setPublishFilter] = useState<
        "ALL" | "PUBLISHED" | "UNPUBLISHED"
    >("ALL");
    const [sortMode, setSortMode] = useState<"ALPHA" | "RANK">("ALPHA");

    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState<any>(null);
    const [previewStudent, setPreviewStudent] = useState<any>(null);
    const [previewScale, setPreviewScale] = useState<number>(0.75);
    const [exportingId, setExportingId] = useState<string | null>(null);
    const [publishMap, setPublishMap] = useState<Record<string, boolean>>({});
    const [togglingId, setTogglingId] = useState<string | null>(null);

    const selectedClass = classes.find((c) => c.id === selectedClassId);
    const selectedSession = sessions.find((s) => s.id === selectedSessionId);
    const terms = selectedSession?.terms ?? [];

    const loadReportData = useCallback(
        async (overrideClassId?: string, overrideArmId?: string) => {
            const targetClass = overrideClassId ?? selectedClassId;
            const targetArm = overrideArmId ?? selectedArmId;

            if (!targetClass || !selectedTermId || !selectedSessionId) {
                toast.error("Please select session, term, and target class.");
                return;
            }

            setLoading(true);
            setReportData(null);
            try {
                const params = new URLSearchParams({
                    classId: targetClass,
                    classArmId: targetArm,
                    termId: selectedTermId,
                    sessionId: selectedSessionId,
                });
                const res = await fetch(
                    `/api/admin/report-sheets/students?${params}`
                );
                if (!res.ok) throw new Error("Failed to load student report sheets.");
                const data = await res.json();
                setReportData(data);
            } catch (e: any) {
                toast.error(e.message || "Error loading report cards.");
            } finally {
                setLoading(false);
            }
        },
        [selectedClassId, selectedArmId, selectedTermId, selectedSessionId]
    );

    // Sync publishMap whenever reportData changes
    useEffect(() => {
        if (reportData?.students) {
            const map: Record<string, boolean> = {};
            reportData.students.forEach((sr: any) => {
                map[sr.student.id] = sr.isPublished ?? false;
            });
            setPublishMap(map);
        }
    }, [reportData]);

    const filteredStudents = useMemo(() => {
        const list: any[] = reportData?.students ?? [];
        const q = search.trim().toLowerCase();

        const filtered = list.filter((sr: any) => {
            const isPub = Boolean(publishMap[sr.student.id]);
            if (publishFilter === "PUBLISHED" && !isPub) return false;
            if (publishFilter === "UNPUBLISHED" && isPub) return false;

            if (q) {
                const fullName = `${sr.student.lastName} ${sr.student.firstName} ${
                    sr.student.middleName || ""
                }`.toLowerCase();
                const adm = (sr.student.admissionNumber || "").toLowerCase();
                if (!fullName.includes(q) && !adm.includes(q)) return false;
            }
            return true;
        });

        if (sortMode === "RANK") {
            return [...filtered].sort((a, b) => {
                const posA = a.summary?.classPosition ?? 9999;
                const posB = b.summary?.classPosition ?? 9999;
                if (posA !== posB) return posA - posB;
                return (b.summary?.percentage ?? 0) - (a.summary?.percentage ?? 0);
            });
        }

        return filtered;
    }, [reportData, search, publishFilter, sortMode, publishMap]);

    // Keyboard navigation inside A4 Preview Modal
    useEffect(() => {
        if (!previewStudent) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setPreviewStudent(null);
                return;
            }
            const idx = filteredStudents.findIndex(
                (s: any) => s.student.id === previewStudent.student.id
            );
            if (e.key === "ArrowLeft" && idx > 0) {
                setPreviewStudent(filteredStudents[idx - 1]);
            } else if (
                e.key === "ArrowRight" &&
                idx >= 0 &&
                idx < filteredStudents.length - 1
            ) {
                setPreviewStudent(filteredStudents[idx + 1]);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [previewStudent, filteredStudents]);

    // Analytical KPIs for loaded cohort
    const cohortStats = useMemo(() => {
        if (!reportData?.students) return null;
        const students: any[] = reportData.students;
        const total = students.length;
        const publishedCount = students.filter(
            (sr) => publishMap[sr.student.id]
        ).length;
        const percentages = students.map((sr) =>
            Number(sr.summary?.percentage ?? 0)
        );
        const mean =
            total > 0
                ? percentages.reduce((a, b) => a + b, 0) / total
                : 0;
        const maxPct = total > 0 ? Math.max(...percentages) : 0;
        const minPct = total > 0 ? Math.min(...percentages) : 0;
        const passCount = percentages.filter((p) => p >= 50).length;
        const promotedCount = students.filter(
            (sr) => sr.summary?.isPromoted
        ).length;

        return {
            total,
            publishedCount,
            unpublishedCount: total - publishedCount,
            mean,
            maxPct,
            minPct,
            passCount,
            passRate: total > 0 ? Math.round((passCount / total) * 100) : 0,
            promotedCount,
            allPublished: total > 0 && publishedCount === total,
        };
    }, [reportData, publishMap]);

    const handleTogglePublish = async (sr: any) => {
        const studentId = sr.student.id;
        const newVal = !publishMap[studentId];
        setTogglingId(studentId);
        setPublishMap((prev) => ({ ...prev, [studentId]: newVal }));
        try {
            const res = await fetch("/api/admin/reports/publishing/student-toggle", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    studentId,
                    termId: selectedTermId,
                    sessionId: selectedSessionId,
                    isPublished: newVal,
                }),
            });
            if (!res.ok) throw new Error("Toggle failed");
            toast.success(
                newVal
                    ? `Published report sheet for ${sr.student.firstName} ${sr.student.lastName}.`
                    : `Unpublished report sheet for ${sr.student.firstName} ${sr.student.lastName}.`
            );
        } catch {
            setPublishMap((prev) => ({ ...prev, [studentId]: !newVal }));
            toast.error("Failed to update publish status.");
        } finally {
            setTogglingId(null);
        }
    };

    const handlePublishAll = async () => {
        if (!reportData?.students?.length) return;

        const allPublished = reportData.students.every(
            (sr: any) => publishMap[sr.student.id]
        );
        const targetState = !allPublished;

        setTogglingId("ALL");
        const previousMap = { ...publishMap };
        const next = { ...publishMap };
        reportData.students.forEach((sr: any) => {
            next[sr.student.id] = targetState;
        });
        setPublishMap(next);

        try {
            const results = await Promise.all(
                reportData.students.map((sr: any) =>
                    fetch("/api/admin/reports/publishing/student-toggle", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            studentId: sr.student.id,
                            termId: selectedTermId,
                            sessionId: selectedSessionId,
                            isPublished: targetState,
                        }),
                    })
                )
            );
            if (results.some((r) => !r.ok)) {
                throw new Error("One or more toggles failed");
            }
            toast.success(
                `${targetState ? "Published" : "Unpublished"} ${
                    reportData.students.length
                } student report sheet${reportData.students.length > 1 ? "s" : ""}.`
            );
        } catch {
            setPublishMap(previousMap);
            toast.error(`Bulk ${targetState ? "publish" : "unpublish"} failed.`);
        } finally {
            setTogglingId(null);
        }
    };

    async function exportPdf(
        reports: any[],
        filename: string,
        exportIdSource: string
    ) {
        setExportingId(exportIdSource);
        try {
            const response = await fetch("/api/export/report-pdf", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ reports, filename }),
            });

            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(
                    err?.message ?? `Server returned ${response.status}`
                );
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = filename;
            document.body.appendChild(anchor);
            anchor.click();
            document.body.removeChild(anchor);
            URL.revokeObjectURL(url);
        } catch (error: any) {
            console.error("PDF export failed:", error);
            toast.error(
                `Failed to generate PDF: ${error?.message ?? "Unknown error"}`
            );
        } finally {
            setExportingId(null);
        }
    }

    function buildReportProps(studentReport: any): object {
        return {
            student: studentReport.student,
            subjectScores: studentReport.subjectScores,
            attendance: studentReport.attendance,
            psychomotor: studentReport.psychomotor,
            affective: studentReport.affective,
            clubs: studentReport.clubs,
            prefectRoles: studentReport.prefectRoles,
            classPosition: studentReport.classPosition,
            teacherComment: studentReport.teacherComment,
            managementComments: studentReport.managementComments || [],
            summary: studentReport.summary,
            school: reportData.school,
            term: reportData.term,
            session: reportData.session,
            gradingRules: reportData.gradingRules,
        };
    }

    const handleExportOne = (studentReport: any) => {
        const studentName = `${studentReport.student.lastName}_${studentReport.student.firstName}`;
        const filename = `${studentName}_Report_Sheet.pdf`;
        exportPdf(
            [buildReportProps(studentReport)],
            filename,
            studentReport.student.id
        );
    };

    const handleExportAll = () => {
        if (!reportData?.students?.length) return;
        toast.info("Compiling multi-page report card PDF...");
        const termName =
            reportData.term?.name?.replace(/\s+/g, "_") || "Term";
        const classLabel =
            selectedClass?.name?.replace(/\s+/g, "_") || "Class";
        const filename = `${reportData.school.name.replace(
            /\s+/g,
            "_"
        )}_${classLabel}_${termName}_Reports.pdf`;
        const allReports = reportData.students.map((sr: any) =>
            buildReportProps(sr)
        );
        exportPdf(allReports, filename, "ALL");
    };

    const selectClassName =
        "w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 disabled:bg-slate-50 disabled:text-slate-400 transition-colors";

    return (
        <div className="space-y-6 pb-12">
            {/* Hero Banner Header */}
            <div className="rounded-3xl bg-white shadow-sm p-6 md:p-8 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-black tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            Terminal Assessment Cards
                        </span>
                        <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                            Promotion Benchmark: {promotionThreshold}%
                        </span>
                    </div>
                    <h1 className="text-2xl md:text-3xl lg:text-4xl font-black tracking-tight text-slate-900">
                        Student Report Sheets
                    </h1>
                    <p className="text-sm md:text-base text-slate-700 font-medium leading-relaxed max-w-2xl">
                        Preview A4 terminal report cards, manage student and parent portal visibility, and export individual or batch PDF report booklets.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <Link
                        href="/admin/reports"
                        className="inline-flex items-center justify-center h-11 px-4 rounded-xl border border-primary/25 hover:border-primary/50 bg-white hover:bg-primary/5 text-xs sm:text-sm font-bold text-primary transition-colors"
                    >
                        Grading Logic &amp; Sheet Info →
                    </Link>
                    <Link
                        href="/admin/broadsheet"
                        className="inline-flex items-center justify-center h-11 px-4 rounded-xl border border-primary/25 hover:border-primary/50 bg-white hover:bg-primary/5 text-xs sm:text-sm font-bold text-primary transition-colors"
                    >
                        Master Broadsheet →
                    </Link>
                </div>
            </div>

            {/* Cohort Scope & Load Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                            Select Academic Period &amp; Class Cohort
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Choose session, term, class level, and optional arm, then load compiled student report cards.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div>
                        <label className="text-[11px] font-semibold text-slate-600 mb-1.5 block">
                            Academic Session
                        </label>
                        <select
                            value={selectedSessionId}
                            onChange={(e) => {
                                const newSessId = e.target.value;
                                setSelectedSessionId(newSessId);
                                const sess = sessions.find(
                                    (s: any) => s.id === newSessId
                                );
                                const nextTerm =
                                    sess?.terms?.find((t: any) => t.isActive)?.id ??
                                    sess?.terms?.[0]?.id ??
                                    "";
                                setSelectedTermId(nextTerm);
                                setReportData(null);
                            }}
                            className={selectClassName}
                        >
                            <option value="">Select session...</option>
                            {sessions.map((s: any) => (
                                <option key={s.id} value={s.id}>
                                    {s.name} {s.isActive ? "(Active)" : ""}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="text-[11px] font-semibold text-slate-600 mb-1.5 block">
                            Academic Term
                        </label>
                        <select
                            value={selectedTermId}
                            onChange={(e) => {
                                setSelectedTermId(e.target.value);
                                setReportData(null);
                            }}
                            disabled={!selectedSessionId || terms.length === 0}
                            className={selectClassName}
                        >
                            <option value="">Select term...</option>
                            {terms.map((t: any) => (
                                <option key={t.id} value={t.id}>
                                    {t.name} {t.isActive ? "(Active)" : ""}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="text-[11px] font-semibold text-slate-600 mb-1.5 block">
                            Class Level
                        </label>
                        <select
                            value={selectedClassId}
                            onChange={(e) => {
                                setSelectedClassId(e.target.value);
                                setSelectedArmId("");
                                setReportData(null);
                            }}
                            className={selectClassName}
                        >
                            <option value="">Select class...</option>
                            {classes.map((c: any) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                    {typeof c._count?.students === "number"
                                        ? ` (${c._count.students})`
                                        : ""}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="text-[11px] font-semibold text-slate-600 mb-1.5 block">
                            Class Arm (Optional)
                        </label>
                        <select
                            value={selectedArmId}
                            onChange={(e) => {
                                setSelectedArmId(e.target.value);
                                setReportData(null);
                            }}
                            disabled={
                                !selectedClassId ||
                                (selectedClass?.arms ?? []).length === 0
                            }
                            className={selectClassName}
                        >
                            <option value="">All Class Arms</option>
                            {(selectedClass?.arms ?? []).map((a: any) => (
                                <option key={a.id} value={a.id}>
                                    {selectedClass?.name} — {a.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Quick Class Pills & Action Row */}
                <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-400 mr-1">
                            Quick class:
                        </span>
                        {classes.map((c: any) => {
                            const active = c.id === selectedClassId;
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => {
                                        setSelectedClassId(c.id);
                                        setSelectedArmId("");
                                        if (selectedSessionId && selectedTermId) {
                                            loadReportData(c.id, "");
                                        }
                                    }}
                                    className={cn(
                                        "px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors",
                                        active
                                            ? "bg-slate-900 text-white border-slate-900"
                                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                    )}
                                >
                                    {c.name}
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <Button
                            onClick={() => loadReportData()}
                            disabled={
                                loading ||
                                !selectedClassId ||
                                !selectedTermId ||
                                !selectedSessionId
                            }
                            className="h-9 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                                    Compiling Cohort...
                                </>
                            ) : (
                                "Load Report Sheets"
                            )}
                        </Button>

                        {reportData && reportData.students?.length > 0 && (
                            <Button
                                variant="outline"
                                disabled={exportingId === "ALL"}
                                onClick={handleExportAll}
                                className="h-9 px-4 rounded-lg border-slate-200 text-slate-800 text-xs font-semibold"
                            >
                                {exportingId === "ALL" ? (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                                        Generating Booklet...
                                    </>
                                ) : (
                                    `Export All PDF (${reportData.students.length})`
                                )}
                            </Button>
                        )}
                    </div>
                </div>
            </div>

            {/* Empty State Prior to Loading */}
            {!reportData && !loading && (
                <div className="bg-white border border-slate-200 rounded-xl p-14 text-center space-y-2">
                    <h3 className="text-base font-bold text-slate-900">
                        No Cohort Loaded Yet
                    </h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                        Select a class above (or click a quick-class pill) and click{" "}
                        <strong>Load Report Sheets</strong> to inspect compiled grades, preview A4 layouts, publish results, or export PDF booklets.
                    </p>
                </div>
            )}

            {/* Loaded Cohort Analytics & Register */}
            {reportData && cohortStats && (
                <div className="space-y-5">
                    {/* 4-Card Analytical KPI Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white border border-slate-200 rounded-xl p-5">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Compiled Sheets
                            </p>
                            <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                                {cohortStats.total}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                                {reportData.session?.name} · {reportData.term?.name}
                            </p>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-5">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Cohort Mean Score
                            </p>
                            <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                                {cohortStats.total > 0
                                    ? `${cohortStats.mean.toFixed(1)}%`
                                    : "—"}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                                {cohortStats.total > 0
                                    ? `Spread: ${cohortStats.minPct.toFixed(
                                          1
                                      )}% – ${cohortStats.maxPct.toFixed(1)}%`
                                    : "No student records"}
                            </p>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-5">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                {reportData.term?.isThirdTerm
                                    ? `Promotion Standing (≥ ${promotionThreshold}%)`
                                    : "Pass Standing (≥ 50%)"}
                            </p>
                            <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                                {reportData.term?.isThirdTerm
                                    ? `${cohortStats.promotedCount} / ${cohortStats.total}`
                                    : `${cohortStats.passRate}%`}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                                {reportData.term?.isThirdTerm
                                    ? `${
                                          cohortStats.total -
                                          cohortStats.promotedCount
                                      } flagged as repeated`
                                    : `${cohortStats.passCount} of ${cohortStats.total} students ≥ 50%`}
                            </p>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-5">
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                    Portal Visibility
                                </p>
                                <span
                                    className={cn(
                                        "px-2 py-0.5 rounded text-[10px] font-bold border",
                                        cohortStats.allPublished
                                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                            : cohortStats.publishedCount > 0
                                              ? "bg-amber-50 text-amber-800 border-amber-200"
                                              : "bg-slate-100 text-slate-600 border-slate-200"
                                    )}
                                >
                                    {cohortStats.allPublished
                                        ? "All Live"
                                        : cohortStats.publishedCount > 0
                                          ? "Partial"
                                          : "Hidden"}
                                </span>
                            </div>
                            <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                                {cohortStats.publishedCount}
                                <span className="text-sm font-medium text-slate-400">
                                    {" "}
                                    / {cohortStats.total}
                                </span>
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                                {cohortStats.unpublishedCount} withheld from student/parent view
                            </p>
                        </div>
                    </div>

                    {/* Student Report Register Card */}
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                        {/* Toolbar */}
                        <div className="p-4 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search student name or admission no..."
                                    className="h-9 sm:max-w-xs rounded-lg border-slate-200 text-xs font-medium"
                                />

                                <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200 self-start">
                                    {(
                                        [
                                            {
                                                id: "ALL",
                                                label: `All (${cohortStats.total})`,
                                            },
                                            {
                                                id: "PUBLISHED",
                                                label: `Published (${cohortStats.publishedCount})`,
                                            },
                                            {
                                                id: "UNPUBLISHED",
                                                label: `Withheld (${cohortStats.unpublishedCount})`,
                                            },
                                        ] as const
                                    ).map((opt) => (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => setPublishFilter(opt.id)}
                                            className={cn(
                                                "px-2.5 py-1 rounded-md text-xs font-semibold transition-colors",
                                                publishFilter === opt.id
                                                    ? "bg-white text-slate-900 shadow-xs"
                                                    : "text-slate-600 hover:text-slate-900"
                                            )}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200 self-start">
                                    <button
                                        type="button"
                                        onClick={() => setSortMode("ALPHA")}
                                        className={cn(
                                            "px-2.5 py-1 rounded-md text-xs font-semibold transition-colors",
                                            sortMode === "ALPHA"
                                                ? "bg-white text-slate-900 shadow-xs"
                                                : "text-slate-600 hover:text-slate-900"
                                        )}
                                    >
                                        A–Z
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSortMode("RANK")}
                                        className={cn(
                                            "px-2.5 py-1 rounded-md text-xs font-semibold transition-colors",
                                            sortMode === "RANK"
                                                ? "bg-white text-slate-900 shadow-xs"
                                                : "text-slate-600 hover:text-slate-900"
                                        )}
                                    >
                                        By Position
                                    </button>
                                </div>
                            </div>

                            {cohortStats.total > 0 && (
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <Button
                                        size="sm"
                                        onClick={handlePublishAll}
                                        disabled={togglingId === "ALL"}
                                        className={cn(
                                            "h-9 px-4 rounded-lg text-xs font-semibold transition-colors",
                                            cohortStats.allPublished
                                                ? "bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100"
                                                : "bg-emerald-700 hover:bg-emerald-800 text-white"
                                        )}
                                    >
                                        {togglingId === "ALL" ? (
                                            <>
                                                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                                Updating...
                                            </>
                                        ) : cohortStats.allPublished ? (
                                            "Unpublish All Cohort Results"
                                        ) : (
                                            `Publish All Results (${cohortStats.total})`
                                        )}
                                    </Button>
                                </div>
                            )}
                        </div>

                        {/* Table */}
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                        <th className="py-3 px-4 w-16 text-center">
                                            Pos
                                        </th>
                                        <th className="py-3 px-4">
                                            Student &amp; Admission No.
                                        </th>
                                        <th className="py-3 px-4 text-center">
                                            Subjects
                                        </th>
                                        <th className="py-3 px-4 text-center">
                                            Average %
                                        </th>
                                        <th className="py-3 px-4 text-center">
                                            Grade
                                        </th>
                                        {reportData.term?.isThirdTerm && (
                                            <th className="py-3 px-4 text-center">
                                                Standing
                                            </th>
                                        )}
                                        <th className="py-3 px-4 text-center">
                                            Portal Status
                                        </th>
                                        <th className="py-3 px-5 text-right">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-sm">
                                    {filteredStudents.map((sr: any) => {
                                        const isExporting =
                                            exportingId === sr.student.id;
                                        const isPublished = Boolean(
                                            publishMap[sr.student.id]
                                        );
                                        const pct = Number(
                                            sr.summary?.percentage ?? 0
                                        );
                                        const subjectCount = Array.isArray(
                                            sr.subjectScores
                                        )
                                            ? sr.subjectScores.length
                                            : 0;

                                        return (
                                            <tr
                                                key={sr.student.id}
                                                className="hover:bg-slate-50/70 transition-colors"
                                            >
                                                <td className="py-3.5 px-4 text-center font-bold text-slate-700 tabular-nums text-xs">
                                                    {formatOrdinal(
                                                        sr.summary?.classPosition
                                                    )}
                                                </td>

                                                <td className="py-3.5 px-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="h-9 w-9 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-slate-600">
                                                            {sr.student
                                                                .passportPhoto ? (
                                                                <img
                                                                    src={
                                                                        sr.student
                                                                            .passportPhoto
                                                                    }
                                                                    alt=""
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            ) : (
                                                                `${
                                                                    sr.student
                                                                        .firstName?.[0] ||
                                                                    ""
                                                                }${
                                                                    sr.student
                                                                        .lastName?.[0] ||
                                                                    ""
                                                                }`
                                                            )}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p
                                                                className="font-bold text-slate-900 text-sm truncate"
                                                                title={formatStudentFullName(
                                                                    sr.student.lastName,
                                                                    sr.student.firstName,
                                                                    sr.student.middleName
                                                                )}
                                                            >
                                                                {formatStudentListName(
                                                                    sr.student.lastName,
                                                                    sr.student.firstName,
                                                                    sr.student.middleName
                                                                )}
                                                            </p>
                                                            <p className="text-xs text-slate-600 font-mono font-semibold">
                                                                {
                                                                    sr.student
                                                                        .admissionNumber
                                                                }
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="py-3.5 px-4 text-center text-xs font-semibold text-slate-700 tabular-nums">
                                                    {subjectCount}
                                                </td>

                                                <td className="py-3.5 px-4 text-center tabular-nums">
                                                    <span
                                                        className={cn(
                                                            "font-bold text-xs",
                                                            pct < 40
                                                                ? "text-rose-600"
                                                                : pct >= 75
                                                                  ? "text-emerald-700"
                                                                  : "text-slate-900"
                                                        )}
                                                    >
                                                        {pct.toFixed(1)}%
                                                    </span>
                                                </td>

                                                <td className="py-3.5 px-4 text-center">
                                                    <span className="inline-flex items-center justify-center px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800">
                                                        {sr.summary?.grade || "—"}
                                                    </span>
                                                </td>

                                                {reportData.term?.isThirdTerm && (
                                                    <td className="py-3.5 px-4 text-center">
                                                        <span
                                                            className={cn(
                                                                "inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border",
                                                                sr.summary
                                                                    ?.isPromoted
                                                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                                                    : "bg-rose-50 text-rose-700 border-rose-200"
                                                            )}
                                                        >
                                                            {sr.summary
                                                                ?.isPromoted
                                                                ? "Promoted"
                                                                : "Repeated"}
                                                        </span>
                                                    </td>
                                                )}

                                                <td className="py-3.5 px-4 text-center">
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold border",
                                                            isPublished
                                                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                                                : "bg-slate-100 text-slate-600 border-slate-200"
                                                        )}
                                                    >
                                                        {isPublished
                                                            ? "Published"
                                                            : "Withheld"}
                                                    </span>
                                                </td>

                                                <td className="py-3.5 px-5 text-right">
                                                    <div className="inline-flex items-center justify-end gap-2">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() =>
                                                                setPreviewStudent(
                                                                    sr
                                                                )
                                                            }
                                                            className="h-8 px-3 rounded-lg border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                                        >
                                                            Preview
                                                        </Button>

                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            disabled={
                                                                togglingId ===
                                                                sr.student.id
                                                            }
                                                            onClick={() =>
                                                                handleTogglePublish(
                                                                    sr
                                                                )
                                                            }
                                                            className={cn(
                                                                "h-8 px-3 rounded-lg text-xs font-semibold border transition-colors",
                                                                isPublished
                                                                    ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                                    : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                                            )}
                                                        >
                                                            {togglingId ===
                                                            sr.student.id ? (
                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                            ) : isPublished ? (
                                                                "Unpublish"
                                                            ) : (
                                                                "Publish"
                                                            )}
                                                        </Button>

                                                        <Button
                                                            size="sm"
                                                            disabled={isExporting}
                                                            onClick={() =>
                                                                handleExportOne(
                                                                    sr
                                                                )
                                                            }
                                                            className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                                                        >
                                                            {isExporting ? (
                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                            ) : (
                                                                "PDF"
                                                            )}
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}

                                    {filteredStudents.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={
                                                    reportData.term?.isThirdTerm
                                                        ? 8
                                                        : 7
                                                }
                                                className="py-12 text-center text-xs text-slate-500"
                                            >
                                                No student report sheets match your current filter criteria.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* A4 Report Sheet Preview Modal */}
            {previewStudent && reportData && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-start justify-center overflow-y-auto py-6 px-4">
                    <div className="relative bg-white border border-slate-200 rounded-xl shadow-xl max-w-5xl w-full overflow-hidden">
                        {(() => {
                            const currentIndex = filteredStudents.findIndex(
                                (s: any) =>
                                    s.student.id === previewStudent.student.id
                            );
                            const hasPrev = currentIndex > 0;
                            const hasNext =
                                currentIndex >= 0 &&
                                currentIndex < filteredStudents.length - 1;
                            const isPub = Boolean(
                                publishMap[previewStudent.student.id]
                            );

                            return (
                                <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                                            <button
                                                type="button"
                                                disabled={!hasPrev}
                                                onClick={() =>
                                                    hasPrev &&
                                                    setPreviewStudent(
                                                        filteredStudents[
                                                            currentIndex - 1
                                                        ]
                                                    )
                                                }
                                                className="px-2.5 py-1 rounded-md text-xs font-semibold text-slate-700 hover:bg-white disabled:opacity-40 disabled:pointer-events-none"
                                            >
                                                ← Prev
                                            </button>
                                            <span className="px-2.5 text-xs font-bold text-slate-600 tabular-nums">
                                                {currentIndex + 1} /{" "}
                                                {filteredStudents.length}
                                            </span>
                                            <button
                                                type="button"
                                                disabled={!hasNext}
                                                onClick={() =>
                                                    hasNext &&
                                                    setPreviewStudent(
                                                        filteredStudents[
                                                            currentIndex + 1
                                                        ]
                                                    )
                                                }
                                                className="px-2.5 py-1 rounded-md text-xs font-semibold text-slate-700 hover:bg-white disabled:opacity-40 disabled:pointer-events-none"
                                            >
                                                Next →
                                            </button>
                                        </div>

                                        <div>
                                            <p className="text-sm font-bold text-slate-900">
                                                {previewStudent.student.lastName},{" "}
                                                {previewStudent.student.firstName}
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                {
                                                    previewStudent.student
                                                        .admissionNumber
                                                }{" "}
                                                ·{" "}
                                                {Number(
                                                    previewStudent.summary
                                                        ?.percentage ?? 0
                                                ).toFixed(1)}
                                                % (
                                                {previewStudent.summary?.grade ||
                                                    "—"}
                                                )
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        {/* Zoom selector */}
                                        <div className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                                            {[0.65, 0.75, 0.9, 1].map((scale) => (
                                                <button
                                                    key={scale}
                                                    type="button"
                                                    onClick={() =>
                                                        setPreviewScale(scale)
                                                    }
                                                    className={cn(
                                                        "px-2 py-1 rounded text-[11px] font-semibold transition-colors",
                                                        previewScale === scale
                                                            ? "bg-white text-slate-900 shadow-xs"
                                                            : "text-slate-500 hover:text-slate-900"
                                                    )}
                                                >
                                                    {Math.round(scale * 100)}%
                                                </button>
                                            ))}
                                        </div>

                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={
                                                togglingId ===
                                                previewStudent.student.id
                                            }
                                            onClick={() =>
                                                handleTogglePublish(
                                                    previewStudent
                                                )
                                            }
                                            className={cn(
                                                "h-8 px-3 rounded-lg text-xs font-semibold",
                                                isPub
                                                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                                    : "border-slate-200 text-slate-700"
                                            )}
                                        >
                                            {isPub
                                                ? "Published (Click to Hide)"
                                                : "Publish Result"}
                                        </Button>

                                        <Button
                                            size="sm"
                                            disabled={
                                                exportingId ===
                                                previewStudent.student.id
                                            }
                                            onClick={() =>
                                                handleExportOne(previewStudent)
                                            }
                                            className="h-8 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                                        >
                                            {exportingId ===
                                            previewStudent.student.id ? (
                                                <>
                                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                                    Exporting...
                                                </>
                                            ) : (
                                                "Export PDF"
                                            )}
                                        </Button>

                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                setPreviewStudent(null)
                                            }
                                            className="h-8 px-3 rounded-lg border-slate-200 text-xs font-semibold text-slate-700"
                                        >
                                            Close
                                        </Button>
                                    </div>
                                </div>
                            );
                        })()}

                        <div
                            className="p-6 overflow-auto bg-slate-100"
                            style={{ minHeight: 420 }}
                        >
                            <div className="flex justify-center">
                                <div
                                    style={{
                                        transform: `scale(${previewScale})`,
                                        transformOrigin: "top center",
                                        width: "210mm",
                                        marginBottom: `${Math.round(
                                            (previewScale - 1) * 100
                                        )}%`,
                                    }}
                                >
                                    <ReportSheetTemplate
                                        student={previewStudent.student}
                                        subjectScores={
                                            previewStudent.subjectScores
                                        }
                                        attendance={previewStudent.attendance}
                                        psychomotor={previewStudent.psychomotor}
                                        affective={previewStudent.affective}
                                        clubs={previewStudent.clubs}
                                        prefectRoles={
                                            previewStudent.prefectRoles
                                        }
                                        classPosition={
                                            previewStudent.classPosition
                                        }
                                        teacherComment={
                                            previewStudent.teacherComment
                                        }
                                        managementComments={
                                            previewStudent.managementComments ||
                                            []
                                        }
                                        summary={previewStudent.summary}
                                        school={reportData.school}
                                        term={reportData.term}
                                        session={reportData.session}
                                        gradingRules={reportData.gradingRules}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
