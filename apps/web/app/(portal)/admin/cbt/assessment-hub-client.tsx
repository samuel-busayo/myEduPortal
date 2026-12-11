"use client";

import { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { resolveAssessmentCategory, extractCbeScores, isManualGradingRequired } from "@/lib/cbt-category";
import { FileText, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { resetBulkAttempts } from "@/app/actions/cbt";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import type { ExamPaperData } from "@/components/cbt/exam-pdf-export-modal";

const ExamPdfExportModal = dynamic(
    () => import("@/components/cbt/exam-pdf-export-modal").then((m) => m.ExamPdfExportModal),
    { ssr: false }
);

export function getAssessmentCategory(item: {
    assessmentType?: string | null;
    allowFileUpload?: boolean;
    questions?: any[];
}): "CBT" | "CBP" | "CBE" {
    return resolveAssessmentCategory(item);
}

export interface AssessmentRecord {
    id: string;
    title: string;
    subjectId: string;
    classId: string;
    classArmId?: string | null;
    targetArmIds?: string[];
    totalScore: number;
    duration: number;
    startAt: string | Date;
    endAt: string | Date;
    status: string;
    assessmentType: string;
    allowFileUpload?: boolean;
    instructions?: string | null;
    passMark?: number | null;
    subject: { name: string };
    class: {
        name: string;
        arms?: { id: string; name: string }[];
        _count?: { students: number };
    };
    classArm?: { name: string } | null;
    _count: { questions: number; submissions: number };
    submissions?: {
        id?: string;
        score?: number | null;
        percentage: number | null;
        status: string;
        submissionMethod?: string | null;
        studentId: string;
        submittedAt?: string | Date | null;
    }[];
}

interface ClassOption {
    id: string;
    name: string;
    arms?: { id: string; name: string }[];
    subjects?: { id: string; name: string }[];
    _count?: { students: number };
}

interface SessionOption {
    id: string;
    name: string;
    startDate?: string | Date;
    endDate?: string | Date;
    isActive?: boolean;
}

interface TermOption {
    id: string;
    name: string;
    sessionId?: string;
    startDate?: string | Date;
    endDate?: string | Date;
    isActive?: boolean;
}

interface AssessmentHubClientProps {
    role: "ADMIN" | "TEACHER" | "SUPERADMIN" | "CLASS_TEACHER";
    baseUrl: string;
    classes: ClassOption[];
    sessions: SessionOption[];
    terms: TermOption[];
    assignments: AssessmentRecord[];
    testExams: AssessmentRecord[];
    initialHub?: "ASSIGNMENT" | "TEST_EXAM";
    initialTab?: "MANAGE" | "RESULTS";
    initialSessionId?: string;
    initialTermId?: string;
}

function calcMedian(nums: number[]): number {
    if (nums.length === 0) return 0;
    const sorted = [...nums].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 0) {
        return Math.round(((sorted[mid - 1] || 0) + (sorted[mid] || 0)) / 2);
    }
    return Math.round(sorted[mid] || 0);
}

function calcStdDev(nums: number[], mean: number): number {
    if (nums.length <= 1) return 0;
    const variance =
        nums.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / nums.length;
    return Math.round(Math.sqrt(variance) * 10) / 10;
}

function computeDatasetStats(items: AssessmentRecord[]) {
    const now = new Date();
    const totalCount = items.length;
    const activeCount = items.filter((item) => {
        const start = new Date(item.startAt);
        const end = new Date(item.endAt);
        return (
            item.status === "ACTIVE" ||
            (item.status === "PUBLISHED" && start <= now && end >= now)
        );
    }).length;
    const draftCount = items.filter((i) => i.status === "DRAFT").length;
    const closedCount = items.filter((i) => i.status === "CLOSED").length;

    let totalSubmissions = 0;
    let totalEligible = 0;
    let pendingManualGrading = 0;
    let gradedCount = 0;
    let inProgressCount = 0;
    let normalSubmitCount = 0;
    let timeoutSubmitCount = 0;
    let appExitSubmitCount = 0;

    const uniqueStudents = new Set<string>();
    const allPercentages: number[] = [];
    let passedScripts = 0;

    // Grade bands
    const bands = {
        distinction: 0, // 75 - 100
        credit: 0, // 60 - 74.99
        pass: 0, // 50 - 59.99
        weakPass: 0, // 40 - 49.99
        fail: 0, // < 40
    };

    // Per-format breakdown
    const byFormat: Record<
        "CBT" | "CBP" | "CBE",
        {
            count: number;
            submissions: number;
            pendingReview: number;
            percentages: number[];
            passed: number;
        }
    > = {
        CBT: { count: 0, submissions: 0, pendingReview: 0, percentages: [], passed: 0 },
        CBP: { count: 0, submissions: 0, pendingReview: 0, percentages: [], passed: 0 },
        CBE: { count: 0, submissions: 0, pendingReview: 0, percentages: [], passed: 0 },
    };

    // Per-class breakdown
    const byClassMap = new Map<
        string,
        {
            classId: string;
            className: string;
            assessments: number;
            submissions: number;
            eligible: number;
            percentages: number[];
            passed: number;
        }
    >();

    // Per-subject breakdown
    const bySubjectMap = new Map<
        string,
        {
            subjectName: string;
            assessments: number;
            submissions: number;
            percentages: number[];
            passed: number;
        }
    >();

    for (const item of items) {
        const cat = getAssessmentCategory(item);
        const manualNeeded = isManualGradingRequired(item);
        const enrolled = item.class._count?.students || 0;
        const subCount = item._count.submissions || 0;
        const passMark = item.passMark ?? 50;

        totalSubmissions += subCount;
        if (enrolled > 0) totalEligible += enrolled;

        byFormat[cat].count += 1;
        byFormat[cat].submissions += subCount;

        if (!byClassMap.has(item.classId)) {
            byClassMap.set(item.classId, {
                classId: item.classId,
                className: item.class.name,
                assessments: 0,
                submissions: 0,
                eligible: 0,
                percentages: [],
                passed: 0,
            });
        }
        const classStat = byClassMap.get(item.classId)!;
        classStat.assessments += 1;
        classStat.submissions += subCount;
        classStat.eligible += enrolled;

        const subjKey = item.subject.name.trim();
        if (!bySubjectMap.has(subjKey)) {
            bySubjectMap.set(subjKey, {
                subjectName: subjKey,
                assessments: 0,
                submissions: 0,
                percentages: [],
                passed: 0,
            });
        }
        const subjStat = bySubjectMap.get(subjKey)!;
        subjStat.assessments += 1;
        subjStat.submissions += subCount;

        for (const sub of item.submissions || []) {
            if (sub.studentId) uniqueStudents.add(sub.studentId);

            if (sub.status === "IN_PROGRESS") {
                inProgressCount += 1;
            } else if (sub.status === "SUBMITTED" && manualNeeded) {
                pendingManualGrading += 1;
                byFormat[cat].pendingReview += 1;
            } else {
                gradedCount += 1;
            }

            const method = (sub.submissionMethod || "NORMAL").toUpperCase();
            if (sub.status !== "IN_PROGRESS") {
                if (method === "TIMEOUT") timeoutSubmitCount += 1;
                else if (method === "APP_EXIT") appExitSubmitCount += 1;
                else normalSubmitCount += 1;
            }

            if (typeof sub.percentage === "number" && !isNaN(sub.percentage)) {
                const pct = sub.percentage;
                allPercentages.push(pct);
                byFormat[cat].percentages.push(pct);
                classStat.percentages.push(pct);
                subjStat.percentages.push(pct);

                if (pct >= passMark) {
                    passedScripts += 1;
                    byFormat[cat].passed += 1;
                    classStat.passed += 1;
                    subjStat.passed += 1;
                }

                if (pct >= 75) bands.distinction += 1;
                else if (pct >= 60) bands.credit += 1;
                else if (pct >= 50) bands.pass += 1;
                else if (pct >= 40) bands.weakPass += 1;
                else bands.fail += 1;
            }
        }
    }

    const scoredCount = allPercentages.length;
    const rawMean =
        scoredCount > 0
            ? allPercentages.reduce((a, b) => a + b, 0) / scoredCount
            : 0;
    const avgScore = scoredCount > 0 ? Math.round(rawMean * 10) / 10 : 0;
    const medianScore = calcMedian(allPercentages);
    const stdDev = calcStdDev(allPercentages, rawMean);
    const highScore = scoredCount > 0 ? Math.round(Math.max(...allPercentages)) : 0;
    const lowScore = scoredCount > 0 ? Math.round(Math.min(...allPercentages)) : 0;
    const passRate =
        scoredCount > 0 ? Math.round((passedScripts / scoredCount) * 100) : 0;
    const turnoutRate =
        totalEligible > 0
            ? Math.min(100, Math.round((totalSubmissions / totalEligible) * 100))
            : totalSubmissions > 0
                ? 100
                : 0;

    const classBreakdown = Array.from(byClassMap.values())
        .map((c) => {
            const n = c.percentages.length;
            const mean =
                n > 0 ? Math.round(c.percentages.reduce((a, b) => a + b, 0) / n) : 0;
            const pass = n > 0 ? Math.round((c.passed / n) * 100) : 0;
            const turnout =
                c.eligible > 0
                    ? Math.min(100, Math.round((c.submissions / c.eligible) * 100))
                    : 0;
            return { ...c, scoredCount: n, mean, pass, turnout };
        })
        .sort((a, b) => b.mean - a.mean || b.submissions - a.submissions);

    const subjectBreakdown = Array.from(bySubjectMap.values())
        .map((s) => {
            const n = s.percentages.length;
            const mean =
                n > 0 ? Math.round(s.percentages.reduce((a, b) => a + b, 0) / n) : 0;
            const pass = n > 0 ? Math.round((s.passed / n) * 100) : 0;
            return { ...s, scoredCount: n, mean, pass };
        })
        .sort((a, b) => b.mean - a.mean || b.submissions - a.submissions);

    const formatBreakdown = (["CBT", "CBP", "CBE"] as const).map((fmt) => {
        const f = byFormat[fmt];
        const n = f.percentages.length;
        const mean =
            n > 0 ? Math.round(f.percentages.reduce((a, b) => a + b, 0) / n) : 0;
        const pass = n > 0 ? Math.round((f.passed / n) * 100) : 0;
        return {
            format: fmt,
            count: f.count,
            submissions: f.submissions,
            pendingReview: f.pendingReview,
            scoredCount: n,
            mean,
            pass,
        };
    });

    return {
        totalCount,
        activeCount,
        draftCount,
        closedCount,
        totalSubmissions,
        uniqueStudentsCount: uniqueStudents.size,
        turnoutRate,
        scoredCount,
        avgScore,
        medianScore,
        stdDev,
        highScore,
        lowScore,
        passedScripts,
        passRate,
        pendingManualGrading,
        gradedCount,
        inProgressCount,
        normalSubmitCount,
        timeoutSubmitCount,
        appExitSubmitCount,
        bands,
        formatBreakdown,
        classBreakdown,
        subjectBreakdown,
    };
}

export function AssessmentHubClient({
    baseUrl,
    classes,
    sessions,
    terms,
    assignments,
    testExams,
    initialHub = "TEST_EXAM",
    initialTab = "MANAGE",
    initialSessionId,
    initialTermId,
}: AssessmentHubClientProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [resettingPending, startResetTransition] = useTransition();
    const [bulkResetTarget, setBulkResetTarget] = useState<{
        id: string;
        title: string;
        count: number;
        formatLabel: string;
        kindLabel: string;
    } | null>(null);
    const [clearedExamIds, setClearedExamIds] = useState<Set<string>>(() => new Set());

    const [activeHub, setActiveHub] = useState<"ASSIGNMENT" | "TEST_EXAM">(() => {
        const h = searchParams.get("hub")?.toUpperCase();
        if (h === "EXAM" || h === "TEST_EXAM") return "TEST_EXAM";
        if (h === "ASSIGNMENT") return "ASSIGNMENT";
        return initialHub;
    });

    const [activeSubTab, setActiveSubTab] = useState<"MANAGE" | "RESULTS">(() => {
        const t = searchParams.get("tab")?.toUpperCase();
        if (t === "RESULTS") return "RESULTS";
        return initialTab;
    });

    // Multi-dimensional filter states
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedClassId, setSelectedClassId] = useState(
        searchParams.get("classId") || "all"
    );
    const [selectedSessionId, setSelectedSessionId] = useState(
        searchParams.get("sessionId") || initialSessionId || "all"
    );
    const [selectedTermId, setSelectedTermId] = useState(
        searchParams.get("termId") || initialTermId || "all"
    );
    const [selectedStatus, setSelectedStatus] = useState<string>("all");
    const [selectedType, setSelectedType] = useState<string>("all");
    const [resultsSort, setResultsSort] = useState<
        "RECENT" | "HIGH_MEAN" | "LOW_MEAN" | "SUBMISSIONS"
    >("RECENT");
    const [loadingPdfExamId, setLoadingPdfExamId] = useState<string | null>(null);
    const [pdfPaperExam, setPdfPaperExam] = useState<ExamPaperData | null>(null);

    const handleOpenExamPdf = async (examId: string) => {
        setLoadingPdfExamId(examId);
        try {
            const res = await fetch(`/api/cbt/exams/${examId}/paper`);
            const data = await res.json();
            if (!res.ok || !data?.exam) {
                toast.error(data?.error || "Failed to load examination paper for PDF export.");
                return;
            }
            setPdfPaperExam(data.exam);
        } catch {
            toast.error("Failed to load examination paper.");
        } finally {
            setLoadingPdfExamId(null);
        }
    };

    const switchHub = (
        hub: "ASSIGNMENT" | "TEST_EXAM",
        tab: "MANAGE" | "RESULTS" = activeSubTab
    ) => {
        setActiveHub(hub);
        setActiveSubTab(tab);
        const params = new URLSearchParams(searchParams.toString());
        params.set("hub", hub === "ASSIGNMENT" ? "assignment" : "exam");
        params.set("tab", tab.toLowerCase());
        window.history.replaceState(null, "", `${baseUrl}?${params.toString()}`);
    };

    const switchSubTab = (tab: "MANAGE" | "RESULTS") => {
        setActiveSubTab(tab);
        const params = new URLSearchParams(searchParams.toString());
        params.set("tab", tab.toLowerCase());
        params.set("hub", activeHub === "ASSIGNMENT" ? "assignment" : "exam");
        window.history.replaceState(null, "", `${baseUrl}?${params.toString()}`);
    };

    const availableTerms = useMemo(() => {
        if (selectedSessionId === "all") return terms;
        return terms.filter((t) => t.sessionId === selectedSessionId);
    }, [terms, selectedSessionId]);

    // Global summary across all assessments in both hubs
    const overallAssignmentStats = useMemo(
        () => computeDatasetStats(assignments),
        [assignments]
    );
    const overallExamStats = useMemo(() => computeDatasetStats(testExams), [testExams]);

    const portalTotalAssessments = assignments.length + testExams.length;
    const portalLiveNow =
        overallAssignmentStats.activeCount + overallExamStats.activeCount;
    const portalTotalScripts =
        overallAssignmentStats.totalSubmissions + overallExamStats.totalSubmissions;
    const portalPendingGrading =
        overallAssignmentStats.pendingManualGrading +
        overallExamStats.pendingManualGrading;

    // Filter active dataset in memory (including Session & Term date windows)
    const activeDataset = activeHub === "ASSIGNMENT" ? assignments : testExams;

    const filteredItems = useMemo(() => {
        let windowStart: Date | null = null;
        let windowEnd: Date | null = null;

        if (selectedTermId !== "all") {
            const term = terms.find((t) => t.id === selectedTermId);
            if (term?.startDate && term?.endDate) {
                windowStart = new Date(term.startDate);
                windowEnd = new Date(term.endDate);
                windowEnd.setHours(23, 59, 59, 999);
            }
        } else if (selectedSessionId !== "all") {
            const sess = sessions.find((s) => s.id === selectedSessionId);
            if (sess?.startDate && sess?.endDate) {
                windowStart = new Date(sess.startDate);
                windowEnd = new Date(sess.endDate);
                windowEnd.setHours(23, 59, 59, 999);
            }
        }

        const now = new Date();

        return activeDataset.filter((item) => {
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const titleMatch = item.title.toLowerCase().includes(q);
                const subjectMatch = item.subject.name.toLowerCase().includes(q);
                const classMatch = item.class.name.toLowerCase().includes(q);
                if (!titleMatch && !subjectMatch && !classMatch) return false;
            }

            if (selectedClassId !== "all" && item.classId !== selectedClassId) {
                return false;
            }

            if (selectedStatus !== "all") {
                if (selectedStatus === "ACTIVE") {
                    const start = new Date(item.startAt);
                    const end = new Date(item.endAt);
                    const isLive =
                        item.status === "ACTIVE" ||
                        (item.status === "PUBLISHED" && start <= now && end >= now);
                    if (!isLive) return false;
                } else if (item.status !== selectedStatus) {
                    return false;
                }
            }

            if (selectedType !== "all") {
                const itemCat = getAssessmentCategory(item);
                if (itemCat !== selectedType.toUpperCase()) return false;
            }

            if (windowStart && windowEnd) {
                const itemStart = new Date(item.startAt);
                if (itemStart < windowStart || itemStart > windowEnd) {
                    return false;
                }
            }

            return true;
        });
    }, [
        activeDataset,
        searchQuery,
        selectedClassId,
        selectedSessionId,
        selectedTermId,
        selectedStatus,
        selectedType,
        sessions,
        terms,
    ]);

    // Live statistical insights computed strictly on the filtered dataset
    const filteredStats = useMemo(
        () => computeDatasetStats(filteredItems),
        [filteredItems]
    );

    const resultsItems = useMemo(() => {
        const withSubs = filteredItems
            .filter((item) => (item._count.submissions || 0) > 0)
            .map((item) => {
                const cat = getAssessmentCategory(item);
                const manualNeeded = isManualGradingRequired(item);
                const validPcts =
                    item.submissions
                        ?.map((s) => s.percentage)
                        .filter((p): p is number => typeof p === "number" && !isNaN(p)) || [];
                const mean =
                    validPcts.length > 0
                        ? Math.round(
                            validPcts.reduce((a, b) => a + b, 0) / validPcts.length
                        )
                        : 0;
                const median = calcMedian(validPcts);
                const high = validPcts.length > 0 ? Math.round(Math.max(...validPcts)) : 0;
                const low = validPcts.length > 0 ? Math.round(Math.min(...validPcts)) : 0;
                const passMark = item.passMark ?? 50;
                const passRate =
                    validPcts.length > 0
                        ? Math.round(
                            (validPcts.filter((p) => p >= passMark).length /
                                validPcts.length) *
                            100
                        )
                        : 0;
                const pendingReview = manualNeeded
                    ? (item.submissions || []).filter((s) => s.status === "SUBMITTED")
                        .length
                    : 0;

                return {
                    item,
                    cat,
                    mean,
                    median,
                    high,
                    low,
                    passRate,
                    pendingReview,
                    scoredCount: validPcts.length,
                };
            });

        if (resultsSort === "HIGH_MEAN") {
            return [...withSubs].sort((a, b) => b.mean - a.mean);
        }
        if (resultsSort === "LOW_MEAN") {
            return [...withSubs].sort((a, b) => a.mean - b.mean);
        }
        if (resultsSort === "SUBMISSIONS") {
            return [...withSubs].sort(
                (a, b) =>
                    (b.item._count.submissions || 0) - (a.item._count.submissions || 0)
            );
        }
        return withSubs;
    }, [filteredItems, resultsSort]);

    const getStatusBadge = (item: AssessmentRecord) => {
        const now = new Date();
        const start = new Date(item.startAt);
        const end = new Date(item.endAt);
        const isLive =
            item.status === "ACTIVE" ||
            (item.status === "PUBLISHED" && start <= now && end >= now);

        if (isLive) {
            return (
                <span className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border-emerald-200">
                    Active Now
                </span>
            );
        }

        const config: Record<string, { label: string; className: string }> = {
            DRAFT: {
                label: "Draft",
                className: "text-slate-600 bg-slate-100 border-slate-200",
            },
            PUBLISHED: {
                label: "Published",
                className: "text-blue-700 bg-blue-50 border-blue-200",
            },
            CLOSED: {
                label: "Closed",
                className: "text-rose-700 bg-rose-50 border-rose-200",
            },
        };
        const s = config[item.status] || {
            label: item.status,
            className: "text-slate-600 bg-slate-100 border-slate-200",
        };
        return (
            <span
                className={cn(
                    "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold",
                    s.className
                )}
            >
                {s.label}
            </span>
        );
    };

    const getFormatBadge = (cat: "CBT" | "CBP" | "CBE") => {
        if (cat === "CBP") {
            return (
                <span className="inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold bg-purple-50 text-purple-800 border-purple-200">
                    CBP Practical
                </span>
            );
        }
        if (cat === "CBE") {
            return (
                <span className="inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold bg-indigo-50 text-indigo-800 border-indigo-200">
                    CBE Combined
                </span>
            );
        }
        return (
            <span className="inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold bg-blue-50 text-blue-800 border-blue-200">
                CBT Objective
            </span>
        );
    };

    const hasActiveFilters =
        searchQuery !== "" ||
        selectedClassId !== "all" ||
        selectedSessionId !== "all" ||
        selectedTermId !== "all" ||
        selectedStatus !== "all" ||
        selectedType !== "all";

    const resetFilters = () => {
        setSearchQuery("");
        setSelectedClassId("all");
        setSelectedSessionId("all");
        setSelectedTermId("all");
        setSelectedStatus("all");
        setSelectedType("all");
    };

    const gradeBandRows = [
        {
            label: "Distinction (75% – 100%)",
            count: filteredStats.bands.distinction,
            barClass: "bg-emerald-600",
            textClass: "text-emerald-700",
        },
        {
            label: "Credit (60% – 74%)",
            count: filteredStats.bands.credit,
            barClass: "bg-blue-600",
            textClass: "text-blue-700",
        },
        {
            label: "Pass (50% – 59%)",
            count: filteredStats.bands.pass,
            barClass: "bg-slate-700",
            textClass: "text-slate-700",
        },
        {
            label: "Weak Pass (40% – 49%)",
            count: filteredStats.bands.weakPass,
            barClass: "bg-amber-500",
            textClass: "text-amber-700",
        },
        {
            label: "Fail (0% – 39%)",
            count: filteredStats.bands.fail,
            barClass: "bg-rose-600",
            textClass: "text-rose-700",
        },
    ];

    const completedScriptsTotal =
        filteredStats.normalSubmitCount +
        filteredStats.timeoutSubmitCount +
        filteredStats.appExitSubmitCount;

    return (
        <div className="space-y-6 pb-16">
            {/* Hero Page Header */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                        Academics &amp; Assessment Command
                    </span>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight">
                        Assessment Hub &amp; Statistical Analytics
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-2xl">
                        Administer computer-based tests, practical coursework, and analyze cohort performance across assignments and examinations.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Button
                        asChild
                        className="h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm"
                    >
                        <Link href={`${baseUrl}/results`}>
                            Unified Result Analytics →
                        </Link>
                    </Button>
                    <Button
                        asChild
                        className="h-10 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm"
                    >
                        <Link href={`${baseUrl}/create?hub=ASSIGNMENT`}>
                            + New Assignment
                        </Link>
                    </Button>
                    <Button
                        asChild
                        className="h-10 px-4 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-sm"
                    >
                        <Link href={`${baseUrl}/create?hub=TEST_EXAM`}>
                            + New Test / Exam
                        </Link>
                    </Button>
                </div>
            </div>

            {/* Institution-Wide Executive Pulse Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Assessments</p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
                        {portalTotalAssessments}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                        {assignments.length} assignments • {testExams.length} exams
                    </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Live Windows Now</p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-900 mt-1 tabular-nums">
                        {portalLiveNow}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                        Open for student submissions
                    </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Total Scripts Recorded</p>
                    <p className="text-2xl sm:text-3xl font-black text-indigo-900 mt-1 tabular-nums">
                        {portalTotalScripts.toLocaleString()}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                        Across CBT, CBP, and CBE engines
                    </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Pending Manual Review</p>
                    <p
                        className={cn(
                            "text-2xl sm:text-3xl font-black mt-1 tabular-nums",
                            portalPendingGrading > 0 ? "text-amber-800" : "text-slate-900"
                        )}
                    >
                        {portalPendingGrading}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                        {portalPendingGrading > 0
                            ? "Practical / CBE scripts awaiting teacher score"
                            : "All submitted scripts graded"}
                    </p>
                </div>
            </div>

            {/* Two Clean Solid Sub-Hub Switcher Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Sub-Hub 1: Assignment Hub */}
                <div
                    onClick={() => {
                        if (activeHub !== "ASSIGNMENT") switchHub("ASSIGNMENT", activeSubTab);
                    }}
                    className={cn(
                        "rounded-2xl p-5 bg-white border transition-colors select-none",
                        activeHub === "ASSIGNMENT"
                            ? "border-2 border-emerald-600 shadow-sm ring-2 ring-emerald-600/15"
                            : "border-slate-200 hover:border-emerald-300 cursor-pointer"
                    )}
                >
                    <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Section 01 • Coursework &amp; Assignments
                        </span>
                        {activeHub === "ASSIGNMENT" ? (
                            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase bg-emerald-600 text-white">
                                Selected Hub
                            </span>
                        ) : (
                            <span className="text-xs font-semibold text-slate-400">
                                Click to switch
                            </span>
                        )}
                    </div>

                    <h2 className="text-base sm:text-lg font-bold text-slate-900">Assignment Hub</h2>
                    <p className="text-xs text-slate-500 mt-1">
                        Take-home assignments, essays, lab projects, and continuous assessment drills.
                    </p>

                    <div className="grid grid-cols-4 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80 my-4 text-center">
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Total
                            </span>
                            <span className="text-sm sm:text-base font-black text-slate-900 tabular-nums">
                                {overallAssignmentStats.totalCount}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Turnout
                            </span>
                            <span className="text-sm sm:text-base font-black text-slate-900 tabular-nums">
                                {overallAssignmentStats.turnoutRate}%
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Mean
                            </span>
                            <span className="text-sm sm:text-base font-black text-emerald-700 tabular-nums">
                                {overallAssignmentStats.scoredCount > 0
                                    ? `${overallAssignmentStats.avgScore}%`
                                    : "—"}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Unscored
                            </span>
                            <span
                                className={cn(
                                    "text-sm sm:text-base font-black tabular-nums",
                                    overallAssignmentStats.pendingManualGrading > 0
                                        ? "text-amber-700"
                                        : "text-slate-700"
                                )}
                            >
                                {overallAssignmentStats.pendingManualGrading}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 flex-wrap">
                        <div className="inline-flex p-1 bg-primary/[0.06] border border-primary/15 rounded-xl gap-1">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    switchHub("ASSIGNMENT", "MANAGE");
                                }}
                                className={cn(
                                    "px-3 py-1.5 text-xs font-bold rounded-lg transition-colors",
                                    activeHub === "ASSIGNMENT" && activeSubTab === "MANAGE"
                                        ? "bg-primary text-white shadow-xs"
                                        : "text-slate-700 hover:text-primary hover:bg-white/80"
                                )}
                            >
                                Manage Assignments
                            </button>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    switchHub("ASSIGNMENT", "RESULTS");
                                }}
                                className={cn(
                                    "px-3 py-1.5 text-xs font-bold rounded-lg transition-colors",
                                    activeHub === "ASSIGNMENT" && activeSubTab === "RESULTS"
                                        ? "bg-primary text-white shadow-xs"
                                        : "text-slate-700 hover:text-primary hover:bg-white/80"
                                )}
                            >
                                Statistical Insights
                            </button>
                        </div>

                        <Button
                            asChild
                            size="sm"
                            onClick={(e) => e.stopPropagation()}
                            className="h-9 px-3.5 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl shadow-sm"
                        >
                            <Link href={`${baseUrl}/create?hub=ASSIGNMENT`}>
                                + Create Assignment
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* Sub-Hub 2: Test & Exam Hub */}
                <div
                    onClick={() => {
                        if (activeHub !== "TEST_EXAM") switchHub("TEST_EXAM", activeSubTab);
                    }}
                    className={cn(
                        "rounded-2xl p-5 bg-white border transition-colors select-none",
                        activeHub === "TEST_EXAM"
                            ? "border-2 border-primary shadow-sm ring-2 ring-primary/15"
                            : "border-slate-200 hover:border-primary/50 cursor-pointer"
                    )}
                >
                    <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Section 02 • Tests &amp; Examinations
                        </span>
                        {activeHub === "TEST_EXAM" ? (
                            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase bg-primary text-white">
                                Selected Hub
                            </span>
                        ) : (
                            <span className="text-xs font-semibold text-slate-400">
                                Click to switch
                            </span>
                        )}
                    </div>

                    <h2 className="text-base sm:text-lg font-bold text-slate-900">Test &amp; Exam Hub</h2>
                    <p className="text-xs text-slate-500 mt-1">
                        Timed CBT objective papers, practical lab exams, and combined terminal assessments.
                    </p>

                    <div className="grid grid-cols-4 gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200/80 my-4 text-center">
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Total
                            </span>
                            <span className="text-sm sm:text-base font-black text-slate-900 tabular-nums">
                                {overallExamStats.totalCount}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Turnout
                            </span>
                            <span className="text-sm sm:text-base font-black text-slate-900 tabular-nums">
                                {overallExamStats.turnoutRate}%
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Mean
                            </span>
                            <span className="text-sm sm:text-base font-black text-primary tabular-nums">
                                {overallExamStats.scoredCount > 0
                                    ? `${overallExamStats.avgScore}%`
                                    : "—"}
                            </span>
                        </div>
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Unscored
                            </span>
                            <span
                                className={cn(
                                    "text-sm sm:text-base font-black tabular-nums",
                                    overallExamStats.pendingManualGrading > 0
                                        ? "text-amber-700"
                                        : "text-slate-700"
                                )}
                            >
                                {overallExamStats.pendingManualGrading}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 flex-wrap">
                        <div className="inline-flex p-1 bg-primary/[0.06] border border-primary/15 rounded-xl gap-1">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    switchHub("TEST_EXAM", "MANAGE");
                                }}
                                className={cn(
                                    "px-3 py-1.5 text-xs font-bold rounded-lg transition-colors",
                                    activeHub === "TEST_EXAM" && activeSubTab === "MANAGE"
                                        ? "bg-primary text-white shadow-xs"
                                        : "text-slate-700 hover:text-primary hover:bg-white/80"
                                )}
                            >
                                Manage Tests &amp; Exams
                            </button>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    switchHub("TEST_EXAM", "RESULTS");
                                }}
                                className={cn(
                                    "px-3 py-1.5 text-xs font-bold rounded-lg transition-colors",
                                    activeHub === "TEST_EXAM" && activeSubTab === "RESULTS"
                                        ? "bg-primary text-white shadow-xs"
                                        : "text-slate-700 hover:text-primary hover:bg-white/80"
                                )}
                            >
                                Statistical Insights
                            </button>
                        </div>

                        <Button
                            asChild
                            size="sm"
                            onClick={(e) => e.stopPropagation()}
                            className="h-9 px-3.5 text-xs font-bold bg-primary hover:bg-primary/90 text-white rounded-xl shadow-sm"
                        >
                            <Link href={`${baseUrl}/create?hub=TEST_EXAM`}>
                                + Create Test / Exam
                            </Link>
                        </Button>
                    </div>
                </div>
            </div>

            {/* Multi-Dimensional Filter Bar */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                    <div className="sm:col-span-2">
                        <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                            Keyword Search
                        </label>
                        <Input
                            placeholder={`Search ${activeHub === "ASSIGNMENT" ? "assignments" : "exams"
                                } by title, subject, or class...`}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="h-9 rounded-lg border-slate-200 bg-slate-50 focus:bg-white text-xs font-medium"
                        />
                    </div>

                    <div>
                        <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                            Session
                        </label>
                        <select
                            value={selectedSessionId}
                            onChange={(e) => {
                                setSelectedSessionId(e.target.value);
                                setSelectedTermId("all");
                            }}
                            className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700"
                        >
                            <option value="all">All Sessions</option>
                            {sessions.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                            Term
                        </label>
                        <select
                            value={selectedTermId}
                            onChange={(e) => setSelectedTermId(e.target.value)}
                            className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700"
                        >
                            <option value="all">All Terms</option>
                            {availableTerms.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                            Class Level
                        </label>
                        <select
                            value={selectedClassId}
                            onChange={(e) => setSelectedClassId(e.target.value)}
                            className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700"
                        >
                            <option value="all">All Classes</option>
                            {classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                            Format &amp; Status
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                            <select
                                value={selectedType}
                                onChange={(e) => setSelectedType(e.target.value)}
                                aria-label="Format filter"
                                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700"
                            >
                                <option value="all">Format</option>
                                <option value="CBT">CBT</option>
                                <option value="CBP">CBP</option>
                                <option value="CBE">CBE</option>
                            </select>
                            <select
                                value={selectedStatus}
                                onChange={(e) => setSelectedStatus(e.target.value)}
                                aria-label="Status filter"
                                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700"
                            >
                                <option value="all">Status</option>
                                <option value="ACTIVE">Live</option>
                                <option value="PUBLISHED">Published</option>
                                <option value="DRAFT">Draft</option>
                                <option value="CLOSED">Closed</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500 flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800">
                            {activeHub === "ASSIGNMENT" ? "Assignment Hub" : "Test & Exam Hub"} —{" "}
                            {activeSubTab === "MANAGE"
                                ? "Assessment Directory"
                                : "Statistical Analysis"}
                        </span>
                        <span>•</span>
                        <span>
                            Showing {filteredItems.length} of {activeDataset.length} record
                            {activeDataset.length === 1 ? "" : "s"}
                        </span>
                    </div>

                    <div className="flex items-center gap-3">
                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="text-xs font-semibold text-rose-600 hover:text-rose-700"
                            >
                                Reset all filters
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() =>
                                switchSubTab(activeSubTab === "MANAGE" ? "RESULTS" : "MANAGE")
                            }
                            className="text-xs font-semibold text-primary hover:underline"
                        >
                            {activeSubTab === "MANAGE"
                                ? "Switch to Statistical Insights →"
                                : "← Back to Manage List"}
                        </button>
                    </div>
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {/* MANAGE VIEW (FOR BOTH ASSIGNMENT HUB & TEST/EXAM HUB)                     */}
            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {activeSubTab === "MANAGE" && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">
                                {activeHub === "ASSIGNMENT"
                                    ? "Configured Assignments"
                                    : "Configured Tests & Examinations"}
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                {filteredStats.activeCount} live • {filteredStats.draftCount} draft
                                {filteredStats.draftCount === 1 ? "" : "s"} •{" "}
                                {filteredStats.pendingManualGrading} script
                                {filteredStats.pendingManualGrading === 1 ? "" : "s"} pending manual grading
                            </p>
                        </div>
                    </div>

                    {filteredItems.length === 0 ? (
                        <div className="py-16 px-6 text-center space-y-3">
                            <p className="text-sm font-semibold text-slate-700">
                                No {activeHub === "ASSIGNMENT" ? "assignments" : "tests or exams"}{" "}
                                found
                            </p>
                            <p className="text-xs text-slate-500 max-w-md mx-auto">
                                {hasActiveFilters
                                    ? "No assessments match your current filter selection. Try resetting filters above."
                                    : `Create your first ${activeHub === "ASSIGNMENT"
                                        ? "assignment or coursework project"
                                        : "computer-based test or examination"
                                    } to get started.`}
                            </p>
                            {!hasActiveFilters && (
                                <Button
                                    asChild
                                    className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold mt-1"
                                >
                                    <Link href={`${baseUrl}/create?hub=${activeHub}`}>
                                        Create{" "}
                                        {activeHub === "ASSIGNMENT"
                                            ? "First Assignment"
                                            : "First Test / Exam"}
                                    </Link>
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-slate-50 hover:bg-slate-50 border-b border-slate-200">
                                        <TableHead className="px-6 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                            Assessment Title &amp; Format
                                        </TableHead>
                                        <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                            Class &amp; Subject
                                        </TableHead>
                                        <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                            Configuration
                                        </TableHead>
                                        <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                            Submissions
                                        </TableHead>
                                        <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                            Status
                                        </TableHead>
                                        <TableHead className="px-6 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                                            Actions
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody className="divide-y divide-slate-100 bg-white">
                                    {filteredItems.map((item) => {
                                        const cat = getAssessmentCategory(item);
                                        const cbeScores =
                                            cat === "CBE" ? extractCbeScores(item) : null;
                                        const isCleared = clearedExamIds.has(item.id);
                                        const enrolled = item.class._count?.students || 0;
                                        const subs = isCleared ? 0 : (item._count.submissions || 0);
                                        const subPct =
                                            enrolled > 0
                                                ? Math.min(100, Math.round((subs / enrolled) * 100))
                                                : 0;
                                        const manualNeeded = isManualGradingRequired(item);
                                        const pendingReview = !isCleared && manualNeeded
                                            ? (item.submissions || []).filter(
                                                (s) => s.status === "SUBMITTED"
                                            ).length
                                            : 0;

                                        const activeArmNames =
                                            item.targetArmIds &&
                                                item.targetArmIds.length > 0 &&
                                                item.class.arms
                                                ? item.class.arms
                                                    .filter((a) =>
                                                        item.targetArmIds!.includes(a.id)
                                                    )
                                                    .map((a) => a.name)
                                                    .join(", ")
                                                : item.classArm?.name || "All Arms";

                                        const closeDateStr = new Date(
                                            item.endAt
                                        ).toLocaleDateString("en-GB", {
                                            day: "2-digit",
                                            month: "short",
                                            year: "numeric",
                                        });

                                        return (
                                            <TableRow
                                                key={item.id}
                                                className="hover:bg-slate-50/70 transition-colors"
                                            >
                                                <TableCell className="px-6 py-3.5">
                                                    <Link
                                                        href={`${baseUrl}/${item.id}`}
                                                        className="text-sm font-bold text-slate-900 hover:text-primary transition-colors block"
                                                    >
                                                        {item.title}
                                                    </Link>
                                                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                        {getFormatBadge(cat)}
                                                        <span className="text-[11px] text-slate-500">
                                                            Closes {closeDateStr}
                                                        </span>
                                                    </div>
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5">
                                                    <span className="text-sm font-semibold text-slate-800 block">
                                                        {item.subject.name}
                                                    </span>
                                                    <span className="text-xs text-slate-500">
                                                        {item.class.name} ({activeArmNames})
                                                    </span>
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5 text-xs text-slate-700">
                                                    <span className="font-semibold block tabular-nums">
                                                        {item._count.questions}{" "}
                                                        {cat === "CBP" ? "tasks" : "questions"} •{" "}
                                                        {item.totalScore} pts
                                                    </span>
                                                    <span className="text-[11px] text-slate-500 block">
                                                        {cbeScores
                                                            ? `MCQ ${cbeScores.cbtScore} / Prac ${cbeScores.practicalScore}`
                                                            : `${item.duration} mins allotted`}
                                                    </span>
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5">
                                                    <div className="space-y-1 min-w-[130px]">
                                                        <div className="flex items-center justify-between text-xs">
                                                            <span className="font-semibold text-slate-800 tabular-nums">
                                                                {subs}
                                                                {enrolled > 0
                                                                    ? ` / ${enrolled}`
                                                                    : " scripts"}
                                                            </span>
                                                            {enrolled > 0 && (
                                                                <span className="text-[11px] text-slate-500 tabular-nums">
                                                                    {subPct}%
                                                                </span>
                                                            )}
                                                        </div>
                                                        {enrolled > 0 && (
                                                            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                                <div
                                                                    className="h-full bg-slate-800 rounded-full"
                                                                    style={{ width: `${subPct}%` }}
                                                                />
                                                            </div>
                                                        )}
                                                        {pendingReview > 0 && (
                                                            <span className="inline-block text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded">
                                                                {pendingReview} ungraded
                                                            </span>
                                                        )}
                                                    </div>
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5">
                                                    {getStatusBadge(item)}
                                                </TableCell>

                                                <TableCell className="px-6 py-3.5 text-right">
                                                    <div className="inline-flex items-center gap-2">
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            disabled={loadingPdfExamId === item.id || (item._count?.questions || 0) === 0}
                                                            onClick={() => handleOpenExamPdf(item.id)}
                                                            title={
                                                                (item._count?.questions || 0) === 0
                                                                    ? "Add questions before exporting PDF"
                                                                    : "Export formatted exam paper to PDF"
                                                            }
                                                            className="h-8 px-2.5 rounded-lg border-indigo-200 bg-indigo-50/60 hover:bg-indigo-100 text-xs font-semibold text-indigo-700"
                                                        >
                                                            {loadingPdfExamId === item.id ? (
                                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                            ) : (
                                                                <>
                                                                    <FileText className="h-3.5 w-3.5 mr-1" />
                                                                    PDF
                                                                </>
                                                            )}
                                                        </Button>
                                                        {subs > 0 && (
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                disabled={resettingPending}
                                                                onClick={() =>
                                                                    setBulkResetTarget({
                                                                        id: item.id,
                                                                        title: item.title,
                                                                        count: subs,
                                                                        formatLabel: cat,
                                                                        kindLabel: activeHub === "ASSIGNMENT" ? "Assignment" : "Assessment",
                                                                    })
                                                                }
                                                                title={`Reset all ${subs} candidate attempt(s)`}
                                                                className="h-8 px-2.5 rounded-lg border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-xs font-semibold text-rose-700"
                                                            >
                                                                <RotateCcw className="h-3.5 w-3.5 mr-1" />
                                                                Reset All
                                                            </Button>
                                                        )}
                                                        <Button
                                                            asChild
                                                            variant="outline"
                                                            size="sm"
                                                            className="h-8 px-3 rounded-lg border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                                                        >
                                                            <Link
                                                                href={`${baseUrl}/${item.id}/results`}
                                                            >
                                                                Results
                                                            </Link>
                                                        </Button>
                                                        <Button
                                                            asChild
                                                            size="sm"
                                                            className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white"
                                                        >
                                                            <Link href={`${baseUrl}/${item.id}`}>
                                                                Manage
                                                            </Link>
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {/* STATISTICAL INSIGHTS & RESULTS ANALYTICS VIEW                             */}
            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {activeSubTab === "RESULTS" && (
                <div className="space-y-6">
                    {/* 6-Metric Core Statistical Grid */}
                    <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                        <div className="bg-white border border-slate-200 rounded-xl p-4">
                            <p className="text-xs font-medium text-slate-500">Evaluated</p>
                            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                                {resultsItems.length}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                of {filteredItems.length} total
                            </p>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-4">
                            <p className="text-xs font-medium text-slate-500">Turnout &amp; Scripts</p>
                            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                                {filteredStats.turnoutRate}%
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {filteredStats.totalSubmissions} scripts •{" "}
                                {filteredStats.uniqueStudentsCount} students
                            </p>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-4">
                            <p className="text-xs font-medium text-slate-500">Mean &amp; Median</p>
                            <p className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">
                                {filteredStats.scoredCount > 0
                                    ? `${filteredStats.avgScore}%`
                                    : "—"}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Median:{" "}
                                {filteredStats.scoredCount > 0
                                    ? `${filteredStats.medianScore}%`
                                    : "—"}
                            </p>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-4">
                            <p className="text-xs font-medium text-slate-500">Spread &amp; Std Dev</p>
                            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                                {filteredStats.scoredCount > 0
                                    ? `±${filteredStats.stdDev}%`
                                    : "—"}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {filteredStats.scoredCount > 0
                                    ? `Range: ${filteredStats.lowScore}% – ${filteredStats.highScore}%`
                                    : "No graded scripts"}
                            </p>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-4">
                            <p className="text-xs font-medium text-slate-500">Overall Pass Rate</p>
                            <p
                                className={cn(
                                    "text-2xl font-bold mt-1 tabular-nums",
                                    filteredStats.passRate >= 60
                                        ? "text-emerald-700"
                                        : filteredStats.passRate >= 45
                                            ? "text-amber-700"
                                            : "text-rose-700"
                                )}
                            >
                                {filteredStats.scoredCount > 0
                                    ? `${filteredStats.passRate}%`
                                    : "—"}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {filteredStats.passedScripts} of {filteredStats.scoredCount} passed
                            </p>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-4">
                            <p className="text-xs font-medium text-slate-500">Manual Queue</p>
                            <p
                                className={cn(
                                    "text-2xl font-bold mt-1 tabular-nums",
                                    filteredStats.pendingManualGrading > 0
                                        ? "text-amber-700"
                                        : "text-slate-900"
                                )}
                            >
                                {filteredStats.pendingManualGrading}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {filteredStats.inProgressCount > 0
                                    ? `${filteredStats.inProgressCount} in progress`
                                    : "Awaiting score review"}
                            </p>
                        </div>
                    </div>

                    {/* Analytical Panels Row 1: Grade Band Distribution + Modality & Integrity */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        {/* Score Distribution Histogram */}
                        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Score Band Distribution
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Cohort performance curve across {filteredStats.scoredCount}{" "}
                                        scored script{filteredStats.scoredCount === 1 ? "" : "s"}.
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-3 pt-1">
                                {gradeBandRows.map((band) => {
                                    const pct =
                                        filteredStats.scoredCount > 0
                                            ? Math.round(
                                                (band.count / filteredStats.scoredCount) * 100
                                            )
                                            : 0;
                                    return (
                                        <div key={band.label} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-semibold text-slate-700">
                                                    {band.label}
                                                </span>
                                                <span className="tabular-nums font-semibold text-slate-900">
                                                    {band.count}{" "}
                                                    <span className="text-slate-400 font-normal">
                                                        ({pct}%)
                                                    </span>
                                                </span>
                                            </div>
                                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className={cn(
                                                        "h-full rounded-full transition-all",
                                                        band.barClass
                                                    )}
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Format Modality Comparison + Submission Integrity */}
                        <div className="lg:col-span-6 space-y-4">
                            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Evaluation Format Comparison
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Volume, mean score, and pass rate across CBT, CBP, and CBE engines.
                                    </p>
                                </div>

                                <div className="grid grid-cols-3 gap-2.5 pt-1">
                                    {filteredStats.formatBreakdown.map((f) => (
                                        <div
                                            key={f.format}
                                            className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5"
                                        >
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-bold text-slate-900">
                                                    {f.format}
                                                </span>
                                                <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                                                    {f.count} items
                                                </span>
                                            </div>
                                            <div className="text-xs text-slate-600 space-y-0.5 pt-1 border-t border-slate-200/80">
                                                <div className="flex justify-between">
                                                    <span className="text-slate-500">Scripts</span>
                                                    <span className="font-semibold text-slate-800 tabular-nums">
                                                        {f.submissions}
                                                    </span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-slate-500">Mean</span>
                                                    <span className="font-semibold text-slate-800 tabular-nums">
                                                        {f.scoredCount > 0 ? `${f.mean}%` : "—"}
                                                    </span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-slate-500">Pass</span>
                                                    <span className="font-semibold text-emerald-700 tabular-nums">
                                                        {f.scoredCount > 0 ? `${f.pass}%` : "—"}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Submission Completion &amp; Integrity
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        How candidates finalized their sessions across recorded scripts.
                                    </p>
                                </div>

                                <div className="grid grid-cols-3 gap-2.5 text-center">
                                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                                        <span className="text-[11px] font-medium text-slate-500 block">
                                            Normal Submit
                                        </span>
                                        <span className="text-base font-bold text-emerald-700 tabular-nums mt-0.5 block">
                                            {filteredStats.normalSubmitCount}
                                        </span>
                                        <span className="text-[10px] text-slate-400 tabular-nums">
                                            {completedScriptsTotal > 0
                                                ? `${Math.round(
                                                    (filteredStats.normalSubmitCount /
                                                        completedScriptsTotal) *
                                                    100
                                                )}%`
                                                : "0%"}
                                        </span>
                                    </div>
                                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                                        <span className="text-[11px] font-medium text-slate-500 block">
                                            Time-Out Auto
                                        </span>
                                        <span className="text-base font-bold text-amber-700 tabular-nums mt-0.5 block">
                                            {filteredStats.timeoutSubmitCount}
                                        </span>
                                        <span className="text-[10px] text-slate-400 tabular-nums">
                                            {completedScriptsTotal > 0
                                                ? `${Math.round(
                                                    (filteredStats.timeoutSubmitCount /
                                                        completedScriptsTotal) *
                                                    100
                                                )}%`
                                                : "0%"}
                                        </span>
                                    </div>
                                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                                        <span className="text-[11px] font-medium text-slate-500 block">
                                            App Exit Flag
                                        </span>
                                        <span className="text-base font-bold text-rose-700 tabular-nums mt-0.5 block">
                                            {filteredStats.appExitSubmitCount}
                                        </span>
                                        <span className="text-[10px] text-slate-400 tabular-nums">
                                            {completedScriptsTotal > 0
                                                ? `${Math.round(
                                                    (filteredStats.appExitSubmitCount /
                                                        completedScriptsTotal) *
                                                    100
                                                )}%`
                                                : "0%"}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Analytical Panels Row 2: Class Breakdown & Subject Breakdown */}
                    {(filteredStats.classBreakdown.length > 0 ||
                        filteredStats.subjectBreakdown.length > 0) && (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {/* Class Performance Leaderboard */}
                                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                                    <div className="px-6 py-4 border-b border-slate-200">
                                        <h3 className="text-sm font-bold text-slate-900">
                                            Performance by Class
                                        </h3>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Turnout, mean score, and pass rate across participating classes.
                                        </p>
                                    </div>
                                    <div className="divide-y divide-slate-100 max-h-[300px] overflow-y-auto">
                                        {filteredStats.classBreakdown.map((cls) => (
                                            <div
                                                key={cls.classId}
                                                className="px-6 py-3 flex items-center justify-between gap-4 text-xs"
                                            >
                                                <div className="min-w-0">
                                                    <span className="font-bold text-slate-900 block">
                                                        {cls.className}
                                                    </span>
                                                    <span className="text-[11px] text-slate-500">
                                                        {cls.assessments} assessment
                                                        {cls.assessments === 1 ? "" : "s"} •{" "}
                                                        {cls.submissions} scripts ({cls.turnout}% turnout)
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-4 shrink-0 tabular-nums">
                                                    <div className="text-right">
                                                        <span className="text-[10px] uppercase text-slate-400 block">
                                                            Mean
                                                        </span>
                                                        <span className="font-bold text-slate-900">
                                                            {cls.scoredCount > 0 ? `${cls.mean}%` : "—"}
                                                        </span>
                                                    </div>
                                                    <div className="text-right">
                                                        <span className="text-[10px] uppercase text-slate-400 block">
                                                            Pass
                                                        </span>
                                                        <span
                                                            className={cn(
                                                                "font-bold",
                                                                cls.pass >= 60
                                                                    ? "text-emerald-700"
                                                                    : cls.pass >= 45
                                                                        ? "text-amber-700"
                                                                        : "text-rose-700"
                                                            )}
                                                        >
                                                            {cls.scoredCount > 0 ? `${cls.pass}%` : "—"}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Subject Performance Leaderboard */}
                                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                                    <div className="px-6 py-4 border-b border-slate-200">
                                        <h3 className="text-sm font-bold text-slate-900">
                                            Performance by Subject
                                        </h3>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Ranked by mean score to highlight strong and at-risk subjects.
                                        </p>
                                    </div>
                                    <div className="divide-y divide-slate-100 max-h-[300px] overflow-y-auto">
                                        {filteredStats.subjectBreakdown.map((subj) => (
                                            <div
                                                key={subj.subjectName}
                                                className="px-6 py-3 flex items-center justify-between gap-4 text-xs"
                                            >
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-bold text-slate-900 truncate">
                                                            {subj.subjectName}
                                                        </span>
                                                        {subj.scoredCount > 0 && subj.mean < 50 && (
                                                            <span className="px-1.5 py-0.2 rounded bg-rose-50 border border-rose-200 text-[10px] font-semibold text-rose-700 shrink-0">
                                                                Needs Attention
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="text-[11px] text-slate-500">
                                                        {subj.assessments} assessment
                                                        {subj.assessments === 1 ? "" : "s"} •{" "}
                                                        {subj.submissions} scripts
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-4 shrink-0 tabular-nums">
                                                    <div className="text-right">
                                                        <span className="text-[10px] uppercase text-slate-400 block">
                                                            Mean
                                                        </span>
                                                        <span className="font-bold text-slate-900">
                                                            {subj.scoredCount > 0
                                                                ? `${subj.mean}%`
                                                                : "—"}
                                                        </span>
                                                    </div>
                                                    <div className="text-right">
                                                        <span className="text-[10px] uppercase text-slate-400 block">
                                                            Pass
                                                        </span>
                                                        <span
                                                            className={cn(
                                                                "font-bold",
                                                                subj.pass >= 60
                                                                    ? "text-emerald-700"
                                                                    : subj.pass >= 45
                                                                        ? "text-amber-700"
                                                                        : "text-rose-700"
                                                            )}
                                                        >
                                                            {subj.scoredCount > 0
                                                                ? `${subj.pass}%`
                                                                : "—"}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                    {/* Detailed Per-Assessment Statistical Register */}
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">
                                    Assessment Statistical Register ({resultsItems.length})
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Granular central tendency, score spread, and pass metrics per assessment.
                                </p>
                            </div>

                            <select
                                value={resultsSort}
                                onChange={(e) => setResultsSort(e.target.value as any)}
                                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 self-start sm:self-auto"
                            >
                                <option value="RECENT">Sort: Most Recent</option>
                                <option value="HIGH_MEAN">Sort: Highest Mean Score</option>
                                <option value="LOW_MEAN">Sort: Lowest Mean Score</option>
                                <option value="SUBMISSIONS">Sort: Most Submissions</option>
                            </select>
                        </div>

                        {resultsItems.length === 0 ? (
                            <div className="py-14 px-6 text-center">
                                <p className="text-sm font-semibold text-slate-700">
                                    No recorded submissions for this view yet
                                </p>
                                <p className="text-xs text-slate-500 mt-1">
                                    Statistical distributions populate automatically as students turn in scripts.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50 hover:bg-slate-50 border-b border-slate-200">
                                            <TableHead className="px-6 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                                Assessment
                                            </TableHead>
                                            <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                                Scripts
                                            </TableHead>
                                            <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                                Mean / Median
                                            </TableHead>
                                            <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                                Low – High
                                            </TableHead>
                                            <TableHead className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                                Pass Rate
                                            </TableHead>
                                            <TableHead className="px-6 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 text-right">
                                                Action
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody className="divide-y divide-slate-100 bg-white">
                                        {resultsItems.map(
                                            ({
                                                item,
                                                cat,
                                                mean,
                                                median,
                                                high,
                                                low,
                                                passRate,
                                                pendingReview,
                                                scoredCount,
                                            }) => {
                                                const enrolled = item.class._count?.students || 0;
                                                const subCount = item._count.submissions || 0;
                                                return (
                                                    <TableRow
                                                        key={item.id}
                                                        className="hover:bg-slate-50/70 transition-colors"
                                                    >
                                                        <TableCell className="px-6 py-3.5">
                                                            <span className="text-sm font-bold text-slate-900 block">
                                                                {item.title}
                                                            </span>
                                                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                                {getFormatBadge(cat)}
                                                                <span className="text-xs text-slate-600 font-medium">
                                                                    {item.subject.name} •{" "}
                                                                    {item.class.name}
                                                                </span>
                                                            </div>
                                                        </TableCell>

                                                        <TableCell className="px-4 py-3.5 text-xs tabular-nums">
                                                            <span className="font-semibold text-slate-900 block">
                                                                {subCount}
                                                                {enrolled > 0
                                                                    ? ` / ${enrolled}`
                                                                    : ""}
                                                            </span>
                                                            {pendingReview > 0 && (
                                                                <span className="text-[11px] font-semibold text-amber-700">
                                                                    {pendingReview} pending review
                                                                </span>
                                                            )}
                                                        </TableCell>

                                                        <TableCell className="px-4 py-3.5 text-xs tabular-nums">
                                                            <span className="font-bold text-slate-900 block">
                                                                {scoredCount > 0
                                                                    ? `${mean}%`
                                                                    : "—"}
                                                            </span>
                                                            <span className="text-[11px] text-slate-500">
                                                                Median:{" "}
                                                                {scoredCount > 0
                                                                    ? `${median}%`
                                                                    : "—"}
                                                            </span>
                                                        </TableCell>

                                                        <TableCell className="px-4 py-3.5 text-xs font-medium text-slate-700 tabular-nums">
                                                            {scoredCount > 0
                                                                ? `${low}% – ${high}%`
                                                                : "—"}
                                                        </TableCell>

                                                        <TableCell className="px-4 py-3.5 text-xs tabular-nums">
                                                            <span
                                                                className={cn(
                                                                    "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold",
                                                                    scoredCount === 0
                                                                        ? "bg-slate-100 text-slate-500 border-slate-200"
                                                                        : passRate >= 60
                                                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                                            : passRate >= 45
                                                                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                                                                : "bg-rose-50 text-rose-700 border-rose-200"
                                                                )}
                                                            >
                                                                {scoredCount > 0
                                                                    ? `${passRate}%`
                                                                    : "Ungraded"}
                                                            </span>
                                                        </TableCell>

                                                        <TableCell className="px-6 py-3.5 text-right">
                                                            <Button
                                                                asChild
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-8 px-3 rounded-lg border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                                                            >
                                                                <Link
                                                                    href={`${baseUrl}/${item.id}/results`}
                                                                >
                                                                    Inspect Sheet
                                                                </Link>
                                                            </Button>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            }
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {pdfPaperExam && (
                <ExamPdfExportModal
                    isOpen={Boolean(pdfPaperExam)}
                    onClose={() => setPdfPaperExam(null)}
                    exam={pdfPaperExam}
                />
            )}

            <ConfirmModal
                isOpen={Boolean(bulkResetTarget)}
                onClose={() => setBulkResetTarget(null)}
                variant="destructive"
                loading={resettingPending}
                confirmText={bulkResetTarget ? `Reset All (${bulkResetTarget.count})` : "Reset All"}
                title="Reset All Student Attempts"
                description={
                    bulkResetTarget
                        ? `Permanently reset all ${bulkResetTarget.count} student attempt(s) for "${bulkResetTarget.title}" (${bulkResetTarget.formatLabel} ${bulkResetTarget.kindLabel})? Affected candidates will have to retake from scratch.`
                        : ""
                }
                onConfirm={() => {
                    if (!bulkResetTarget) return;
                    const target = bulkResetTarget;
                    setBulkResetTarget(null);
                    startResetTransition(async () => {
                        const res = await resetBulkAttempts({
                            examId: target.id,
                            mode: "ALL",
                        });
                        if (res.success) {
                            setClearedExamIds((prev) => new Set([...prev, target.id]));
                            toast.success(`${res.resetCount} student attempt(s) reset for "${target.title}".`);
                            router.refresh();
                        } else {
                            toast.error(res.error || "Failed to reset assessment attempts.");
                        }
                    });
                }}
            />
        </div>
    );
}
