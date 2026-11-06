"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { toast } from "sonner";
import {
    BookMarked,
    Building2,
    Lock,
    Search,
    Eye,
    Download,
    Loader2,
    ChevronLeft,
    ChevronRight,
    BarChart3,
    TrendingUp,
    Globe,
    GlobeLock,
    Award,
    Users,
    CalendarCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn, formatStudentListName, formatStudentFullName } from "@/lib/utils";
import { ReportSheetTemplate } from "@/app/(portal)/admin/report-sheets/report-sheet-template";

interface CampusOverview {
    campusId: string;
    campusName: string;
    status: string;
    activeSessionId: string | null;
    activeSessionName: string;
    activeTermId: string | null;
    activeTermName: string;
    promotionThreshold: number;
    totalStudents: number;
    totalClasses: number;
    publishedCount: number;
    unpublishedCount: number;
    publishRate: number;
    scoresRecorded: number;
    campusMeanScore: number;
    approvedClassReports: number;
}

interface CampusConfig {
    id: string;
    campusName: string;
    status: string;
    promotionThreshold: number;
    activeSessionId: string | null;
    activeTermId: string | null;
    sessions: {
        id: string;
        name: string;
        isActive: boolean;
        terms: { id: string; name: string; isActive: boolean }[];
    }[];
    classes: {
        id: string;
        name: string;
        arms: { id: string; name: string }[];
    }[];
}

interface Props {
    institutionName: string;
    campusOverviews: CampusOverview[];
    campuses: CampusConfig[];
}

function calcMedian(vals: number[]): number {
    if (!vals.length) return 0;
    const sorted = [...vals].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0
        ? parseFloat(sorted[mid]!.toFixed(1))
        : parseFloat((((sorted[mid - 1]! + sorted[mid]!) / 2)).toFixed(1));
}

function calcStdDev(vals: number[], mean: number): number {
    if (!vals.length) return 0;
    const variance = vals.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / vals.length;
    return parseFloat(Math.sqrt(variance).toFixed(1));
}

export function DirectorReportCardsClient({
    institutionName,
    campusOverviews,
    campuses,
}: Props) {
    const initialCampus = campuses[0];
    const initialSessionId = initialCampus?.activeSessionId ?? initialCampus?.sessions[0]?.id ?? "";
    const initialSession = initialCampus?.sessions.find((s) => s.id === initialSessionId);
    const initialTermId = initialCampus?.activeTermId ?? initialSession?.terms[0]?.id ?? "";
    const initialClassId = initialCampus?.classes[0]?.id ?? "";

    const [selectedCampusId, setSelectedCampusId] = useState(initialCampus?.id ?? "");
    const [selectedSessionId, setSelectedSessionId] = useState(initialSessionId);
    const [selectedTermId, setSelectedTermId] = useState(initialTermId);
    const [selectedClassId, setSelectedClassId] = useState(initialClassId);
    const [selectedArmId, setSelectedArmId] = useState("");

    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState<any>(null);
    const [previewStudent, setPreviewStudent] = useState<any>(null);
    const [exportingId, setExportingId] = useState<string | null>(null);

    const activeCampus = campuses.find((c) => c.id === selectedCampusId) ?? campuses[0];
    const activeSession = activeCampus?.sessions.find((s) => s.id === selectedSessionId);
    const availableTerms = activeSession?.terms ?? [];
    const activeClass = activeCampus?.classes.find((c) => c.id === selectedClassId);
    const availableArms = activeClass?.arms ?? [];

    const handleSelectCampus = (campusId: string) => {
        const nextCampus = campuses.find((c) => c.id === campusId);
        if (!nextCampus) return;
        const sessId = nextCampus.activeSessionId ?? nextCampus.sessions[0]?.id ?? "";
        const sess = nextCampus.sessions.find((s) => s.id === sessId);
        const termId = nextCampus.activeTermId ?? sess?.terms[0]?.id ?? "";
        const clsId = nextCampus.classes[0]?.id ?? "";

        setSelectedCampusId(campusId);
        setSelectedSessionId(sessId);
        setSelectedTermId(termId);
        setSelectedClassId(clsId);
        setSelectedArmId("");
        setReportData(null);
    };

    const handleSelectSession = (sessId: string) => {
        setSelectedSessionId(sessId);
        const sess = activeCampus?.sessions.find((s) => s.id === sessId);
        const defTerm = sess?.terms.find((t) => t.isActive) ?? sess?.terms[0];
        setSelectedTermId(defTerm?.id ?? "");
        setReportData(null);
    };

    const handleSelectClass = (clsId: string) => {
        setSelectedClassId(clsId);
        setSelectedArmId("");
        setReportData(null);
    };

    const loadReportCards = useCallback(async () => {
        if (!selectedCampusId || !selectedClassId || !selectedSessionId || !selectedTermId) {
            toast.error("Please select a campus, session, term, and class.");
            return;
        }
        setLoading(true);
        try {
            const params = new URLSearchParams({
                schoolId: selectedCampusId,
                classId: selectedClassId,
                classArmId: selectedArmId,
                sessionId: selectedSessionId,
                termId: selectedTermId,
            });
            const res = await fetch(`/api/admin/report-sheets/students?${params.toString()}`);
            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.error || "Failed to load report cards.");
            }
            setReportData(json);
        } catch (err: any) {
            toast.error(err.message || "Failed to load report cards.");
        } finally {
            setLoading(false);
        }
    }, [selectedCampusId, selectedClassId, selectedArmId, selectedSessionId, selectedTermId]);

    // Auto-load initial campus/class report cards on first mount if valid
    useEffect(() => {
        if (selectedCampusId && selectedClassId && selectedSessionId && selectedTermId && !reportData) {
            loadReportCards();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedCampusId, selectedClassId, selectedArmId, selectedSessionId, selectedTermId]);

    const filteredStudents = useMemo(() => {
        const list: any[] = reportData?.students ?? [];
        if (!search.trim()) return list;
        const q = search.toLowerCase();
        return list.filter((sr) => {
            const hay = `${sr.student.lastName} ${sr.student.firstName} ${sr.student.admissionNumber}`.toLowerCase();
            return hay.includes(q);
        });
    }, [reportData, search]);

    // Compute rich statistical breakdown from loaded `reportData`
    const classStats = useMemo(() => {
        if (!reportData?.students) return null;
        const students: any[] = reportData.students;
        const threshold = reportData.promotionThreshold ?? activeCampus?.promotionThreshold ?? 40;

        const gradedStudents = students.filter((s) => (s.summary?.totalObtainable ?? 0) > 0);
        const pcts = gradedStudents.map((s) => Number(s.summary?.percentage ?? 0));

        const meanPct = pcts.length
            ? parseFloat((pcts.reduce((a, b) => a + b, 0) / pcts.length).toFixed(1))
            : 0;
        const medianPct = calcMedian(pcts);
        const stdDevPct = calcStdDev(pcts, meanPct);
        const highestPct = pcts.length ? Math.max(...pcts) : 0;
        const lowestPct = pcts.length ? Math.min(...pcts) : 0;

        const passCount = pcts.filter((p) => p >= threshold).length;
        const failCount = pcts.length - passCount;
        const passRate = pcts.length ? parseFloat(((passCount / pcts.length) * 100).toFixed(1)) : 0;

        const publishedCount = students.filter((s) => Boolean(s.isPublished)).length;
        const publishRate = students.length
            ? parseFloat(((publishedCount / students.length) * 100).toFixed(1))
            : 0;

        // Attendance stats
        const withAttendance = students.filter(
            (s) => s.attendance?.daysOpened > 0 && s.attendance?.daysPresent !== null
        );
        const avgAttendanceRate = withAttendance.length
            ? parseFloat(
                (
                    withAttendance.reduce(
                        (acc, s) => acc + (s.attendance.daysPresent / s.attendance.daysOpened) * 100,
                        0
                    ) / withAttendance.length
                ).toFixed(1)
            )
            : null;

        // Grade distribution
        const gradeMap = new Map<string, number>();
        gradedStudents.forEach((s) => {
            const g = s.summary?.grade || "—";
            gradeMap.set(g, (gradeMap.get(g) || 0) + 1);
        });
        const gradeBreakdown = Array.from(gradeMap.entries())
            .map(([grade, count]) => ({
                grade,
                count,
                share: gradedStudents.length
                    ? parseFloat(((count / gradedStudents.length) * 100).toFixed(1))
                    : 0,
            }))
            .sort((a, b) => a.grade.localeCompare(b.grade));

        // Subject averages across the class
        const subAgg = new Map<string, { name: string; scores: number[] }>();
        students.forEach((sr) => {
            (sr.subjectScores || []).forEach((sub: any) => {
                if (sub.total !== null && sub.total !== undefined) {
                    if (!subAgg.has(sub.subjectId)) {
                        subAgg.set(sub.subjectId, { name: sub.subjectName, scores: [] });
                    }
                    subAgg.get(sub.subjectId)!.scores.push(Number(sub.total));
                }
            });
        });

        const subjectSummaries = Array.from(subAgg.entries())
            .map(([id, entry]) => {
                const avg = entry.scores.length
                    ? parseFloat(
                        (entry.scores.reduce((a, b) => a + b, 0) / entry.scores.length).toFixed(1)
                    )
                    : 0;
                const passed = entry.scores.filter((v) => v >= threshold).length;
                return {
                    id,
                    name: entry.name,
                    count: entry.scores.length,
                    avg,
                    highest: Math.max(...entry.scores),
                    lowest: Math.min(...entry.scores),
                    passRate: parseFloat(((passed / entry.scores.length) * 100).toFixed(1)),
                };
            })
            .sort((a, b) => b.avg - a.avg);

        return {
            totalStudents: students.length,
            gradedCount: gradedStudents.length,
            publishedCount,
            publishRate,
            threshold,
            meanPct,
            medianPct,
            stdDevPct,
            highestPct,
            lowestPct,
            passCount,
            failCount,
            passRate,
            avgAttendanceRate,
            gradeBreakdown,
            subjectSummaries,
        };
    }, [reportData, activeCampus]);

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

    async function exportPdf(reports: any[], filename: string, sourceId: string) {
        setExportingId(sourceId);
        try {
            const response = await fetch("/api/export/report-pdf", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ reports, filename }),
            });

            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(err?.message ?? `Server returned ${response.status}`);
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
            toast.error(`Failed to generate PDF: ${error?.message ?? "Unknown error"}`);
        } finally {
            setExportingId(null);
        }
    }

    const handleExportOne = (sr: any) => {
        const studentName = `${sr.student.lastName}_${sr.student.firstName}`.replace(/\s+/g, "_");
        exportPdf([buildReportProps(sr)], `${studentName}_Report_Card.pdf`, sr.student.id);
    };

    const handleExportAll = () => {
        if (!reportData?.students?.length) return;
        toast.info("Compiling multi-page class Report Cards PDF...");
        const campusLabel = (activeCampus?.campusName || "Campus").replace(/\s+/g, "_");
        const classLabel = (activeClass?.name || "Class").replace(/\s+/g, "_");
        const termLabel = (reportData.term?.name || "Term").replace(/\s+/g, "_");
        const allReports = reportData.students.map((sr: any) => buildReportProps(sr));
        exportPdf(allReports, `${campusLabel}_${classLabel}_${termLabel}_Report_Cards.pdf`, "ALL");
    };

    const ordinalSuffix = (n: number | null) => {
        if (!n) return "—";
        const s = ["th", "st", "nd", "rd"];
        const v = n % 100;
        return n + (s[(v - 20) % 10] || s[v] || s[0]!);
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-14">
            {/* Executive Header */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-widest text-indigo-200 mb-3">
                            <BookMarked className="h-3.5 w-3.5" /> Multi-Campus Report Card Inspector
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                            Student Report Cards &amp; Statistical Analysis
                        </h1>
                        <p className="text-slate-300 text-sm mt-1 max-w-2xl">
                            Audit individual student report cards, psychomotor/affective ratings, attendance, teacher/principal remarks, and statistical class distributions across {institutionName}.
                        </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs font-bold shrink-0">
                        <Lock className="h-3.5 w-3.5" /> Read-Only Audit &amp; PDF Export
                    </span>
                </div>
            </div>

            {/* Cross-Campus Report Card Readiness Cards */}
            <div>
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-700 flex items-center gap-2 mb-3">
                    <Building2 className="h-4 w-4 text-indigo-600" /> Campus Report Card Publishing &amp; Mean Overview
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {campusOverviews.map((co) => {
                        const isSelected = co.campusId === selectedCampusId;
                        return (
                            <button
                                key={co.campusId}
                                type="button"
                                onClick={() => handleSelectCampus(co.campusId)}
                                className={cn(
                                    "text-left bg-white rounded-2xl border p-5 shadow-sm hover:shadow-md transition-all",
                                    isSelected
                                        ? "border-indigo-600 ring-2 ring-indigo-600/20"
                                        : "border-slate-200 hover:border-indigo-300"
                                )}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600">
                                            {co.activeSessionName} • {co.activeTermName}
                                        </span>
                                        <h3 className="text-base font-black text-slate-900 mt-0.5">
                                            {co.campusName}
                                        </h3>
                                    </div>
                                    <span
                                        className={cn(
                                            "px-2.5 py-1 rounded-full text-[10px] font-black",
                                            co.publishRate >= 80
                                                ? "bg-emerald-50 text-emerald-700"
                                                : co.publishRate > 0
                                                    ? "bg-amber-50 text-amber-700"
                                                    : "bg-slate-100 text-slate-600"
                                        )}
                                    >
                                        {co.publishRate}% Published
                                    </span>
                                </div>

                                <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-100 text-center">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Students</p>
                                        <p className="text-sm font-black text-slate-800">{co.totalStudents}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Published</p>
                                        <p className="text-sm font-black text-emerald-600">
                                            {co.publishedCount}/{co.totalStudents}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Scores</p>
                                        <p className="text-sm font-black text-slate-800">{co.scoresRecorded}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Campus Mean</p>
                                        <p className="text-sm font-black text-indigo-700">{co.campusMeanScore}%</p>
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Selector Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Campus Branch
                        </label>
                        <select
                            value={selectedCampusId}
                            onChange={(e) => handleSelectCampus(e.target.value)}
                            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-black text-slate-800"
                        >
                            {campuses.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.campusName}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Session
                        </label>
                        <select
                            value={selectedSessionId}
                            onChange={(e) => handleSelectSession(e.target.value)}
                            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800"
                        >
                            {(activeCampus?.sessions ?? []).map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name} {s.isActive ? "(Active)" : ""}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Term
                        </label>
                        <select
                            value={selectedTermId}
                            onChange={(e) => setSelectedTermId(e.target.value)}
                            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800"
                        >
                            {availableTerms.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name} {t.isActive ? "(Current)" : ""}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Class Level
                        </label>
                        <select
                            value={selectedClassId}
                            onChange={(e) => handleSelectClass(e.target.value)}
                            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800"
                        >
                            {(activeCampus?.classes ?? []).map((cls) => (
                                <option key={cls.id} value={cls.id}>
                                    {cls.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Class Arm
                        </label>
                        <select
                            value={selectedArmId}
                            onChange={(e) => setSelectedArmId(e.target.value)}
                            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800"
                        >
                            <option value="">All Arms</option>
                            {availableArms.map((a) => (
                                <option key={a.id} value={a.id}>
                                    {a.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <Button
                        onClick={loadReportCards}
                        disabled={loading}
                        className="h-10 rounded-xl font-black text-xs uppercase tracking-wider bg-indigo-600 hover:bg-indigo-700 text-white"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> Loading...
                            </>
                        ) : (
                            "Load Reports"
                        )}
                    </Button>
                </div>
            </div>

            {loading && (
                <div className="bg-white rounded-3xl border border-slate-200 p-16 text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-indigo-600 mx-auto mb-3" />
                    <p className="text-sm font-black text-slate-800">
                        Compiling Report Cards &amp; Statistical Metrics...
                    </p>
                </div>
            )}

            {/* CLASS STATISTICAL ANALYSIS + REPORT CARDS LIST */}
            {!loading && reportData && classStats && (
                <div className="space-y-6">
                    {/* Statistical KPIs */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Class Size</p>
                            <p className="text-2xl font-black text-slate-900 mt-1">{classStats.totalStudents}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{classStats.gradedCount} graded</p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600">Class Mean %</p>
                            <p className="text-2xl font-black text-indigo-700 mt-1">{classStats.meanPct}%</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Median {classStats.medianPct}% • σ ±{classStats.stdDevPct}%
                            </p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Pass / Promotion</p>
                            <p className="text-2xl font-black text-emerald-600 mt-1">{classStats.passRate}%</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {classStats.passCount} Pass / {classStats.failCount} (&lt;{classStats.threshold}%)
                            </p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">Score Spread</p>
                            <p className="text-xl font-black text-slate-900 mt-1">
                                {classStats.lowestPct}% – {classStats.highestPct}%
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Lowest to Highest</p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-sky-600">Published Status</p>
                            <p className="text-2xl font-black text-sky-700 mt-1">{classStats.publishRate}%</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {classStats.publishedCount}/{classStats.totalStudents} live to parents
                            </p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-purple-600">Mean Attendance</p>
                            <p className="text-2xl font-black text-purple-700 mt-1">
                                {classStats.avgAttendanceRate !== null ? `${classStats.avgAttendanceRate}%` : "—"}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Days present ratio</p>
                        </div>
                    </div>

                    {/* Grade Breakdown + Subject Performance Summary */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2 mb-4">
                                <TrendingUp className="h-4 w-4 text-indigo-600" /> Overall Report Card Grade Distribution
                            </h3>
                            {classStats.gradeBreakdown.length === 0 ? (
                                <p className="text-xs text-slate-400 py-8 text-center">
                                    No graded student summaries recorded yet.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {classStats.gradeBreakdown.map((gb) => (
                                        <div key={gb.grade}>
                                            <div className="flex items-center justify-between text-xs mb-1">
                                                <span className="font-black text-slate-800">Grade {gb.grade}</span>
                                                <span className="font-bold text-slate-600">
                                                    {gb.count} student{gb.count !== 1 ? "s" : ""} ({gb.share}%)
                                                </span>
                                            </div>
                                            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-indigo-600 rounded-full"
                                                    style={{ width: `${Math.min(100, gb.share)}%` }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2 mb-4">
                                <BarChart3 className="h-4 w-4 text-indigo-600" /> Report Card Subject Averages
                            </h3>
                            {classStats.subjectSummaries.length === 0 ? (
                                <p className="text-xs text-slate-400 py-8 text-center">
                                    No subject scores recorded for this term yet.
                                </p>
                            ) : (
                                <div className="max-h-60 overflow-y-auto pr-1">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                <th className="py-2">Subject</th>
                                                <th className="py-2 text-center">Graded</th>
                                                <th className="py-2 text-center">Mean</th>
                                                <th className="py-2 text-center">Range</th>
                                                <th className="py-2 text-right">Pass %</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {classStats.subjectSummaries.map((sub) => (
                                                <tr key={sub.id}>
                                                    <td className="py-2.5 font-bold text-slate-800">{sub.name}</td>
                                                    <td className="py-2.5 text-center text-slate-500 font-semibold">
                                                        {sub.count}
                                                    </td>
                                                    <td className="py-2.5 text-center font-black text-indigo-700">
                                                        {sub.avg}%
                                                    </td>
                                                    <td className="py-2.5 text-center text-slate-500">
                                                        {sub.lowest}–{sub.highest}
                                                    </td>
                                                    <td className="py-2.5 text-right font-black text-emerald-700">
                                                        {sub.passRate}%
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Detailed Student Report Cards Table */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
                                    Individual Student Report Cards ({filteredStudents.length})
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {activeCampus?.campusName} • {activeClass?.name} • {reportData.term?.name} ({reportData.session?.name})
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative w-60">
                                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <Input
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Search student or admission #..."
                                        className="pl-8 h-9 rounded-xl text-xs"
                                    />
                                </div>
                                <Button
                                    onClick={handleExportAll}
                                    disabled={exportingId === "ALL" || !filteredStudents.length}
                                    className="h-9 rounded-xl text-xs font-black gap-1.5 bg-slate-900 hover:bg-slate-800 text-white"
                                >
                                    {exportingId === "ALL" ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Compiling Bulk PDF...
                                        </>
                                    ) : (
                                        <>
                                            <Download className="h-3.5 w-3.5" /> Export All Class PDFs
                                        </>
                                    )}
                                </Button>
                            </div>
                        </div>

                        {filteredStudents.length === 0 ? (
                            <div className="p-12 text-center text-xs text-slate-400 font-semibold">
                                No student report cards found for this selection.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-500">
                                            <th className="py-3 px-4">Pos</th>
                                            <th className="py-3 px-4">Student</th>
                                            <th className="py-3 px-4 text-center">Subjects</th>
                                            <th className="py-3 px-4 text-center">Total Marks</th>
                                            <th className="py-3 px-4 text-center">Average %</th>
                                            <th className="py-3 px-4 text-center">Grade</th>
                                            <th className="py-3 px-4 text-center">Attendance</th>
                                            <th className="py-3 px-4 text-center">Portal Status</th>
                                            <th className="py-3 px-4 text-right">Report Sheet</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredStudents.map((sr: any) => {
                                            const gradedSubCount = (sr.subjectScores || []).filter(
                                                (s: any) => s.total !== null
                                            ).length;
                                            const totalSubCount = (sr.subjectScores || []).length;
                                            return (
                                                <tr key={sr.student.id} className="hover:bg-slate-50/70">
                                                    <td className="py-3.5 px-4 font-black text-indigo-700">
                                                        {ordinalSuffix(sr.summary.classPosition)}
                                                    </td>
                                                    <td className="py-3.5 px-4">
                                                        <p
                                                            className="font-black text-slate-900 text-sm"
                                                            title={formatStudentFullName(sr.student.lastName, sr.student.firstName, sr.student.middleName)}
                                                        >
                                                            {formatStudentListName(sr.student.lastName, sr.student.firstName, sr.student.middleName)}
                                                        </p>
                                                        <p className="text-xs font-mono text-slate-600">
                                                            {sr.student.admissionNumber} • {sr.student.gender}
                                                        </p>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center font-bold text-slate-700">
                                                        {gradedSubCount}/{totalSubCount}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center font-bold text-slate-800">
                                                        {sr.summary.totalObtained} / {sr.summary.totalObtainable}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center">
                                                        <span
                                                            className={cn(
                                                                "px-2.5 py-0.5 rounded-full font-black text-[11px]",
                                                                sr.summary.percentage >= (classStats.threshold ?? 40)
                                                                    ? "bg-emerald-50 text-emerald-700"
                                                                    : "bg-rose-50 text-rose-700"
                                                            )}
                                                        >
                                                            {sr.summary.percentage.toFixed(1)}%
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center font-black text-slate-900">
                                                        {sr.summary.grade}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center font-semibold text-slate-600">
                                                        {sr.attendance?.daysPresent !== null &&
                                                            sr.attendance?.daysOpened > 0
                                                            ? `${sr.attendance.daysPresent}/${sr.attendance.daysOpened}`
                                                            : "—"}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center">
                                                        {sr.isPublished ? (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black">
                                                                <Globe className="h-3 w-3" /> Published
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-black">
                                                                <GlobeLock className="h-3 w-3" /> Draft
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right">
                                                        <div className="inline-flex items-center gap-2">
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() => setPreviewStudent(sr)}
                                                                className="h-8 rounded-xl text-xs font-bold gap-1.5"
                                                            >
                                                                <Eye className="h-3.5 w-3.5 text-indigo-600" /> View Sheet
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                disabled={exportingId === sr.student.id}
                                                                onClick={() => handleExportOne(sr)}
                                                                className="h-8 rounded-xl text-xs font-bold gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white"
                                                            >
                                                                {exportingId === sr.student.id ? (
                                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                                ) : (
                                                                    <Download className="h-3.5 w-3.5" />
                                                                )}
                                                                PDF
                                                            </Button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Full A4 Report Card Preview Modal (Read-Only) */}
            {previewStudent && reportData && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center overflow-y-auto py-8">
                    <div className="relative bg-white rounded-2xl shadow-2xl max-w-5xl w-full mx-4">
                        {(() => {
                            const currentIndex = filteredStudents.findIndex(
                                (s: any) => s.student.id === previewStudent.student.id
                            );
                            const hasPrev = currentIndex > 0;
                            const hasNext = currentIndex < filteredStudents.length - 1;
                            const goToPrev = () => hasPrev && setPreviewStudent(filteredStudents[currentIndex - 1]);
                            const goToNext = () => hasNext && setPreviewStudent(filteredStudents[currentIndex + 1]);

                            return (
                                <div className="sticky top-0 z-10 bg-white border-b border-slate-100 px-6 py-4 flex flex-wrap items-center justify-between gap-3 rounded-t-2xl">
                                    <div className="flex items-center gap-4">
                                        <div className="flex items-center gap-1 mr-2 border-r border-slate-100 pr-4">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                disabled={!hasPrev}
                                                onClick={goToPrev}
                                                className="h-8 w-8 rounded-lg hover:bg-slate-100 disabled:opacity-30"
                                            >
                                                <ChevronLeft className="h-5 w-5 text-slate-600" />
                                            </Button>
                                            <span className="text-[10px] font-black text-slate-400 tabular-nums w-12 text-center uppercase tracking-tighter">
                                                {currentIndex + 1} / {filteredStudents.length}
                                            </span>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                disabled={!hasNext}
                                                onClick={goToNext}
                                                className="h-8 w-8 rounded-lg hover:bg-slate-100 disabled:opacity-30"
                                            >
                                                <ChevronRight className="h-5 w-5 text-slate-600" />
                                            </Button>
                                        </div>
                                        <div>
                                            <p className="font-black text-slate-900 uppercase leading-none">
                                                {previewStudent.student.lastName}, {previewStudent.student.firstName}
                                            </p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                                                {previewStudent.student.admissionNumber} • {activeCampus?.campusName} • Read-Only Preview
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button
                                            size="sm"
                                            disabled={exportingId === previewStudent.student.id}
                                            onClick={() => handleExportOne(previewStudent)}
                                            className="rounded-xl h-9 text-[10px] font-black uppercase tracking-widest px-4 bg-indigo-600 hover:bg-indigo-700 text-white"
                                        >
                                            {exportingId === previewStudent.student.id ? (
                                                <>
                                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Compiling PDF...
                                                </>
                                            ) : (
                                                <>
                                                    <Download className="h-3.5 w-3.5 mr-1.5" /> Download PDF
                                                </>
                                            )}
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setPreviewStudent(null)}
                                            className="rounded-xl h-9 text-[10px] font-black uppercase tracking-widest px-4 border-slate-200 hover:bg-slate-50"
                                        >
                                            Close
                                        </Button>
                                    </div>
                                </div>
                            );
                        })()}
                        <div className="p-4 overflow-auto bg-slate-200" style={{ minHeight: 400 }}>
                            <div style={{ display: "flex", justifyContent: "center" }}>
                                <div
                                    style={{
                                        transform: "scale(0.72)",
                                        transformOrigin: "top center",
                                        width: "210mm",
                                        marginBottom: "-28%",
                                    }}
                                >
                                    <ReportSheetTemplate
                                        student={previewStudent.student}
                                        subjectScores={previewStudent.subjectScores}
                                        attendance={previewStudent.attendance}
                                        psychomotor={previewStudent.psychomotor}
                                        affective={previewStudent.affective}
                                        clubs={previewStudent.clubs}
                                        prefectRoles={previewStudent.prefectRoles}
                                        classPosition={previewStudent.classPosition}
                                        teacherComment={previewStudent.teacherComment}
                                        managementComments={previewStudent.managementComments || []}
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
