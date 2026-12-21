"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { updateSingleSchoolAdminPermissions } from "@/app/actions/admin";
import {
    ALL_ADMIN_PERMISSION_SCOPES,
    AdminPermissionScope,
} from "@/lib/admin-rbac";
import { Shield, ShieldAlert, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
    PersonnelAccessBadge,
    PersonnelAccessModal,
    type PersonnelAccessTarget,
} from "@/components/personnel/PersonnelAccessModal";
import { cn } from "@/lib/utils";

interface AdminRow {
    id: string;
    adminProfileId?: string;
    name: string;
    email: string;
    accessStatus?: string | null;
    revokedReason?: string | null;
    suspendedUntil?: string | null;
    roleTitle: string;
    permissionScope?: string;
    permissions?: string[];
    isApproved: boolean;
    mustChangePassword: boolean;
    createdAt: string;
}

export function AdministratorsTable({
    admins,
    currentUserId,
    isMultiCampus,
    themePrimary = "#1d4ed8",
}: {
    admins: AdminRow[];
    currentUserId: string;
    isMultiCampus: boolean;
    themePrimary?: string;
}) {
    const router = useRouter();
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"ALL" | "APPROVED" | "PENDING">("ALL");
    const [accessTab, setAccessTab] = useState<"ACTIVE" | "SUSPENDED" | "TERMINATED">("ACTIVE");
    const [editingAdmin, setEditingAdmin] = useState<AdminRow | null>(null);
    const [editingScopes, setEditingScopes] = useState<AdminPermissionScope[]>(["FULL_ADMIN"]);
    const [savingScopes, setSavingScopes] = useState(false);
    const [accessTarget, setAccessTarget] = useState<PersonnelAccessTarget | null>(null);

    const filteredAdmins = useMemo(() => {
        return admins.filter((admin) => {
            const accSt = String(admin.accessStatus || "ACTIVE").toUpperCase();
            if (accSt !== accessTab) return false;
            if (statusFilter === "APPROVED" && !admin.isApproved) return false;
            if (statusFilter === "PENDING" && admin.isApproved) return false;

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const matchName = admin.name.toLowerCase().includes(q);
                const matchEmail = admin.email.toLowerCase().includes(q);
                const matchRole = admin.roleTitle.toLowerCase().includes(q);
                if (!matchName && !matchEmail && !matchRole) return false;
            }

            return true;
        });
    }, [admins, searchQuery, statusFilter]);

    const copyEmail = async (email: string) => {
        await navigator.clipboard.writeText(email);
        toast.success(`Copied ${email}`);
    };

    const openScopeEditor = (admin: AdminRow) => {
        const list = (
            admin.permissions && admin.permissions.length > 0
                ? admin.permissions
                : [admin.permissionScope || "FULL_ADMIN"]
        ) as AdminPermissionScope[];
        setEditingAdmin(admin);
        setEditingScopes(list);
    };

    const toggleEditScope = (scope: AdminPermissionScope) => {
        setEditingScopes((prev) => {
            if (scope === "FULL_ADMIN") return ["FULL_ADMIN"];
            const withoutFull = prev.filter((s) => s !== "FULL_ADMIN");
            const next = withoutFull.includes(scope)
                ? withoutFull.filter((s) => s !== scope)
                : [...withoutFull, scope];
            return next.length > 0 ? next : ["FULL_ADMIN"];
        });
    };

    const handleSaveScopes = async () => {
        if (!editingAdmin) return;
        setSavingScopes(true);
        const res = await updateSingleSchoolAdminPermissions({
            targetUserId: editingAdmin.id,
            permissions: editingScopes,
        });
        setSavingScopes(false);
        if (res.error) {
            toast.error(res.error);
            return;
        }
        toast.success(`Updated capability scopes for ${editingAdmin.name}`);
        setEditingAdmin(null);
        router.refresh();
    };

    return (
        <div className="bg-white border border-slate-200 border-t-4 border-t-primary rounded-2xl shadow-sm overflow-hidden">
            {/* Section Header + Filters */}
            <div className="px-6 py-5 bg-primary/[0.03] border-b border-primary/15 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg md:text-xl font-black tracking-tight text-slate-900">
                            Administrative Directory
                        </h2>
                        <p className="text-sm font-medium text-slate-700 mt-1">
                            Showing {filteredAdmins.length} of {admins.length} administrator
                            {admins.length === 1 ? "" : "s"}
                        </p>
                    </div>

                    {isMultiCampus && (
                        <div className="inline-flex items-center bg-primary/[0.06] border border-primary/15 p-1 rounded-xl self-start sm:self-auto gap-1">
                            {[
                                { key: "ALL" as const, label: "All" },
                                { key: "APPROVED" as const, label: "Approved" },
                                { key: "PENDING" as const, label: "Pending" },
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setStatusFilter(tab.key)}
                                    className={cn(
                                        "h-9 px-3.5 rounded-lg text-xs sm:text-sm transition-colors",
                                        statusFilter === tab.key
                                            ? "bg-primary text-white font-bold shadow-sm"
                                            : "text-slate-700 hover:text-primary hover:bg-white/80 font-semibold"
                                    )}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    {(
                        [
                            { key: "ACTIVE", label: "Active" },
                            { key: "SUSPENDED", label: "Suspended" },
                            { key: "TERMINATED", label: "Terminated" },
                        ] as const
                    ).map((t) => {
                        const count = admins.filter(
                            (a) => String(a.accessStatus || "ACTIVE").toUpperCase() === t.key
                        ).length;
                        return (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => setAccessTab(t.key)}
                                className={cn(
                                    "px-3 py-1 rounded-xl text-xs font-bold border transition-colors",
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

                <div className="flex items-center gap-2.5">
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by administrator name, email, or designation..."
                        className="h-10 rounded-xl border-slate-300 bg-white focus:border-primary text-sm font-bold text-slate-900"
                    />
                    {(searchQuery || statusFilter !== "ALL") && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery("");
                                setStatusFilter("ALL");
                            }}
                            className="h-10 px-3.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs sm:text-sm font-bold text-rose-700 shrink-0"
                        >
                            Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-primary/[0.05] hover:bg-primary/[0.05] border-b border-primary/15">
                            <TableHead className="py-3.5 px-6 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary">
                                Administrator
                            </TableHead>
                            <TableHead className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary">
                                Designation
                            </TableHead>
                            <TableHead className="py-3.5 px-4 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary">
                                Access &amp; Security
                            </TableHead>
                            <TableHead className="py-3.5 px-6 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-primary text-right">
                                Date Added
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y divide-slate-100 bg-white">
                        {filteredAdmins.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} className="py-16 text-center">
                                    <p className="text-base font-bold text-slate-900">
                                        No matching administrators found
                                    </p>
                                    <p className="text-sm font-medium text-slate-600 mt-1">
                                        Try clearing your search filter or add a new administrator on the left.
                                    </p>
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredAdmins.map((admin) => {
                                const initials = admin.name
                                    .split(" ")
                                    .filter(Boolean)
                                    .slice(0, 2)
                                    .map((p) => p[0]?.toUpperCase() || "")
                                    .join("") || "AD";
                                const isSelf = admin.id === currentUserId;

                                return (
                                    <TableRow
                                        key={admin.id}
                                        className="hover:bg-primary/[0.02] transition-colors"
                                    >
                                        <TableCell className="px-6 py-4">
                                            <div className="flex items-center gap-3.5">
                                                <div
                                                    className={cn(
                                                        "h-10 w-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 border",
                                                        isSelf
                                                            ? "bg-primary text-white border-primary"
                                                            : "bg-primary/10 border-primary/20 text-primary"
                                                    )}
                                                >
                                                    {initials}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="text-sm sm:text-[15px] font-bold text-slate-900 truncate">
                                                            {admin.name}
                                                        </span>
                                                        {isSelf && (
                                                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-primary text-white">
                                                                You
                                                            </span>
                                                        )}
                                                        <PersonnelAccessBadge
                                                            accessStatus={admin.accessStatus}
                                                            suspendedUntil={admin.suspendedUntil}
                                                        />
                                                    </div>
                                                    <div className="flex items-center gap-2 mt-0.5">
                                                        <span className="text-xs sm:text-sm font-semibold text-slate-700 truncate">
                                                            {admin.email}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => copyEmail(admin.email)}
                                                            className="text-xs font-bold text-primary hover:underline"
                                                        >
                                                            Copy
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </TableCell>

                                        <TableCell className="px-4 py-4">
                                            <span className="inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200">
                                                {admin.roleTitle}
                                            </span>
                                        </TableCell>

                                        <TableCell className="px-4 py-4">
                                            <div className="flex flex-wrap items-center gap-2">
                                                {admin.isApproved ? (
                                                    <span className="inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                        Approved
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                                                        Pending Approval
                                                    </span>
                                                )}

                                                {admin.mustChangePassword && (
                                                    <span className="inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-lg bg-violet-50 text-violet-800 border border-violet-200">
                                                        Temp Password
                                                    </span>
                                                )}

                                                {(admin.permissions && admin.permissions.length > 0
                                                    ? admin.permissions
                                                    : [admin.permissionScope || "FULL_ADMIN"]
                                                ).map((scope) => {
                                                    const desc = ALL_ADMIN_PERMISSION_SCOPES.find(
                                                        (d) => d.scope === scope
                                                    );
                                                    return (
                                                        <span
                                                            key={scope}
                                                            className={cn(
                                                                "inline-flex items-center text-[11px] font-bold px-2 py-0.5 rounded-lg border",
                                                                scope === "FULL_ADMIN"
                                                                    ? "bg-slate-900 text-white border-slate-900"
                                                                    : "bg-sky-50 text-sky-800 border-sky-200"
                                                            )}
                                                        >
                                                            {desc?.shortLabel || scope}
                                                        </span>
                                                    );
                                                })}

                                                {!isSelf && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openScopeEditor(admin)}
                                                        className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
                                                    >
                                                        <Shield className="w-3 h-3 text-primary" />
                                                        Edit Scopes
                                                    </button>
                                                )}

                                                {!isSelf && !isMultiCampus && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setAccessTarget({
                                                                userId: admin.id,
                                                                name: admin.name,
                                                                email: admin.email,
                                                                role: "ADMIN",
                                                                accessStatus: admin.accessStatus,
                                                                revokedReason: admin.revokedReason,
                                                                suspendedUntil: admin.suspendedUntil,
                                                            })
                                                        }
                                                        className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700"
                                                    >
                                                        <ShieldAlert className="w-3 h-3" />
                                                        {admin.accessStatus === "TERMINATED" ||
                                                        admin.accessStatus === "SUSPENDED"
                                                            ? "Reinstate / Info"
                                                            : "Revoke / Terminate"}
                                                    </button>
                                                )}
                                            </div>
                                        </TableCell>

                                        <TableCell className="px-6 py-4 text-right text-xs sm:text-sm font-semibold text-slate-700 tabular-nums">
                                            {new Date(admin.createdAt).toLocaleDateString("en-GB", {
                                                day: "2-digit",
                                                month: "short",
                                                year: "numeric",
                                            })}
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>

            <Dialog open={Boolean(editingAdmin)} onOpenChange={(o) => !o && setEditingAdmin(null)}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="font-black text-slate-900">
                            Edit Administrator Scopes
                        </DialogTitle>
                        <DialogDescription>
                            Configure NDPA least-privilege module access for{" "}
                            <span className="font-bold text-slate-800">{editingAdmin?.name}</span>.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-2 py-2">
                        {ALL_ADMIN_PERMISSION_SCOPES.map((item) => {
                            const checked = editingScopes.includes(item.scope);
                            return (
                                <label
                                    key={item.scope}
                                    className={cn(
                                        "flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition-colors",
                                        checked
                                            ? "bg-primary/[0.04] border-primary/40"
                                            : "border-slate-200 hover:bg-slate-50"
                                    )}
                                >
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => toggleEditScope(item.scope)}
                                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary"
                                    />
                                    <div>
                                        <span className="text-xs font-bold text-slate-900 block">
                                            {item.label}
                                        </span>
                                        <span className="text-[11px] font-medium text-slate-600 block">
                                            {item.description}
                                        </span>
                                    </div>
                                </label>
                            );
                        })}
                    </div>

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setEditingAdmin(null)}
                            className="rounded-xl font-bold"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            disabled={savingScopes}
                            onClick={handleSaveScopes}
                            className="rounded-xl font-bold bg-primary text-white"
                        >
                            {savingScopes ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Saving...
                                </>
                            ) : (
                                "Save Capability Scopes"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <PersonnelAccessModal
                target={accessTarget}
                onClose={() => setAccessTarget(null)}
            />
        </div>
    );
}

