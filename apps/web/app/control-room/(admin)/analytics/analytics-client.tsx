"use client";

import React, { useMemo, useState } from "react";
import {
    Activity,
    AlertTriangle,
    ArrowDownRight,
    ArrowUpRight,
    Ban,
    BarChart3,
    Calendar,
    CheckCircle2,
    ChevronRight,
    Download,
    GraduationCap,
    Layers,
    MonitorSmartphone,
    RefreshCw,
    School as SchoolIcon,
    Search,
    ShieldAlert,
    TrendingUp,
    Users,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { suspendSchool, unsuspendSchool } from "@/app/actions/control-room";
import { SuspendSchoolDialog } from "@/components/control-room/suspend-school-dialog";
import {
    ConfirmActionDialog,
    type ConfirmActionState,
} from "@/components/control-room/confirm-action-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { buildCsvDocument } from "@/lib/csv-utils";
import type { ChurnRiskLevel } from "@/lib/saas-billing";
import { cn } from "@/lib/utils";

export interface SchoolAnalyticsItem {
    id: string;
    name: string;
    subdomain: string;
    campusName?: string | null;
    groupName?: string | null;
    email: string;
    suspensionCount: number;
    suspensionReason?: string | null;
    createdAt: string;
    lastActivityAt?: string | null;
    status: string;
    approvalStatus: string;
    subscriptionStatus: string;
    studentsCount: number;
    teachersCount: number;
    parentsCount: number;
    classesCount: number;
    examsCount: number;
    examSubmissions30d: number;
    eNotesCount: number;
    billsCount: number;
    syncBatchesCount: number;
    growth: number;
    newUsers7d: number;
    dau24h: number;
    wau7d: number;
    mau30d: number;
    milestones: {
        hasSession: boolean;
        hasSubjects: boolean;
        hasTeachers: boolean;
        hasStudents: boolean;
        hasScores: boolean;
        hasPublishedReports: boolean;
        hasExams: boolean;
    };
    completedSteps: number;
    churnRisk: {
        level: ChurnRiskLevel;
        label: string;
        tone: "emerald" | "amber" | "rose" | "slate";
    };
}

interface ClientTelemetryItem {
    platform: string;
    version: string | null;
    count: number;
}

type StatusFilter = "ALL" | "HEALTHY" | "AT_RISK" | "PENDING" | "SUSPENDED";
type SortOption =
    | "WAU_DESC"
    | "STUDENTS_DESC"
    | "FUNNEL_DESC"
    | "CHURN_FIRST"
    | "NEWEST";

const MILESTONE_LABELS: Array<{
    key: keyof SchoolAnalyticsItem["milestones"];
    label: string;
}> = [
    { key: "hasSession", label: "Session & Term" },
    { key: "hasSubjects", label: "Subjects Setup" },
    { key: "hasTeachers", label: "Teachers Added" },
    { key: "hasStudents", label: "Students Enrolled" },
    { key: "hasScores", label: "Scores Submitted" },
    { key: "hasPublishedReports", label: "Reports Published" },
    { key: "hasExams", label: "CBT Conducted" },
];

export function AnalyticsClient({
    schools,
    roleWau,
    clientTelemetry,
}: {
    schools: SchoolAnalyticsItem[];
    roleWau: Record<string, number>;
    clientTelemetry: ClientTelemetryItem[];
}) {
    const searchParams = useSearchParams();
    const router = useRouter();
    const initialSearch = searchParams.get("search") || "";

    const [searchQuery, setSearchQuery] = useState(initialSearch);
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
    const [sortBy, setSortBy] = useState<SortOption>("WAU_DESC");
    const [selectedSchool, setSelectedSchool] = useState<SchoolAnalyticsItem | null>(null);
    const [isUpdating, setIsUpdating] = useState<string | null>(null);

    const [suspendModalOpen, setSuspendModalOpen] = useState(false);
    const [suspensionReason, setSuspensionReason] = useState("");
    const [schoolToSuspend, setSchoolToSuspend] = useState<SchoolAnalyticsItem | null>(null);
    const [confirmDialog, setConfirmDialog] = useState<ConfirmActionState | null>(null);

    const handleToggleStatus = (school: SchoolAnalyticsItem) => {
        if (school.status === "ACTIVE") {
            setSchoolToSuspend(school);
            setSuspensionReason("");
            setSuspendModalOpen(true);
            return;
        }

        setConfirmDialog({
            title: "Reactivate Portal Access?",
            targetBadge: `${school.subdomain}.schmgtportal.com`,
            description: `Restore live portal access for staff, students, and parents at ${school.name}?`,
            confirmLabel: "Reactivate Portal",
            variant: "success",
            onConfirm: async () => {
                setIsUpdating(school.id);
                try {
                    const result = await unsuspendSchool(school.id);
                    if (result.success) {
                        setConfirmDialog(null);
                        toast.success(`${school.name} reactivated.`);
                        router.refresh();
                    } else {
                        toast.error(result.error || "Failed to update status");
                    }
                } catch {
                    toast.error("An unexpected error occurred");
                } finally {
                    setIsUpdating(null);
                }
            },
        });
    };

    const handleSuspendSubmit = async () => {
        if (!schoolToSuspend || !suspensionReason.trim()) return;
        setIsUpdating(schoolToSuspend.id);
        try {
            const result = await suspendSchool(schoolToSuspend.id, suspensionReason);
            if (result.success) {
                toast.success(`${schoolToSuspend.name} suspended.`);
                setSuspendModalOpen(false);
                setSuspensionReason("");
                setSchoolToSuspend(null);
                router.refresh();
            } else {
                toast.error(result.error || "Failed to suspend school");
            }
        } catch {
            toast.error("An unexpected error occurred");
        } finally {
            setIsUpdating(null);
        }
    };

    const filteredSchools = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const filtered = schools.filter((s) => {
            if (statusFilter === "HEALTHY" && s.churnRisk.level !== "HEALTHY") return false;
            if (
                statusFilter === "AT_RISK" &&
                s.churnRisk.level !== "CHURN_RISK" &&
                s.churnRisk.level !== "STALLED_SETUP" &&
                s.churnRisk.level !== "LOW_ACTIVITY"
            ) {
                return false;
            }
            if (statusFilter === "PENDING" && s.approvalStatus !== "PENDING") return false;
            if (statusFilter === "SUSPENDED" && s.status !== "SUSPENDED") return false;
            if (!q) return true;
            return (
                s.name.toLowerCase().includes(q) ||
                s.subdomain.toLowerCase().includes(q) ||
                (s.campusName && s.campusName.toLowerCase().includes(q)) ||
                (s.groupName && s.groupName.toLowerCase().includes(q)) ||
                s.email.toLowerCase().includes(q)
            );
        });

        return [...filtered].sort((a, b) => {
            if (sortBy === "WAU_DESC") {
                if (b.wau7d !== a.wau7d) return b.wau7d - a.wau7d;
                return b.studentsCount - a.studentsCount;
            }
            if (sortBy === "STUDENTS_DESC") return b.studentsCount - a.studentsCount;
            if (sortBy === "FUNNEL_DESC") return b.completedSteps - a.completedSteps;
            if (sortBy === "CHURN_FIRST") {
                const rank: Record<ChurnRiskLevel, number> = {
                    CHURN_RISK: 0,
                    STALLED_SETUP: 1,
                    PENDING_APPROVAL: 2,
                    LOW_ACTIVITY: 3,
                    SUSPENDED: 4,
                    HEALTHY: 5,
                };
                return rank[a.churnRisk.level] - rank[b.churnRisk.level];
            }
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
    }, [schools, searchQuery, statusFilter, sortBy]);

    const summary = useMemo(() => {
        const totalStudents = schools.reduce((acc, s) => acc + s.studentsCount, 0);
        const totalTeachers = schools.reduce((acc, s) => acc + s.teachersCount, 0);
        const totalParents = schools.reduce((acc, s) => acc + s.parentsCount, 0);
        const totalDau = schools.reduce((acc, s) => acc + s.dau24h, 0);
        const totalWau = schools.reduce((acc, s) => acc + s.wau7d, 0);
        const totalMau = schools.reduce((acc, s) => acc + s.mau30d, 0);
        const totalSyncBatches = schools.reduce((acc, s) => acc + s.syncBatchesCount, 0);
        const atRiskCount = schools.filter(
            (s) => s.churnRisk.level === "CHURN_RISK" || s.churnRisk.level === "STALLED_SETUP"
        ).length;
        const pendingApprovalCount = schools.filter((s) => s.approvalStatus === "PENDING").length;
        const avgFunnel =
            schools.length > 0
                ? schools.reduce((acc, s) => acc + s.completedSteps, 0) / schools.length
                : 0;

        const funnelCounts = MILESTONE_LABELS.map((m) => ({
            ...m,
            count: schools.filter((s) => s.milestones[m.key]).length,
        }));

        return {
            totalStudents,
            totalTeachers,
            totalParents,
            totalDau,
            totalWau,
            totalMau,
            totalSyncBatches,
            atRiskCount,
            pendingApprovalCount,
            avgFunnel,
            funnelCounts,
        };
    }, [schools]);

    const handleExportCsv = () => {
        const csv = buildCsvDocument(
            [
                { key: "name", label: "School Name" },
                { key: "subdomain", label: "Subdomain" },
                { key: "campusName", label: "Campus" },
                { key: "status", label: "Portal Status" },
                { key: "approvalStatus", label: "Approval Status" },
                { key: "subscriptionStatus", label: "Billing Status" },
                { key: "churnLabel", label: "Health / Risk" },
                { key: "dau24h", label: "DAU (24h)" },
                { key: "wau7d", label: "WAU (7d)" },
                { key: "mau30d", label: "MAU (30d)" },
                { key: "studentsCount", label: "Students" },
                { key: "teachersCount", label: "Teachers" },
                { key: "parentsCount", label: "Parents" },
                { key: "completedSteps", label: "Setup Funnel (/7)" },
                { key: "examsCount", label: "Exams" },
                { key: "examSubmissions30d", label: "Exam Submissions (30d)" },
                { key: "syncBatchesCount", label: "UniPort Sync Batches" },
                { key: "lastActivityAt", label: "Last Activity UTC" },
            ],
            filteredSchools.map((s) => ({
                ...s,
                churnLabel: s.churnRisk.label,
            }))
        );
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `schmgtportal-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast.success(`Exported telemetry for ${filteredSchools.length} school(s).`);
    };

    const toneBadgeClass = (tone: "emerald" | "amber" | "rose" | "slate") => {
        if (tone === "emerald") return "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (tone === "amber") return "bg-amber-50 text-amber-800 border-amber-200";
        if (tone === "rose") return "bg-rose-50 text-rose-700 border-rose-200";
        return "bg-slate-100 text-slate-700 border-slate-200";
    };

    return (
        <div className="space-y-6 pb-12">
            <SuspendSchoolDialog
                open={suspendModalOpen}
                onOpenChange={(open) => {
                    setSuspendModalOpen(open);
                    if (!open) setSchoolToSuspend(null);
                }}
                school={schoolToSuspend}
                reason={suspensionReason}
                onReasonChange={setSuspensionReason}
                onConfirm={handleSuspendSubmit}
                isSubmitting={Boolean(isUpdating)}
            />

            {/* Detailed School Telemetry Breakdown Modal */}
            <Dialog open={!!selectedSchool} onOpenChange={(open) => !open && setSelectedSchool(null)}>
                <DialogContent className="sm:max-w-[700px] p-0 overflow-hidden bg-white border-slate-200 shadow-2xl rounded-2xl max-h-[90vh] flex flex-col">
                    {selectedSchool && (
                        <div className="flex flex-col max-h-[90vh] overflow-hidden">
                            <div className="bg-slate-900 p-6 text-white shrink-0">
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span
                                            className={cn(
                                                "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest border",
                                                selectedSchool.status === "ACTIVE"
                                                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                                                    : "bg-rose-500/15 text-rose-300 border-rose-400/30"
                                            )}
                                        >
                                            {selectedSchool.status}
                                        </span>
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-amber-300 border border-white/15">
                                            {selectedSchool.churnRisk.label}
                                        </span>
                                    </div>
                                    <span className="text-xs font-mono text-slate-400">
                                        {selectedSchool.subdomain}.schmgtportal.com
                                    </span>
                                </div>
                                <DialogHeader className="text-left">
                                    <DialogTitle className="text-xl sm:text-2xl font-black text-white">
                                        {selectedSchool.name}
                                    </DialogTitle>
                                    <DialogDescription className="text-slate-300 text-xs mt-1">
                                        {selectedSchool.groupName
                                            ? `${selectedSchool.groupName}${selectedSchool.campusName ? ` · ${selectedSchool.campusName}` : ""}`
                                            : selectedSchool.email}
                                    </DialogDescription>
                                </DialogHeader>
                            </div>

                            <div className="p-6 space-y-6 overflow-y-auto flex-1">
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            DAU (24h Logins)
                                        </p>
                                        <p className="text-2xl font-black text-slate-900 mt-1">
                                            {selectedSchool.dau24h.toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            WAU (7d Logins)
                                        </p>
                                        <p className="text-2xl font-black text-slate-900 mt-1">
                                            {selectedSchool.wau7d.toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            MAU (30d Logins)
                                        </p>
                                        <p className="text-2xl font-black text-slate-900 mt-1">
                                            {selectedSchool.mau30d.toLocaleString()}
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-2.5">
                                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-600">
                                        Activation Funnel ({selectedSchool.completedSteps}/7 Milestones)
                                    </h4>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                        {MILESTONE_LABELS.map((item) => {
                                            const done = selectedSchool.milestones[item.key];
                                            return (
                                                <div
                                                    key={item.key}
                                                    className={cn(
                                                        "rounded-xl border px-3 py-2 text-xs font-semibold flex items-center gap-2",
                                                        done
                                                            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                                            : "bg-slate-50 border-slate-200 text-slate-400"
                                                    )}
                                                >
                                                    <CheckCircle2
                                                        className={cn(
                                                            "h-3.5 w-3.5 shrink-0",
                                                            done ? "text-emerald-600" : "text-slate-300"
                                                        )}
                                                    />
                                                    <span>{item.label}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
                                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/60">
                                        <p className="text-[10px] font-bold uppercase text-slate-500">Students</p>
                                        <p className="text-lg font-black text-slate-900 mt-0.5">{selectedSchool.studentsCount.toLocaleString()}</p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/60">
                                        <p className="text-[10px] font-bold uppercase text-slate-500">Exams (30d Subs)</p>
                                        <p className="text-lg font-black text-slate-900 mt-0.5">
                                            {selectedSchool.examsCount} <span className="text-xs font-semibold text-slate-500">({selectedSchool.examSubmissions30d})</span>
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/60">
                                        <p className="text-[10px] font-bold uppercase text-slate-500">E-Notes / Bills</p>
                                        <p className="text-lg font-black text-slate-900 mt-0.5">
                                            {selectedSchool.eNotesCount} / {selectedSchool.billsCount}
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/60">
                                        <p className="text-[10px] font-bold uppercase text-slate-500">UniPort Syncs</p>
                                        <p className="text-lg font-black text-slate-900 mt-0.5">{selectedSchool.syncBatchesCount.toLocaleString()}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
                                <Button
                                    type="button"
                                    variant={selectedSchool.status === "ACTIVE" ? "destructive" : "default"}
                                    onClick={() => {
                                        const target = selectedSchool;
                                        setSelectedSchool(null);
                                        handleToggleStatus(target);
                                    }}
                                    className="rounded-xl font-bold text-xs"
                                >
                                    {selectedSchool.status === "ACTIVE" ? (
                                        <><Ban className="h-3.5 w-3.5 mr-1.5" /> Suspend Portal</>
                                    ) : (
                                        <><CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> Reactivate Portal</>
                                    )}
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setSelectedSchool(null)}
                                    className="rounded-xl px-6 font-bold text-xs"
                                >
                                    Close
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Executive Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                        Usage, Engagement &amp; Retention Analytics
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        True login activity (DAU/WAU/MAU), school setup funnel progression, UniPort client versions, and churn signals.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative w-full sm:w-56">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                            placeholder="Filter schools or domains..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 h-10 bg-white border-slate-200 rounded-xl shadow-xs text-sm"
                        />
                    </div>
                    <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                        <SelectTrigger className="w-full sm:w-44 h-10 bg-white border-slate-200 rounded-xl text-xs font-semibold">
                            <SelectValue placeholder="Sort schools" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="WAU_DESC">Most Active (7d WAU)</SelectItem>
                            <SelectItem value="STUDENTS_DESC">Most Students</SelectItem>
                            <SelectItem value="FUNNEL_DESC">Highest Setup Funnel</SelectItem>
                            <SelectItem value="CHURN_FIRST">Churn Risk First</SelectItem>
                            <SelectItem value="NEWEST">Newest Registered</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleExportCsv}
                        className="h-10 rounded-xl border-slate-200 bg-white text-xs font-bold gap-1.5"
                    >
                        <Download className="h-3.5 w-3.5" />
                        Export CSV
                    </Button>
                </div>
            </div>

            {/* True Engagement KPI Strip */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Active Users (DAU / WAU / MAU)
                        </CardTitle>
                        <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <Activity className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-black text-slate-900">
                                {summary.totalDau.toLocaleString()}
                            </span>
                            <span className="text-xs font-bold text-slate-400">
                                / {summary.totalWau.toLocaleString()} / {summary.totalMau.toLocaleString()}
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                            Teachers: <strong>{roleWau.TEACHER || 0}</strong> · Students: <strong>{roleWau.STUDENT || 0}</strong> · Parents: <strong>{roleWau.PARENT || 0}</strong> (7d)
                        </p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Ecosystem Footprint
                        </CardTitle>
                        <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <Users className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">
                            {(summary.totalStudents + summary.totalTeachers + summary.totalParents).toLocaleString()}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                            {summary.totalStudents.toLocaleString()} students · {summary.totalTeachers.toLocaleString()} teachers · {summary.totalParents.toLocaleString()} parents
                        </p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Setup Funnel Avg
                        </CardTitle>
                        <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                            <TrendingUp className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-black text-slate-900">
                            {summary.avgFunnel.toFixed(1)} <span className="text-sm font-bold text-slate-400">/ 7 steps</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                            {summary.totalSyncBatches.toLocaleString()} UniPort offline sync batches recorded
                        </p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Retention &amp; Gate Radar
                        </CardTitle>
                        <div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                            <AlertTriangle className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-baseline gap-2">
                            <span className={cn("text-2xl font-black", summary.atRiskCount > 0 ? "text-rose-600" : "text-emerald-700")}>
                                {summary.atRiskCount}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">At Risk / Stalled</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                            {summary.pendingApprovalCount} awaiting 72h SuperAdmin approval
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Activation Funnel + Client App Version Telemetry */}
            <div className="grid gap-4 lg:grid-cols-12">
                <Card className="lg:col-span-7 border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-black text-slate-900 flex items-center gap-2">
                            <BarChart3 className="h-4 w-4 text-indigo-600" />
                            Fleet Activation Funnel ({schools.length} Schools)
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {summary.funnelCounts.map((step) => {
                            const pct = schools.length > 0 ? Math.round((step.count / schools.length) * 100) : 0;
                            return (
                                <div key={step.key} className="space-y-1">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-slate-700">{step.label}</span>
                                        <span className="font-mono font-bold text-slate-900">
                                            {step.count}/{schools.length} ({pct}%)
                                        </span>
                                    </div>
                                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                        <div
                                            className="h-full rounded-full bg-slate-900 transition-all"
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>

                <Card className="lg:col-span-5 border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-black text-slate-900 flex items-center gap-2">
                            <MonitorSmartphone className="h-4 w-4 text-emerald-600" />
                            Client App &amp; Version Telemetry (30d)
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {clientTelemetry.length === 0 ? (
                            <p className="text-xs text-slate-500 py-6 text-center">
                                Client login telemetry will populate automatically as Web, UniPort desktop/Android, and Web CBT users authenticate.
                            </p>
                        ) : (
                            <div className="space-y-2.5">
                                {clientTelemetry.slice(0, 8).map((item, idx) => (
                                    <div
                                        key={`${item.platform}-${item.version || "none"}-${idx}`}
                                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
                                    >
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-slate-900">{item.platform}</span>
                                            {item.version && (
                                                <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 font-mono text-[10px] font-bold text-indigo-700">
                                                    v{item.version}
                                                </span>
                                            )}
                                        </div>
                                        <span className="font-black text-slate-900 tabular-nums">
                                            {item.count.toLocaleString()} user(s)
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Filter Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <SchoolIcon className="h-5 w-5 text-slate-700" />
                    <h2 className="text-base font-bold text-slate-900">
                        School Telemetry ({filteredSchools.length})
                    </h2>
                </div>

                <div className="inline-flex flex-wrap items-center rounded-xl bg-white border border-slate-200 p-1 shadow-xs gap-1">
                    {(
                        [
                            { id: "ALL", label: "All" },
                            { id: "HEALTHY", label: "Healthy" },
                            { id: "AT_RISK", label: "At Risk / Stalled" },
                            { id: "PENDING", label: "Pending Approval" },
                            { id: "SUSPENDED", label: "Suspended" },
                        ] as const
                    ).map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setStatusFilter(tab.id)}
                            className={cn(
                                "px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer",
                                statusFilter === tab.id
                                    ? "bg-slate-900 text-white"
                                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                            )}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Cards Grid */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredSchools.map((school) => (
                    <Card
                        key={school.id}
                        className="bg-white border-slate-200/80 hover:border-slate-300 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col h-full rounded-2xl"
                    >
                        <CardHeader className="pb-3">
                            <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0">
                                    <CardTitle className="text-sm font-black text-slate-900 line-clamp-1">
                                        {school.name}
                                    </CardTitle>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-[11px] font-mono text-slate-500 truncate">
                                            {school.subdomain}.schmgtportal.com
                                        </span>
                                        {school.campusName && (
                                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                                <Layers className="h-2.5 w-2.5" />
                                                {school.campusName}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <span
                                    className={cn(
                                        "px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border shrink-0",
                                        toneBadgeClass(school.churnRisk.tone)
                                    )}
                                >
                                    {school.churnRisk.label}
                                </span>
                            </div>
                        </CardHeader>

                        <CardContent className="flex flex-col flex-1 gap-3.5">
                            <div className="grid grid-cols-3 gap-2">
                                <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">WAU 7d</p>
                                    <p className="text-lg font-black text-slate-900 mt-0.5 tabular-nums">
                                        {school.wau7d}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Students</p>
                                    <p className="text-lg font-black text-slate-900 mt-0.5 tabular-nums">
                                        {school.studentsCount.toLocaleString()}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">30d Growth</p>
                                    <div
                                        className={cn(
                                            "flex items-center gap-0.5 font-black text-sm mt-1 tabular-nums",
                                            school.growth >= 0 ? "text-emerald-600" : "text-rose-600"
                                        )}
                                    >
                                        {school.growth >= 0 ? (
                                            <ArrowUpRight className="h-3.5 w-3.5" />
                                        ) : (
                                            <ArrowDownRight className="h-3.5 w-3.5" />
                                        )}
                                        {Math.abs(school.growth)}%
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-semibold text-slate-600">Setup Progress</span>
                                    <span className="font-black text-slate-900">
                                        {school.completedSteps}/7 steps
                                    </span>
                                </div>
                                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                        className="h-full rounded-full bg-emerald-600"
                                        style={{ width: `${Math.round((school.completedSteps / 7) * 100)}%` }}
                                    />
                                </div>
                            </div>

                            <div className="bg-slate-50 rounded-xl px-3 py-2 border border-slate-200/60 flex items-center justify-between text-[11px]">
                                <span className="font-semibold text-slate-600 flex items-center gap-1">
                                    <RefreshCw className="h-3 w-3 text-slate-400" />
                                    Last active
                                </span>
                                <span className="font-bold text-slate-900">
                                    {school.lastActivityAt
                                        ? `${formatDistanceToNow(new Date(school.lastActivityAt))} ago`
                                        : "No login yet"}
                                </span>
                            </div>

                            <div className="mt-auto space-y-2.5 pt-1">
                                <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                                    <span className="flex items-center gap-1">
                                        <Calendar className="h-3 w-3 text-slate-400" />
                                        {formatDistanceToNow(new Date(school.createdAt))} old
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <GraduationCap className="h-3 w-3 text-slate-400" />
                                        {school.syncBatchesCount} syncs · {school.examsCount} exams
                                    </span>
                                </div>
                                <Button
                                    type="button"
                                    onClick={() => setSelectedSchool(school)}
                                    variant="secondary"
                                    className="w-full bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-700 font-bold text-xs rounded-xl h-10 transition-colors"
                                >
                                    Detailed Breakdown <ChevronRight className="ml-1.5 h-3.5 w-3.5" />
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {filteredSchools.length === 0 && (
                <div className="p-16 text-center bg-white rounded-2xl border border-dashed border-slate-200">
                    <BarChart3 className="h-10 w-10 text-slate-300 mx-auto mb-3" />
                    <h3 className="text-base font-bold text-slate-900">No schools match your filters</h3>
                    <Button
                        type="button"
                        variant="outline"
                        className="mt-4 rounded-xl text-xs font-semibold"
                        onClick={() => {
                            setSearchQuery("");
                            setStatusFilter("ALL");
                        }}
                    >
                        Reset Filters
                    </Button>
                </div>
            )}

            <ConfirmActionDialog
                state={confirmDialog}
                onClose={() => setConfirmDialog(null)}
                isBusy={Boolean(isUpdating)}
            />
        </div>
    );
}
