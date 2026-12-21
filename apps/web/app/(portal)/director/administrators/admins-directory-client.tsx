"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import {
    ShieldCheck,
    Building2,
    Search,
    Users,
    CheckCircle2,
    Clock,
    Eye,
    Calendar,
    FileText,
    Laptop,
    Loader2,
} from "lucide-react";
import { StaffCredentialControls } from "@/components/director/credential-cell";
import { PortalHeroHeader } from "@/components/portal-hero-header";
import {
    PersonnelAccessBadge,
    PersonnelAccessModal,
    type PersonnelAccessTarget,
} from "@/components/personnel/PersonnelAccessModal";
import { approveCoAdmin, updateCoAdminPermissions } from "@/app/actions/director";
import { ALL_ADMIN_PERMISSION_SCOPES, AdminPermissionScope } from "@/lib/admin-rbac";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface CampusItem {
    id: string;
    campusName: string;
    status: string;
}

interface AdminRecord {
    id: string;
    userId: string;
    name: string;
    email: string;
    password: string | null;
    isLegacyPassword: boolean;
    mustChangePassword: boolean;
    accessStatus?: string | null;
    revokedReason?: string | null;
    suspendedUntil?: string | null;
    roleTitle: string;
    permissionScope?: string;
    permissions?: string[];
    isApproved: boolean;
    campusId: string;
    campusName: string;
    campusStatus: string;
    examsCreatedCount: number;
    notesUploadedCount: number;
    createdAt: string;
    updatedAt: string;
}

export function AdminsDirectoryClient({
    institutionName,
    campuses,
    admins: initialAdmins,
    kpis,
}: {
    institutionName: string;
    campuses: CampusItem[];
    admins: AdminRecord[];
    kpis: {
        totalAdmins: number;
        approvedAdmins: number;
        pendingAdmins: number;
        totalCampuses: number;
    };
}) {
    const router = useRouter();
    const [admins, setAdmins] = useState<AdminRecord[]>(initialAdmins);
    const [selectedCampusId, setSelectedCampusId] = useState<string>("ALL");
    const [approvalFilter, setApprovalFilter] = useState<"ALL" | "APPROVED" | "PENDING">("ALL");
    const [accessTab, setAccessTab] = useState<"ACTIVE" | "SUSPENDED" | "TERMINATED">("ACTIVE");
    const [search, setSearch] = useState("");
    const [selectedAdmin, setSelectedAdmin] = useState<AdminRecord | null>(null);
    const [accessTarget, setAccessTarget] = useState<PersonnelAccessTarget | null>(null);
    const [approvingId, setApprovingId] = useState<string | null>(null);
    const [savingPerms, setSavingPerms] = useState(false);

    const activeSelectedScopes = (selectedAdmin?.permissions?.length
        ? selectedAdmin.permissions
        : [selectedAdmin?.permissionScope || "FULL_ADMIN"]) as AdminPermissionScope[];

    const toggleDirectorAdminScope = (scope: AdminPermissionScope) => {
        if (!selectedAdmin) return;
        const next: AdminPermissionScope[] =
            scope === "FULL_ADMIN"
                ? ["FULL_ADMIN"]
                : (() => {
                      const withoutFull = activeSelectedScopes.filter((s) => s !== "FULL_ADMIN");
                      const updated = withoutFull.includes(scope)
                          ? withoutFull.filter((s) => s !== scope)
                          : [...withoutFull, scope];
                      return updated.length > 0 ? updated : ["FULL_ADMIN"];
                  })();
        setSelectedAdmin((prev) =>
            prev
                ? {
                      ...prev,
                      permissionScope: next.includes("FULL_ADMIN") ? "FULL_ADMIN" : next[0],
                      permissions: next,
                  }
                : null
        );
    };

    const handleSaveDirectorPermissions = async () => {
        if (!selectedAdmin) return;
        setSavingPerms(true);
        const res = await updateCoAdminPermissions({
            adminProfileId: selectedAdmin.id,
            permissions: activeSelectedScopes,
        });
        setSavingPerms(false);
        if (!res.success) {
            toast.error(res.error || "Failed to update permissions.");
            return;
        }
        setAdmins((prev) =>
            prev.map((a) =>
                a.id === selectedAdmin.id
                    ? {
                          ...a,
                          permissionScope: res.permissionScope,
                          permissions: res.permissions,
                      }
                    : a
            )
        );
        toast.success(`Saved capability scopes for ${selectedAdmin.name}`);
        router.refresh();
    };

    const handlePasswordUpdated = (userId: string, newPassword: string) => {
        setAdmins((prev) =>
            prev.map((a) =>
                a.userId === userId
                    ? { ...a, password: newPassword, isLegacyPassword: false }
                    : a
            )
        );
        if (selectedAdmin?.userId === userId) {
            setSelectedAdmin((prev) =>
                prev ? { ...prev, password: newPassword, isLegacyPassword: false } : null
            );
        }
    };

    const handleQuickApprove = async (admin: AdminRecord) => {
        setApprovingId(admin.id);
        try {
            const res = await approveCoAdmin(admin.id);
            if (!res.success) {
                toast.error(res.error || "Failed to approve co-admin");
                return;
            }
            setAdmins((prev) =>
                prev.map((a) => (a.id === admin.id ? { ...a, isApproved: true } : a))
            );
            toast.success(`${admin.name} approved for ${admin.campusName}`);
            router.refresh();
        } finally {
            setApprovingId(null);
        }
    };

    const filteredAdmins = useMemo(() => {
        return admins.filter((a) => {
            const st = String(a.accessStatus || "ACTIVE").toUpperCase();
            if (st !== accessTab) return false;
            if (selectedCampusId !== "ALL" && a.campusId !== selectedCampusId) return false;
            if (approvalFilter === "APPROVED" && !a.isApproved) return false;
            if (approvalFilter === "PENDING" && a.isApproved) return false;
            if (search.trim()) {
                const q = search.trim().toLowerCase();
                const hit =
                    a.name.toLowerCase().includes(q) ||
                    a.email.toLowerCase().includes(q) ||
                    a.roleTitle.toLowerCase().includes(q) ||
                    a.campusName.toLowerCase().includes(q);
                if (!hit) return false;
            }
            return true;
        });
    }, [admins, selectedCampusId, approvalFilter, search]);

    // Group filtered admins by campus so each campus is clearly delineated
    const groupedByCampus = useMemo(() => {
        const targetCampuses =
            selectedCampusId === "ALL"
                ? campuses
                : campuses.filter((c) => c.id === selectedCampusId);

        return targetCampuses.map((campus) => ({
            campus,
            items: filteredAdmins.filter((a) => a.campusId === campus.id),
        }));
    }, [campuses, filteredAdmins, selectedCampusId]);

    return (
        <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto animate-in fade-in duration-300">
            {/* Header */}
            <PortalHeroHeader
                badge="Executive Credentials & Profiles"
                badgeIcon={<ShieldCheck className="w-3.5 h-3.5" />}
                title="Campus Administrators Directory"
                subtitle={`Complete profiles, official designations, login emails, and passwords for all administrators across ${institutionName}.`}
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                            Total Admins: {kpis.totalAdmins}
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-primary/5 border border-primary/20 text-primary">
                            Campuses Indexed: {campuses.length}
                        </span>
                    </>
                }
            />

            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="rounded-2xl border-border/60 shadow-sm">
                    <CardContent className="p-5 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Total Admins
                            </p>
                            <p className="text-2xl font-black text-foreground mt-1">{kpis.totalAdmins}</p>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                            <Users className="w-5 h-5" />
                        </div>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm">
                    <CardContent className="p-5 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Approved Active
                            </p>
                            <p className="text-2xl font-black text-emerald-600 mt-1">{kpis.approvedAdmins}</p>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm">
                    <CardContent className="p-5 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Pending Co-Admins
                            </p>
                            <p className="text-2xl font-black text-amber-600 mt-1">{kpis.pendingAdmins}</p>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                            <Clock className="w-5 h-5" />
                        </div>
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-border/60 shadow-sm">
                    <CardContent className="p-5 flex items-center justify-between">
                        <div>
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Campuses
                            </p>
                            <p className="text-2xl font-black text-blue-600 mt-1">{kpis.totalCampuses}</p>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
                            <Building2 className="w-5 h-5" />
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Filters Bar */}
            <div className="flex flex-wrap items-center gap-2">
                {(
                    [
                        { key: "ACTIVE", label: "Active Administrators" },
                        { key: "SUSPENDED", label: "Suspended" },
                        { key: "TERMINATED", label: "Terminated / Former Admins" },
                    ] as const
                ).map((t) => {
                    const count = admins.filter(
                        (item) => String(item.accessStatus || "ACTIVE").toUpperCase() === t.key
                    ).length;
                    return (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => setAccessTab(t.key)}
                            className={cn(
                                "px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors",
                                accessTab === t.key
                                    ? t.key === "TERMINATED"
                                        ? "bg-rose-600 text-white border-rose-600"
                                        : t.key === "SUSPENDED"
                                          ? "bg-amber-600 text-white border-amber-600"
                                          : "bg-slate-900 text-white border-slate-900"
                                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                            )}
                        >
                            {t.label} ({count})
                        </button>
                    );
                })}
            </div>

            <Card className="rounded-2xl border-border/60 shadow-sm">
                <CardContent className="p-4 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
                    {/* Campus Pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                        <button
                            type="button"
                            onClick={() => setSelectedCampusId("ALL")}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                                selectedCampusId === "ALL"
                                    ? "bg-primary text-primary-foreground shadow-sm"
                                    : "bg-muted text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            All Campuses ({admins.length})
                        </button>
                        {campuses.map((c) => {
                            const count = admins.filter((a) => a.campusId === c.id).length;
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => setSelectedCampusId(c.id)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                                        selectedCampusId === c.id
                                            ? "bg-primary text-primary-foreground shadow-sm"
                                            : "bg-muted text-muted-foreground hover:text-foreground"
                                    }`}
                                >
                                    {c.campusName} ({count})
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex items-center gap-2 lg:ml-auto">
                        <select
                            value={approvalFilter}
                            onChange={(e) => setApprovalFilter(e.target.value as any)}
                            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
                        >
                            <option value="ALL">All Statuses</option>
                            <option value="APPROVED">Approved Only</option>
                            <option value="PENDING">Pending Approval</option>
                        </select>

                        <div className="relative flex-1 sm:w-64">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search name, email, role..."
                                className="h-9 pl-9 rounded-xl text-xs"
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Per-Campus Administrator Cards & Credentials Table */}
            <div className="space-y-8">
                {groupedByCampus.map(({ campus, items }) => (
                    <Card key={campus.id} className="rounded-2xl border-border/60 shadow-sm overflow-hidden">
                        <CardHeader className="bg-slate-50/80 border-b border-border/50 px-6 py-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                                        <Building2 className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                                            {campus.campusName}
                                            <Badge
                                                variant="outline"
                                                className={
                                                    campus.status === "ACTIVE"
                                                        ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px]"
                                                        : "bg-rose-500/10 text-rose-600 border-rose-500/20 text-[10px]"
                                                }
                                            >
                                                {campus.status}
                                            </Badge>
                                        </CardTitle>
                                        <CardDescription className="text-xs">
                                            {items.length} {items.length === 1 ? "Administrator" : "Administrators"} assigned to this campus
                                        </CardDescription>
                                    </div>
                                </div>
                            </div>
                        </CardHeader>

                        <CardContent className="p-0">
                            {items.length === 0 ? (
                                <div className="p-8 text-center text-xs text-muted-foreground italic">
                                    No administrators match the current filters for {campus.campusName}.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-slate-100 bg-white text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                <th className="py-3.5 px-6">Administrator Profile</th>
                                                <th className="py-3.5 px-4">Designation &amp; Status</th>
                                                <th className="py-3.5 px-4">Login Email &amp; Password</th>
                                                <th className="py-3.5 px-4">Date Appointed</th>
                                                <th className="py-3.5 px-6 text-right">Profile</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-sm">
                                            {items.map((admin) => (
                                                <tr key={admin.userId} className="hover:bg-slate-50/70 transition-colors">
                                                    <td className="py-4 px-6">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-10 h-10 rounded-full bg-primary/10 text-primary font-black text-xs flex items-center justify-center shrink-0">
                                                                {admin.name.slice(0, 2).toUpperCase()}
                                                            </div>
                                                            <div>
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    <p className="font-bold text-slate-900 text-sm">{admin.name}</p>
                                                                    <PersonnelAccessBadge
                                                                        accessStatus={admin.accessStatus}
                                                                        suspendedUntil={admin.suspendedUntil}
                                                                    />
                                                                </div>
                                                                <p className="text-[11px] text-slate-400">
                                                                    {admin.examsCreatedCount} exams • {admin.notesUploadedCount} e-notes
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    <td className="py-4 px-4">
                                                        <div className="flex flex-col items-start gap-1.5">
                                                            <Badge
                                                                variant="outline"
                                                                className="bg-slate-100 text-slate-800 border-slate-200 font-bold text-[11px]"
                                                            >
                                                                {admin.roleTitle}
                                                            </Badge>
                                                            <div className="flex flex-wrap gap-1">
                                                                {(admin.permissions && admin.permissions.length > 0
                                                                    ? admin.permissions
                                                                    : [admin.permissionScope || "FULL_ADMIN"]
                                                                ).map((scope) => {
                                                                    const meta = ALL_ADMIN_PERMISSION_SCOPES.find(
                                                                        (d) => d.scope === scope
                                                                    );
                                                                    return (
                                                                        <span
                                                                            key={scope}
                                                                            className={cn(
                                                                                "text-[10px] font-bold px-2 py-0.5 rounded-md border",
                                                                                scope === "FULL_ADMIN"
                                                                                    ? "bg-slate-900 text-white border-slate-900"
                                                                                    : "bg-sky-50 text-sky-800 border-sky-200"
                                                                            )}
                                                                        >
                                                                            {meta?.shortLabel || scope}
                                                                        </span>
                                                                    );
                                                                })}
                                                            </div>
                                                            {admin.isApproved ? (
                                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                                                                    <CheckCircle2 className="w-3 h-3" /> Approved
                                                                </span>
                                                            ) : (
                                                                <div className="flex items-center gap-2">
                                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600">
                                                                        <Clock className="w-3 h-3" /> Pending Approval
                                                                    </span>
                                                                    <Button
                                                                        size="sm"
                                                                        disabled={approvingId === admin.id}
                                                                        onClick={() => handleQuickApprove(admin)}
                                                                        className="h-6 px-2 text-[10px] font-bold rounded-lg"
                                                                    >
                                                                        {approvingId === admin.id ? (
                                                                            <Loader2 className="w-3 h-3 animate-spin" />
                                                                        ) : (
                                                                            "Approve"
                                                                        )}
                                                                    </Button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>

                                                    <td className="py-4 px-4">
                                                        <StaffCredentialControls
                                                            userId={admin.userId}
                                                            staffName={admin.name}
                                                            staffRoleLabel={admin.roleTitle}
                                                            campusName={admin.campusName}
                                                            email={admin.email}
                                                            initialPassword={admin.password}
                                                            initialIsLegacy={admin.isLegacyPassword}
                                                            mustChangePassword={admin.mustChangePassword}
                                                            onPasswordUpdated={handlePasswordUpdated}
                                                        />
                                                    </td>

                                                    <td className="py-4 px-4 text-xs text-slate-500 whitespace-nowrap">
                                                        {new Date(admin.createdAt).toLocaleDateString("en-GB", {
                                                            day: "2-digit",
                                                            month: "short",
                                                            year: "numeric",
                                                        })}
                                                    </td>

                                                    <td className="py-4 px-6 text-right space-x-1.5 whitespace-nowrap">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => setSelectedAdmin(admin)}
                                                            className="rounded-xl text-xs font-bold h-8"
                                                        >
                                                            <Eye className="w-3.5 h-3.5 mr-1.5" />
                                                            Profile
                                                        </Button>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() =>
                                                                setAccessTarget({
                                                                    userId: admin.userId,
                                                                    name: admin.name,
                                                                    email: admin.email,
                                                                    role: "ADMIN",
                                                                    accessStatus: admin.accessStatus,
                                                                    revokedReason: admin.revokedReason,
                                                                    suspendedUntil: admin.suspendedUntil,
                                                                })
                                                            }
                                                            className="rounded-xl text-xs font-bold h-8 border-rose-200 text-rose-700 hover:bg-rose-50"
                                                        >
                                                            {admin.accessStatus === "TERMINATED" ||
                                                            admin.accessStatus === "SUSPENDED"
                                                                ? "Reinstate"
                                                                : "Revoke / Terminate"}
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Full Profile Modal */}
            <Dialog open={Boolean(selectedAdmin)} onOpenChange={(open) => !open && setSelectedAdmin(null)}>
                <DialogContent className="sm:max-w-[520px] rounded-2xl">
                    {selectedAdmin && (
                        <>
                            <DialogHeader>
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary font-black text-base flex items-center justify-center">
                                        {selectedAdmin.name.slice(0, 2).toUpperCase()}
                                    </div>
                                    <div>
                                        <DialogTitle className="text-xl font-extrabold text-slate-900">
                                            {selectedAdmin.name}
                                        </DialogTitle>
                                        <DialogDescription className="text-xs font-medium">
                                            {selectedAdmin.roleTitle} • {selectedAdmin.campusName}
                                        </DialogDescription>
                                    </div>
                                </div>
                            </DialogHeader>

                            <div className="space-y-4 py-2">
                                <div className="grid grid-cols-2 gap-3 text-xs">
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                        <span className="text-slate-400 font-semibold block">Campus Branch</span>
                                        <span className="font-bold text-slate-900 mt-0.5 block">
                                            {selectedAdmin.campusName}
                                        </span>
                                    </div>
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                                        <span className="text-slate-400 font-semibold block">Authorization</span>
                                        <span className="font-bold text-slate-900 mt-0.5 block">
                                            {selectedAdmin.isApproved ? "Approved Active" : "Awaiting Director Approval"}
                                        </span>
                                    </div>
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-primary" />
                                        <div>
                                            <span className="text-slate-400 font-semibold block">Appointed On</span>
                                            <span className="font-bold text-slate-900">
                                                {new Date(selectedAdmin.createdAt).toLocaleDateString("en-GB", {
                                                    day: "2-digit",
                                                    month: "short",
                                                    year: "numeric",
                                                })}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-2">
                                        <Laptop className="w-4 h-4 text-indigo-500" />
                                        <div>
                                            <span className="text-slate-400 font-semibold block">Portal Contributions</span>
                                            <span className="font-bold text-slate-900">
                                                {selectedAdmin.examsCreatedCount} Exams • {selectedAdmin.notesUploadedCount} Notes
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                            <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                                            Access Capability Scopes (RBAC)
                                        </p>
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={savingPerms}
                                            onClick={handleSaveDirectorPermissions}
                                            className="h-7 px-3 text-[11px] font-bold rounded-lg"
                                        >
                                            {savingPerms ? (
                                                <>
                                                    <Loader2 className="w-3 h-3 mr-1 animate-spin" /> Saving...
                                                </>
                                            ) : (
                                                "Save Scopes"
                                            )}
                                        </Button>
                                    </div>
                                    <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto pr-1">
                                        {ALL_ADMIN_PERMISSION_SCOPES.map((item) => {
                                            const checked = activeSelectedScopes.includes(item.scope);
                                            return (
                                                <label
                                                    key={item.scope}
                                                    className={cn(
                                                        "flex items-start gap-2 rounded-lg border p-2 cursor-pointer transition-colors text-xs",
                                                        checked
                                                            ? "bg-primary/[0.04] border-primary/40"
                                                            : "border-slate-200 hover:bg-slate-50"
                                                    )}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => toggleDirectorAdminScope(item.scope)}
                                                        className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-primary"
                                                    />
                                                    <div>
                                                        <span className="font-bold text-slate-900 block">
                                                            {item.label}
                                                        </span>
                                                        <span className="text-[11px] text-slate-500 block leading-tight">
                                                            {item.description}
                                                        </span>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                                    <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                        <FileText className="w-3.5 h-3.5 text-primary" />
                                        Portal Login Credentials
                                    </p>
                                    <StaffCredentialControls
                                        userId={selectedAdmin.userId}
                                        staffName={selectedAdmin.name}
                                        staffRoleLabel={selectedAdmin.roleTitle}
                                        campusName={selectedAdmin.campusName}
                                        email={selectedAdmin.email}
                                        initialPassword={selectedAdmin.password}
                                        initialIsLegacy={selectedAdmin.isLegacyPassword}
                                        mustChangePassword={selectedAdmin.mustChangePassword}
                                        onPasswordUpdated={handlePasswordUpdated}
                                    />
                                </div>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            <PersonnelAccessModal
                target={accessTarget}
                onClose={() => setAccessTarget(null)}
                onCompleted={({ mode, accessStatus }) => {
                    if (!accessTarget) return;
                    if (mode === "HARD_DELETE") {
                        setAdmins((prev) => prev.filter((a) => a.userId !== accessTarget.userId));
                    } else {
                        setAdmins((prev) =>
                            prev.map((a) =>
                                a.userId === accessTarget.userId ? { ...a, accessStatus } : a
                            )
                        );
                    }
                }}
            />
        </div>
    );
}

