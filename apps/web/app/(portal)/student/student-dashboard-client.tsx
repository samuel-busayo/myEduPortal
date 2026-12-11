"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    Download,
    FileText,
    Award,
    Calendar,
    BookOpen,
    ChevronRight,
    Eye,
    Printer,
    FlaskConical,
    BadgeCheck,
    Lock,
    Loader2,
    ArrowUpRight,
    BookOpenCheck,
    Monitor,
    Sparkles,
    GraduationCap,
    CheckCircle2,
    Clock,
    TrendingUp,
    User,
    ArrowRight,
    Laptop,
    Smartphone,
    HelpCircle
} from "lucide-react";
import { format } from "date-fns";
import { generateTermlyReportPDF } from "@/lib/report-export-utils";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CbtInstallGuideModal } from "@/components/cbt/cbt-install-guide-modal";

interface StudentDashboardClientProps {
    student: any;
    activeSession: any;
    activeTerm: any;
    reports: any[];
    mockExams?: any[];
    subjectsCount: number;
    activeExamsCount?: number;
    activeAssignmentsCount?: number;
    eNotesCount?: number;
}

export function StudentDashboardClient({
    student,
    activeSession,
    activeTerm,
    reports,
    mockExams = [],
    subjectsCount,
    activeExamsCount = 0,
    activeAssignmentsCount = 0,
    eNotesCount = 0,
}: StudentDashboardClientProps) {
    const [selectedReport, setSelectedReport] = useState<any>(null);
    const [reportDetails, setReportDetails] = useState<any>(null);
    const [isFetching, setIsFetching] = useState(false);
    const [isViewModalOpen, setIsViewModalOpen] = useState(false);
    const router = useRouter();

    const hour = new Date().getHours();
    const timeGreeting = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
    const firstName = student.user.name?.split(' ')[0] || student.firstName || "Student";
    const initials = (student.user.name || "ST")
        .split(' ')
        .filter(Boolean)
        .map((n: string) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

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

    const schoolThemeColor = student.school?.themePrimary || "#1d4ed8";

    return (
        <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-in fade-in duration-500">

            {/* ── 1. WELCOME HERO SECTION ────────────────────────────────────────── */}
            <div
                className="relative overflow-hidden rounded-3xl bg-white shadow-sm p-6 sm:p-8"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: "2px"
                }}
            >
                <div className="relative z-10 space-y-6">
                    {/* Top Status & Brand Row */}
                    <div className="flex items-center justify-between gap-4 flex-wrap">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-bold tracking-wider uppercase border border-primary/15 shadow-2xs">
                            <BadgeCheck className="h-4 w-4" /> Official Student Portal
                        </div>

                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-bold shadow-2xs">
                            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                            Academic Status: <span className="font-extrabold">Active</span>
                        </div>
                    </div>

                    {/* Main Identity & Greeting */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6">
                        {/* Student Avatar */}
                        <div className="relative shrink-0">
                            {student.passportPhoto ? (
                                <img
                                    src={student.passportPhoto}
                                    alt={student.user.name}
                                    className="h-18 w-18 sm:h-20 sm:w-20 rounded-2xl object-cover border-2 border-white shadow-md ring-2 ring-primary/20"
                                />
                            ) : (
                                <div
                                    className="h-18 w-18 sm:h-20 sm:w-20 rounded-2xl text-white flex items-center justify-center font-black text-2xl shadow-sm border-2 border-white ring-2 ring-primary/20"
                                    style={{ backgroundColor: schoolThemeColor }}
                                >
                                    {initials}
                                </div>
                            )}
                            <div className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full bg-white shadow-sm flex items-center justify-center border border-slate-200" title="Enrolled Student">
                                <GraduationCap className="h-3.5 w-3.5 text-primary" />
                            </div>
                        </div>

                        {/* Text Details */}
                        <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-slate-900 leading-tight">
                                    Good {timeGreeting}, <span className="text-primary">{firstName}</span>!
                                </h1>
                            </div>
                            <p className="text-slate-500 font-medium text-sm sm:text-base tracking-tight leading-relaxed">
                                Welcome to your learning workspace at <strong className="text-primary font-bold">{student.school?.name || "the academy"}</strong>.
                            </p>
                        </div>
                    </div>

                    {/* Academic Metadata Chips Bar */}
                    <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-200/60">
                        {/* Class */}
                        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white text-slate-700 text-xs font-bold border border-slate-200/90 shadow-2xs">
                            <GraduationCap className="h-3.5 w-3.5 text-primary shrink-0" />
                            Class: <span className="text-slate-900 font-extrabold">{student.class.name} {student.classArm?.name || ""}</span>
                        </div>

                        {/* Session */}
                        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white text-slate-700 text-xs font-bold border border-slate-200/90 shadow-2xs">
                            <Calendar className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                            Session: <span className="text-slate-900 font-extrabold">{activeSession?.name || "Current Session"}</span>
                        </div>

                        {/* Term */}
                        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white text-slate-700 text-xs font-bold border border-slate-200/90 shadow-2xs">
                            <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                            Term: <span className="text-slate-900 font-extrabold">{activeTerm?.name || "Active Term"}</span>
                        </div>

                        {/* Admission Number (if present) */}
                        {student.admissionNumber && (
                            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary/5 text-primary text-xs font-bold border border-primary/15 shadow-2xs ml-auto">
                                ID: <span className="font-mono font-extrabold text-slate-900">{student.admissionNumber}</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ── 2. QUICK ACCESS HUBS (THE 4 PILLARS) ────────────────────────── */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h2 className="text-xs font-black uppercase tracking-widest text-slate-700 flex items-center gap-2">
                        <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Quick Access Hubs
                    </h2>
                    <span className="text-xs font-semibold text-slate-700 hidden sm:inline">Select a portal area to continue learning</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Hub 1: Assignment Hub */}
                    <div
                        onClick={() => router.push('/student/cbt?hub=assignment')}
                        className="group relative cursor-pointer overflow-hidden rounded-2xl bg-white border border-slate-200 border-t-4 border-t-emerald-600 hover:border-emerald-400 shadow-xs hover:shadow-lg transition-all duration-300 p-5 flex flex-col justify-between hover:-translate-y-1"
                    >
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200/70 shadow-2xs group-hover:scale-105 transition-transform">
                                    <BookOpenCheck className="h-5 w-5" />
                                </div>
                                <span className={cn(
                                    "text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border shadow-2xs",
                                    activeAssignmentsCount > 0
                                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                                        : "bg-slate-100 text-slate-700 border-slate-200"
                                )}>
                                    {activeAssignmentsCount > 0 ? `${activeAssignmentsCount} Available` : "Homework"}
                                </span>
                            </div>
                            <div>
                                <h3 className="font-black text-slate-900 text-base group-hover:text-emerald-700 transition-colors">
                                    Assignment Hub
                                </h3>
                                <p className="text-xs text-slate-700 font-medium leading-relaxed mt-1">
                                    Submit homework, classwork tasks & review teacher grading.
                                </p>
                            </div>
                        </div>

                        <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-emerald-700 group-hover:text-emerald-800">
                            <span>Open Assignments</span>
                            <ArrowRight className="h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
                        </div>
                    </div>

                    {/* Hub 2: Test & CBT Exam Hub */}
                    <div
                        onClick={() => router.push('/student/cbt?hub=exam')}
                        className="group relative cursor-pointer overflow-hidden rounded-2xl bg-white border border-slate-200 border-t-4 border-t-indigo-600 hover:border-indigo-400 shadow-xs hover:shadow-lg transition-all duration-300 p-5 flex flex-col justify-between hover:-translate-y-1"
                    >
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-200/70 shadow-2xs group-hover:scale-105 transition-transform">
                                    <Monitor className="h-5 w-5" />
                                </div>
                                <span className={cn(
                                    "text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border shadow-2xs",
                                    activeExamsCount > 0
                                        ? "bg-indigo-100 text-indigo-800 border-indigo-300"
                                        : "bg-slate-100 text-slate-700 border-slate-200"
                                )}>
                                    {activeExamsCount > 0 ? `${activeExamsCount} Live Tests` : "CBT Engine"}
                                </span>
                            </div>
                            <div>
                                <h3 className="font-black text-slate-900 text-base group-hover:text-indigo-700 transition-colors">
                                    Test & Exam Hub
                                </h3>
                                <p className="text-xs text-slate-700 font-medium leading-relaxed mt-1">
                                    Sit scheduled computer-based assessments & view scores.
                                </p>
                            </div>
                        </div>

                        <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-indigo-700 group-hover:text-indigo-800">
                            <span>Enter Exam Hub</span>
                            <ArrowRight className="h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
                        </div>
                    </div>

                    {/* Hub 3: Reports & Results */}
                    <div
                        onClick={() => router.push('/student/reports')}
                        className="group relative cursor-pointer overflow-hidden rounded-2xl bg-white border border-slate-200 border-t-4 border-t-primary hover:border-primary/50 shadow-xs hover:shadow-lg transition-all duration-300 p-5 flex flex-col justify-between hover:-translate-y-1"
                    >
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shadow-2xs group-hover:scale-105 transition-transform">
                                    <FileText className="h-5 w-5" />
                                </div>
                                <span className={cn(
                                    "text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border shadow-2xs",
                                    reports.length > 0
                                        ? "bg-primary/10 text-primary border-primary/20"
                                        : "bg-slate-100 text-slate-700 border-slate-200"
                                )}>
                                    {reports.length > 0 ? `${reports.length} Reports` : "Records"}
                                </span>
                            </div>
                            <div>
                                <h3 className="font-black text-slate-900 text-base group-hover:text-primary transition-colors">
                                    Report Sheets
                                </h3>
                                <p className="text-xs text-slate-700 font-medium leading-relaxed mt-1">
                                    View termly report cards, cumulative grades & transcripts.
                                </p>
                            </div>
                        </div>

                        <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-primary group-hover:text-primary/90">
                            <span>View Full Reports</span>
                            <ArrowRight className="h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
                        </div>
                    </div>

                    {/* Hub 4: Class E-Notes & Library */}
                    <div
                        onClick={() => router.push('/student/e-notes')}
                        className="group relative cursor-pointer overflow-hidden rounded-2xl bg-white border border-slate-200 border-t-4 border-t-amber-500 hover:border-amber-400 shadow-xs hover:shadow-lg transition-all duration-300 p-5 flex flex-col justify-between hover:-translate-y-1"
                    >
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="h-11 w-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200/70 shadow-2xs group-hover:scale-105 transition-transform">
                                    <BookOpen className="h-5 w-5" />
                                </div>
                                <span className={cn(
                                    "text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border shadow-2xs",
                                    eNotesCount > 0
                                        ? "bg-amber-100 text-amber-800 border-amber-300"
                                        : "bg-slate-100 text-slate-700 border-slate-200"
                                )}>
                                    {eNotesCount > 0 ? `${eNotesCount} Notes` : "Library"}
                                </span>
                            </div>
                            <div>
                                <h3 className="font-black text-slate-900 text-base group-hover:text-amber-700 transition-colors">
                                    Class E-Notes
                                </h3>
                                <p className="text-xs text-slate-700 font-medium leading-relaxed mt-1">
                                    Download teacher lesson materials, handouts & study guides.
                                </p>
                            </div>
                        </div>

                        <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-amber-700 group-hover:text-amber-800">
                            <span>Browse Library</span>
                            <ArrowRight className="h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
                        </div>
                    </div>
                </div>
            </div>

            {/* ── 3. CBT OFFLINE EXAM APP BANNER ──────────────────────────────── */}
            <div className="relative overflow-hidden rounded-3xl bg-slate-900 text-white p-5 sm:p-6 shadow-md border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="flex items-start sm:items-center gap-4 relative z-10">
                    <div className="h-12 w-12 rounded-2xl bg-white/10 text-indigo-300 flex items-center justify-center border border-white/15 shrink-0 shadow-inner">
                        <Monitor className="h-6 w-6 text-indigo-300" />
                    </div>
                    <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-black text-white text-base sm:text-lg tracking-tight">
                                CBT Offline Examination App
                            </h3>
                            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                                v2.0.6 Active
                            </span>
                        </div>
                        <p className="text-xs text-slate-300 font-medium leading-relaxed max-w-xl">
                            Sit scheduled mock tests, exams, and coursework directly in your browser using the Web CBT Player, or install the dedicated offline app on Windows PC or Android.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap relative z-10 shrink-0">
                    <a
                        href="/cbt-app/index.html?sso=1"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider transition-colors shadow-sm"
                    >
                        <Monitor className="h-3.5 w-3.5" />
                        <span>Launch Web CBT</span>
                    </a>

                    <a
                        href="/downloads/schmgtportal-cbt-setup-x64-2.0.6.exe"
                        download
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs uppercase tracking-wider transition-colors shadow-sm"
                    >
                        <Laptop className="h-3.5 w-3.5 text-indigo-600" />
                        <span>Windows (.exe)</span>
                    </a>

                    <a
                        href="/downloads/schmgtportal-cbt-android-2.0.6.apk"
                        download
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs uppercase tracking-wider transition-colors shadow-sm"
                    >
                        <Smartphone className="h-3.5 w-3.5 text-white" />
                        <span>Android (.apk)</span>
                    </a>

                    <CbtInstallGuideModal>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="rounded-xl font-bold text-xs uppercase tracking-wider text-slate-300 hover:text-white hover:bg-white/10 h-9 px-3 border border-white/15"
                        >
                            <HelpCircle className="h-3.5 w-3.5 mr-1 text-slate-400" />
                            Guide
                        </Button>
                    </CbtInstallGuideModal>
                </div>
            </div>

            {/* ── 4. OVERVIEW METRICS STRIP ───────────────────────────────────── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary p-4 shadow-2xs flex items-center gap-3.5">
                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <BookOpen className="h-5 w-5" />
                    </div>
                    <div>
                        <span className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider block">Active Subjects</span>
                        <span className="text-lg font-black text-slate-900">{subjectsCount} Courses</span>
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 p-4 shadow-2xs flex items-center gap-3.5">
                    <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <BookOpenCheck className="h-5 w-5" />
                    </div>
                    <div>
                        <span className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider block">Assignments</span>
                        <span className="text-lg font-black text-slate-900">{activeAssignmentsCount} Available</span>
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 p-4 shadow-2xs flex items-center gap-3.5">
                    <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                        <Monitor className="h-5 w-5" />
                    </div>
                    <div>
                        <span className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider block">Tests & Exams</span>
                        <span className="text-lg font-black text-slate-900">{activeExamsCount} Live</span>
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-purple-600 p-4 shadow-2xs flex items-center gap-3.5">
                    <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
                        <Award className="h-5 w-5" />
                    </div>
                    <div>
                        <span className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider block">Term Reports</span>
                        <span className="text-lg font-black text-slate-900">{reports.length} Published</span>
                    </div>
                </div>
            </div>

            {/* ── 5. LATEST REPORT SHEETS ─────────────────────────────────────── */}
            <Card id="report-sheets" className="rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden scroll-mt-8">
                <CardHeader className="bg-white px-5 sm:px-8 py-5 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100">
                    <div className="flex items-center gap-3.5">
                        <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0 shadow-2xs">
                            <FileText className="h-6 w-6" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <CardTitle className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight">
                                    Latest Report Sheets
                                </CardTitle>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="rounded-xl text-[10px] font-bold tracking-wider text-primary hover:bg-primary/5 h-7 px-2.5"
                                    onClick={() => router.push('/student/reports')}
                                >
                                    Full Dashboard <ArrowUpRight className="ml-1 h-3 w-3" />
                                </Button>
                            </div>
                            <CardDescription className="text-xs text-slate-500 font-medium">
                                Review your certified evaluation records, grades, and teacher remarks.
                            </CardDescription>
                        </div>
                    </div>
                </CardHeader>

                <CardContent className="p-0 bg-white">
                    {/* Desktop View Table */}
                    <div className="hidden md:block">
                        <Table>
                            <TableHeader>
                                <TableRow className="hover:bg-transparent border-b border-slate-100 bg-slate-50/50">
                                    <TableHead className="py-4 px-8 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400">Term & Session</TableHead>
                                    <TableHead className="py-4 px-4 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400">Publication Status</TableHead>
                                    <TableHead className="py-4 px-4 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400">Evaluation Date</TableHead>
                                    <TableHead className="py-4 px-8 font-bold text-[10px] uppercase tracking-[0.2em] text-slate-400 text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {reports.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="py-16 text-center">
                                            <div className="flex flex-col items-center justify-center space-y-3 opacity-60">
                                                <div className="h-14 w-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
                                                    <FileText className="h-7 w-7" />
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="font-bold text-slate-700 text-sm">No report sheets published yet</p>
                                                    <p className="text-xs text-slate-400">Your evaluations will appear here once finalized by the school administration.</p>
                                                </div>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    reports.map((report) => {
                                        const isPublished = (report as any).isPublished;
                                        return (
                                            <TableRow key={report.id} className={`hover:bg-slate-50/70 transition-colors border-b border-slate-100 group ${!isPublished ? "opacity-75" : ""}`}>
                                                <TableCell className="py-5 px-8">
                                                    <div className="flex flex-col">
                                                        <span className="font-bold text-slate-900 text-base leading-tight">{report.term.name}</span>
                                                        <span className="text-[11px] font-semibold text-slate-400 tracking-wider mt-0.5 uppercase">{report.session.name}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-5 px-4">
                                                    {isPublished ? (
                                                        <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-bold uppercase text-[10px] tracking-wider px-3 py-1 flex items-center gap-1.5 w-fit shadow-2xs">
                                                            <CheckCircle2 className="h-3 w-3 text-emerald-600" /> Published
                                                        </Badge>
                                                    ) : (
                                                        <Badge className="bg-slate-100 text-slate-500 border-slate-200 font-bold uppercase text-[10px] tracking-wider px-3 py-1 flex items-center gap-1.5 w-fit">
                                                            <Lock className="h-3 w-3" /> Pending Release
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="py-5 px-4">
                                                    <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                                                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                                        {report.term.endDate ? format(new Date(report.term.endDate), "PPP") : "Current Term"}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="py-5 px-8 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            className="rounded-xl font-bold uppercase text-[10px] tracking-wider text-slate-700 hover:text-primary hover:border-primary/40 h-9 px-3.5 border-slate-200"
                                                            onClick={() => fetchReportDetails(report)}
                                                            disabled={isFetching || !isPublished}
                                                        >
                                                            <Eye className="h-3.5 w-3.5 mr-1.5 text-slate-500" />
                                                            {isFetching && selectedReport?.id === report.id ? "Loading..." : "Preview"}
                                                        </Button>

                                                        <Button
                                                            size="sm"
                                                            className="rounded-xl font-bold uppercase text-[10px] tracking-wider bg-primary hover:bg-primary/90 text-white h-9 px-3.5 shadow-2xs"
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

                    {/* Mobile Card List */}
                    <div className="block md:hidden divide-y divide-slate-100">
                        {reports.length === 0 ? (
                            <div className="py-14 text-center px-4 space-y-2 opacity-60">
                                <FileText className="h-10 w-10 mx-auto text-slate-400" />
                                <p className="font-bold text-slate-700 text-sm">No report sheets published yet</p>
                                <p className="text-xs text-slate-400">Reports will appear here once finalized by your teachers.</p>
                            </div>
                        ) : (
                            reports.map((report) => {
                                const isPublished = (report as any).isPublished;
                                return (
                                    <div key={report.id} className={cn("p-5 space-y-3.5", !isPublished && "opacity-75 bg-slate-50/40")}>
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <h4 className="font-bold text-slate-900 text-base leading-snug">{report.term.name}</h4>
                                                <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mt-0.5">{report.session.name}</p>
                                            </div>
                                            {isPublished ? (
                                                <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-bold uppercase text-[9px] tracking-wider px-2 py-0.5">Published</Badge>
                                            ) : (
                                                <Badge className="bg-slate-100 text-slate-500 border-slate-200 font-bold uppercase text-[9px] tracking-wider px-2 py-0.5 flex items-center gap-1">
                                                    <Lock className="h-2.5 w-2.5" /> Pending
                                                </Badge>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                            <span>{report.term.endDate ? format(new Date(report.term.endDate), "MMM d, yyyy") : "Current Term"}</span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2 pt-1">
                                            <Button
                                                variant="outline"
                                                className="rounded-xl font-bold uppercase text-[10px] tracking-wider text-slate-700 h-10 border-slate-200"
                                                onClick={() => fetchReportDetails(report)}
                                                disabled={isFetching || !isPublished}
                                            >
                                                <Eye className="h-3.5 w-3.5 mr-1" />
                                                Preview
                                            </Button>

                                            <Button
                                                className="rounded-xl font-bold uppercase text-[10px] tracking-wider bg-primary text-white h-10 shadow-2xs"
                                                onClick={() => handleDownloadReport(report)}
                                                disabled={isFetching || !isPublished}
                                            >
                                                <Printer className="h-3.5 w-3.5 mr-1" />
                                                Download PDF
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* ── 6. MOCK EXAMINATIONS (PREPARATORY SERIES) ────────────────────── */}
            {(mockExams && mockExams.length > 0) && (
                <Card className="rounded-3xl border border-amber-200/80 shadow-sm overflow-hidden bg-amber-50/10">
                    <CardHeader className="bg-white px-5 sm:px-8 py-5 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-amber-100">
                        <div className="flex items-center gap-3.5">
                            <div className="h-12 w-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200 shrink-0 shadow-2xs">
                                <FlaskConical className="h-6 w-6" />
                            </div>
                            <div>
                                <CardTitle className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight">
                                    Mock & Preparatory Exams
                                </CardTitle>
                                <CardDescription className="text-xs text-amber-700/80 font-medium">
                                    Simulated national & entrance examination performance analytics.
                                </CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0 bg-white">
                        {/* Desktop Mock Table */}
                        <div className="hidden md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent border-b border-amber-100 bg-amber-50/30">
                                        <TableHead className="py-4 px-8 font-bold text-[10px] uppercase tracking-[0.2em] text-amber-800/60">Series Title</TableHead>
                                        <TableHead className="py-4 px-4 font-bold text-[10px] uppercase tracking-[0.2em] text-amber-800/60 text-center">Subject Papers</TableHead>
                                        <TableHead className="py-4 px-4 font-bold text-[10px] uppercase tracking-[0.2em] text-amber-800/60 text-center">Status</TableHead>
                                        <TableHead className="py-4 px-8 font-bold text-[10px] uppercase tracking-[0.2em] text-amber-800/60 text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {mockExams.map((mock) => (
                                        <TableRow key={mock.id} className="hover:bg-amber-50/40 transition-colors border-b border-amber-50 group">
                                            <TableCell className="py-5 px-8">
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-slate-900 text-base leading-tight">{mock.title}</span>
                                                    <span className="text-[10px] font-semibold text-amber-600 uppercase tracking-wider mt-0.5">Preparatory Series</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <Badge variant="outline" className="font-bold text-amber-800 border-amber-200 bg-amber-50 text-xs">
                                                    {mock.subjectCount || "10+"} Components
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <Badge className="bg-amber-100 text-amber-800 border-amber-200 font-bold uppercase text-[9px] tracking-wider px-2.5 py-0.5 rounded-full">
                                                    Finalized
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="py-5 px-8 text-right">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="rounded-xl font-bold uppercase text-[10px] tracking-wider text-amber-800 border-amber-200 hover:bg-amber-100 h-9 px-4"
                                                    onClick={() => fetchReportDetails({ ...mock, isMock: true })}
                                                    disabled={isFetching}
                                                >
                                                    <Eye className="h-3.5 w-3.5 mr-1.5" />
                                                    View Analysis
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        {/* Mobile Mock List */}
                        <div className="block md:hidden divide-y divide-amber-100">
                            {mockExams.map((mock) => (
                                <div key={mock.id} className="p-5 space-y-3">
                                    <div className="flex justify-between items-start gap-4">
                                        <div>
                                            <h4 className="font-bold text-slate-900 text-base leading-snug">{mock.title}</h4>
                                            <p className="text-[10px] font-bold text-amber-600 tracking-wider uppercase mt-0.5">Preparatory Series</p>
                                        </div>
                                        <Badge className="bg-amber-100 text-amber-800 font-bold uppercase text-[8px] tracking-wider px-2 py-0.5 shrink-0">
                                            Finalized
                                        </Badge>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-50 w-fit px-3 py-1 rounded-xl border border-amber-200">
                                        <BookOpen className="h-3.5 w-3.5" />
                                        <span>{mock.subjectCount || "10+"} Components</span>
                                    </div>
                                    <Button
                                        className="w-full rounded-xl font-bold uppercase text-[10px] tracking-wider text-amber-900 bg-amber-100 hover:bg-amber-200 h-10 border border-amber-200"
                                        onClick={() => fetchReportDetails({ ...mock, isMock: true })}
                                        disabled={isFetching}
                                    >
                                        <Eye className="h-3.5 w-3.5 mr-1.5" />
                                        {isFetching ? "Loading..." : "View Performance Analysis"}
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* ── 7. VIEW REPORT MODAL ────────────────────────────────────────── */}
            <Dialog open={isViewModalOpen} onOpenChange={setIsViewModalOpen}>
                <DialogContent className="max-w-4xl max-h-[92vh] rounded-3xl border-none shadow-2xl p-0 overflow-hidden flex flex-col bg-white">
                    <div className="p-6 sm:p-8 text-white shrink-0 relative overflow-hidden" style={{ backgroundColor: student.school?.themePrimary || "#0f172a" }}>
                        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
                        <DialogHeader className="relative z-10">
                            <DialogTitle className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-3">
                                <Award className="h-6 w-6 text-white/90" />
                                {selectedReport?.term?.name || "Term"} Performance Sheet
                            </DialogTitle>
                            <DialogDescription className="text-white/80 font-bold tracking-wider uppercase text-xs pt-1">
                                Session: {selectedReport?.session?.name || "Current"} • {student.user.name} ({student.class.name} {student.classArm?.name || ""})
                            </DialogDescription>
                        </DialogHeader>
                    </div>

                    <div className="p-4 sm:p-6 space-y-4 flex-1 overflow-y-auto bg-slate-50/30">
                        {reportDetails ? (
                            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50/80">
                                            <TableHead className="font-bold text-[10px] uppercase tracking-wider px-4 py-3 text-slate-500">Subject</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-wider text-slate-500">CA</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-wider text-slate-500">Exam</TableHead>
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-wider text-slate-500">{reportDetails.summary?.isThirdTerm ? "3rd Tot" : "Total"}</TableHead>
                                            {reportDetails.summary?.isThirdTerm && (
                                                <>
                                                    <TableHead className="text-center font-bold text-[10px] uppercase tracking-wider text-slate-500">1st</TableHead>
                                                    <TableHead className="text-center font-bold text-[10px] uppercase tracking-wider text-slate-500">2nd</TableHead>
                                                    <TableHead className="text-center font-bold text-[10px] uppercase tracking-wider text-slate-500">Cum. Avg</TableHead>
                                                </>
                                            )}
                                            <TableHead className="text-center font-bold text-[10px] uppercase tracking-wider text-slate-500">Grade</TableHead>
                                            <TableHead className="text-right font-bold text-[10px] uppercase tracking-wider px-4 text-slate-500">Remark</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {(reportDetails.scores ?? []).map((score: any, i: number) => {
                                            const isThird = Boolean(reportDetails.summary?.isThirdTerm);
                                            const rules = reportDetails.gradingSystem?.rules ?? [];
                                            const total = isThird
                                                ? (score.cumulativeAverage ?? score.totalScore ?? null)
                                                : (score.totalScore ?? null);
                                            const matched = [...rules].sort((a: any, b: any) => b.minScore - a.minScore).find((r: any) => total !== null && total >= r.minScore && total <= r.maxScore);
                                            const dispGrade = isThird ? (score.cumulativeGrade ?? matched?.grade) : matched?.grade;
                                            const dispRemark = isThird ? (score.cumulativeRemark ?? matched?.remark) : matched?.remark;
                                            return (
                                                <TableRow key={i} className="hover:bg-slate-50/50 transition-colors border-b last:border-none">
                                                    <TableCell className="font-bold text-slate-900 py-3.5 px-4 text-sm tracking-tight">{score.subject?.name ?? "—"}</TableCell>
                                                    <TableCell className="text-center font-bold text-slate-600 text-sm">{score.caScore ?? "—"}</TableCell>
                                                    <TableCell className="text-center font-bold text-slate-600 text-sm">{score.examScore ?? "—"}</TableCell>
                                                    <TableCell className="text-center">
                                                        <span className="font-black text-sm text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg">
                                                            {score.totalScore ?? "—"}
                                                        </span>
                                                    </TableCell>
                                                    {isThird && (
                                                        <>
                                                            <TableCell className="text-center font-bold text-slate-600 text-sm">{score.firstTermTotal ?? "—"}</TableCell>
                                                            <TableCell className="text-center font-bold text-slate-600 text-sm">{score.secondTermTotal ?? "—"}</TableCell>
                                                            <TableCell className="text-center font-black text-primary text-sm">{score.cumulativeAverage ?? "—"}</TableCell>
                                                        </>
                                                    )}
                                                    <TableCell className="text-center">
                                                        <Badge className={cn("font-black text-xs px-2.5 py-0.5 border shadow-2xs", getGradeBadgeClass(dispGrade))}>
                                                            {dispGrade ?? "—"}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold text-xs text-slate-500 px-4">
                                                        {dispRemark ?? "—"}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <div className="text-center py-16 space-y-3">
                                <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
                                <p className="font-bold text-slate-700 text-sm">Compiling Report Sheet...</p>
                            </div>
                        )}
                    </div>

                    <div className="p-4 sm:p-5 bg-white border-t border-slate-100 flex items-center justify-between gap-3">
                        <Button variant="ghost" className="rounded-xl font-bold text-xs" onClick={() => setIsViewModalOpen(false)}>
                            Close
                        </Button>
                        <Button
                            className="rounded-xl font-bold uppercase tracking-wider text-xs px-6 bg-primary hover:bg-primary/90 shadow-sm text-white h-10"
                            onClick={() => handleDownloadReport(selectedReport)}
                            disabled={isFetching}
                        >
                            <Printer className="h-4 w-4 mr-2" />
                            {isFetching ? "Generating PDF..." : "Print Official Copy"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
