"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
    Building2,
    Users,
    GraduationCap,
    Activity,
    MoreHorizontal,
    Ban,
    Trash2,
    CheckCircle2,
    Clock,
    FileDown,
    AlertOctagon,
    Loader2,
    Mail,
    Send,
    Database,
    RefreshCw,
    AlertTriangle,
    Copy,
    Search,
    Layers,
    ShieldCheck,
    ShieldAlert,
    ExternalLink,
    X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SuspendSchoolDialog } from "@/components/control-room/suspend-school-dialog";
import { SystemAlertsPanel, SystemAlertItem } from "@/components/control-room/system-alerts-panel";
import { BreachNoticeDialog } from "@/components/control-room/breach-notice-dialog";
import {
    ConfirmActionDialog,
    type ConfirmActionState,
} from "@/components/control-room/confirm-action-dialog";
import {
    suspendSchool,
    unsuspendSchool,
    softDeleteSchool,
    purgeSchool,
    sendBulkEmail,
    upgradeSchoolToMultiCampus,
    updateGroupQuota,
    approveOnboardingAction,
    forfeitAndSuspendOnboardingAction,
} from "@/app/actions/control-room";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

type SchoolData = {
    id: string;
    name: string;
    subdomain: string;
    email?: string | null;
    campusName?: string | null;
    groupId?: string | null;
    groupName?: string | null;
    groupSubdomain?: string | null;
    groupMaxCampuses?: number | null;
    registeredAt: Date;
    status: string;
    suspensionReason?: string | null;
    suspensionCount?: number;
    deletionRequestedAt?: Date | string | null;
    deletionScheduledFor?: Date | string | null;
    deletionReason?: string | null;
    studentsCount: number;
    teachersCount: number;
};

interface IncidentNoticeSummary {
    id: string;
    severity: string;
    title: string;
    targetScope: string;
    targetSchoolIds: string[];
    recipientCount: number;
    failedCount: number;
    discoveredAt: string;
    ndpcDeadlineAt: string;
    createdAt: string;
}

interface PendingApprovalItem {
    targetType: "GROUP" | "SCHOOL";
    id: string;
    name: string;
    subdomain: string;
    email?: string | null;
    createdAt: string;
    approvalDeadlineAt?: string | null;
    status: string;
}

interface DashboardClientProps {
    schools: SchoolData[];
    systemAlerts: SystemAlertItem[];
    incidentNotices?: IncidentNoticeSummary[];
    pendingApprovals?: PendingApprovalItem[];
    metrics: {
        totalSchools: number;
        activeSchools: number;
        suspendedSchools: number;
        multiCampusCount: number;
        totalStudents: number;
        totalTeachers: number;
    };
}

type DirectoryFilter = "ALL" | "ACTIVE" | "SUSPENDED" | "MULTI_CAMPUS";

export function DashboardClient({
    schools,
    metrics,
    systemAlerts,
    incidentNotices = [],
    pendingApprovals = [],
}: DashboardClientProps) {
    const router = useRouter();
    const [searchQuery, setSearchQuery] = useState("");
    const [directoryFilter, setDirectoryFilter] = useState<DirectoryFilter>("ALL");
    const [approvingId, setApprovingId] = useState<string | null>(null);
    const [confirmDialog, setConfirmDialog] = useState<ConfirmActionState | null>(null);

    const handleApproveOnboarding = async (item: PendingApprovalItem) => {
        setApprovingId(item.id);
        try {
            const res = await approveOnboardingAction({
                targetType: item.targetType,
                targetId: item.id,
                grantTrial: true,
            });
            if (res.success) {
                toast.success(`${item.name} approved — 30-day free trial activated!`);
                router.refresh();
            } else {
                toast.error(res.error || "Approval failed");
            }
        } finally {
            setApprovingId(null);
        }
    };

    const handleDeclineOnboarding = (item: PendingApprovalItem) => {
        setConfirmDialog({
            title: "Forfeit Free Trial & Suspend?",
            targetBadge: `${item.subdomain}.schmgtportal.com`,
            description: `Forfeit the free trial and suspend portal access for ${item.name}?`,
            consequenceNote:
                "All portal logins for this onboarding institution will be suspended until reactivated from the Control Room.",
            confirmLabel: "Forfeit & Suspend",
            variant: "warning",
            onConfirm: async () => {
                setApprovingId(item.id);
                try {
                    const res = await forfeitAndSuspendOnboardingAction({
                        targetType: item.targetType,
                        targetId: item.id,
                    });
                    if (res.success) {
                        setConfirmDialog(null);
                        toast.warning(`${item.name} trial forfeited and portal suspended.`);
                        router.refresh();
                    } else {
                        toast.error(res.error || "Suspension failed");
                    }
                } finally {
                    setApprovingId(null);
                }
            },
        });
    };

    const [suspendModalOpen, setSuspendModalOpen] = useState(false);
    const [purgeModalOpen, setPurgeModalOpen] = useState(false);
    const [selectedSchool, setSelectedSchool] = useState<SchoolData | null>(null);
    const [suspensionReason, setSuspensionReason] = useState("");
    const [purgeConfirmText, setPurgeConfirmText] = useState("");
    const [isProcessing, setIsProcessing] = useState(false);
    const [exportingId, setExportingId] = useState<string | null>(null);

    // Multi-Campus Upgrade State
    const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
    const [directorName, setDirectorName] = useState("");
    const [directorEmail, setDirectorEmail] = useState("");
    const [directorPassword, setDirectorPassword] = useState("");
    const [maxCampusesQuota, setMaxCampusesQuota] = useState(3);
    const [mainCampusName, setMainCampusName] = useState("Main Campus");

    // Quota Edit State
    const [quotaModalOpen, setQuotaModalOpen] = useState(false);
    const [editQuotaValue, setEditQuotaValue] = useState(3);

    // Newsletter State
    const [newsletterModalOpen, setNewsletterModalOpen] = useState(false);
    const [newsletterSubject, setNewsletterSubject] = useState("");
    const [newsletterContent, setNewsletterContent] = useState("");
    const [newsletterAudience, setNewsletterAudience] = useState<"ALL" | "ACTIVE" | "SUSPENDED">("ALL");

    // 72h Breach Notification State
    const [breachModalOpen, setBreachModalOpen] = useState(false);

    // CBT Storage Maintenance State
    const [storageModalOpen, setStorageModalOpen] = useState(false);
    const [storageLoading, setStorageLoading] = useState(false);
    const [migratingStorage, setMigratingStorage] = useState(false);
    const [storageStatus, setStorageStatus] = useState<{
        remainingCount: number;
        approxMb: number;
        storageEnabled: boolean;
        bucket: string;
    } | null>(null);
    const [migrationSummary, setMigrationSummary] = useState<{
        uploadedToStorageCount: number;
        deduplicatedCount: number;
    } | null>(null);

    const filteredSchools = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return schools.filter((school) => {
            if (directoryFilter === "ACTIVE" && school.status !== "ACTIVE") return false;
            if (directoryFilter === "SUSPENDED" && school.status !== "SUSPENDED") return false;
            if (directoryFilter === "MULTI_CAMPUS" && !school.groupId) return false;
            if (!q) return true;
            return (
                school.name.toLowerCase().includes(q) ||
                school.subdomain.toLowerCase().includes(q) ||
                (school.email && school.email.toLowerCase().includes(q)) ||
                (school.campusName && school.campusName.toLowerCase().includes(q)) ||
                (school.groupName && school.groupName.toLowerCase().includes(q))
            );
        });
    }, [schools, searchQuery, directoryFilter]);

    const activePercentage =
        metrics.totalSchools > 0
            ? Math.round((metrics.activeSchools / metrics.totalSchools) * 100)
            : 100;

    const fetchStorageStatus = async () => {
        setStorageLoading(true);
        try {
            const res = await fetch("/api/cbt/maintenance/migrate-attachments");
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Failed to load storage status");
            setStorageStatus(data);
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : "Failed to check CBT storage status");
        } finally {
            setStorageLoading(false);
        }
    };

    const handleOpenStorageMaintenance = () => {
        setMigrationSummary(null);
        setStorageModalOpen(true);
        void fetchStorageStatus();
    };

    const handleRunStorageMigration = async () => {
        setMigratingStorage(true);
        let totalUploaded = 0;
        let totalDeduped = 0;
        try {
            let hasMore = true;
            while (hasMore) {
                const res = await fetch("/api/cbt/maintenance/migrate-attachments", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ batchSize: 15 }),
                });
                const data = await res.json();
                if (!res.ok) {
                    throw new Error(data.error || "Migration batch failed");
                }
                totalUploaded += Number(data.uploadedToStorageCount || 0);
                totalDeduped += Number(data.deduplicatedCount || 0);
                setStorageStatus({
                    remainingCount: Number(data.remainingCount || 0),
                    approxMb: Number(data.remainingCount || 0) === 0 ? 0 : (storageStatus?.approxMb ?? 0),
                    storageEnabled: Boolean(data.storageEnabled),
                    bucket: data.bucket || "cbt-attachments",
                });
                setMigrationSummary({
                    uploadedToStorageCount: totalUploaded,
                    deduplicatedCount: totalDeduped,
                });
                hasMore = Boolean(data.hasMore);
            }
            await fetchStorageStatus();
            if (totalUploaded > 0 || totalDeduped > 0) {
                toast.success(`Migrated ${totalUploaded} practical files and cleaned ${totalDeduped} records.`);
            } else {
                toast.info("No rows were updated. Ensure Supabase Storage keys are configured.");
            }
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : "CBT attachment migration failed.");
        } finally {
            setMigratingStorage(false);
        }
    };

    const handleOpenUpgrade = (school: SchoolData) => {
        setSelectedSchool(school);
        setDirectorName("");
        setDirectorEmail("");
        setDirectorPassword("");
        setMaxCampusesQuota(3);
        setMainCampusName("Main Campus");
        setUpgradeModalOpen(true);
    };

    const handleUpgradeSubmit = async () => {
        if (!selectedSchool) return;
        if (!directorName.trim() || !directorEmail.trim() || !directorPassword.trim()) {
            toast.error("Please fill all required director credentials.");
            return;
        }

        setIsProcessing(true);
        const res = await upgradeSchoolToMultiCampus({
            schoolId: selectedSchool.id,
            directorName,
            directorEmail,
            directorPassword,
            maxCampuses: maxCampusesQuota,
            mainCampusName,
        });
        setIsProcessing(false);

        if (res.success) {
            toast.success(`${selectedSchool.name} upgraded to Multi-Campus group successfully!`);
            setUpgradeModalOpen(false);
            router.refresh();
        } else {
            toast.error(res.error || "Failed to upgrade school.");
        }
    };

    const handleOpenQuota = (school: SchoolData) => {
        setSelectedSchool(school);
        setEditQuotaValue(school.groupMaxCampuses || 3);
        setQuotaModalOpen(true);
    };

    const handleQuotaSubmit = async () => {
        if (!selectedSchool || !selectedSchool.groupId) return;

        setIsProcessing(true);
        const res = await updateGroupQuota(selectedSchool.groupId, editQuotaValue);
        setIsProcessing(false);

        if (res.success) {
            toast.success(`Campus quota updated to ${editQuotaValue} campuses.`);
            setQuotaModalOpen(false);
            router.refresh();
        } else {
            toast.error(res.error || "Failed to update campus quota.");
        }
    };

    const handleSuspendClick = (school: SchoolData) => {
        setSelectedSchool(school);
        setSuspensionReason("");
        setSuspendModalOpen(true);
    };

    const handleSuspendSubmit = async () => {
        if (!selectedSchool || !suspensionReason.trim()) return;
        setIsProcessing(true);
        const res = await suspendSchool(selectedSchool.id, suspensionReason);
        setIsProcessing(false);
        if (res.success) {
            const emailedCount = (res as { emailedCount?: number }).emailedCount ?? 0;
            const totalRecipients = (res as { totalRecipients?: number }).totalRecipients ?? 0;
            if (totalRecipients > 0 && emailedCount > 0) {
                toast.success(
                    `${selectedSchool.name} suspended — notification sent to ${emailedCount} contact(s).`
                );
            } else if (totalRecipients > 0) {
                toast.warning(
                    `${selectedSchool.name} suspended, but notification email delivery did not complete.`
                );
            } else {
                toast.success(`${selectedSchool.name} has been suspended.`);
            }
            setSuspendModalOpen(false);
            setSuspensionReason("");
            router.refresh();
        } else {
            toast.error(res.error || "Failed to suspend school.");
        }
    };

    const handleUnsuspend = async (school: SchoolData) => {
        setIsProcessing(true);
        const res = await unsuspendSchool(school.id);
        setIsProcessing(false);
        if (res.success) {
            const emailedCount = (res as { emailedCount?: number }).emailedCount ?? 0;
            const totalRecipients = (res as { totalRecipients?: number }).totalRecipients ?? 0;
            if (totalRecipients > 0 && emailedCount > 0) {
                toast.success(`${school.name} reactivated — notice sent to ${emailedCount} contact(s).`);
            } else {
                toast.success(`${school.name} is now active.`);
            }
            router.refresh();
        } else {
            toast.error(res.error || "Failed to unsuspend school.");
        }
    };

    const handleSoftDelete = (school: SchoolData) => {
        setConfirmDialog({
            title: "Logically Delete School Portal?",
            targetBadge: `${school.subdomain}.schmgtportal.com`,
            description: `Move ${school.name} to deleted records and remove it from active Control Room directories?`,
            consequenceNote:
                "Access will be revoked immediately while preserving recoverable archives inside the Security Offboarding queue.",
            confirmLabel: "Delete School",
            variant: "danger",
            onConfirm: async () => {
                setIsProcessing(true);
                try {
                    const res = await softDeleteSchool(school.id);
                    if (res.success) {
                        setConfirmDialog(null);
                        toast.success(`${school.name} moved to deleted records.`);
                        router.refresh();
                    } else {
                        toast.error(res.error || "Failed to delete school.");
                    }
                } finally {
                    setIsProcessing(false);
                }
            },
        });
    };

    const handleExport = async (school: SchoolData) => {
        setExportingId(school.id);
        try {
            const url = `/api/control-room/export/${school.id}`;
            const a = document.createElement("a");
            a.href = url;
            a.download = `${school.subdomain}-export.zip`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            toast.success(`Export started for ${school.name}. Check your downloads.`);
        } catch {
            toast.error("Failed to start export.");
        } finally {
            setTimeout(() => setExportingId(null), 3000);
        }
    };

    const handleExportGroup = async (school: SchoolData) => {
        if (!school.groupId) return;
        const key = `group-${school.groupId}`;
        setExportingId(key);
        try {
            const url = `/api/control-room/export-group/${school.groupId}`;
            const a = document.createElement("a");
            a.href = url;
            a.download = `${school.groupSubdomain || school.subdomain}-network-export.zip`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            toast.success(`Full network archive started for ${school.groupName || school.name}.`);
        } catch {
            toast.error("Failed to start network export.");
        } finally {
            setTimeout(() => setExportingId(null), 3000);
        }
    };

    const handlePurgeClick = (school: SchoolData) => {
        setSelectedSchool(school);
        setPurgeConfirmText("");
        setPurgeModalOpen(true);
    };

    const handlePurgeConfirm = async () => {
        if (!selectedSchool) return;
        if (purgeConfirmText !== selectedSchool.subdomain) return;

        setIsProcessing(true);
        const res = await purgeSchool(selectedSchool.id);
        setIsProcessing(false);

        if (res.success) {
            toast.success(`${(res as any).schoolName} has been permanently purged from the platform.`);
            setPurgeModalOpen(false);
            setPurgeConfirmText("");
            router.refresh();
        } else {
            toast.error(res.error || "Purge failed. Check server logs.");
        }
    };

    const handleSendNewsletter = async () => {
        if (!newsletterSubject.trim() || !newsletterContent.trim()) return;
        setIsProcessing(true);
        const res = await sendBulkEmail(newsletterSubject, newsletterContent, newsletterAudience);
        setIsProcessing(false);
        if (res.success) {
            toast.success(`Newsletter dispatched to ${(res as any).count} school admins!`);
            setNewsletterModalOpen(false);
            setNewsletterSubject("");
            setNewsletterContent("");
        } else {
            toast.error(res.error || "Failed to send newsletter.");
        }
    };

    return (
        <div className="space-y-6 pb-10">
            {/* Page Header */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                        SaaS Fleet Overview
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Monitor registered institutions, manage portal access, and broadcast announcements.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setBreachModalOpen(true)}
                        className="border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-800 font-bold rounded-xl h-10 px-4 shadow-xs"
                    >
                        <ShieldAlert className="h-4 w-4 mr-2 text-rose-600" />
                        72h Breach Notice
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleOpenStorageMaintenance}
                        className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl h-10 px-4 shadow-xs"
                    >
                        <Database className="h-4 w-4 mr-2 text-indigo-600" />
                        Storage Maintenance
                    </Button>
                    <Button
                        type="button"
                        onClick={() => setNewsletterModalOpen(true)}
                        className="bg-slate-900 hover:bg-slate-800 text-white font-bold shadow-xs rounded-xl h-10 px-4"
                    >
                        <Mail className="h-4 w-4 mr-2" />
                        Send Newsletter
                    </Button>
                </div>
            </div>

            {/* Executive Metrics Grid */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            School Instances
                        </CardTitle>
                        <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Building2 className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-black text-slate-900">{metrics.totalSchools}</div>
                        <p className="text-xs text-slate-500 mt-1">
                            <span className="text-emerald-700 font-semibold">{metrics.activeSchools} active</span>
                            {" · "}
                            <span className={metrics.suspendedSchools > 0 ? "text-rose-600 font-semibold" : ""}>
                                {metrics.suspendedSchools} suspended
                            </span>
                        </p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Global Students
                        </CardTitle>
                        <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <GraduationCap className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-black text-slate-900">
                            {metrics.totalStudents.toLocaleString()}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Enrolled learners across all campuses</p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Global Teachers
                        </CardTitle>
                        <div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                            <Users className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-black text-slate-900">
                            {metrics.totalTeachers.toLocaleString()}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Active educators on platform</p>
                    </CardContent>
                </Card>

                <Card className="border border-slate-200/80 shadow-xs bg-white rounded-2xl">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Fleet Availability
                        </CardTitle>
                        <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <ShieldCheck className="h-4 w-4" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-black text-slate-900">{activePercentage}%</div>
                        <p className="text-xs text-slate-500 mt-1">
                            {metrics.multiCampusCount} multi-campus node(s)
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Pending 72-Hour SuperAdmin Onboarding Approvals */}
            {pendingApprovals.length > 0 && (
                <Card className="shadow-xs border border-amber-300 bg-amber-50/40 rounded-2xl overflow-hidden">
                    <CardHeader className="border-b border-amber-200/70 bg-amber-50 py-3.5 px-5 flex flex-row items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-amber-700" />
                            <CardTitle className="text-sm font-bold text-amber-950">
                                Pending 72-Hour Onboarding Approvals ({pendingApprovals.length})
                            </CardTitle>
                        </div>
                        <Link
                            href="/billing"
                            className="text-xs font-bold text-amber-900 hover:underline flex items-center gap-1"
                        >
                            Open Billing &amp; Trials <ExternalLink className="h-3 w-3" />
                        </Link>
                    </CardHeader>
                    <CardContent className="p-4 grid gap-3 sm:grid-cols-2">
                        {pendingApprovals.map((item) => {
                            const deadlineMs = item.approvalDeadlineAt
                                ? new Date(item.approvalDeadlineAt).getTime()
                                : NaN;
                            const hoursLeft = Number.isFinite(deadlineMs)
                                ? Math.max(0, Math.round((deadlineMs - Date.now()) / (60 * 60 * 1000)))
                                : null;
                            return (
                                <div
                                    key={`${item.targetType}-${item.id}`}
                                    className="rounded-xl border border-amber-200 bg-white p-4 flex flex-col justify-between gap-3 shadow-2xs"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-sm text-slate-900 truncate">
                                                {item.name}
                                            </span>
                                            <span
                                                className={cn(
                                                    "px-2 py-0.5 rounded-full text-[10px] font-black uppercase",
                                                    hoursLeft !== null && hoursLeft <= 12
                                                        ? "bg-rose-100 text-rose-800"
                                                        : "bg-amber-100 text-amber-800"
                                                )}
                                            >
                                                {hoursLeft !== null
                                                    ? hoursLeft === 0
                                                        ? "Deadline Lapsed"
                                                        : `${hoursLeft}h left`
                                                    : "Pending"}
                                            </span>
                                        </div>
                                        <p className="text-xs font-mono text-slate-500">
                                            {item.subdomain}.schmgtportal.com · {item.targetType === "GROUP" ? "Multi-Campus" : "Single Campus"}
                                        </p>
                                        {item.email && (
                                            <p className="text-xs text-slate-600 truncate">
                                                Verified School Email: <strong>{item.email}</strong>
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={approvingId === item.id}
                                            onClick={() => void handleApproveOnboarding(item)}
                                            className="flex-1 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                                        >
                                            {approvingId === item.id ? "Processing..." : "Approve & Unlock Trial"}
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={approvingId === item.id}
                                            onClick={() => void handleDeclineOnboarding(item)}
                                            className="h-8 rounded-lg border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold"
                                        >
                                            Forfeit
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>
            )}

            {/* Infrastructure & Provider Alerts (SuperAdmin Only) */}
            <SystemAlertsPanel alerts={systemAlerts} />

            {incidentNotices.length > 0 && (
                <Card className="shadow-xs border border-rose-200/80 bg-white rounded-2xl overflow-hidden">
                    <CardHeader className="border-b border-rose-100 bg-rose-50/40 py-3.5 px-5 flex flex-row items-center justify-between">
                        <div className="flex items-center gap-2">
                            <ShieldAlert className="h-4 w-4 text-rose-700" />
                            <CardTitle className="text-sm font-bold text-slate-900">
                                Recent NDPA 72-Hour Security Incident Notices
                            </CardTitle>
                        </div>
                        <span className="text-[11px] font-bold text-rose-700">
                            {incidentNotices.length} Dispatched
                        </span>
                    </CardHeader>
                    <CardContent className="p-4 grid gap-2.5 sm:grid-cols-2">
                        {incidentNotices.map((notice) => (
                            <div
                                key={notice.id}
                                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-1 text-xs"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-slate-900 truncate">
                                        {notice.title}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-100 text-rose-800 shrink-0">
                                        {notice.severity}
                                    </span>
                                </div>
                                <p className="text-slate-600">
                                    Notified <strong>{notice.recipientCount}</strong> controller(s) across{" "}
                                    <strong>{notice.targetSchoolIds.length}</strong> school(s)
                                    {notice.failedCount > 0 ? ` (${notice.failedCount} failed)` : ""}
                                </p>
                                <p className="text-[11px] text-slate-500 font-mono">
                                    NDPC 72h Deadline: {new Date(notice.ndpcDeadlineAt).toLocaleString()}
                                </p>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}

            {/* Registered School Instances Directory */}
            <Card className="shadow-xs border border-slate-200/80 bg-white rounded-2xl overflow-hidden">
                <CardHeader className="border-b border-slate-100 bg-slate-50/40 pb-4 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <Building2 className="h-4 w-4 text-slate-700" />
                                Registered School Instances
                            </CardTitle>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Showing {filteredSchools.length} of {schools.length} institutions
                            </p>
                        </div>

                        <div className="relative w-full md:w-80">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                            <Input
                                placeholder="Search school, subdomain, email..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-9 pr-8 h-9 bg-white border-slate-200 rounded-xl text-sm"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                    aria-label="Clear search"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Quick Filter Pills */}
                    <div className="flex flex-wrap items-center gap-1.5">
                        {(
                            [
                                { id: "ALL", label: "All", count: schools.length },
                                { id: "ACTIVE", label: "Active", count: metrics.activeSchools },
                                { id: "SUSPENDED", label: "Suspended", count: metrics.suspendedSchools },
                                { id: "MULTI_CAMPUS", label: "Multi-Campus", count: metrics.multiCampusCount },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setDirectoryFilter(tab.id)}
                                className={cn(
                                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border",
                                    directoryFilter === tab.id
                                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                                )}
                            >
                                <span>{tab.label}</span>
                                <span
                                    className={cn(
                                        "px-1.5 py-0.2 rounded-full text-[10px]",
                                        directoryFilter === tab.id
                                            ? "bg-white/20 text-white"
                                            : "bg-slate-100 text-slate-600"
                                    )}
                                >
                                    {tab.count}
                                </span>
                            </button>
                        ))}
                    </div>
                </CardHeader>

                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader className="bg-slate-50/80">
                            <TableRow className="hover:bg-transparent border-slate-100">
                                <TableHead className="min-w-[280px] font-bold text-xs uppercase tracking-wider text-slate-500">
                                    School Identity
                                </TableHead>
                                <TableHead className="font-bold text-xs uppercase tracking-wider text-slate-500">
                                    Registered
                                </TableHead>
                                <TableHead className="font-bold text-xs uppercase tracking-wider text-slate-500">
                                    Population
                                </TableHead>
                                <TableHead className="font-bold text-xs uppercase tracking-wider text-slate-500">
                                    Status
                                </TableHead>
                                <TableHead className="text-right font-bold text-xs uppercase tracking-wider text-slate-500">
                                    Actions
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredSchools.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="text-center py-12 text-slate-500">
                                        <p className="font-semibold text-sm text-slate-700">
                                            No registered schools match your current filters.
                                        </p>
                                        {(searchQuery || directoryFilter !== "ALL") && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className="mt-3 rounded-xl text-xs"
                                                onClick={() => {
                                                    setSearchQuery("");
                                                    setDirectoryFilter("ALL");
                                                }}
                                            >
                                                Reset Filters
                                            </Button>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredSchools.map((school) => {
                                    const initials = school.name
                                        .split(" ")
                                        .filter(Boolean)
                                        .slice(0, 2)
                                        .map((p) => p[0]?.toUpperCase() || "")
                                        .join("") || "SC";

                                    return (
                                        <TableRow
                                            key={school.id}
                                            className="hover:bg-slate-50/70 border-slate-100 transition-colors"
                                        >
                                            <TableCell className="py-3.5">
                                                <div className="flex items-start gap-3">
                                                    <div
                                                        className={cn(
                                                            "h-9 w-9 rounded-xl flex items-center justify-center text-xs font-black shrink-0 mt-0.5 border",
                                                            school.status === "ACTIVE"
                                                                ? "bg-slate-100 text-slate-700 border-slate-200"
                                                                : "bg-rose-50 text-rose-700 border-rose-200"
                                                        )}
                                                    >
                                                        {initials}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="font-bold text-sm text-slate-900 truncate">
                                                                {school.name}
                                                            </span>
                                                            {school.groupId && (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                                                                    <Layers className="h-2.5 w-2.5" />
                                                                    {school.campusName || "Campus"}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                                            <a
                                                                href={`https://${school.subdomain}.schmgtportal.com`}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 hover:text-indigo-600 transition-colors"
                                                            >
                                                                {school.subdomain}.schmgtportal.com
                                                                <ExternalLink className="h-2.5 w-2.5" />
                                                            </a>
                                                            {school.email && (
                                                                <span className="text-[11px] text-slate-400 truncate">
                                                                    · {school.email}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </TableCell>

                                            <TableCell className="py-3.5">
                                                <div className="flex flex-col">
                                                    <span className="text-xs font-semibold text-slate-700">
                                                        {new Date(school.registeredAt).toLocaleDateString()}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
                                                        <Clock className="h-3 w-3" />
                                                        {formatDistanceToNow(new Date(school.registeredAt))} ago
                                                    </span>
                                                </div>
                                            </TableCell>

                                            <TableCell className="py-3.5">
                                                <div className="flex items-center gap-2">
                                                    <span
                                                        className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg"
                                                        title={`${school.studentsCount} Students`}
                                                    >
                                                        <GraduationCap className="h-3.5 w-3.5 text-slate-500" />
                                                        {school.studentsCount}
                                                    </span>
                                                    <span
                                                        className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg"
                                                        title={`${school.teachersCount} Teachers`}
                                                    >
                                                        <Users className="h-3.5 w-3.5 text-slate-500" />
                                                        {school.teachersCount}
                                                    </span>
                                                </div>
                                            </TableCell>

                                            <TableCell className="py-3.5 max-w-[220px]">
                                                {school.status === "ACTIVE" ? (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                        <CheckCircle2 className="h-3 w-3" />
                                                        Active
                                                    </span>
                                                ) : school.status === "SUSPENDED" ? (
                                                    <div className="space-y-1">
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200">
                                                            <Ban className="h-3 w-3" />
                                                            Suspended
                                                        </span>
                                                        {school.suspensionReason && (
                                                            <p
                                                                className="text-[11px] text-slate-500 truncate"
                                                                title={school.suspensionReason}
                                                            >
                                                                {school.suspensionReason}
                                                            </p>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
                                                        <Trash2 className="h-3 w-3" />
                                                        Deleted
                                                    </span>
                                                )}
                                                {school.deletionScheduledFor && (
                                                    <div className="mt-1">
                                                        <span
                                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-300"
                                                            title={school.deletionReason || "Tenant requested 14-day offboarding purge"}
                                                        >
                                                            <AlertTriangle className="h-3 w-3" />
                                                            Purge {new Date(school.deletionScheduledFor).toLocaleDateString()}
                                                        </span>
                                                    </div>
                                                )}
                                            </TableCell>

                                            <TableCell className="text-right py-3.5">
                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                    {school.status === "ACTIVE" ? (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            disabled={isProcessing}
                                                            onClick={() => handleSuspendClick(school)}
                                                            className="hidden sm:inline-flex h-8 px-2.5 text-xs font-semibold text-amber-700 hover:text-amber-800 hover:bg-amber-50 rounded-lg"
                                                        >
                                                            <Ban className="h-3.5 w-3.5 mr-1" />
                                                            Suspend
                                                        </Button>
                                                    ) : school.status === "SUSPENDED" ? (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            disabled={isProcessing}
                                                            onClick={() => handleUnsuspend(school)}
                                                            className="hidden sm:inline-flex h-8 px-2.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg"
                                                        >
                                                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                                            Reactivate
                                                        </Button>
                                                    ) : null}

                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button
                                                                variant="ghost"
                                                                className="h-8 w-8 p-0 hover:bg-slate-200/70 data-[state=open]:bg-slate-200/70 rounded-lg"
                                                                disabled={isProcessing}
                                                            >
                                                                <MoreHorizontal className="h-4 w-4 text-slate-600" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent
                                                            align="end"
                                                            className="w-[230px] font-medium shadow-xl rounded-xl border-slate-200 p-1.5"
                                                        >
                                                            <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-slate-400 font-black px-2">
                                                                Tenant Actions
                                                            </DropdownMenuLabel>
                                                            <DropdownMenuSeparator className="bg-slate-100" />

                                                            <DropdownMenuItem
                                                                className="text-[13px] py-2 px-2.5 rounded-lg cursor-pointer"
                                                                asChild
                                                            >
                                                                <Link href={`/analytics?search=${school.subdomain}`}>
                                                                    <Activity className="mr-2 h-4 w-4 text-slate-400" /> View Analytics
                                                                </Link>
                                                            </DropdownMenuItem>

                                                            {school.groupId ? (
                                                                <DropdownMenuItem
                                                                    className="text-[13px] py-2 px-2.5 rounded-lg cursor-pointer text-indigo-700 focus:bg-indigo-50 font-semibold"
                                                                    onClick={() => handleOpenQuota(school)}
                                                                >
                                                                    <Building2 className="mr-2 h-4 w-4 text-indigo-600" /> Campus Quota ({school.groupMaxCampuses})
                                                                </DropdownMenuItem>
                                                            ) : (
                                                                <DropdownMenuItem
                                                                    className="text-[13px] py-2 px-2.5 rounded-lg cursor-pointer text-purple-700 focus:bg-purple-50 font-semibold"
                                                                    onClick={() => handleOpenUpgrade(school)}
                                                                >
                                                                    <Building2 className="mr-2 h-4 w-4 text-purple-600" /> Upgrade to Multi-Campus
                                                                </DropdownMenuItem>
                                                            )}

                                                            <DropdownMenuItem
                                                                className="text-[13px] py-2 px-2.5 rounded-lg cursor-pointer text-blue-600 focus:bg-blue-50"
                                                                onClick={() => handleExport(school)}
                                                                disabled={exportingId === school.id}
                                                            >
                                                                {exportingId === school.id ? (
                                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                                ) : (
                                                                    <FileDown className="mr-2 h-4 w-4" />
                                                                )}
                                                                {exportingId === school.id ? "Preparing Export..." : "Export Backup (.zip)"}
                                                            </DropdownMenuItem>

                                                            {school.groupId && (
                                                                <DropdownMenuItem
                                                                    className="text-[13px] py-2 px-2.5 rounded-lg cursor-pointer text-indigo-700 focus:bg-indigo-50"
                                                                    onClick={() => handleExportGroup(school)}
                                                                    disabled={exportingId === `group-${school.groupId}`}
                                                                >
                                                                    {exportingId === `group-${school.groupId}` ? (
                                                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                                    ) : (
                                                                        <FileDown className="mr-2 h-4 w-4" />
                                                                    )}
                                                                    {exportingId === `group-${school.groupId}` ? "Preparing Network ZIP..." : "Export Full Network (.zip)"}
                                                                </DropdownMenuItem>
                                                            )}

                                                            <DropdownMenuSeparator className="bg-slate-100" />

                                                            {school.status === "ACTIVE" ? (
                                                                <DropdownMenuItem
                                                                    className="text-[13px] py-2 px-2.5 rounded-lg cursor-pointer text-amber-700 focus:bg-amber-50 font-semibold"
                                                                    onClick={() => handleSuspendClick(school)}
                                                                >
                                                                    <Ban className="mr-2 h-4 w-4" /> Suspend Portal
                                                                </DropdownMenuItem>
                                                            ) : (
                                                                <DropdownMenuItem
                                                                    className="text-[13px] py-2 px-2.5 rounded-lg cursor-pointer text-emerald-700 focus:bg-emerald-50 font-semibold"
                                                                    onClick={() => handleUnsuspend(school)}
                                                                >
                                                                    <CheckCircle2 className="mr-2 h-4 w-4" /> Reactivate Portal
                                                                </DropdownMenuItem>
                                                            )}

                                                            <DropdownMenuItem
                                                                className="text-[13px] py-2 px-2.5 rounded-lg cursor-pointer text-slate-600 focus:bg-slate-100"
                                                                onClick={() => handleSoftDelete(school)}
                                                            >
                                                                <Trash2 className="mr-2 h-4 w-4" /> Soft Delete Record
                                                            </DropdownMenuItem>

                                                            <DropdownMenuSeparator className="bg-slate-100" />

                                                            <DropdownMenuItem
                                                                className="text-[13px] py-2 px-2.5 rounded-lg cursor-pointer text-rose-700 focus:bg-rose-50 font-bold"
                                                                onClick={() => handlePurgeClick(school)}
                                                            >
                                                                <AlertOctagon className="mr-2 h-4 w-4" /> Purge All Data
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </div>
            </Card>

            {/* ── Shared Suspension Modal (with Templates + Custom Editing) ───────── */}
            <SuspendSchoolDialog
                open={suspendModalOpen}
                onOpenChange={setSuspendModalOpen}
                school={selectedSchool}
                reason={suspensionReason}
                onReasonChange={setSuspensionReason}
                onConfirm={handleSuspendSubmit}
                isSubmitting={isProcessing}
            />

            {/* ── Purge Confirmation Modal ──────────────────────────────────────────── */}
            <Dialog open={purgeModalOpen} onOpenChange={(open) => { if (!isProcessing) setPurgeModalOpen(open); }}>
                <DialogContent className="sm:max-w-[480px] rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-xl font-black text-rose-700">
                            <AlertOctagon className="h-6 w-6" />
                            Permanently Purge School Data
                        </DialogTitle>
                        <DialogDescription asChild>
                            <div className="text-slate-600 font-medium pt-2 space-y-3">
                                <p>
                                    You are about to <strong className="text-rose-700">permanently and irreversibly delete</strong> all data for{" "}
                                    <strong className="text-slate-900">{selectedSchool?.name}</strong>.
                                </p>
                                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-[12px] text-rose-700 font-semibold space-y-1">
                                    <p className="font-black uppercase tracking-widest text-[10px] mb-2">The following will be permanently destroyed:</p>
                                    <p>• All user accounts (admins, teachers, students)</p>
                                    <p>• All student &amp; teacher profiles</p>
                                    <p>• All classes, subjects, academic sessions &amp; terms</p>
                                    <p>• All exams, questions, submissions &amp; scores</p>
                                    <p>• All e-notes, report data, grading systems</p>
                                </div>
                                <p className="text-[12px] text-slate-500">
                                    Make sure you have already <strong>exported a data backup</strong> before proceeding.
                                </p>
                            </div>
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-3 py-2">
                        <Label className="text-xs font-bold uppercase tracking-widest text-slate-500">
                            Type <span className="font-mono text-rose-600 text-sm normal-case">{selectedSchool?.subdomain}</span> to confirm
                        </Label>
                        <Input
                            placeholder={`Type "${selectedSchool?.subdomain}" to unlock`}
                            value={purgeConfirmText}
                            onChange={(e) => setPurgeConfirmText(e.target.value)}
                            className="font-mono border-rose-200 focus-visible:ring-rose-400 rounded-xl"
                            disabled={isProcessing}
                        />
                    </div>
                    <DialogFooter className="gap-2">
                        <Button variant="outline" onClick={() => setPurgeModalOpen(false)} disabled={isProcessing} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handlePurgeConfirm}
                            disabled={purgeConfirmText !== selectedSchool?.subdomain || isProcessing}
                            className="font-black bg-rose-700 hover:bg-rose-800 rounded-xl"
                        >
                            {isProcessing ? (
                                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Purging...</>
                            ) : (
                                "Permanently Purge"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Newsletter Modal ──────────────────────────────────────────────────── */}
            <Dialog open={newsletterModalOpen} onOpenChange={setNewsletterModalOpen}>
                <DialogContent className="sm:max-w-[600px] rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-xl font-black text-slate-900">
                            <Mail className="h-6 w-6 text-slate-800" />
                            Send Global Newsletter
                        </DialogTitle>
                        <DialogDescription className="text-slate-500 font-medium pt-1">
                            Send a bulk email to School Admins. Teachers and students will not receive this notice.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label className="text-xs font-bold uppercase tracking-widest text-slate-500">
                                Target Audience
                            </Label>
                            <Select value={newsletterAudience} onValueChange={(v: any) => setNewsletterAudience(v)} disabled={isProcessing}>
                                <SelectTrigger className="w-full rounded-xl">
                                    <SelectValue placeholder="Select audience" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL" className="font-semibold text-slate-800">All Registered Schools</SelectItem>
                                    <SelectItem value="ACTIVE" className="font-semibold text-emerald-700">Active Schools Only</SelectItem>
                                    <SelectItem value="SUSPENDED" className="font-semibold text-amber-700">Suspended Schools Only</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="subject" className="text-xs font-bold uppercase tracking-widest text-slate-500">
                                Email Subject
                            </Label>
                            <Input
                                id="subject"
                                placeholder="e.g. Major Platform Update"
                                value={newsletterSubject}
                                onChange={(e) => setNewsletterSubject(e.target.value)}
                                disabled={isProcessing}
                                className="rounded-xl"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="content" className="text-xs font-bold uppercase tracking-widest text-slate-500">
                                Email Message
                            </Label>
                            <Textarea
                                id="content"
                                placeholder="Write your newsletter here... (Line breaks will be preserved)"
                                className="resize-none h-40 bg-slate-50 border-slate-200 rounded-xl"
                                value={newsletterContent}
                                onChange={(e) => setNewsletterContent(e.target.value)}
                                disabled={isProcessing}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setNewsletterModalOpen(false)} disabled={isProcessing} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button onClick={handleSendNewsletter} disabled={!newsletterSubject.trim() || !newsletterContent.trim() || isProcessing} className="font-bold rounded-xl">
                            {isProcessing ? (
                                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Sending...</>
                            ) : (
                                <><Send className="h-4 w-4 mr-2" /> Dispatch Email</>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Upgrade to Multi-Campus Modal ────────────────────────────────────── */}
            <Dialog open={upgradeModalOpen} onOpenChange={setUpgradeModalOpen}>
                <DialogContent className="sm:max-w-[520px] max-h-[85vh] overflow-y-auto rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-xl font-black text-purple-700">
                            <Building2 className="h-6 w-6 text-purple-600" />
                            Upgrade to Multi-Campus
                        </DialogTitle>
                        <DialogDescription asChild>
                            <div className="text-slate-600 text-xs font-medium pt-1 space-y-2">
                                <p>
                                    You are upgrading <strong className="text-slate-900">{selectedSchool?.name}</strong> to a unified Multi-Campus Institution.
                                </p>
                                <p className="bg-purple-50 text-purple-800 p-2.5 rounded-lg border border-purple-200">
                                    The existing school will become Campus #1, retaining its students, classes, and teachers. A new <strong>School Director</strong> account will be provisioned to oversee cross-campus operations.
                                </p>
                            </div>
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-3.5 py-3">
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Campus #1 Name
                                </Label>
                                <Input
                                    value={mainCampusName}
                                    onChange={(e) => setMainCampusName(e.target.value)}
                                    placeholder="e.g. Secondary Section"
                                    disabled={isProcessing}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Campus Quota Limit
                                </Label>
                                <Input
                                    type="number"
                                    min={1}
                                    max={50}
                                    value={maxCampusesQuota}
                                    onChange={(e) => setMaxCampusesQuota(parseInt(e.target.value) || 3)}
                                    disabled={isProcessing}
                                />
                            </div>
                        </div>

                        <div className="border-t border-slate-100 pt-2 space-y-3">
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                School Director Credentials
                            </p>

                            <div className="space-y-1">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Director Full Name
                                </Label>
                                <Input
                                    value={directorName}
                                    onChange={(e) => setDirectorName(e.target.value)}
                                    placeholder="e.g. Dr. Samuel Busayo"
                                    disabled={isProcessing}
                                />
                            </div>

                            <div className="space-y-1">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Director Login Email
                                </Label>
                                <Input
                                    type="email"
                                    value={directorEmail}
                                    onChange={(e) => setDirectorEmail(e.target.value)}
                                    placeholder="director@institution.com"
                                    disabled={isProcessing}
                                />
                            </div>

                            <div className="space-y-1">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Temporary Password
                                </Label>
                                <Input
                                    type="password"
                                    value={directorPassword}
                                    onChange={(e) => setDirectorPassword(e.target.value)}
                                    placeholder="Enter initial password"
                                    disabled={isProcessing}
                                />
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setUpgradeModalOpen(false)} disabled={isProcessing} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button
                            onClick={handleUpgradeSubmit}
                            disabled={isProcessing || !directorName.trim() || !directorEmail.trim() || !directorPassword.trim()}
                            className="font-bold bg-purple-700 hover:bg-purple-800 text-white rounded-xl"
                        >
                            {isProcessing ? (
                                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Upgrading...</>
                            ) : (
                                "Confirm & Upgrade to Multi-Campus"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Manage Quota Modal ────────────────────────────────────────────────── */}
            <Dialog open={quotaModalOpen} onOpenChange={setQuotaModalOpen}>
                <DialogContent className="sm:max-w-[420px] rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-xl font-black text-indigo-700">
                            <Building2 className="h-6 w-6 text-indigo-600" />
                            Manage Campus Quota
                        </DialogTitle>
                        <DialogDescription className="text-slate-500 text-xs font-medium pt-1">
                            Set maximum active campuses allowed for <strong className="text-slate-800">{selectedSchool?.groupName || selectedSchool?.name}</strong>.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-3 py-3">
                        <div className="space-y-1">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Maximum Campuses Allowed
                            </Label>
                            <Input
                                type="number"
                                min={1}
                                max={100}
                                value={editQuotaValue}
                                onChange={(e) => setEditQuotaValue(parseInt(e.target.value) || 1)}
                                disabled={isProcessing}
                                className="rounded-xl"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setQuotaModalOpen(false)} disabled={isProcessing} className="rounded-xl">
                            Cancel
                        </Button>
                        <Button
                            onClick={handleQuotaSubmit}
                            disabled={isProcessing || editQuotaValue < 1}
                            className="font-bold bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl"
                        >
                            {isProcessing ? (
                                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</>
                            ) : (
                                "Update Quota"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── CBT Storage Maintenance Modal ──────────────────────────────────────── */}
            <Dialog open={storageModalOpen} onOpenChange={setStorageModalOpen}>
                <DialogContent className="sm:max-w-[520px] rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-xl font-black text-slate-900">
                            <Database className="h-6 w-6 text-indigo-600" />
                            CBT Practical Storage &amp; Migration
                        </DialogTitle>
                        <DialogDescription className="text-slate-600 text-xs font-medium pt-1">
                            Offload legacy inline Base64 attachments from PostgreSQL into the private <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">cbt-attachments</code> Supabase bucket to free database egress.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3 py-2">
                        {storageLoading && !storageStatus ? (
                            <div className="flex items-center justify-center py-6 text-slate-500 text-sm gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Checking PostgreSQL &amp; Supabase status...
                            </div>
                        ) : storageStatus ? (
                            <>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                            Target Bucket
                                        </p>
                                        <p className="text-sm font-black text-slate-900 mt-0.5">
                                            {storageStatus.bucket} (Private)
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                            Storage Credentials
                                        </p>
                                        <p className={`text-sm font-black mt-0.5 ${storageStatus.storageEnabled ? "text-emerald-700" : "text-amber-700"}`}>
                                            {storageStatus.storageEnabled ? "Configured" : "Not Configured"}
                                        </p>
                                    </div>
                                </div>

                                <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-bold text-slate-700">
                                            Legacy Inline Base64 Answers Remaining
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            {storageStatus.remainingCount === 0
                                                ? "All practical files are offloaded from PostgreSQL."
                                                : `Approx. ${storageStatus.approxMb} MB stored inline in ExamAnswer`}
                                        </p>
                                    </div>
                                    <span className={`text-lg font-black px-3 py-1 rounded-lg ${storageStatus.remainingCount === 0 ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                                        {storageStatus.remainingCount}
                                    </span>
                                </div>

                                {!storageStatus.storageEnabled && (
                                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex gap-2">
                                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                                        <div>
                                            Set <code className="font-mono font-bold">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="font-mono font-bold">SUPABASE_SERVICE_ROLE_KEY</code> in your server environment variables before running migration.
                                        </div>
                                    </div>
                                )}

                                {migrationSummary && (
                                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 font-medium">
                                        Uploaded <strong>{migrationSummary.uploadedToStorageCount}</strong> file(s) to <code className="font-mono">{storageStatus.bucket}</code> and updated <strong>{migrationSummary.deduplicatedCount}</strong> answer row(s).
                                    </div>
                                )}

                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                            After 0 Remaining — Reclaim Postgres Disk (SQL Editor)
                                        </span>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            className="h-6 px-2 text-xs"
                                            onClick={() => {
                                                navigator.clipboard?.writeText('VACUUM (FULL, ANALYZE) "ExamAnswer";');
                                                toast.success("VACUUM SQL copied");
                                            }}
                                        >
                                            <Copy className="h-3 w-3 mr-1" /> Copy SQL
                                        </Button>
                                    </div>
                                    <pre className="text-[11px] font-mono bg-slate-900 text-slate-100 rounded-lg p-2 overflow-x-auto">
                                        VACUUM (FULL, ANALYZE) &quot;ExamAnswer&quot;;
                                    </pre>
                                </div>
                            </>
                        ) : null}
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={fetchStorageStatus}
                            disabled={storageLoading || migratingStorage}
                            className="rounded-xl"
                        >
                            <RefreshCw className={`h-4 w-4 mr-1.5 ${storageLoading ? "animate-spin" : ""}`} />
                            Refresh
                        </Button>
                        <Button
                            type="button"
                            onClick={handleRunStorageMigration}
                            disabled={
                                migratingStorage ||
                                storageLoading ||
                                !storageStatus?.storageEnabled ||
                                storageStatus.remainingCount === 0
                            }
                            className="font-bold bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl"
                        >
                            {migratingStorage ? (
                                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Migrating Files...</>
                            ) : (
                                "Migrate Legacy Attachments"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <BreachNoticeDialog
                open={breachModalOpen}
                onOpenChange={setBreachModalOpen}
                schools={schools.map((s) => ({
                    id: s.id,
                    name: s.name,
                    subdomain: s.subdomain,
                    campusName: s.campusName,
                }))}
                onDispatched={() => router.refresh()}
            />

            <ConfirmActionDialog
                state={confirmDialog}
                onClose={() => setConfirmDialog(null)}
                isBusy={Boolean(approvingId || isProcessing)}
            />
        </div>
    );
}
