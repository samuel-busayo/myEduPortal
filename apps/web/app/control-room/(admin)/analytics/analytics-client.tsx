"use client";

import React, { useMemo, useState } from "react";
import {
    Search,
    ChevronRight,
    TrendingUp,
    Users,
    GraduationCap,
    Calendar,
    ArrowUpRight,
    ArrowDownRight,
    Activity,
    School as SchoolIcon,
    BarChart3,
    ShieldAlert,
    UserPlus,
    Ban,
    CheckCircle2,
    Layers,
} from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSearchParams, useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { suspendSchool, unsuspendSchool } from "@/app/actions/control-room";
import { SuspendSchoolDialog } from "@/components/control-room/suspend-school-dialog";
import { toast } from "sonner";

interface SchoolAnalytics {
    id: string;
    name: string;
    subdomain: string;
    campusName?: string | null;
    groupName?: string | null;
    email: string;
    suspensionCount: number;
    suspensionReason?: string | null;
    createdAt: Date;
    status: string;
    studentsCount: number;
    teachersCount: number;
    classesCount: number;
    growth: number;
    activeUsers7d: number;
}

type StatusFilter = "ALL" | "ACTIVE" | "SUSPENDED";
type SortOption = "NEWEST" | "STUDENTS_DESC" | "GROWTH_DESC" | "RECENT_USERS_DESC";

export function AnalyticsClient({ schools }: { schools: SchoolAnalytics[] }) {
    const searchParams = useSearchParams();
    const router = useRouter();
    const initialSearch = searchParams.get("search") || "";

    const [searchQuery, setSearchQuery] = useState(initialSearch);
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
    const [sortBy, setSortBy] = useState<SortOption>("NEWEST");
    const [selectedSchool, setSelectedSchool] = useState<SchoolAnalytics | null>(null);
    const [isUpdating, setIsUpdating] = useState<string | null>(null);

    const [suspendModalOpen, setSuspendModalOpen] = useState(false);
    const [suspensionReason, setSuspensionReason] = useState("");
    const [schoolToSuspend, setSchoolToSuspend] = useState<SchoolAnalytics | null>(null);

    const handleToggleStatus = async (school: SchoolAnalytics) => {
        if (school.status === "ACTIVE") {
            setSchoolToSuspend(school);
            setSuspensionReason("");
            setSuspendModalOpen(true);
            return;
        }

        if (!confirm(`Reactivate portal access for ${school.name}?`)) return;

        setIsUpdating(school.id);
        try {
            const result = await unsuspendSchool(school.id);
            if (result.success) {
                const emailedCount = result.emailedCount ?? 0;
                const totalRecipients = result.totalRecipients ?? 0;
                if (totalRecipients > 0 && emailedCount > 0) {
                    toast.success(`${school.name} reactivated — notice sent to ${emailedCount} contact(s).`);
                } else {
                    toast.success(`${school.name} reactivated successfully.`);
                }
                router.refresh();
            } else {
                toast.error(result.error || "Failed to update status");
            }
        } catch {
            toast.error("An unexpected error occurred");
        } finally {
            setIsUpdating(null);
        }
    };

    const handleSuspendSubmit = async () => {
        if (!schoolToSuspend || !suspensionReason.trim()) return;
        setIsUpdating(schoolToSuspend.id);

        try {
            const result = await suspendSchool(schoolToSuspend.id, suspensionReason);
            if (result.success) {
                const emailedCount = result.emailedCount ?? 0;
                const totalRecipients = result.totalRecipients ?? 0;
                if (totalRecipients > 0 && emailedCount > 0) {
                    toast.success(`${schoolToSuspend.name} suspended — notice sent to ${emailedCount} contact(s).`);
                } else if (totalRecipients > 0) {
                    toast.warning(`${schoolToSuspend.name} suspended, but notification emails could not be delivered.`);
                } else {
                    toast.success(`${schoolToSuspend.name} suspended.`);
                }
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
            if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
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
            if (sortBy === "STUDENTS_DESC") return b.studentsCount - a.studentsCount;
            if (sortBy === "GROWTH_DESC") return b.growth - a.growth;
            if (sortBy === "RECENT_USERS_DESC") return b.activeUsers7d - a.activeUsers7d;
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
    }, [schools, searchQuery, statusFilter, sortBy]);

    const summary = useMemo(() => {
        const totalStudents = schools.reduce((acc, s) => acc + s.studentsCount, 0);
        const totalTeachers = schools.reduce((acc, s) => acc + s.teachersCount, 0);
        const totalNew7d = schools.reduce((acc, s) => acc + s.activeUsers7d, 0);
        const suspendedCount = schools.filter((s) => s.status === "SUSPENDED").length;
        const averageGrowth =
            schools.length > 0
                ? schools.reduce((acc, s) => acc + s.growth, 0) / schools.length
                : 0;
        return {
            totalStudents,
            totalTeachers,
            totalNew7d,
            suspendedCount,
            averageGrowth,
        };
    }, [schools]);

    return (
        <div className="space-y-6 pb-10">
            {/* Shared Suspension Modal with Reason Templates */}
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

            {/* School Detailed Breakdown Modal */}
            <Dialog open={!!selectedSchool} onOpenChange={(open) => !open && setSelectedSchool(null)}>
                <DialogContent className="sm:max-w-[660px] p-0 overflow-hidden bg-white border-slate-200 shadow-2xl rounded-2xl max-h-[90vh] flex flex-col">
                    {selectedSchool && (
                        <div className="flex flex-col max-h-[90vh] overflow-hidden">
                            <div className="bg-slate-900 p-6 sm:p-7 text-white relative shrink-0">
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                    <div className="flex items-center gap-2">
                                        <div
                                            className={cn(
                                                "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest border",
                                                selectedSchool.status === "ACTIVE"
                                                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                                                    : "bg-rose-500/15 text-rose-300 border-rose-400/30"
                                            )}
                                        >
                                            {selectedSchool.status}
                                        </div>
                                        {selectedSchool.campusName && (
                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-slate-200 border border-white/15">
                                                {selectedSchool.campusName}
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-xs font-mono text-slate-400">
                                        {selectedSchool.subdomain}.schmgtportal.com
                                    </span>
                                </div>
                                <DialogHeader className="text-left">
                                    <DialogTitle className="text-xl sm:text-2xl font-black text-white leading-tight">
                                        {selectedSchool.name}
                                    </DialogTitle>
                                    <DialogDescription className="text-slate-300 text-xs mt-1">
                                        {selectedSchool.groupName
                                            ? `${selectedSchool.groupName} · Institutional footprint and telemetry`
                                            : "Tenant footprint, account onboarding, and status history"}
                                    </DialogDescription>
                                </DialogHeader>
                            </div>

                            <div className="p-6 space-y-6 overflow-y-auto flex-1">
                                {selectedSchool.status === "SUSPENDED" && selectedSchool.suspensionReason && (
                                    <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 space-y-1">
                                        <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-rose-700">
                                            <ShieldAlert className="h-3.5 w-3.5" />
                                            Active Suspension Reason
                                        </div>
                                        <p className="text-sm text-rose-900 font-medium whitespace-pre-line">
                                            {selectedSchool.suspensionReason}
                                        </p>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div className="space-y-1">
                                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                            Provisioned
                                        </p>
                                        <p className="text-sm font-bold text-slate-900">
                                            {new Date(selectedSchool.createdAt).toLocaleDateString()} (
                                            {formatDistanceToNow(new Date(selectedSchool.createdAt))} ago)
                                        </p>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                            Contact Email
                                        </p>
                                        <p className="text-sm font-bold text-slate-900 truncate">
                                            {selectedSchool.email}
                                        </p>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                            Total Registered Users
                                        </p>
                                        <p className="text-sm font-bold text-slate-900">
                                            {(selectedSchool.studentsCount + selectedSchool.teachersCount).toLocaleString()} Accounts
                                        </p>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                            Recent Onboarding (7d)
                                        </p>
                                        <p className="text-sm font-bold text-slate-900">
                                            {selectedSchool.activeUsers7d} New Accounts
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                                    <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            Classes
                                        </p>
                                        <p className="text-xl font-black text-slate-900 mt-1">
                                            {selectedSchool.classesCount}
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            Students
                                        </p>
                                        <p className="text-xl font-black text-slate-900 mt-1">
                                            {selectedSchool.studentsCount.toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            Teachers
                                        </p>
                                        <p className="text-xl font-black text-slate-900 mt-1">
                                            {selectedSchool.teachersCount.toLocaleString()}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200/70 px-4 py-3 text-xs">
                                    <span className="font-semibold text-slate-600">Historical Suspensions</span>
                                    <span
                                        className={cn(
                                            "font-black",
                                            selectedSchool.suspensionCount > 0 ? "text-rose-600" : "text-emerald-600"
                                        )}
                                    >
                                        {selectedSchool.suspensionCount} time(s)
                                    </span>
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
                        Client Analytics &amp; Adoption
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Track enrollment velocity, campus growth, and account health across registered schools.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="relative w-full sm:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                            placeholder="Filter by school or domain..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 h-10 bg-white border-slate-200 rounded-xl shadow-xs text-sm"
                        />
                    </div>
                    <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                        <SelectTrigger className="w-full sm:w-48 h-10 bg-white border-slate-200 rounded-xl text-xs font-semibold">
                            <SelectValue placeholder="Sort schools" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="NEWEST">Newest Registered</SelectItem>
                            <SelectItem value="STUDENTS_DESC">Most Students</SelectItem>
                            <SelectItem value="GROWTH_DESC">Highest 30d Growth</SelectItem>
                            <SelectItem value="RECENT_USERS_DESC">Most 7d Signups</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>

            {/* Summary KPI Cards */}
            <div className="grid gap-4 md:grid-cols-3">
                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Avg. 30-Day Growth
                        </CardTitle>
                        <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <TrendingUp className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-2">
                            <span className="text-3xl font-black text-slate-900">
                                {summary.averageGrowth.toFixed(1)}%
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-emerald-700 text-xs font-bold bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full">
                                <ArrowUpRight className="h-3 w-3" />
                                {summary.averageGrowth > 0 ? "Growing" : "Steady"}
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Average student base growth across schools</p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Ecosystem Footprint
                        </CardTitle>
                        <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <Activity className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-black text-slate-900">
                                {(summary.totalStudents + summary.totalTeachers).toLocaleString()}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">Students &amp; Staff</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            {summary.totalStudents.toLocaleString()} students · {summary.totalTeachers.toLocaleString()} teachers
                        </p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            7-Day Onboarding &amp; Risk
                        </CardTitle>
                        <div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                            <UserPlus className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-2">
                            <span className="text-3xl font-black text-slate-900">
                                {summary.totalNew7d.toLocaleString()}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">New accounts (7d)</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            {summary.suspendedCount === 0 ? (
                                <span className="text-emerald-700 font-semibold">All registered portals active</span>
                            ) : (
                                <span className="text-rose-600 font-semibold">
                                    {summary.suspendedCount} portal(s) currently suspended
                                </span>
                            )}
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Filter Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <SchoolIcon className="h-5 w-5 text-slate-700" />
                    <h2 className="text-base font-bold text-slate-900">
                        School Performance ({filteredSchools.length})
                    </h2>
                </div>

                <div className="inline-flex items-center rounded-xl bg-white border border-slate-200 p-1 shadow-xs">
                    {(["ALL", "ACTIVE", "SUSPENDED"] as const).map((tab) => (
                        <button
                            key={tab}
                            type="button"
                            onClick={() => setStatusFilter(tab)}
                            className={cn(
                                "px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer",
                                statusFilter === tab
                                    ? "bg-slate-900 text-white"
                                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                            )}
                        >
                            {tab === "ALL" ? "All" : tab === "ACTIVE" ? "Active" : "Suspended"}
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

                                <button
                                    type="button"
                                    disabled={isUpdating === school.id}
                                    onClick={() => handleToggleStatus(school)}
                                    className={cn(
                                        "px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider border transition-all shrink-0 cursor-pointer",
                                        school.status === "ACTIVE"
                                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                            : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100",
                                        isUpdating === school.id && "opacity-50 pointer-events-none"
                                    )}
                                    title={
                                        school.status === "ACTIVE"
                                            ? "Click to suspend portal"
                                            : "Click to reactivate portal"
                                    }
                                >
                                    {isUpdating === school.id ? "..." : school.status}
                                </button>
                            </div>
                        </CardHeader>

                        <CardContent className="flex flex-col flex-1 gap-4">
                            <div className="grid grid-cols-2 gap-3 pt-1">
                                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                        Students
                                    </p>
                                    <div className="flex items-center gap-1.5 mt-1">
                                        <span className="text-xl font-black text-slate-900">
                                            {school.studentsCount.toLocaleString()}
                                        </span>
                                        <GraduationCap className="h-3.5 w-3.5 text-slate-400" />
                                    </div>
                                </div>
                                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                        30d Growth
                                    </p>
                                    <div
                                        className={cn(
                                            "flex items-center gap-1 font-black text-base mt-1",
                                            school.growth >= 0 ? "text-emerald-600" : "text-rose-600"
                                        )}
                                    >
                                        {school.growth >= 0 ? (
                                            <TrendingUp className="h-4 w-4" />
                                        ) : (
                                            <ArrowDownRight className="h-4 w-4" />
                                        )}
                                        {Math.abs(school.growth)}%
                                    </div>
                                </div>
                            </div>

                            <div className="bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-200/60 flex items-center justify-between text-xs">
                                <span className="font-semibold text-slate-600">New accounts (7d)</span>
                                <span className="font-black text-slate-900">
                                    {school.activeUsers7d} user(s)
                                </span>
                            </div>

                            {school.status === "SUSPENDED" && school.suspensionReason && (
                                <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200/70 rounded-xl px-3 py-2 line-clamp-2">
                                    <strong>Reason:</strong> {school.suspensionReason}
                                </p>
                            )}

                            <div className="mt-auto space-y-3 pt-1">
                                <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                                    <span className="flex items-center gap-1">
                                        <Calendar className="h-3 w-3 text-slate-400" />
                                        {formatDistanceToNow(new Date(school.createdAt))} ago
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <Users className="h-3 w-3 text-slate-400" />
                                        {school.teachersCount + school.studentsCount} total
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
                    <p className="text-slate-500 text-xs mt-1">
                        Try clearing your search term or switching status tabs.
                    </p>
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
        </div>
    );
}
