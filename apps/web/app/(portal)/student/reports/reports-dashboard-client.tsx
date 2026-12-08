"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
    FileText,
    Eye,
    Search,
    Calendar,
    Award,
    Clock,
    Lock,
    Loader2,
    Printer,
    Filter,
    ArrowLeft,
    CheckCircle2,
    GraduationCap,
    FlaskConical,
    BookOpen,
    X,
} from "lucide-react";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { generateTermlyReportPDF } from "@/lib/report-export-utils";

interface StudentReportsDashboardProps {
    student: any;
    reports: any[];
    mockExams?: any[];
    activeSession: any;
    activeTerm: any;
}

type StatusFilter = "ALL" | "PUBLISHED" | "PENDING";

export function ReportsDashboardClient({
    student,
    reports,
    mockExams = [],
    activeSession,
    activeTerm,
}: StudentReportsDashboardProps) {
    const [selectedSession, setSelectedSession] = useState("all");
    const [selectedTerm, setSelectedTerm] = useState("all");
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedReport, setSelectedReport] = useState<any>(null);
    const [reportDetails, setReportDetails] = useState<any>(null);
    const [isFetching, setIsFetching] = useState(false);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);

    const uniqueSessions = useMemo(() => {
        const sessions = reports.map((r) => r.session?.name).filter(Boolean);
        return Array.from(new Set(sessions));
    }, [reports]);

    const uniqueTerms = useMemo(() => {
        const terms = reports.map((r) => r.term?.name).filter(Boolean);
        return Array.from(new Set(terms));
    }, [reports]);

    const publishedCount = useMemo(
        () => reports.filter((r) => Boolean(r.isPublished)).length,
        [reports]
    );

    const filteredReports = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return reports.filter((report) => {
            const sessionMatch = selectedSession === "all" || report.session?.name === selectedSession;
            const termMatch = selectedTerm === "all" || report.term?.name === selectedTerm;
            const isPub = Boolean(report.isPublished);
            const statusMatch =
                statusFilter === "ALL" ||
                (statusFilter === "PUBLISHED" && isPub) ||
                (statusFilter === "PENDING" && !isPub);
            const searchMatch =
                !q ||
                (report.term?.name || "").toLowerCase().includes(q) ||
                (report.session?.name || "").toLowerCase().includes(q);
            return sessionMatch && termMatch && statusMatch && searchMatch;
        });
    }, [reports, selectedSession, selectedTerm, statusFilter, searchQuery]);

    const fetchReportDetails = async (report: any) => {
        setIsFetching(true);
        setSelectedReport(report);
        try {
            const url = report.isMock
                ? `/api/student/reports/details?studentId=${student.id}&termId=${report.termId}&sessionId=${report.sessionId}&mockId=${report.id}`
                : `/api/student/reports/details?studentId=${student.id}&termId=${report.termId}&sessionId=${report.sessionId}`;
            const res = await fetch(url);
            const data = await res.json();
            setReportDetails(data);
            setIsViewModalOpen(true);
        } catch (error) {
            console.error("Failed to fetch report details", error);
        } finally {
            setIsFetching(false);
        }
    };

    const handleDownloadReport = async (report: any) => {
        if (!report) return;
        setIsFetching(true);
        setSelectedReport(report);
        try {
            const url = report.isMock
                ? `/api/student/reports/details?studentId=${student.id}&termId=${report.termId}&sessionId=${report.sessionId}&mockId=${report.id}`
                : `/api/student/reports/details?studentId=${student.id}&termId=${report.termId}&sessionId=${report.sessionId}`;
            const res = await fetch(url);
            const data = await res.json();
            await generateTermlyReportPDF(data);
        } catch (error) {
            console.error("Failed to download PDF", error);
        } finally {
            setIsFetching(false);
        }
    };

    const getGradeBadgeClass = (grade?: string) => {
        if (!grade) return "bg-slate-100 text-slate-700 border-slate-200";
        const g = grade.toUpperCase();
        if (g.startsWith("A")) return "bg-emerald-100 text-emerald-800 border-emerald-300";
        if (g.startsWith("B")) return "bg-blue-100 text-blue-800 border-blue-300";
        if (g.startsWith("C")) return "bg-amber-100 text-amber-800 border-amber-300";
        if (g.startsWith("D")) return "bg-orange-100 text-orange-800 border-orange-300";
        return "bg-rose-100 text-rose-800 border-rose-300";
    };

    const modalSummary = useMemo(() => {
        const scores = reportDetails?.scores ?? [];
        const numericTotals = scores
            .map((s: any) => (typeof s.totalScore === "number" ? s.totalScore : Number(s.totalScore)))
            .filter((n: number) => !Number.isNaN(n));
        const totalSum = numericTotals.reduce((acc: number, v: number) => acc + v, 0);
        const avg = numericTotals.length > 0 ? (totalSum / numericTotals.length).toFixed(1) : "—";
        return {
            subjectCount: scores.length,
            totalSum: numericTotals.length > 0 ? Math.round(totalSum) : "—",
            average: avg,
        };
    }, [reportDetails]);

    const schoolThemeColor = student.school?.themePrimary || "#1d4ed8";
    const classNameLabel = [student.class?.name, student.classArm?.name].filter(Boolean).join(" ");
    const hasActiveFilters =
        selectedSession !== "all" ||
        selectedTerm !== "all" ||
        statusFilter !== "ALL" ||
        searchQuery.trim().length > 0;

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-12 animate-in fade-in duration-500">
            {/* ── 1. HERO HEADER ─────────────────────────────────────────────────── */}
            <div
                className="relative overflow-hidden rounded-3xl bg-white shadow-sm p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}26`,
                    outlineOffset: "2px",
                }}
            >
                <div className="space-y-2 max-w-2xl">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary font-black text-[11px] uppercase tracking-wider border border-primary/20">
                            <Award className="h-3.5 w-3.5" /> Official Academic Records
                        </span>
                        {classNameLabel && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-800 font-bold text-[11px] border border-slate-200">
                                <GraduationCap className="h-3.5 w-3.5 text-primary" /> {classNameLabel}
                            </span>
                        )}
                        {student.admissionNumber && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-800 font-bold text-[11px] border border-indigo-200 font-mono">
                                ID: {student.admissionNumber}
                            </span>
                        )}
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
                        Termly Report Cards & Transcripts
                    </h1>
                    <p className="text-slate-700 font-medium text-xs sm:text-sm leading-relaxed">
                        Preview your official termly evaluation sheets, subject grades, and download certified PDF report cards from{" "}
                        <span className="font-bold text-slate-900">{student.school?.name || "your school"}</span>.
                    </p>
                </div>

                <div className="flex items-center gap-2.5 self-start lg:self-center shrink-0">
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="rounded-xl font-bold uppercase tracking-wider text-[11px] h-10 px-4 gap-2 border-slate-300 text-slate-800 hover:bg-slate-100 shadow-2xs"
                    >
                        <Link href="/student">
                            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
                        </Link>
                    </Button>
                </div>
            </div>

            {/* ── 2. KPI SUMMARY STRIP ───────────────────────────────────────────── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">Total Reports</p>
                        <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{reports.length}</p>
                        <p className="text-xs font-semibold text-slate-600 mt-0.5">Logged evaluations</p>
                    </div>
                    <div className="h-11 w-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                        <FileText className="h-5 w-5" />
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">Published Cards</p>
                        <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{publishedCount}</p>
                        <p className="text-xs font-semibold text-emerald-700 mt-0.5">Ready for download</p>
                    </div>
                    <div className="h-11 w-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200 shrink-0">
                        <CheckCircle2 className="h-5 w-5" />
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">Current Session</p>
                        <p className="text-lg sm:text-xl font-black text-slate-900 mt-1 truncate">
                            {activeSession?.name || "Active Session"}
                        </p>
                        <p className="text-xs font-semibold text-indigo-700 mt-0.5">Academic year</p>
                    </div>
                    <div className="h-11 w-11 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-200 shrink-0">
                        <Calendar className="h-5 w-5" />
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-xs p-4 sm:p-5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">Active Term</p>
                        <p className="text-lg sm:text-xl font-black text-slate-900 mt-1 truncate">
                            {activeTerm?.name || "Current Term"}
                        </p>
                        <p className="text-xs font-semibold text-amber-700 mt-0.5">Grading cycle</p>
                    </div>
                    <div className="h-11 w-11 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200 shrink-0">
                        <Clock className="h-5 w-5" />
                    </div>
                </div>
            </div>

            {/* ── 3. REPORT CARDS TABLE & FILTERS ────────────────────────────────── */}
            <Card className="rounded-3xl border border-slate-200 shadow-xs overflow-hidden bg-white">
                <CardHeader className="bg-white px-5 sm:px-7 py-5 border-b border-slate-200 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                            <div className="h-11 w-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                                <FileText className="h-5 w-5" />
                            </div>
                            <div>
                                <CardTitle className="text-lg sm:text-xl font-black text-slate-900 tracking-tight uppercase">
                                    Termly Evaluation Records
                                </CardTitle>
                                <CardDescription className="font-medium text-slate-700 text-xs mt-0.5">
                                    Filter by academic session or term to preview grades and print official report sheets.
                                </CardDescription>
                            </div>
                        </div>

                        {/* Status Filter Pills */}
                        <div className="flex items-center gap-1.5 self-start lg:self-center">
                            {(
                                [
                                    { id: "ALL", label: `All (${reports.length})` },
                                    { id: "PUBLISHED", label: `Published (${publishedCount})` },
                                    { id: "PENDING", label: `Pending (${reports.length - publishedCount})` },
                                ] as { id: StatusFilter; label: string }[]
                            ).map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setStatusFilter(tab.id)}
                                    className={cn(
                                        "px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all border",
                                        statusFilter === tab.id
                                            ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
                                    )}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Search & Select Filters */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                        <div className="relative flex-1">
                            <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by term or academic session..."
                                className="pl-10 pr-9 h-10 rounded-xl border-slate-300 text-slate-900 placeholder:text-slate-500 text-xs sm:text-sm font-medium"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>

                        <Select value={selectedSession} onValueChange={setSelectedSession}>
                            <SelectTrigger className="w-full sm:w-[190px] bg-slate-50 border-slate-300 rounded-xl h-10 font-bold text-slate-800 text-xs">
                                <Filter className="h-3.5 w-3.5 mr-2 text-slate-600" />
                                <SelectValue placeholder="All Sessions" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl border-slate-200">
                                <SelectItem value="all" className="text-xs font-semibold">All Sessions</SelectItem>
                                {uniqueSessions.map((session) => (
                                    <SelectItem key={session} value={session} className="text-xs font-semibold">
                                        {session}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                            <SelectTrigger className="w-full sm:w-[170px] bg-slate-50 border-slate-300 rounded-xl h-10 font-bold text-slate-800 text-xs">
                                <SelectValue placeholder="All Terms" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl border-slate-200">
                                <SelectItem value="all" className="text-xs font-semibold">All Terms</SelectItem>
                                {uniqueTerms.map((term) => (
                                    <SelectItem key={term} value={term} className="text-xs font-semibold">
                                        {term}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </CardHeader>

                <CardContent className="p-0">
                    {/* Desktop View Table */}
                    <div className="hidden md:block">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50/90 hover:bg-slate-50/90 border-b border-slate-200">
                                    <TableHead className="py-4 px-7 font-extrabold text-[11px] uppercase tracking-wider text-slate-700">
                                        Term & Academic Session
                                    </TableHead>
                                    <TableHead className="py-4 px-4 font-extrabold text-[11px] uppercase tracking-wider text-slate-700">
                                        Publication Status
                                    </TableHead>
                                    <TableHead className="py-4 px-4 font-extrabold text-[11px] uppercase tracking-wider text-slate-700">
                                        Evaluation Date
                                    </TableHead>
                                    <TableHead className="py-4 px-7 font-extrabold text-[11px] uppercase tracking-wider text-slate-700 text-right">
                                        Actions
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredReports.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="py-16 text-center">
                                            <div className="flex flex-col items-center justify-center gap-3">
                                                <div className="h-14 w-14 bg-slate-100 rounded-2xl flex items-center justify-center border border-slate-200 text-slate-600">
                                                    <FileText className="h-7 w-7" />
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="font-black text-slate-900 text-sm">
                                                        {hasActiveFilters
                                                            ? "No report sheets match the selected filters"
                                                            : "No report sheets published yet"}
                                                    </p>
                                                    <p className="text-xs text-slate-700 font-medium">
                                                        {hasActiveFilters
                                                            ? "Reset your filters to view all logged academic evaluations."
                                                            : "Your termly report cards will appear here once finalized by the school."}
                                                    </p>
                                                </div>
                                                {hasActiveFilters && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => {
                                                            setSelectedSession("all");
                                                            setSelectedTerm("all");
                                                            setStatusFilter("ALL");
                                                            setSearchQuery("");
                                                        }}
                                                        className="rounded-xl font-bold text-xs border-slate-300 text-slate-800 mt-1"
                                                    >
                                                        Reset Filters
                                                    </Button>
                                                )}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredReports.map((report) => {
                                        const isPublished = Boolean(report.isPublished);
                                        return (
                                            <TableRow
                                                key={report.id}
                                                className={cn(
                                                    "hover:bg-slate-50/70 transition-colors border-b border-slate-200/70 group",
                                                    !isPublished && "bg-slate-50/40"
                                                )}
                                            >
                                                <TableCell className="py-5 px-7">
                                                    <div className="flex flex-col">
                                                        <span className="text-base font-black text-slate-900 tracking-tight">
                                                            {report.term?.name || "Term Report"}
                                                        </span>
                                                        <span className="text-xs font-bold text-slate-700 mt-0.5 flex items-center gap-1.5">
                                                            <Calendar className="h-3.5 w-3.5 text-primary" />{" "}
                                                            {report.session?.name || "Academic Session"}
                                                        </span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-5 px-4">
                                                    {isPublished ? (
                                                        <Badge className="bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold uppercase text-[11px] tracking-wider px-3 py-1 rounded-xl flex items-center gap-1.5 w-fit">
                                                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Official / Released
                                                        </Badge>
                                                    ) : (
                                                        <Badge className="bg-slate-100 text-slate-700 border border-slate-200 font-bold uppercase text-[11px] tracking-wider px-3 py-1 rounded-xl flex items-center gap-1.5 w-fit">
                                                            <Lock className="h-3.5 w-3.5 text-slate-600" /> Pending Release
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="py-5 px-4">
                                                    <span className="text-xs sm:text-sm font-bold text-slate-700">
                                                        {report.term?.endDate
                                                            ? format(new Date(report.term.endDate), "MMM d, yyyy")
                                                            : "Current Term"}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="py-5 px-7 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            className="rounded-xl font-bold uppercase text-[11px] tracking-wider text-slate-800 hover:text-primary hover:border-primary/40 h-9 px-3.5 border-slate-300"
                                                            onClick={() => fetchReportDetails(report)}
                                                            disabled={isFetching || !isPublished}
                                                        >
                                                            {isFetching && selectedReport?.id === report.id ? (
                                                                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                                                            ) : (
                                                                <Eye className="h-3.5 w-3.5 mr-1.5 text-slate-600" />
                                                            )}
                                                            Preview
                                                        </Button>

                                                        <Button
                                                            size="sm"
                                                            className="rounded-xl font-bold uppercase text-[11px] tracking-wider bg-primary hover:bg-primary/90 text-white h-9 px-3.5 shadow-2xs"
                                                            onClick={() => handleDownloadReport(report)}
                                                            disabled={isFetching || !isPublished}
                                                        >
                                                            <Printer className="h-3.5 w-3.5 mr-1.5" />
                                                            Print PDF
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    {/* Mobile Card View */}
                    <div className="block md:hidden divide-y divide-slate-200">
                        {filteredReports.length === 0 ? (
                            <div className="py-14 px-4 text-center space-y-3">
                                <div className="h-12 w-12 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto border border-slate-200 text-slate-600">
                                    <FileText className="h-6 w-6" />
                                </div>
                                <p className="font-black text-slate-900 text-sm">
                                    {hasActiveFilters ? "No matching report cards" : "No report sheets published yet"}
                                </p>
                                {hasActiveFilters && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            setSelectedSession("all");
                                            setSelectedTerm("all");
                                            setStatusFilter("ALL");
                                            setSearchQuery("");
                                        }}
                                        className="rounded-xl font-bold text-xs border-slate-300 text-slate-800"
                                    >
                                        Reset Filters
                                    </Button>
                                )}
                            </div>
                        ) : (
                            filteredReports.map((report) => {
                                const isPublished = Boolean(report.isPublished);
                                return (
                                    <div
                                        key={report.id}
                                        className={cn(
                                            "p-4 sm:p-5 bg-white space-y-3.5",
                                            !isPublished && "bg-slate-50/60"
                                        )}
                                    >
                                        <div className="flex justify-between items-start gap-3">
                                            <div>
                                                <h4 className="font-black text-slate-900 text-base leading-snug">
                                                    {report.term?.name || "Term Report"}
                                                </h4>
                                                <p className="text-xs font-bold text-slate-700 mt-0.5">
                                                    {report.session?.name || "Academic Session"}
                                                </p>
                                            </div>
                                            {isPublished ? (
                                                <Badge className="bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold uppercase text-[10px] tracking-wider px-2.5 py-0.5 rounded-lg">
                                                    Released
                                                </Badge>
                                            ) : (
                                                <Badge className="bg-slate-100 text-slate-700 border border-slate-200 font-bold uppercase text-[10px] tracking-wider px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                                                    <Lock className="h-3 w-3" /> Pending
                                                </Badge>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                                            <Calendar className="h-3.5 w-3.5 text-primary" />
                                            <span>
                                                {report.term?.endDate
                                                    ? format(new Date(report.term.endDate), "MMM d, yyyy")
                                                    : "Current Term"}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2 pt-1">
                                            <Button
                                                variant="outline"
                                                className="rounded-xl font-bold uppercase text-[11px] tracking-wider text-slate-800 border-slate-300 h-10"
                                                onClick={() => fetchReportDetails(report)}
                                                disabled={isFetching || !isPublished}
                                            >
                                                <Eye className="h-3.5 w-3.5 mr-1.5" />
                                                Preview
                                            </Button>

                                            <Button
                                                className="rounded-xl font-bold uppercase text-[11px] tracking-wider bg-primary text-white h-10 shadow-2xs"
                                                onClick={() => handleDownloadReport(report)}
                                                disabled={isFetching || !isPublished}
                                            >
                                                <Printer className="h-3.5 w-3.5 mr-1.5" />
                                                Print PDF
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* ── 4. MOCK EXAMINATIONS (PREPARATORY SERIES) ────────────────────── */}
            {mockExams && mockExams.length > 0 && (
                <Card className="rounded-3xl border border-amber-300 shadow-xs overflow-hidden bg-white">
                    <CardHeader className="bg-amber-50/50 px-5 sm:px-7 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-amber-200">
                        <div className="flex items-center gap-3.5">
                            <div className="h-11 w-11 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center border border-amber-300 shrink-0">
                                <FlaskConical className="h-5 w-5" />
                            </div>
                            <div>
                                <CardTitle className="text-lg sm:text-xl font-black text-slate-900 tracking-tight uppercase">
                                    Mock & Preparatory Exam Reports
                                </CardTitle>
                                <CardDescription className="text-xs text-slate-700 font-medium mt-0.5">
                                    Simulated national and entrance examination performance sheets.
                                </CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0 bg-white">
                        <div className="hidden md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent border-b border-amber-200 bg-amber-50/30">
                                        <TableHead className="py-4 px-7 font-extrabold text-[11px] uppercase tracking-wider text-slate-800">
                                            Series Title
                                        </TableHead>
                                        <TableHead className="py-4 px-4 font-extrabold text-[11px] uppercase tracking-wider text-slate-800 text-center">
                                            Subject Papers
                                        </TableHead>
                                        <TableHead className="py-4 px-4 font-extrabold text-[11px] uppercase tracking-wider text-slate-800 text-center">
                                            Status
                                        </TableHead>
                                        <TableHead className="py-4 px-7 font-extrabold text-[11px] uppercase tracking-wider text-slate-800 text-right">
                                            Actions
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {mockExams.map((mock) => (
                                        <TableRow
                                            key={mock.id}
                                            className="hover:bg-amber-50/30 transition-colors border-b border-amber-100 group"
                                        >
                                            <TableCell className="py-5 px-7">
                                                <div className="flex flex-col">
                                                    <span className="font-black text-slate-900 text-base leading-tight">
                                                        {mock.title}
                                                    </span>
                                                    <span className="text-xs font-bold text-amber-800 uppercase tracking-wider mt-0.5">
                                                        Preparatory Series
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <Badge
                                                    variant="outline"
                                                    className="font-bold text-amber-900 border-amber-300 bg-amber-50 text-xs px-3 py-1 rounded-xl"
                                                >
                                                    {mock.subjectCount || "All"} Papers
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <Badge className="bg-amber-100 text-amber-900 border border-amber-300 font-bold uppercase text-[11px] tracking-wider px-3 py-1 rounded-xl">
                                                    Finalized
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="py-5 px-7 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="rounded-xl font-bold uppercase text-[11px] tracking-wider text-slate-800 border-amber-300 hover:bg-amber-50 h-9 px-4"
                                                        onClick={() => fetchReportDetails({ ...mock, isMock: true })}
                                                        disabled={isFetching}
                                                    >
                                                        <Eye className="h-3.5 w-3.5 mr-1.5" />
                                                        Preview
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        className="rounded-xl font-bold uppercase text-[11px] tracking-wider bg-amber-600 hover:bg-amber-700 text-white h-9 px-4"
                                                        onClick={() => handleDownloadReport({ ...mock, isMock: true })}
                                                        disabled={isFetching}
                                                    >
                                                        <Printer className="h-3.5 w-3.5 mr-1.5" />
                                                        Print PDF
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="block md:hidden divide-y divide-amber-200">
                            {mockExams.map((mock) => (
                                <div key={mock.id} className="p-4 sm:p-5 space-y-3">
                                    <div className="flex justify-between items-start gap-3">
                                        <div>
                                            <h4 className="font-black text-slate-900 text-base leading-snug">{mock.title}</h4>
                                            <p className="text-xs font-bold text-amber-800 uppercase mt-0.5">
                                                Preparatory Series
                                            </p>
                                        </div>
                                        <Badge className="bg-amber-100 text-amber-900 border border-amber-300 font-bold uppercase text-[10px] tracking-wider px-2.5 py-0.5 shrink-0">
                                            Finalized
                                        </Badge>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 bg-amber-50 w-fit px-3 py-1 rounded-xl border border-amber-200">
                                        <BookOpen className="h-3.5 w-3.5" />
                                        <span>{mock.subjectCount || "All"} Papers</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 pt-1">
                                        <Button
                                            variant="outline"
                                            className="rounded-xl font-bold uppercase text-[11px] tracking-wider text-slate-800 border-amber-300 h-10"
                                            onClick={() => fetchReportDetails({ ...mock, isMock: true })}
                                            disabled={isFetching}
                                        >
                                            <Eye className="h-3.5 w-3.5 mr-1.5" />
                                            Preview
                                        </Button>
                                        <Button
                                            className="rounded-xl font-bold uppercase text-[11px] tracking-wider bg-amber-600 text-white h-10"
                                            onClick={() => handleDownloadReport({ ...mock, isMock: true })}
                                            disabled={isFetching}
                                        >
                                            <Printer className="h-3.5 w-3.5 mr-1.5" />
                                            Print PDF
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* ── 5. REPORT PREVIEW MODAL ──────────────────────────────────────── */}
            <Dialog open={isViewModalOpen} onOpenChange={setIsViewModalOpen}>
                <DialogContent className="max-w-4xl max-h-[92vh] rounded-3xl border-none shadow-2xl p-0 overflow-hidden flex flex-col bg-white">
                    <div
                        className="p-5 sm:p-7 text-white shrink-0 relative overflow-hidden"
                        style={{ backgroundColor: schoolThemeColor }}
                    >
                        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
                        <DialogHeader className="relative z-10">
                            <DialogTitle className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-3">
                                <Award className="h-6 w-6 text-white/90 shrink-0" />
                                {selectedReport?.term?.name || selectedReport?.title || "Term"} Report Card
                            </DialogTitle>
                            <DialogDescription className="text-white/90 font-bold tracking-wider uppercase text-xs pt-1">
                                Session: {selectedReport?.session?.name || activeSession?.name || "Current"} •{" "}
                                {student.user?.name} ({classNameLabel})
                            </DialogDescription>
                        </DialogHeader>
                    </div>

                    <div className="p-4 sm:p-6 space-y-5 flex-1 overflow-y-auto bg-slate-50/50">
                        {reportDetails ? (
                            <>
                                {/* Modal KPI Strip */}
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary p-3.5 sm:p-4 shadow-2xs">
                                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                                            Subjects Graded
                                        </p>
                                        <p className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                                            {modalSummary.subjectCount}
                                        </p>
                                    </div>
                                    <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 p-3.5 sm:p-4 shadow-2xs">
                                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                                            Cumulative Total
                                        </p>
                                        <p className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                                            {modalSummary.totalSum}
                                        </p>
                                    </div>
                                    <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 p-3.5 sm:p-4 shadow-2xs">
                                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                                            Average Score
                                        </p>
                                        <p className="text-xl sm:text-2xl font-black text-emerald-700 mt-0.5">
                                            {modalSummary.average === "—" ? "—" : `${modalSummary.average}%`}
                                        </p>
                                    </div>
                                </div>

                                {/* Subject Scores Table */}
                                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-2xs">
                                    <Table>
                                        <TableHeader>
                                            <TableRow className="bg-slate-100/80 hover:bg-slate-100/80 border-b border-slate-200">
                                                <TableHead className="font-extrabold text-[11px] uppercase tracking-wider px-4 py-3.5 text-slate-800">
                                                    Subject
                                                </TableHead>
                                                <TableHead className="text-center font-extrabold text-[11px] uppercase tracking-wider text-slate-800">
                                                    CA
                                                </TableHead>
                                                <TableHead className="text-center font-extrabold text-[11px] uppercase tracking-wider text-slate-800">
                                                    Exam
                                                </TableHead>
                                                <TableHead className="text-center font-extrabold text-[11px] uppercase tracking-wider text-slate-800">
                                                    {reportDetails.summary?.isThirdTerm ? "3rd Tot" : "Total"}
                                                </TableHead>
                                                {reportDetails.summary?.isThirdTerm && (
                                                    <>
                                                        <TableHead className="text-center font-extrabold text-[11px] uppercase tracking-wider text-slate-800">1st</TableHead>
                                                        <TableHead className="text-center font-extrabold text-[11px] uppercase tracking-wider text-slate-800">2nd</TableHead>
                                                        <TableHead className="text-center font-extrabold text-[11px] uppercase tracking-wider text-slate-800">Cum. Avg</TableHead>
                                                    </>
                                                )}
                                                <TableHead className="text-center font-extrabold text-[11px] uppercase tracking-wider text-slate-800">
                                                    Grade
                                                </TableHead>
                                                <TableHead className="text-right font-extrabold text-[11px] uppercase tracking-wider px-4 text-slate-800">
                                                    Remark
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {(reportDetails.scores ?? []).map((score: any, i: number) => {
                                                const isThird = Boolean(reportDetails.summary?.isThirdTerm);
                                                const rules = reportDetails.gradingSystem?.rules ?? [];
                                                const total = isThird
                                                    ? (score.cumulativeAverage ?? score.totalScore ?? null)
                                                    : (score.totalScore ?? null);
                                                const matched = [...rules]
                                                    .sort((a: any, b: any) => b.minScore - a.minScore)
                                                    .find(
                                                        (r: any) =>
                                                            total !== null && total >= r.minScore && total <= r.maxScore
                                                    );
                                                const dispGrade = isThird ? (score.cumulativeGrade ?? matched?.grade) : matched?.grade;
                                                const dispRemark = isThird ? (score.cumulativeRemark ?? matched?.remark) : matched?.remark;
                                                return (
                                                    <TableRow
                                                        key={i}
                                                        className="hover:bg-slate-50/70 transition-colors border-b border-slate-200/70 last:border-none"
                                                    >
                                                        <TableCell className="font-black text-slate-900 py-3.5 px-4 text-xs sm:text-sm tracking-tight">
                                                            {score.subject?.name ?? "—"}
                                                        </TableCell>
                                                        <TableCell className="text-center font-bold text-slate-700 text-xs sm:text-sm">
                                                            {score.caScore ?? "—"}
                                                        </TableCell>
                                                        <TableCell className="text-center font-bold text-slate-700 text-xs sm:text-sm">
                                                            {score.examScore ?? "—"}
                                                        </TableCell>
                                                        <TableCell className="text-center">
                                                            <span className="font-black text-xs sm:text-sm text-slate-900 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg">
                                                                {score.totalScore ?? "—"}
                                                            </span>
                                                        </TableCell>
                                                        {isThird && (
                                                            <>
                                                                <TableCell className="text-center font-bold text-slate-600 text-xs sm:text-sm">
                                                                    {score.firstTermTotal ?? "—"}
                                                                </TableCell>
                                                                <TableCell className="text-center font-bold text-slate-600 text-xs sm:text-sm">
                                                                    {score.secondTermTotal ?? "—"}
                                                                </TableCell>
                                                                <TableCell className="text-center font-black text-primary text-xs sm:text-sm">
                                                                    {score.cumulativeAverage ?? "—"}
                                                                </TableCell>
                                                            </>
                                                        )}
                                                        <TableCell className="text-center">
                                                            <Badge
                                                                className={cn(
                                                                    "font-black text-xs px-2.5 py-0.5 border shadow-2xs",
                                                                    getGradeBadgeClass(dispGrade)
                                                                )}
                                                            >
                                                                {dispGrade ?? "—"}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell className="text-right font-bold text-xs text-slate-700 px-4">
                                                            {dispRemark ?? "—"}
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </div>
                            </>
                        ) : (
                            <div className="text-center py-16 space-y-3">
                                <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
                                <p className="font-black text-slate-800 text-sm">Compiling Official Report Sheet...</p>
                            </div>
                        )}
                    </div>

                    <div className="p-4 sm:p-5 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
                        <Button
                            variant="outline"
                            className="rounded-xl font-bold text-xs border-slate-300 text-slate-800"
                            onClick={() => setIsViewModalOpen(false)}
                        >
                            Close Preview
                        </Button>
                        <Button
                            className="rounded-xl font-bold uppercase tracking-wider text-xs px-6 bg-primary hover:bg-primary/90 shadow-sm text-white h-10"
                            onClick={() => handleDownloadReport(selectedReport)}
                            disabled={isFetching || !selectedReport}
                        >
                            <Printer className="h-4 w-4 mr-2" />
                            {isFetching ? "Generating PDF..." : "Print Official Copy (PDF)"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
