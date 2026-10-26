"use client";

import { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { 
    BookOpen, Users, ArrowRight, ArrowLeft, PlusCircle, Eye, FileText, Clock, 
    CheckCircle2, XCircle, Monitor, FlaskConical, Layers, BarChart3, 
    Search, SlidersHorizontal, Sparkles, Calendar, GraduationCap, Award, 
    ArrowUpRight, Check, FileUp, TrendingUp, FolderCheck, BookOpenCheck,
    ClipboardCheck, AlertCircle, RefreshCw, ChevronRight, X, PlayCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { createExam } from "@/app/actions/cbt";
import { resolveAssessmentCategory, extractCbeScores } from "@/lib/cbt-category";

export function getAssessmentCategory(item: { assessmentType?: string | null; allowFileUpload?: boolean; questions?: any[] }): "CBT" | "CBP" | "CBE" {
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
        id: string;
        score: number | null;
        percentage: number | null;
        status: string;
        studentId: string;
        submittedAt: string | Date | null;
    }[];
}

interface ClassOption {
    id: string;
    name: string;
    arms?: { id: string; name: string }[];
    subjects?: { id: string; name: string }[];
}

interface SessionOption {
    id: string;
    name: string;
    startDate?: string | Date;
    endDate?: string | Date;
}

interface TermOption {
    id: string;
    name: string;
    sessionId?: string;
    startDate?: string | Date;
    endDate?: string | Date;
}

interface AssessmentHubClientProps {
    role: "ADMIN" | "TEACHER" | "SUPERADMIN" | "CLASS_TEACHER";
    baseUrl: string; // e.g. "/admin/cbt" or "/teacher/cbt"
    classes: ClassOption[];
    sessions: SessionOption[];
    terms: TermOption[];
    assignments: AssessmentRecord[];
    testExams: AssessmentRecord[];
    initialHub?: "ASSIGNMENT" | "TEST_EXAM";
    initialTab?: "MANAGE" | "RESULTS";
}

export function AssessmentHubClient({
    role,
    baseUrl,
    classes,
    sessions,
    terms,
    assignments,
    testExams,
    initialHub = "ASSIGNMENT",
    initialTab = "MANAGE"
}: AssessmentHubClientProps) {
    const router = useRouter();
    const searchParams = useSearchParams();

    // Active Sub-Hub & Sub-Tab State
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

    // In-memory Filter States (Instant zero-latency filtering across preloaded datasets)
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedClassId, setSelectedClassId] = useState(searchParams.get("classId") || "all");
    const [selectedSessionId, setSelectedSessionId] = useState(searchParams.get("sessionId") || "all");
    const [selectedTermId, setSelectedTermId] = useState(searchParams.get("termId") || "all");
    const [selectedStatus, setSelectedStatus] = useState<string>("all");
    const [selectedType, setSelectedType] = useState<string>("all"); // For test/exam: CBT, CBP, CBE

    // Quick Create Modal States
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [createHubTarget, setCreateHubTarget] = useState<"ASSIGNMENT" | "TEST_EXAM">("ASSIGNMENT");
    const [isSubmittingQuick, startQuickTransition] = useTransition();

    // Quick Create Form Fields
    const [quickTitle, setQuickTitle] = useState("");
    const [quickClassId, setQuickClassId] = useState("");
    const [quickSubjectId, setQuickSubjectId] = useState("");
    const [quickDuration, setQuickDuration] = useState(1440); // default 1 day for assignment
    const [quickTotalScore, setQuickTotalScore] = useState(20);
    const [quickCbeCbtScore, setQuickCbeCbtScore] = useState(10);
    const [quickCbePracticalScore, setQuickCbePracticalScore] = useState(10);
    const [quickFormat, setQuickFormat] = useState<"CBT" | "CBP" | "CBE">("CBT");
    const [quickInstructions, setQuickInstructions] = useState("");

    // Sync URL shallowly without triggering Next.js server re-renders
    const switchHub = (hub: "ASSIGNMENT" | "TEST_EXAM", tab: "MANAGE" | "RESULTS" = "MANAGE") => {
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

    // Calculate aggregated metrics for Assignment Hub
    const assignmentStats = useMemo(() => {
        const totalCount = assignments.length;
        const now = new Date();
        const activeCount = assignments.filter(a => {
            const start = new Date(a.startAt);
            const end = new Date(a.endAt);
            return a.status === "ACTIVE" || (a.status === "PUBLISHED" && start <= now && end >= now);
        }).length;

        const totalSubmissions = assignments.reduce((sum, a) => sum + (a._count.submissions || 0), 0);
        
        // Calculate average score across all assignment submissions
        let scoreSum = 0;
        let scoreCount = 0;
        assignments.forEach(a => {
            if (a.submissions && a.submissions.length > 0) {
                a.submissions.forEach(s => {
                    if (typeof s.percentage === "number" && !isNaN(s.percentage)) {
                        scoreSum += s.percentage;
                        scoreCount++;
                    }
                });
            }
        });
        const avgScore = scoreCount > 0 ? Math.round(scoreSum / scoreCount) : 0;

        // Submissions rate across assignments
        let totalEligibleStudents = 0;
        assignments.forEach(a => {
            const enrolled = a.class._count?.students || 0;
            if (enrolled > 0) totalEligibleStudents += enrolled;
        });
        const submissionRate = totalEligibleStudents > 0 
            ? Math.min(100, Math.round((totalSubmissions / totalEligibleStudents) * 100))
            : (totalSubmissions > 0 ? 100 : 0);

        return { totalCount, activeCount, totalSubmissions, avgScore, submissionRate };
    }, [assignments]);

    // Calculate aggregated metrics for Test/Exam Hub
    const testExamStats = useMemo(() => {
        const totalCount = testExams.length;
        const now = new Date();
        const activeCount = testExams.filter(e => {
            const start = new Date(e.startAt);
            const end = new Date(e.endAt);
            return e.status === "ACTIVE" || (e.status === "PUBLISHED" && start <= now && end >= now);
        }).length;

        const totalSubmissions = testExams.reduce((sum, e) => sum + (e._count.submissions || 0), 0);
        
        let scoreSum = 0;
        let scoreCount = 0;
        let passedCount = 0;
        testExams.forEach(e => {
            const passMark = e.passMark ?? 50;
            if (e.submissions && e.submissions.length > 0) {
                e.submissions.forEach(s => {
                    if (typeof s.percentage === "number" && !isNaN(s.percentage)) {
                        scoreSum += s.percentage;
                        scoreCount++;
                        if (s.percentage >= passMark) passedCount++;
                    }
                });
            }
        });
        const avgScore = scoreCount > 0 ? Math.round(scoreSum / scoreCount) : 0;
        const passRate = scoreCount > 0 ? Math.round((passedCount / scoreCount) * 100) : 0;

        return { totalCount, activeCount, totalSubmissions, avgScore, passRate };
    }, [testExams]);

    // Filter current dataset in memory
    const activeDataset = activeHub === "ASSIGNMENT" ? assignments : testExams;

    const filteredItems = useMemo(() => {
        return activeDataset.filter(item => {
            // Search query
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const titleMatch = item.title.toLowerCase().includes(q);
                const subjectMatch = item.subject.name.toLowerCase().includes(q);
                const classMatch = item.class.name.toLowerCase().includes(q);
                if (!titleMatch && !subjectMatch && !classMatch) return false;
            }

            // Class Filter
            if (selectedClassId !== "all" && item.classId !== selectedClassId) {
                return false;
            }

            // Status Filter
            if (selectedStatus !== "all" && item.status !== selectedStatus) {
                return false;
            }

            // Format / Category Filter (Active for both Assignment Hub and Test/Exam Hub)
            if (selectedType !== "all") {
                const itemCat = getAssessmentCategory(item);
                if (itemCat !== selectedType.toUpperCase()) return false;
            }

            return true;
        });
    }, [activeDataset, searchQuery, selectedClassId, selectedStatus, selectedType]);

    // Items with submissions for Results Analytics
    const resultsItems = useMemo(() => {
        return filteredItems.filter(item => (item._count.submissions || 0) > 0);
    }, [filteredItems]);

    // Handle Quick Create
    const handleQuickCreate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!quickTitle.trim() || !quickClassId || !quickSubjectId) {
            toast.error("Please fill in all required fields (Title, Class, Subject)");
            return;
        }

        const now = new Date();
        const startAt = now.toISOString();
        const endAt = new Date(now.getTime() + quickDuration * 60 * 1000).toISOString();

        startQuickTransition(async () => {
            const isAssignment = createHubTarget === "ASSIGNMENT";
            const finalType = isAssignment ? `ASSIGNMENT_${quickFormat}` : quickFormat;
            const isCbe = quickFormat === "CBE";
            const finalScore = isCbe ? (Number(quickCbeCbtScore) + Number(quickCbePracticalScore)) : quickTotalScore;

            const res = await createExam({
                title: quickTitle.trim(),
                subjectId: quickSubjectId,
                classId: quickClassId,
                totalScore: finalScore,
                cbtScore: isCbe ? Number(quickCbeCbtScore) : undefined,
                practicalScore: isCbe ? Number(quickCbePracticalScore) : undefined,
                duration: quickDuration,
                startAt,
                endAt,
                instructions: quickInstructions.trim() || null,
                assessmentType: finalType,
                allowFileUpload: quickFormat === "CBP" || quickFormat === "CBE",
            });

            if (res.success && res.exam) {
                toast.success(`${isAssignment ? "Assignment" : "Exam"} created successfully!`);
                setIsCreateModalOpen(false);
                setQuickTitle("");
                router.refresh();
                router.push(`${baseUrl}/${res.exam.id}`);
            } else {
                toast.error(res.error || "Failed to create assessment");
            }
        });
    };

    // Helper for status badge
    const getStatusBadge = (status: string) => {
        const config: Record<string, { label: string; className: string }> = {
            DRAFT: { label: "Draft", className: "text-slate-500 bg-slate-100 border-slate-200" },
            PUBLISHED: { label: "Published", className: "text-blue-700 bg-blue-50 border-blue-200" },
            ACTIVE: { label: "Active Now", className: "text-emerald-700 bg-emerald-50 border-emerald-200 animate-pulse" },
            CLOSED: { label: "Closed", className: "text-rose-700 bg-rose-50 border-rose-200" },
        };
        const s = config[status] || { label: status, className: "text-slate-500 bg-slate-100 border-slate-200" };
        return (
            <span className={cn("text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border tracking-wider", s.className)}>
                {s.label}
            </span>
        );
    };

    const hasActiveFilters = searchQuery !== "" || selectedClassId !== "all" || selectedStatus !== "all" || selectedType !== "all";
    const resetFilters = () => {
        setSearchQuery("");
        setSelectedClassId("all");
        setSelectedStatus("all");
        setSelectedType("all");
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500 pb-16">
            {/* Top Page Header & Fast Status Banner */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <Button 
                            asChild
                            variant="outline"
                            size="sm"
                            className="h-7 px-2.5 rounded-lg border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 shadow-sm flex items-center gap-1"
                        >
                            <Link href={baseUrl === "/admin/cbt" ? "/admin" : "/teacher"}>
                                <ArrowLeft className="h-3 w-3" /> Back to Dashboard
                            </Link>
                        </Button>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-slate-900 text-white shadow-sm">
                            <Monitor className="h-3 w-3 text-secondary" />
                            Assessment Hub
                        </span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900 uppercase tracking-tight">
                        Unified Assessment Hub
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 font-medium">
                        Seamlessly create, manage, and inspect results for <span className="text-emerald-600 font-bold">Assignments</span> and <span className="text-indigo-600 font-bold">Tests & Exams</span>.
                    </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                    <Button 
                        asChild
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs uppercase tracking-wider h-10 px-4 shadow-sm transition-all flex items-center gap-1.5"
                    >
                        <Link href={`${baseUrl}/create?hub=ASSIGNMENT`}>
                            <PlusCircle className="h-3.5 w-3.5 mr-1" /> New Assignment
                        </Link>
                    </Button>
                    <Button 
                        asChild
                        className="bg-slate-900 hover:bg-primary text-white font-bold rounded-xl text-xs uppercase tracking-wider h-10 px-4 shadow-sm transition-all flex items-center gap-1.5"
                    >
                        <Link href={`${baseUrl}/create?hub=TEST_EXAM`}>
                            <PlusCircle className="h-3.5 w-3.5 mr-1" /> New Test / Exam
                        </Link>
                    </Button>
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {/* THE TWO DISTINCT CARD MODALS (SUB-HUB SWITCHERS)                           */}
            {/* ══════════════════════════════════════════════════════════════════════════ */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* ── CARD MODAL 1: ASSIGNMENT HUB ── */}
                <div 
                    onClick={() => { if (activeHub !== "ASSIGNMENT") switchHub("ASSIGNMENT", "MANAGE"); }}
                    className={cn(
                        "relative rounded-3xl p-6 transition-all duration-300 border-2 select-none",
                        activeHub === "ASSIGNMENT"
                            ? "border-emerald-500 bg-gradient-to-br from-white via-white to-emerald-50/50 shadow-xl shadow-emerald-500/10 ring-4 ring-emerald-500/10"
                            : "border-slate-200/80 bg-white hover:border-emerald-300 hover:shadow-md cursor-pointer opacity-90 hover:opacity-100"
                    )}
                >
                    {/* Active Hub Pill / Header Badge */}
                    <div className="flex items-center justify-between gap-2 mb-4">
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                                Sub-Hub 01
                            </span>
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                CBT • CBE • CBP Assignments
                            </span>
                        </div>
                        {activeHub === "ASSIGNMENT" ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-emerald-600 text-white shadow-sm">
                                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                                Active Hub
                            </span>
                        ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-emerald-600 transition-colors">
                                Click to Activate Hub
                            </span>
                        )}
                    </div>

                    {/* Card Title & Icon */}
                    <div className="flex items-start gap-4 mb-5">
                        <div className={cn(
                            "h-14 w-14 rounded-2xl flex items-center justify-center shrink-0 shadow-md transition-transform",
                            activeHub === "ASSIGNMENT" 
                                ? "bg-emerald-600 text-white shadow-emerald-600/30 scale-105" 
                                : "bg-emerald-100 text-emerald-700"
                        )}>
                            <BookOpenCheck className="h-7 w-7" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase leading-tight">
                                Assignment Hub
                            </h2>
                            <p className="text-xs text-slate-500 font-medium mt-1 leading-relaxed">
                                Create and supervise homework, coursework, and take-home practical projects with student answer sheets and attachment uploads.
                            </p>
                        </div>
                    </div>

                    {/* Real-Time Preloaded Metrics Ribbon */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-2xl bg-slate-50/80 border border-slate-100 mb-5">
                        <div className="flex flex-col">
                            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Assignments</span>
                            <span className="text-base font-black text-slate-900 mt-0.5">{assignmentStats.totalCount}</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Active Now</span>
                            <span className="text-base font-black text-emerald-600 mt-0.5">{assignmentStats.activeCount}</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Submissions</span>
                            <span className="text-base font-black text-slate-900 mt-0.5">{assignmentStats.totalSubmissions}</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Avg Score</span>
                            <span className="text-base font-black text-teal-600 mt-0.5">
                                {assignmentStats.avgScore > 0 ? `${assignmentStats.avgScore}%` : "--"}
                            </span>
                        </div>
                    </div>

                    {/* Sub-Tab Navigation inside Card */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
                        <div className="inline-flex p-1 bg-slate-100 rounded-xl gap-1">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    switchHub("ASSIGNMENT", "MANAGE");
                                }}
                                className={cn(
                                    "px-3.5 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-lg transition-all",
                                    activeHub === "ASSIGNMENT" && activeSubTab === "MANAGE"
                                        ? "bg-emerald-600 text-white shadow-sm"
                                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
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
                                    "px-3.5 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-lg transition-all flex items-center gap-1.5",
                                    activeHub === "ASSIGNMENT" && activeSubTab === "RESULTS"
                                        ? "bg-emerald-600 text-white shadow-sm"
                                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                                )}
                            >
                                <BarChart3 className="h-3 w-3" /> Results Analytics
                            </button>
                        </div>

                        <Button 
                            asChild
                            variant="outline"
                            size="sm"
                            onClick={(e) => e.stopPropagation()}
                            className="h-8 text-[11px] font-bold uppercase tracking-wider text-emerald-700 border-emerald-200 hover:bg-emerald-50 rounded-xl"
                        >
                            <Link href={`${baseUrl}/create?hub=ASSIGNMENT`}>
                                <PlusCircle className="h-3 w-3 mr-1" /> Add
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* ── CARD MODAL 2: TEST / EXAM HUB ── */}
                <div 
                    onClick={() => { if (activeHub !== "TEST_EXAM") switchHub("TEST_EXAM", "MANAGE"); }}
                    className={cn(
                        "relative rounded-3xl p-6 transition-all duration-300 border-2 select-none",
                        activeHub === "TEST_EXAM"
                            ? "border-indigo-500 bg-gradient-to-br from-white via-white to-indigo-50/50 shadow-xl shadow-indigo-500/10 ring-4 ring-indigo-500/10"
                            : "border-slate-200/80 bg-white hover:border-indigo-300 hover:shadow-md cursor-pointer opacity-90 hover:opacity-100"
                    )}
                >
                    {/* Active Hub Pill / Header Badge */}
                    <div className="flex items-center justify-between gap-2 mb-4">
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800">
                                Sub-Hub 02
                            </span>
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                CBT • CBE • CBP Tests & Exams
                            </span>
                        </div>
                        {activeHub === "TEST_EXAM" ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-indigo-600 text-white shadow-sm">
                                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                                Active Hub
                            </span>
                        ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-indigo-600 transition-colors">
                                Click to Activate Hub
                            </span>
                        )}
                    </div>

                    {/* Card Title & Icon */}
                    <div className="flex items-start gap-4 mb-5">
                        <div className={cn(
                            "h-14 w-14 rounded-2xl flex items-center justify-center shrink-0 shadow-md transition-transform",
                            activeHub === "TEST_EXAM" 
                                ? "bg-indigo-600 text-white shadow-indigo-600/30 scale-105" 
                                : "bg-indigo-100 text-indigo-700"
                        )}>
                            <Monitor className="h-7 w-7" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase leading-tight">
                                Test & Exam Hub
                            </h2>
                            <p className="text-xs text-slate-500 font-medium mt-1 leading-relaxed">
                                Configure timed computer-based tests, terminal examinations, practical exams, and automatic objective scoring engines.
                            </p>
                        </div>
                    </div>

                    {/* Real-Time Preloaded Metrics Ribbon */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-2xl bg-slate-50/80 border border-slate-100 mb-5">
                        <div className="flex flex-col">
                            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Tests & Exams</span>
                            <span className="text-base font-black text-slate-900 mt-0.5">{testExamStats.totalCount}</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Active Now</span>
                            <span className="text-base font-black text-indigo-600 mt-0.5">{testExamStats.activeCount}</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Candidates</span>
                            <span className="text-base font-black text-slate-900 mt-0.5">{testExamStats.totalSubmissions}</span>
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Pass Rate</span>
                            <span className="text-base font-black text-violet-600 mt-0.5">
                                {testExamStats.passRate > 0 ? `${testExamStats.passRate}%` : "--"}
                            </span>
                        </div>
                    </div>

                    {/* Sub-Tab Navigation inside Card */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
                        <div className="inline-flex p-1 bg-slate-100 rounded-xl gap-1">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    switchHub("TEST_EXAM", "MANAGE");
                                }}
                                className={cn(
                                    "px-3.5 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-lg transition-all",
                                    activeHub === "TEST_EXAM" && activeSubTab === "MANAGE"
                                        ? "bg-indigo-600 text-white shadow-sm"
                                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                                )}
                            >
                                Manage Tests & Exams
                            </button>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    switchHub("TEST_EXAM", "RESULTS");
                                }}
                                className={cn(
                                    "px-3.5 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-lg transition-all flex items-center gap-1.5",
                                    activeHub === "TEST_EXAM" && activeSubTab === "RESULTS"
                                        ? "bg-indigo-600 text-white shadow-sm"
                                        : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                                )}
                            >
                                <BarChart3 className="h-3 w-3" /> Results Analytics
                            </button>
                        </div>

                        <Button 
                            asChild
                            variant="outline"
                            size="sm"
                            className="h-8 text-[11px] font-bold uppercase tracking-wider text-indigo-700 border-indigo-200 hover:bg-indigo-50 rounded-xl"
                        >
                            <Link href={`${baseUrl}/create?hub=TEST_EXAM`}>
                                <PlusCircle className="h-3 w-3 mr-1" /> Add
                            </Link>
                        </Button>
                    </div>
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {/* FAST IN-MEMORY FILTER TOOLBAR (ZERO SERVER ROUNDTRIPS)                    */}
            {/* ══════════════════════════════════════════════════════════════════════════ */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
                <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                    {/* Search Bar */}
                    <div className="relative flex-1 min-w-[240px]">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                            placeholder={`Search ${activeHub === "ASSIGNMENT" ? "assignments" : "exams"} by title, subject, or class...`}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-10 h-10 rounded-xl border-slate-200 text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus-visible:ring-primary/20"
                        />
                        {searchQuery && (
                            <button 
                                onClick={() => setSearchQuery("")}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        )}
                    </div>

                    {/* Filter Dropdowns */}
                    <div className="flex items-center gap-2 flex-wrap">
                        {/* Class Filter */}
                        <select
                            value={selectedClassId}
                            onChange={(e) => setSelectedClassId(e.target.value)}
                            aria-label="Filter by class"
                            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            <option value="all">All Classes</option>
                            {classes.map(c => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>

                        {/* Status Filter */}
                        <select
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                            aria-label="Filter by status"
                            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            <option value="all">All Statuses</option>
                            <option value="ACTIVE">Active Now</option>
                            <option value="PUBLISHED">Published</option>
                            <option value="DRAFT">Draft</option>
                            <option value="CLOSED">Closed</option>
                        </select>

                        {/* Assessment Format / Category Filter (Active for both Assignment & Test/Exam Hubs) */}
                        <select
                            value={selectedType}
                            onChange={(e) => setSelectedType(e.target.value)}
                            aria-label="Filter by assessment format"
                            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            <option value="all">All Formats</option>
                            <option value="CBT">CBT Objective (MCQ)</option>
                            <option value="CBP">CBP Practical Tasks</option>
                            <option value="CBE">CBE Combined (MCQ + Practical)</option>
                        </select>

                        {hasActiveFilters && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={resetFilters}
                                className="h-10 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold rounded-xl px-3"
                            >
                                Reset Filters
                            </Button>
                        )}
                    </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 pt-2 border-t border-slate-100 flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-700">
                            {activeSubTab === "MANAGE" ? "Active Manage View" : "Active Results View"}:
                        </span>
                        <span className="uppercase font-black text-slate-900">
                            {activeHub === "ASSIGNMENT" ? "Assignment Hub" : "Test & Exam Hub"}
                        </span>
                        <span>•</span>
                        <span>Showing {filteredItems.length} of {activeDataset.length} items</span>
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                            Instant In-Memory Mode
                        </span>
                    </div>
                </div>
            </div>

            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {/* VIEW 1: ASSIGNMENT HUB — MANAGE VIEW                                      */}
            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {activeHub === "ASSIGNMENT" && activeSubTab === "MANAGE" && (
                <div className="space-y-4">
                    {filteredItems.map(item => {
                        const enrolledStudents = item.class._count?.students || 0;
                        const submissionsCount = item._count.submissions || 0;
                        const subPercentage = enrolledStudents > 0 
                            ? Math.min(100, Math.round((submissionsCount / enrolledStudents) * 100))
                            : 0;

                        const activeArmNames = item.targetArmIds && item.targetArmIds.length > 0 && item.class.arms
                            ? item.class.arms.filter(a => item.targetArmIds!.includes(a.id)).map(a => a.name).join(", ")
                            : (item.classArm?.name || "All Arms");

                        const dueDate = new Date(item.endAt).toLocaleDateString("en-GB", {
                            day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
                        });

                        return (
                            <Card 
                                key={item.id} 
                                className="overflow-hidden border-slate-200/90 border hover:border-emerald-500 transition-all group shadow-sm hover:shadow-md bg-white rounded-2xl"
                            >
                                <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-5">
                                    <div className="flex items-start gap-4">
                                        <div className="h-12 w-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-all shadow-sm">
                                            <BookOpenCheck className="h-6 w-6" />
                                        </div>
                                        <div className="space-y-1.5 flex-1 min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h3 className="text-base font-black text-slate-900 group-hover:text-emerald-700 transition-colors uppercase leading-tight">
                                                    {item.title}
                                                </h3>
                                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-teal-700 bg-teal-50 border-teal-200 flex items-center gap-1">
                                                    <BookOpenCheck className="h-3 w-3 text-teal-600" /> Assignment
                                                </span>
                                                {getAssessmentCategory(item) === "CBP" ? (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-purple-700 bg-purple-50 border-purple-200 flex items-center gap-1">
                                                        <FlaskConical className="h-3 w-3 text-purple-600" /> CBP Practical
                                                    </span>
                                                ) : getAssessmentCategory(item) === "CBE" ? (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-indigo-700 bg-indigo-50 border-indigo-200 flex items-center gap-1">
                                                        <Layers className="h-3 w-3 text-indigo-600" /> CBE Combined
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-blue-700 bg-blue-50 border-blue-200 flex items-center gap-1">
                                                        <Monitor className="h-3 w-3 text-blue-600" /> CBT Objective
                                                    </span>
                                                )}
                                                {getStatusBadge(item.status)}
                                            </div>

                                            {/* Details Badges */}
                                            <div className="flex items-center gap-2.5 flex-wrap text-slate-500 font-bold text-xs">
                                                <span className="flex items-center gap-1 text-slate-700">
                                                    <BookOpen className="h-3.5 w-3.5 text-emerald-600" />
                                                    {item.subject.name}
                                                </span>
                                                <span className="text-slate-300">•</span>
                                                <span className="flex items-center gap-1 text-slate-700">
                                                    <Users className="h-3.5 w-3.5 text-slate-400" />
                                                    {item.class.name} ({activeArmNames})
                                                </span>
                                                <span className="text-slate-300">•</span>
                                                <span className="flex items-center gap-1 text-slate-600">
                                                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                                    Due: {dueDate}
                                                </span>
                                                <span className="text-slate-300">•</span>
                                                {(() => {
                                                    const itemCat = getAssessmentCategory(item);
                                                    const cbeScores = itemCat === "CBE" ? extractCbeScores(item) : null;
                                                    return (
                                                        <span className="text-[11px] font-black uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                                                            {item._count.questions} {itemCat === "CBP" ? "Tasks" : itemCat === "CBE" ? "Tasks / Qs" : "Questions"} • {item.totalScore} Pts
                                                            {cbeScores && (
                                                                <span className="text-emerald-950 font-bold ml-1">
                                                                    (MCQ: {cbeScores.cbtScore} • Prac: {cbeScores.practicalScore})
                                                                </span>
                                                            )}
                                                        </span>
                                                    );
                                                })()}
                                            </div>

                                            {/* Student Submission Progress */}
                                            <div className="pt-1 flex items-center gap-3 max-w-md">
                                                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                    <div 
                                                        className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                                                        style={{ width: `${subPercentage}%` }}
                                                    />
                                                </div>
                                                <span className="text-[11px] font-black text-slate-700 shrink-0">
                                                    {submissionsCount} {enrolledStudents > 0 ? `/ ${enrolledStudents}` : "submitted"} ({subPercentage}%)
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex items-center gap-2 self-end md:self-center shrink-0 flex-wrap">
                                        <Button 
                                            asChild
                                            variant="outline"
                                            className="h-9 px-3.5 text-[11px] font-bold uppercase tracking-wider rounded-xl text-slate-700 hover:text-emerald-700 border-slate-200 hover:border-emerald-300"
                                        >
                                            <Link href={`${baseUrl}/${item.id}/results`}>
                                                <BarChart3 className="h-3.5 w-3.5 mr-1.5" /> Results
                                            </Link>
                                        </Button>

                                        <Button 
                                            asChild
                                            className="h-9 px-4 text-[11px] font-bold uppercase tracking-wider rounded-xl bg-slate-900 hover:bg-emerald-600 text-white shadow-sm transition-all"
                                        >
                                            <Link href={`${baseUrl}/${item.id}`}>
                                                Manage <ArrowRight className="h-3.5 w-3.5 ml-1" />
                                            </Link>
                                        </Button>
                                    </div>
                                </div>
                            </Card>
                        );
                    })}

                    {filteredItems.length === 0 && (
                        <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-14 text-center space-y-3">
                            <div className="h-14 w-14 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-2">
                                <BookOpenCheck className="h-7 w-7" />
                            </div>
                            <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">
                                No assignments found
                            </h3>
                            <p className="text-xs text-slate-500 max-w-md mx-auto font-medium">
                                No assignments match your active search or filters. Create homework or take-home projects to engage your students.
                            </p>
                            <Button 
                                asChild
                                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs uppercase tracking-wider h-10 px-5 shadow-sm mt-2"
                            >
                                <Link href={`${baseUrl}/create?hub=ASSIGNMENT`}>
                                    <PlusCircle className="h-3.5 w-3.5 mr-1.5" /> Create First Assignment
                                </Link>
                            </Button>
                        </div>
                    )}
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {/* VIEW 2: ASSIGNMENT HUB — DEDICATED RESULTS ANALYTICS                      */}
            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {activeHub === "ASSIGNMENT" && activeSubTab === "RESULTS" && (
                <div className="space-y-6">
                    {/* Analytics Overview Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex items-center gap-3">
                            <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                                <ClipboardCheck className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Assessed Assignments</p>
                                <p className="text-xl font-black text-slate-900">{resultsItems.length}</p>
                            </div>
                        </Card>

                        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex items-center gap-3">
                            <div className="h-11 w-11 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                                <TrendingUp className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Overall Turn-in Rate</p>
                                <p className="text-xl font-black text-slate-900">{assignmentStats.submissionRate}%</p>
                            </div>
                        </Card>

                        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex items-center gap-3">
                            <div className="h-11 w-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                <Award className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Class Mean Score</p>
                                <p className="text-xl font-black text-slate-900">
                                    {assignmentStats.avgScore > 0 ? `${assignmentStats.avgScore}%` : "--"}
                                </p>
                            </div>
                        </Card>

                        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex items-center gap-3">
                            <div className="h-11 w-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                                <Users className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Submissions</p>
                                <p className="text-xl font-black text-slate-900">{assignmentStats.totalSubmissions}</p>
                            </div>
                        </Card>
                    </div>

                    {/* Results Table / Cards */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                Assignment Results Breakdown ({resultsItems.length})
                            </h3>
                        </div>

                        {resultsItems.map(item => {
                            const enrolled = item.class._count?.students || 0;
                            const subCount = item._count.submissions || 0;
                            const subRate = enrolled > 0 ? Math.min(100, Math.round((subCount / enrolled) * 100)) : 100;

                            // Calculate individual assignment metrics
                            const validPercentages = item.submissions?.map(s => s.percentage).filter((p): p is number => typeof p === "number" && !isNaN(p)) || [];
                            const avgPercentage = validPercentages.length > 0 
                                ? Math.round(validPercentages.reduce((a, b) => a + b, 0) / validPercentages.length)
                                : 0;
                            const highestPercentage = validPercentages.length > 0 ? Math.max(...validPercentages) : 0;
                            const passMark = item.passMark ?? 50;
                            const passRate = validPercentages.length > 0
                                ? Math.round((validPercentages.filter(p => p >= passMark).length / validPercentages.length) * 100)
                                : 0;

                            return (
                                <Card 
                                    key={item.id}
                                    className="p-5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-300 transition-all shadow-sm"
                                >
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                                        <div className="space-y-1.5 flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h4 className="text-base font-black text-slate-900 uppercase">
                                                    {item.title}
                                                </h4>
                                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-teal-700 bg-teal-50 border-teal-200">
                                                    {item.subject.name}
                                                </span>
                                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-slate-600 bg-slate-50 border-slate-200">
                                                    {item.class.name}
                                                </span>
                                                {getAssessmentCategory(item) === "CBP" ? (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-purple-700 bg-purple-50 border-purple-200">
                                                        CBP Practical
                                                    </span>
                                                ) : getAssessmentCategory(item) === "CBE" ? (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-indigo-700 bg-indigo-50 border-indigo-200">
                                                        CBE Combined
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-blue-700 bg-blue-50 border-blue-200">
                                                        CBT Objective
                                                    </span>
                                                )}
                                            </div>

                                            {/* Submissions rate progress */}
                                            <div className="pt-1 flex items-center gap-3 max-w-sm">
                                                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                    <div 
                                                        className="h-full bg-emerald-500 rounded-full transition-all"
                                                        style={{ width: `${subRate}%` }}
                                                    />
                                                </div>
                                                <span className="text-[11px] font-bold text-slate-600 shrink-0">
                                                    {subCount} of {enrolled || subCount} turned in ({subRate}%)
                                                </span>
                                            </div>
                                        </div>

                                        {/* Performance metrics pill block */}
                                        <div className="flex items-center gap-3 flex-wrap">
                                            <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-center min-w-[80px]">
                                                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">Avg Score</span>
                                                <span className={cn(
                                                    "text-sm font-black",
                                                    avgPercentage >= 70 ? "text-emerald-600" : avgPercentage >= 50 ? "text-blue-600" : "text-rose-600"
                                                )}>
                                                    {avgPercentage}%
                                                </span>
                                            </div>

                                            <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-center min-w-[80px]">
                                                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">High Score</span>
                                                <span className="text-sm font-black text-slate-900">{highestPercentage}%</span>
                                            </div>

                                            <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-center min-w-[80px]">
                                                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">Pass Rate</span>
                                                <span className="text-sm font-black text-indigo-600">{passRate}%</span>
                                            </div>

                                            <Button 
                                                asChild
                                                className="h-9 px-4 text-[11px] font-bold uppercase tracking-wider rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                                            >
                                                <Link href={`${baseUrl}/${item.id}/results`}>
                                                    Inspect Submissions & Grades <ArrowRight className="h-3.5 w-3.5 ml-1" />
                                                </Link>
                                            </Button>
                                        </div>
                                    </div>
                                </Card>
                            );
                        })}

                        {resultsItems.length === 0 && (
                            <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-14 text-center space-y-3">
                                <div className="h-14 w-14 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto mb-2">
                                    <BarChart3 className="h-7 w-7" />
                                </div>
                                <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">
                                    No assignment submissions yet
                                </h3>
                                <p className="text-xs text-slate-500 max-w-md mx-auto font-medium">
                                    Student results and analytics will automatically populate here as students submit their assignments.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {/* VIEW 3: TEST & EXAM HUB — MANAGE VIEW                                     */}
            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {activeHub === "TEST_EXAM" && activeSubTab === "MANAGE" && (
                <div className="space-y-4">
                    {filteredItems.map(item => {
                        const examType = (item.assessmentType || "CBT").toUpperCase();
                        const activeArmNames = item.targetArmIds && item.targetArmIds.length > 0 && item.class.arms
                            ? item.class.arms.filter(a => item.targetArmIds!.includes(a.id)).map(a => a.name).join(", ")
                            : (item.classArm?.name || "All Arms");

                        return (
                            <Card 
                                key={item.id} 
                                className="overflow-hidden border-slate-200/90 border hover:border-indigo-500 transition-all group shadow-sm hover:shadow-md bg-white rounded-2xl"
                            >
                                <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-5">
                                    <div className="flex items-start gap-4">
                                        <div className="h-12 w-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm">
                                            <Monitor className="h-6 w-6" />
                                        </div>
                                        <div className="space-y-1.5 flex-1 min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h3 className="text-base font-black text-slate-900 group-hover:text-indigo-700 transition-colors uppercase leading-tight">
                                                    {item.title}
                                                </h3>

                                                {/* Format Badge */}
                                                {examType === "CBP" ? (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-purple-700 bg-purple-50 border-purple-200 flex items-center gap-1">
                                                        <FlaskConical className="h-3 w-3 text-purple-600" /> CBP Practical
                                                    </span>
                                                ) : examType === "CBE" ? (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-indigo-700 bg-indigo-50 border-indigo-200 flex items-center gap-1">
                                                        <Layers className="h-3 w-3 text-indigo-600" /> CBE Combined
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-blue-700 bg-blue-50 border-blue-200 flex items-center gap-1">
                                                        <CheckCircle2 className="h-3 w-3 text-blue-600" /> CBT Objective
                                                    </span>
                                                )}

                                                {getStatusBadge(item.status)}
                                            </div>

                                            {/* Details Badges */}
                                            <div className="flex items-center gap-2.5 flex-wrap text-slate-500 font-bold text-xs">
                                                <span className="flex items-center gap-1 text-slate-700">
                                                    <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                                                    {item.subject.name}
                                                </span>
                                                <span className="text-slate-300">•</span>
                                                <span className="flex items-center gap-1 text-slate-700">
                                                    <Users className="h-3.5 w-3.5 text-slate-400" />
                                                    {item.class.name} ({activeArmNames})
                                                </span>
                                                <span className="text-slate-300">•</span>
                                                <span className="flex items-center gap-1 text-slate-600">
                                                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                                                    {item.duration} mins
                                                </span>
                                                <span className="text-slate-300">•</span>
                                                {(() => {
                                                    const itemCat = (item.assessmentType || "CBT").toUpperCase();
                                                    const cbeScores = itemCat === "CBE" ? extractCbeScores(item) : null;
                                                    return (
                                                        <span className="text-[11px] font-black uppercase text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                                                            {item._count.questions} Qs • {item.totalScore} Pts
                                                            {cbeScores && (
                                                                <span className="text-indigo-950 font-bold ml-1">
                                                                    (MCQ: {cbeScores.cbtScore} • Prac: {cbeScores.practicalScore})
                                                                </span>
                                                            )}
                                                        </span>
                                                    );
                                                })()}
                                                {item._count.submissions > 0 && (
                                                    <>
                                                        <span className="text-slate-300">•</span>
                                                        <span className="text-[11px] font-black text-slate-600">
                                                            {item._count.submissions} sat
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex items-center gap-2 self-end md:self-center shrink-0 flex-wrap">
                                        <Button 
                                            asChild
                                            variant="outline"
                                            className="h-9 px-3.5 text-[11px] font-bold uppercase tracking-wider rounded-xl text-slate-700 hover:text-indigo-700 border-slate-200 hover:border-indigo-300"
                                        >
                                            <Link href={`${baseUrl}/${item.id}/results`}>
                                                <BarChart3 className="h-3.5 w-3.5 mr-1.5" /> Results
                                            </Link>
                                        </Button>

                                        <Button 
                                            asChild
                                            className="h-9 px-4 text-[11px] font-bold uppercase tracking-wider rounded-xl bg-slate-900 hover:bg-indigo-600 text-white shadow-sm transition-all"
                                        >
                                            <Link href={`${baseUrl}/${item.id}`}>
                                                Manage <ArrowRight className="h-3.5 w-3.5 ml-1" />
                                            </Link>
                                        </Button>
                                    </div>
                                </div>
                            </Card>
                        );
                    })}

                    {filteredItems.length === 0 && (
                        <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-14 text-center space-y-3">
                            <div className="h-14 w-14 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-2">
                                <Monitor className="h-7 w-7" />
                            </div>
                            <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">
                                No tests or exams found
                            </h3>
                            <p className="text-xs text-slate-500 max-w-md mx-auto font-medium">
                                No computer-based exams match your filters. Create your first CBT, CBE, or CBP test to get started.
                            </p>
                            <Button 
                                asChild
                                className="bg-slate-900 hover:bg-indigo-600 text-white font-bold rounded-xl text-xs uppercase tracking-wider h-10 px-5 shadow-sm mt-2"
                            >
                                <Link href={`${baseUrl}/create?hub=TEST_EXAM`}>
                                    <PlusCircle className="h-3.5 w-3.5 mr-1.5" /> Create Test / Exam
                                </Link>
                            </Button>
                        </div>
                    )}
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {/* VIEW 4: TEST & EXAM HUB — DEDICATED RESULTS ANALYTICS                     */}
            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {activeHub === "TEST_EXAM" && activeSubTab === "RESULTS" && (
                <div className="space-y-6">
                    {/* Analytics Overview Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex items-center gap-3">
                            <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                                <Monitor className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Exams Administered</p>
                                <p className="text-xl font-black text-slate-900">{resultsItems.length}</p>
                            </div>
                        </Card>

                        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex items-center gap-3">
                            <div className="h-11 w-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                <Users className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Candidates Sat</p>
                                <p className="text-xl font-black text-slate-900">{testExamStats.totalSubmissions}</p>
                            </div>
                        </Card>

                        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex items-center gap-3">
                            <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                                <Award className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Overall Pass Rate</p>
                                <p className="text-xl font-black text-slate-900">{testExamStats.passRate}%</p>
                            </div>
                        </Card>

                        <Card className="p-4 rounded-2xl border-slate-200 bg-white shadow-sm flex items-center gap-3">
                            <div className="h-11 w-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                                <TrendingUp className="h-5 w-5" />
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Average Score</p>
                                <p className="text-xl font-black text-slate-900">
                                    {testExamStats.avgScore > 0 ? `${testExamStats.avgScore}%` : "--"}
                                </p>
                            </div>
                        </Card>
                    </div>

                    {/* Results Table / Cards */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                <span className="h-2 w-2 rounded-full bg-indigo-500" />
                                Test & Exam Analytics ({resultsItems.length})
                            </h3>
                        </div>

                        {resultsItems.map(item => {
                            const subCount = item._count.submissions || 0;
                            const examType = (item.assessmentType || "CBT").toUpperCase();

                            const validPercentages = item.submissions?.map(s => s.percentage).filter((p): p is number => typeof p === "number" && !isNaN(p)) || [];
                            const avgPercentage = validPercentages.length > 0 
                                ? Math.round(validPercentages.reduce((a, b) => a + b, 0) / validPercentages.length)
                                : 0;
                            const highestPercentage = validPercentages.length > 0 ? Math.max(...validPercentages) : 0;
                            const passMark = item.passMark ?? 50;
                            const passRate = validPercentages.length > 0
                                ? Math.round((validPercentages.filter(p => p >= passMark).length / validPercentages.length) * 100)
                                : 0;

                            return (
                                <Card 
                                    key={item.id}
                                    className="p-5 rounded-2xl border border-slate-200 bg-white hover:border-indigo-300 transition-all shadow-sm"
                                >
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                                        <div className="space-y-1.5 flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h4 className="text-base font-black text-slate-900 uppercase">
                                                    {item.title}
                                                </h4>
                                                {examType === "CBP" ? (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-purple-700 bg-purple-50 border-purple-200">
                                                        CBP Practical
                                                    </span>
                                                ) : examType === "CBE" ? (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-indigo-700 bg-indigo-50 border-indigo-200">
                                                        CBE Combined
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-blue-700 bg-blue-50 border-blue-200">
                                                        CBT Objective
                                                    </span>
                                                )}
                                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-teal-700 bg-teal-50 border-teal-200">
                                                    {item.subject.name}
                                                </span>
                                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-slate-600 bg-slate-50 border-slate-200">
                                                    {item.class.name}
                                                </span>
                                            </div>

                                            <p className="text-xs text-slate-500 font-medium">
                                                Exam format: {examType} • {item._count.questions} questions • {item.duration} minutes allotted • {item.totalScore} total marks
                                            </p>
                                        </div>

                                        {/* Performance metrics pill block */}
                                        <div className="flex items-center gap-3 flex-wrap">
                                            <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-center min-w-[80px]">
                                                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">Candidates</span>
                                                <span className="text-sm font-black text-slate-900">{subCount}</span>
                                            </div>

                                            <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-center min-w-[80px]">
                                                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">Avg Score</span>
                                                <span className={cn(
                                                    "text-sm font-black",
                                                    avgPercentage >= 70 ? "text-emerald-600" : avgPercentage >= 50 ? "text-blue-600" : "text-rose-600"
                                                )}>
                                                    {avgPercentage}%
                                                </span>
                                            </div>

                                            <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-center min-w-[80px]">
                                                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">High Score</span>
                                                <span className="text-sm font-black text-slate-900">{highestPercentage}%</span>
                                            </div>

                                            <div className="bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-center min-w-[80px]">
                                                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">Pass Rate</span>
                                                <span className="text-sm font-black text-indigo-600">{passRate}%</span>
                                            </div>

                                            <Button 
                                                asChild
                                                className="h-9 px-4 text-[11px] font-bold uppercase tracking-wider rounded-xl bg-slate-900 hover:bg-indigo-600 text-white shadow-sm"
                                            >
                                                <Link href={`${baseUrl}/${item.id}/results`}>
                                                    Detailed Analytics <ArrowRight className="h-3.5 w-3.5 ml-1" />
                                                </Link>
                                            </Button>
                                        </div>
                                    </div>
                                </Card>
                            );
                        })}

                        {resultsItems.length === 0 && (
                            <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-14 text-center space-y-3">
                                <div className="h-14 w-14 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto mb-2">
                                    <BarChart3 className="h-7 w-7" />
                                </div>
                                <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">
                                    No exam submissions recorded yet
                                </h3>
                                <p className="text-xs text-slate-500 max-w-md mx-auto font-medium">
                                    Exam broadsheets and score distributions will automatically appear here once candidates complete tests in the CBT app or web player.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {/* FAST QUICK-CREATE MODAL                                                   */}
            {/* ══════════════════════════════════════════════════════════════════════════ */}
            {isCreateModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2">
                                <div className={cn(
                                    "h-9 w-9 rounded-xl flex items-center justify-center text-white",
                                    createHubTarget === "ASSIGNMENT" ? "bg-emerald-600" : "bg-indigo-600"
                                )}>
                                    {createHubTarget === "ASSIGNMENT" ? <BookOpenCheck className="h-5 w-5" /> : <Monitor className="h-5 w-5" />}
                                </div>
                                <div>
                                    <h3 className="text-base font-black text-slate-900 uppercase tracking-tight">
                                        Quick Create {createHubTarget === "ASSIGNMENT" ? "Assignment" : "Test / Exam"}
                                    </h3>
                                    <p className="text-[11px] text-slate-400 font-medium">
                                        Configure basic details. You can add questions & rubrics after saving.
                                    </p>
                                </div>
                            </div>
                            <button 
                                onClick={() => setIsCreateModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleQuickCreate} className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                    {createHubTarget === "ASSIGNMENT" ? "Assignment Title" : "Exam Title"} *
                                </label>
                                <Input
                                    required
                                    placeholder={createHubTarget === "ASSIGNMENT" ? "e.g. Week 4 Biology Cell Structure Assignment" : "e.g. Mid-Term Chemistry Examination"}
                                    value={quickTitle}
                                    onChange={(e) => setQuickTitle(e.target.value)}
                                    className="h-10 rounded-xl text-xs font-semibold"
                                />
                            </div>

                            {/* Format Engine Selector (CBT, CBP, CBE) */}
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                    Assessment Category & Format Engine
                                </label>
                                <div className="grid grid-cols-3 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setQuickFormat("CBT")}
                                        className={cn(
                                            "p-2.5 rounded-xl border text-center transition-all",
                                            quickFormat === "CBT"
                                                ? "border-blue-500 bg-blue-50/80 text-blue-700 shadow-sm font-black"
                                                : "border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300"
                                        )}
                                    >
                                        <div className="flex items-center justify-center gap-1.5 mb-0.5">
                                            <Monitor className="h-3.5 w-3.5 text-blue-600" />
                                            <span className="text-xs font-black">CBT</span>
                                        </div>
                                        <p className="text-[9px] font-bold text-slate-400">Objective / Auto</p>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setQuickFormat("CBP")}
                                        className={cn(
                                            "p-2.5 rounded-xl border text-center transition-all",
                                            quickFormat === "CBP"
                                                ? "border-purple-500 bg-purple-50/80 text-purple-700 shadow-sm font-black"
                                                : "border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300"
                                        )}
                                    >
                                        <div className="flex items-center justify-center gap-1.5 mb-0.5">
                                            <FlaskConical className="h-3.5 w-3.5 text-purple-600" />
                                            <span className="text-xs font-black">CBP</span>
                                        </div>
                                        <p className="text-[9px] font-bold text-slate-400">Practical / Manual</p>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setQuickFormat("CBE")}
                                        className={cn(
                                            "p-2.5 rounded-xl border text-center transition-all",
                                            quickFormat === "CBE"
                                                ? "border-indigo-500 bg-indigo-50/80 text-indigo-700 shadow-sm font-black"
                                                : "border-slate-200 bg-slate-50/50 text-slate-600 hover:border-slate-300"
                                        )}
                                    >
                                        <div className="flex items-center justify-center gap-1.5 mb-0.5">
                                            <Layers className="h-3.5 w-3.5 text-indigo-600" />
                                            <span className="text-xs font-black">CBE</span>
                                        </div>
                                        <p className="text-[9px] font-bold text-slate-400">Combined MCQ+Prac</p>
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                        Target Class *
                                    </label>
                                    <select
                                        required
                                        value={quickClassId}
                                        onChange={(e) => {
                                            setQuickClassId(e.target.value);
                                            setQuickSubjectId("");
                                        }}
                                        className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20"
                                    >
                                        <option value="">Select Class...</option>
                                        {classes.map(c => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                        Subject *
                                    </label>
                                    <select
                                        required
                                        value={quickSubjectId}
                                        onChange={(e) => setQuickSubjectId(e.target.value)}
                                        disabled={!quickClassId}
                                        className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50"
                                    >
                                        <option value="">Select Subject...</option>
                                        {classes.find(c => c.id === quickClassId)?.subjects?.map(s => (
                                            <option key={s.id} value={s.id}>{s.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {quickFormat === "CBE" ? (
                                <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-black text-indigo-950 uppercase tracking-widest flex items-center gap-1.5">
                                            <Layers className="h-3 w-3 text-indigo-600" />
                                            CBE Dual-Category Score Allocation
                                        </span>
                                        <span className="text-[11px] font-black text-indigo-900 bg-white px-2 py-0.5 rounded-md border border-indigo-200">
                                            Total: {quickCbeCbtScore + quickCbePracticalScore} pts
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <div className="space-y-1">
                                            <label className="text-[9px] font-black uppercase tracking-wider text-blue-900">
                                                MCQ / CBT Part Points *
                                            </label>
                                            <Input
                                                type="number"
                                                required
                                                min={1}
                                                value={quickCbeCbtScore}
                                                onChange={(e) => setQuickCbeCbtScore(Math.max(1, parseFloat(e.target.value) || 0))}
                                                className="h-9 rounded-xl text-xs font-bold bg-white border-blue-200 text-blue-950"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[9px] font-black uppercase tracking-wider text-purple-900">
                                                Practical Part Points *
                                            </label>
                                            <Input
                                                type="number"
                                                required
                                                min={1}
                                                value={quickCbePracticalScore}
                                                onChange={(e) => setQuickCbePracticalScore(Math.max(1, parseFloat(e.target.value) || 0))}
                                                className="h-9 rounded-xl text-xs font-bold bg-white border-purple-200 text-purple-950"
                                            />
                                        </div>
                                    </div>
                                </div>
                            ) : null}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                        {quickFormat === "CBE" ? "Combined Total Points" : "Total Points *"}
                                    </label>
                                    {quickFormat === "CBE" ? (
                                        <Input
                                            type="number"
                                            readOnly
                                            disabled
                                            value={quickCbeCbtScore + quickCbePracticalScore}
                                            className="h-10 rounded-xl text-xs font-black bg-slate-50 text-slate-800 border-slate-200 cursor-not-allowed"
                                        />
                                    ) : (
                                        <Input
                                            type="number"
                                            required
                                            min={1}
                                            value={quickTotalScore}
                                            onChange={(e) => setQuickTotalScore(parseFloat(e.target.value) || 20)}
                                            className="h-10 rounded-xl text-xs font-semibold"
                                        />
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                        Duration (Minutes) *
                                    </label>
                                    <Input
                                        type="number"
                                        required
                                        min={5}
                                        value={quickDuration}
                                        onChange={(e) => setQuickDuration(parseInt(e.target.value) || 60)}
                                        className="h-10 rounded-xl text-xs font-semibold"
                                    />
                                    <span className="text-[9px] text-slate-400 font-medium block">
                                        {createHubTarget === "ASSIGNMENT" ? "e.g. 1440 for 1 day, 4320 for 3 days" : "e.g. 45 or 60 mins"}
                                    </span>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                    Instructions / Description (Optional)
                                </label>
                                <textarea
                                    rows={2}
                                    placeholder="Guidelines or rubric for students..."
                                    value={quickInstructions}
                                    onChange={(e) => setQuickInstructions(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20"
                                />
                            </div>

                            <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
                                <Link 
                                    href={`${baseUrl}/create?type=${createHubTarget === "ASSIGNMENT" ? `ASSIGNMENT_${quickFormat}` : quickFormat}`}
                                    className="text-xs font-bold text-primary hover:underline"
                                >
                                    Open Full Creator Form →
                                </Link>

                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={() => setIsCreateModalOpen(false)}
                                        className="h-10 text-xs font-bold text-slate-500 rounded-xl"
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={isSubmittingQuick}
                                        className={cn(
                                            "h-10 px-5 text-xs font-bold uppercase tracking-wider rounded-xl text-white shadow-sm",
                                            createHubTarget === "ASSIGNMENT" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-slate-900 hover:bg-primary"
                                        )}
                                    >
                                        {isSubmittingQuick ? "Saving..." : "Create & Add Questions"}
                                    </Button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
