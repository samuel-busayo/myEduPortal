import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
    Check,
    CheckCircle2,
    Copy,
    Loader2,
    RotateCcw,
    Search,
    ShieldAlert,
    ShieldCheck,
    UserPlus,
} from "lucide-react";
import type { PortalSessionState } from "../../../lib/auth";
import { portalFetchWithVault } from "../../../lib/portalApi";
import { subscribeVaultKey, subscribeVaultReconcile } from "../../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../../lib/portalEndpoints";
import {
    ADMIN_ROLE_PRESETS,
    formatDateDdMmmYyyy,
    getInitials,
} from "../../../lib/staffUtils";
import { OfflineColdNotice, SectionSkeleton } from "../../shared/SectionSkeleton";
import {
    InAppPersonnelAccessModal,
    UniPortPersonnelAccessBadge,
    type UniPortPersonnelAccessTarget,
} from "../../shared/InAppPersonnelAccessModal";

type AdminStatusFilter = "ALL" | "APPROVED" | "PENDING";
type AdminAccessFilter = "ACTIVE" | "SUSPENDED" | "TERMINATED" | "ALL";

interface AdminAdminsSectionProps {
    session: PortalSessionState;
    campusId?: string;
    schoolDisplayName: string;
    campusName?: string | null;
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onToast: (msg: string) => void;
}

export function AdminAdminsSection({
    session,
    campusId,
    schoolDisplayName,
    campusName,
    postAdmin,
    onToast,
}: AdminAdminsSectionProps) {
    const [adminsData, setAdminsData] = useState<{
        admins: any[];
        isMultiCampus: boolean;
    } | null>(null);
    const [loading, setLoading] = useState(false);

    // Directory filters
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<AdminStatusFilter>("ALL");
    const [accessFilter, setAccessFilter] = useState<AdminAccessFilter>("ACTIVE");

    // Create Admin form (Web left panel)
    const [form, setForm] = useState({
        name: "",
        email: "",
        roleTitle: "",
        password: "",
    });
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);
    const [createdResult, setCreatedResult] = useState<{
        email: string;
        tempPassword: string;
        isApproved: boolean;
    } | null>(null);
    const [copiedCred, setCopiedCred] = useState(false);
    const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);

    // Personnel Access / Revocation modal
    const [accessTarget, setAccessTarget] = useState<UniPortPersonnelAccessTarget | null>(null);

    const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;

    const loadAdmins = useCallback(async () => {
        if (!adminsData) setLoading(true);
        try {
            const res = await portalFetchWithVault<any>(
                adminScope,
                "admins",
                PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: "admins", campusId }),
                { token: session.token, campusId },
                (fresh) => setAdminsData(fresh)
            );
            setAdminsData(res.data);
        } catch (err: any) {
            if (!adminsData && (typeof navigator === "undefined" || navigator.onLine !== false)) {
                onToast(err?.message || "Failed to load administrators.");
            }
        } finally {
            setLoading(false);
        }
    }, [adminScope, adminsData, campusId, onToast, session.token]);

    useEffect(() => {
        void loadAdmins();
    }, [loadAdmins]);

    useEffect(() => {
        const unsubKey = subscribeVaultKey<any>(adminScope, "admins", (entry) => {
            if (entry?.data) setAdminsData(entry.data);
        });
        const unsubRec = subscribeVaultReconcile(() => {
            void loadAdmins();
        });
        return () => {
            unsubKey();
            unsubRec();
        };
    }, [adminScope, loadAdmins]);

    const admins: any[] = adminsData?.admins || [];
    const isMultiCampus = Boolean(adminsData?.isMultiCampus);

    // 4 Overview KPI Stat Cards matching Web `administrators/page.tsx`
    const stats = useMemo(() => {
        const total = admins.length;
        const approved = admins.filter((a) => a.isApproved !== false).length;
        const pending = admins.filter((a) => a.isApproved === false).length;
        const resetPending = admins.filter((a) => Boolean(a.mustChangePassword)).length;
        return { total, approved, pending, resetPending };
    }, [admins]);

    const accessCounts = useMemo(() => {
        let active = 0;
        let suspended = 0;
        let terminated = 0;
        for (const a of admins) {
            const st = String(a.accessStatus || "ACTIVE").toUpperCase();
            if (st === "TERMINATED") terminated += 1;
            else if (st === "SUSPENDED") suspended += 1;
            else active += 1;
        }
        return { active, suspended, terminated, all: admins.length };
    }, [admins]);

    const filteredAdmins = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return admins.filter((a) => {
            const st = String(a.accessStatus || "ACTIVE").toUpperCase();
            if (accessFilter !== "ALL" && st !== accessFilter) return false;
            const approved = a.isApproved !== false;
            if (isMultiCampus && statusFilter === "APPROVED" && !approved) return false;
            if (isMultiCampus && statusFilter === "PENDING" && approved) return false;
            if (q) {
                const haystack = `${a.name || ""} ${a.email || ""} ${a.roleTitle || ""}`.toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            return true;
        });
    }, [accessFilter, admins, isMultiCampus, searchQuery, statusFilter]);

    const handleCreateAdmin = async (e: FormEvent) => {
        e.preventDefault();
        setCreating(true);
        setCreateError(null);
        setCreatedResult(null);
        try {
            const submittedEmail = form.email.trim().toLowerCase();
            const res = await postAdmin({
                action: "CREATE_ADMIN",
                name: form.name.trim(),
                email: submittedEmail,
                roleTitle: form.roleTitle.trim() || "Administrator",
                password: form.password.trim() || undefined,
            });
            setCreatedResult({
                email: submittedEmail,
                tempPassword: res.tempPassword,
                isApproved: Boolean(res.isApproved),
            });
            setForm({ name: "", email: "", roleTitle: "", password: "" });
            onToast(
                res.isApproved
                    ? "Administrator created successfully."
                    : "Administrator created and queued for School Director approval."
            );
            void loadAdmins();
        } catch (err: any) {
            setCreateError(err?.message || "Failed to create administrator.");
        } finally {
            setCreating(false);
        }
    };

    const handleCopyEmail = (adminId: string, email: string) => {
        void navigator.clipboard?.writeText(email);
        setCopiedEmailId(adminId);
        onToast(`Copied ${email}`);
        setTimeout(() => setCopiedEmailId((prev) => (prev === adminId ? null : prev)), 1500);
    };

    return (
        <div className="space-y-6">
            {/* Hero Banner matching Web /admin/administrators */}
            <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 dark:ring-offset-slate-950 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent">
                        School Personnel
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-slate-100">
                        Administrators
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                        Manage administrative accounts, leadership designations, and portal access for{" "}
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                            {schoolDisplayName}
                            {campusName ? ` (${campusName})` : ""}
                        </span>
                        .
                    </p>
                </div>

                {isMultiCampus && (
                    <div className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 max-w-sm flex items-start gap-2.5 shrink-0">
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                        <p>
                            <span className="font-black">Multi-Campus Governance:</span> New co-administrators require School Director approval before signing in.
                        </p>
                    </div>
                )}
            </div>

            {/* 4 Overview KPI Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Total Administrators
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-primary dark:text-primary-accent mt-2 tabular-nums">
                        {stats.total}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        Leadership &amp; admin accounts
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Approved &amp; Active
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-700 dark:text-emerald-300 mt-2 tabular-nums">
                        {stats.approved}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        Authorized portal access
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-amber-500 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Pending Approval
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-amber-700 dark:text-amber-300 mt-2 tabular-nums">
                        {stats.pending}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        Awaiting director sign-off
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-violet-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Reset Pending
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-violet-700 dark:text-violet-300 mt-2 tabular-nums">
                        {stats.resetPending}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        First-login temp passwords
                    </p>
                </div>
            </div>

            {/* Web 2-Column Workspace: Left Add Administrator (lg:col-span-4) + Right Directory (lg:col-span-8) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Sticky Form Card */}
                <form
                    onSubmit={(e) => void handleCreateAdmin(e)}
                    className="lg:col-span-4 lg:sticky lg:top-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs shadow-sm"
                >
                    <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent flex items-center justify-center shrink-0">
                            <UserPlus className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                Add Administrator
                            </h2>
                            <p className="text-[11px] text-slate-500">
                                Provision leadership &amp; operations access
                            </p>
                        </div>
                    </div>

                    {createError && (
                        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-rose-700 dark:text-rose-200 font-semibold">
                            {createError}
                        </div>
                    )}

                    {createdResult && (
                        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 space-y-2.5">
                            <div className="flex items-start gap-2 text-emerald-800 dark:text-emerald-200 font-bold">
                                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>
                                    {createdResult.isApproved
                                        ? "Administrator created successfully."
                                        : "Administrator created and queued for School Director approval."}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 rounded-lg border border-emerald-200 dark:border-emerald-800 px-2.5 py-2">
                                <code className="font-mono font-black text-primary dark:text-primary-accent truncate">
                                    {createdResult.tempPassword}
                                </code>
                                <button
                                    type="button"
                                    onClick={() => {
                                        void navigator.clipboard?.writeText(
                                            `Email: ${createdResult.email}\nTemporary Password: ${createdResult.tempPassword}`
                                        );
                                        setCopiedCred(true);
                                        onToast("Administrator credentials copied.");
                                        setTimeout(() => setCopiedCred(false), 1800);
                                    }}
                                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1 shrink-0"
                                >
                                    {copiedCred ? (
                                        <>
                                            <Check className="w-3 h-3 text-emerald-600" /> Copied
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="w-3 h-3" /> Copy
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    )}

                    <label className="space-y-1.5 block">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                            Full Name *
                        </span>
                        <input
                            name="name"
                            required
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            placeholder="e.g. Samuel Adeyemi"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </label>

                    <label className="space-y-1.5 block">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                            Email Address *
                        </span>
                        <input
                            name="email"
                            type="email"
                            required
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                            placeholder="admin@school.edu"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </label>

                    <div className="space-y-2">
                        <label className="space-y-1.5 block">
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                                Role Designation *
                            </span>
                            <input
                                name="roleTitle"
                                required
                                value={form.roleTitle}
                                onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
                                placeholder="e.g. Vice Principal (Academics)"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>

                        <div className="flex flex-wrap gap-1.5">
                            {ADMIN_ROLE_PRESETS.map((preset) => {
                                const selected = form.roleTitle.trim() === preset;
                                return (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setForm({ ...form, roleTitle: preset })}
                                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${selected
                                                ? "bg-primary text-primary-foreground border-primary"
                                                : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary/40"
                                            }`}
                                    >
                                        {preset}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <label className="space-y-1.5 block">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                            Temporary Password (Optional)
                        </span>
                        <input
                            value={form.password}
                            onChange={(e) => setForm({ ...form, password: e.target.value })}
                            placeholder="Leave blank to auto-generate strong password"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                    </label>

                    <button
                        type="submit"
                        disabled={creating}
                        className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                        {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                        {creating ? "Creating Account..." : "Create Administrator"}
                    </button>
                </form>

                {/* Right Directory Card */}
                <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
                    <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                                    <ShieldCheck className="w-4 h-4 text-primary dark:text-primary-accent" />
                                    Administrative Directory
                                </h2>
                                <p className="text-[11px] text-slate-500">
                                    Showing {filteredAdmins.length} of {admins.length} administrator
                                    {admins.length === 1 ? "" : "s"}
                                </p>
                            </div>

                            <div className="flex items-center gap-2">
                                {isMultiCampus && (
                                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                        {(["ALL", "APPROVED", "PENDING"] as AdminStatusFilter[]).map(
                                            (status) => {
                                                const active = statusFilter === status;
                                                const label =
                                                    status === "ALL"
                                                        ? "All"
                                                        : status === "APPROVED"
                                                            ? "Approved"
                                                            : "Pending";
                                                return (
                                                    <button
                                                        key={status}
                                                        type="button"
                                                        onClick={() => setStatusFilter(status)}
                                                        className={`px-2.5 py-1 rounded-lg font-bold transition ${active
                                                                ? "bg-primary text-primary-foreground shadow-sm"
                                                                : "text-slate-600 dark:text-slate-300"
                                                            }`}
                                                    >
                                                        {label}
                                                    </button>
                                                );
                                            }
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                {(
                                    [
                                        { key: "ACTIVE", label: "Active", count: accessCounts.active },
                                        { key: "SUSPENDED", label: "Suspended", count: accessCounts.suspended },
                                        { key: "TERMINATED", label: "Terminated", count: accessCounts.terminated },
                                        { key: "ALL", label: "All", count: accessCounts.all },
                                    ] as const
                                ).map((pill) => (
                                    <button
                                        key={pill.key}
                                        type="button"
                                        onClick={() => setAccessFilter(pill.key)}
                                        className={`px-2.5 py-1 rounded-lg font-bold transition ${
                                            accessFilter === pill.key
                                                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-sm"
                                                : "text-slate-600 dark:text-slate-300"
                                        }`}
                                    >
                                        {pill.label} ({pill.count})
                                    </button>
                                ))}
                            </div>

                            <div className="relative flex-1 min-w-[200px]">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search by administrator name, email, or designation..."
                                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            </div>
                            {(searchQuery || statusFilter !== "ALL" || accessFilter !== "ACTIVE") && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchQuery("");
                                        setStatusFilter("ALL");
                                        setAccessFilter("ACTIVE");
                                    }}
                                    className="px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 font-bold inline-flex items-center gap-1"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                                </button>
                            )}
                        </div>
                    </div>

                    {loading && !adminsData ? (
                        <div className="p-4 sm:p-5">
                            <SectionSkeleton variant="directory" label="Loading Administrators" />
                        </div>
                    ) : !adminsData && typeof navigator !== "undefined" && !navigator.onLine ? (
                        <OfflineColdNotice
                            title="Administrators Directory Not Cached Offline Yet"
                            onRetry={() => void loadAdmins()}
                            isOnline={false}
                        />
                    ) : filteredAdmins.length === 0 ? (
                        <div className="p-12 text-center space-y-2 text-xs">
                            <p className="text-base font-black text-slate-800 dark:text-slate-100">
                                No matching administrators found
                            </p>
                            <p className="text-slate-500 dark:text-slate-400">
                                Try clearing your search filter or add a new administrator on the left.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                                    <tr>
                                        <th className="p-3.5">Administrator</th>
                                        <th className="p-3.5">Designation</th>
                                        <th className="p-3.5">Access &amp; Security</th>
                                        <th className="p-3.5 text-right">Date Added</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {filteredAdmins.map((admin) => {
                                        const isSelf = admin.id === session.user.id;
                                        const isApproved = admin.isApproved !== false;
                                        return (
                                            <tr
                                                key={admin.id}
                                                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                                            >
                                                <td className="p-3.5">
                                                    <div className="flex items-center gap-3">
                                                        <div
                                                            className={`h-10 w-10 rounded-xl flex items-center justify-center font-black shrink-0 ${isSelf
                                                                    ? "bg-primary text-primary-foreground"
                                                                    : "bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent"
                                                                }`}
                                                        >
                                                            {getInitials(admin.name, "AD")}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                                                                    {admin.name}
                                                                </span>
                                                                {isSelf && (
                                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent">
                                                                        You
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                                    {admin.email}
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleCopyEmail(
                                                                            admin.id,
                                                                            admin.email
                                                                        )
                                                                    }
                                                                    className="text-[10px] font-bold text-primary dark:text-primary-accent hover:underline inline-flex items-center gap-0.5 shrink-0"
                                                                >
                                                                    {copiedEmailId === admin.id ? (
                                                                        <>
                                                                            <Check className="w-3 h-3 text-emerald-600" /> Copied
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <Copy className="w-3 h-3" /> Copy
                                                                        </>
                                                                    )}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="p-3.5">
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 font-bold text-[11px]">
                                                        {admin.roleTitle || "Administrator"}
                                                    </span>
                                                </td>

                                                <td className="p-3.5">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span
                                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${isApproved
                                                                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                                                                    : "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                                                                }`}
                                                        >
                                                            {isApproved
                                                                ? "Approved"
                                                                : "Pending Approval"}
                                                        </span>
                                                        <UniPortPersonnelAccessBadge
                                                            accessStatus={admin.accessStatus}
                                                            suspendedUntil={admin.suspendedUntil}
                                                        />
                                                        {admin.mustChangePassword && (
                                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800">
                                                                Temp Password
                                                            </span>
                                                        )}
                                                        {(Array.isArray(admin.permissions) &&
                                                            admin.permissions.length > 0
                                                            ? admin.permissions
                                                            : [admin.permissionScope || "FULL_ADMIN"]
                                                        ).map((scope: string) => (
                                                            <span
                                                                key={scope}
                                                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${scope === "FULL_ADMIN"
                                                                        ? "bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100"
                                                                        : "bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 border-sky-200 dark:border-sky-800"
                                                                    }`}
                                                            >
                                                                {scope === "FULL_ADMIN"
                                                                    ? "Full Admin"
                                                                    : scope.replace(/_/g, " ")}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </td>

                                                <td className="p-3.5 text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-2">
                                                        <span className="text-slate-600 dark:text-slate-300 font-medium">
                                                            {formatDateDdMmmYyyy(admin.createdAt)}
                                                        </span>
                                                        {!isSelf && (!isMultiCampus || session.user.role === "DIRECTOR") && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setAccessTarget({
                                                                        userId: admin.id,
                                                                        name: admin.name,
                                                                        email: admin.email,
                                                                        role: "ADMIN",
                                                                        accessStatus:
                                                                            admin.accessStatus || "ACTIVE",
                                                                        revokedReason:
                                                                            admin.revokedReason || null,
                                                                        suspendedUntil:
                                                                            admin.suspendedUntil || null,
                                                                    })
                                                                }
                                                                title="Manage Portal Access / Revoke"
                                                                className="px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold inline-flex items-center gap-1"
                                                            >
                                                                <ShieldAlert className="w-3.5 h-3.5" />
                                                                Access
                                                            </button>
                                                        )}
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

            <InAppPersonnelAccessModal
                target={accessTarget}
                portalMode="ADMIN"
                token={session.token}
                campusId={campusId}
                onClose={() => setAccessTarget(null)}
                onCompleted={() => void loadAdmins()}
                onToast={onToast}
            />
        </div>
    );
}

