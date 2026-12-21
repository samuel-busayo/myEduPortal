import { useCallback, useEffect, useMemo, useState } from "react";
import {
    BookOpen,
    Building2,
    Calendar,
    Check,
    CheckCircle2,
    ClipboardCheck,
    Copy,
    Eye,
    EyeOff,
    FileText,
    GraduationCap,
    KeyRound,
    Laptop,
    Loader2,
    Mail,
    MapPin,
    Phone,
    RefreshCw,
    Search,
    Shield,
    ShieldAlert,
    ShieldCheck,
    UserCheck,
    Users,
    UserX,
    X,
    XCircle,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS } from "../../lib/config";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { portalFetch, portalFetchWithVault } from "../../lib/portalApi";
import {
    mutateVaultSnapshot,
    subscribeVaultKey,
    subscribeVaultReconcile,
} from "../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import {
    buildStructuredSubjectAllocations,
    formatDateDdMmmYyyy,
    getInitials,
} from "../../lib/staffUtils";
import { OfflineColdNotice, SectionSkeleton } from "../shared/SectionSkeleton";
import {
    InAppPersonnelAccessModal,
    UniPortPersonnelAccessBadge,
    type UniPortPersonnelAccessTarget,
} from "../shared/InAppPersonnelAccessModal";
import {
    UniPortSubjectAllocationsCell,
    UniPortSubjectAllocationsMatrix,
} from "../shared/SubjectAllocationsCell";
import { DirectorSectionHero } from "./DirectorSectionHero";

interface StaffCredentialCellProps {
    token: string;
    userId: string;
    staffName: string;
    staffRoleLabel: string;
    campusName: string;
    email: string;
    initialPassword: string | null;
    mustChangePassword?: boolean;
    compact?: boolean;
    onToast: (msg: string) => void;
    onPasswordUpdated?: (userId: string, newPassword: string, mustChange: boolean) => void;
}

/**
 * Shared Director staff credential widget: copy email, toggle/copy revealed password,
 * copy full login card, and open Set/Reset Password modal (custom >=6 chars or auto-generate).
 */
function StaffCredentialCell({
    token,
    userId,
    staffName,
    staffRoleLabel,
    campusName,
    email,
    initialPassword,
    mustChangePassword = false,
    compact = false,
    onToast,
    onPasswordUpdated,
}: StaffCredentialCellProps) {
    const [password, setPassword] = useState<string | null>(initialPassword);
    const [mustChange, setMustChange] = useState<boolean>(mustChangePassword);
    const [visible, setVisible] = useState(false);
    const [copiedField, setCopiedField] = useState<"email" | "pw" | "both" | null>(null);

    const [modalOpen, setModalOpen] = useState(false);
    const [customPassword, setCustomPassword] = useState("");
    const [requireChange, setRequireChange] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setPassword(initialPassword);
        setMustChange(mustChangePassword);
    }, [initialPassword, mustChangePassword]);

    const copyText = async (text: string, field: "email" | "pw" | "both", label: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedField(field);
            onToast(`${label} copied to clipboard.`);
            setTimeout(() => setCopiedField(null), 1800);
        } catch {
            onToast("Unable to copy to clipboard.");
        }
    };

    const handleSavePassword = async (autoGenerate = false) => {
        if (!autoGenerate && customPassword.trim().length < 6) {
            onToast("Please enter at least 6 characters, or click Auto-Generate Strong Password.");
            return;
        }
        setSaving(true);
        try {
            const res = await portalFetch<any>(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS(), {
                method: "POST",
                token,
                body: JSON.stringify({
                    action: "RESET_STAFF_PASSWORD",
                    userId,
                    password: autoGenerate ? undefined : customPassword.trim(),
                    requireChangeOnLogin: requireChange,
                }),
            });
            const nextPassword = res?.password;
            if (!nextPassword) {
                throw new Error("Password updated, but secret was not returned.");
            }
            setPassword(nextPassword);
            setMustChange(requireChange);
            setVisible(true);
            setCustomPassword("");
            setModalOpen(false);
            onPasswordUpdated?.(userId, nextPassword, requireChange);
            onToast(`Password updated for ${staffName}.`);
        } catch (err: any) {
            onToast(err?.message || "Failed to update password.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-1.5">
            {/* Email Row */}
            <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span
                    className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate max-w-[200px]"
                    title={email}
                >
                    {email}
                </span>
                <button
                    type="button"
                    onClick={() => void copyText(email, "email", "Email")}
                    className="p-1 rounded-md text-slate-400 hover:text-primary hover:bg-primary/10 transition-colors"
                    title="Copy email"
                >
                    {copiedField === "email" ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                        <Copy className="w-3.5 h-3.5" />
                    )}
                </button>
            </div>

            {/* Password Row */}
            <div className="flex items-center gap-1.5 flex-wrap">
                <KeyRound className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                {password ? (
                    <>
                        <code className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-800 dark:text-slate-100 tracking-wide">
                            {visible ? password : "••••••••••"}
                        </code>
                        <button
                            type="button"
                            onClick={() => setVisible((v) => !v)}
                            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title={visible ? "Hide password" : "Show password"}
                        >
                            {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                            type="button"
                            onClick={() => void copyText(password, "pw", "Password")}
                            className="p-1 rounded-md text-slate-400 hover:text-primary hover:bg-primary/10"
                            title="Copy password"
                        >
                            {copiedField === "pw" ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                                <Copy className="w-3.5 h-3.5" />
                            )}
                        </button>
                        {!compact && (
                            <button
                                type="button"
                                onClick={() =>
                                    void copyText(
                                        `Campus: ${campusName}\nName: ${staffName}\nEmail: ${email}\nPassword: ${password}`,
                                        "both",
                                        "Login credentials"
                                    )
                                }
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold text-primary bg-primary/10 hover:bg-primary/15"
                                title="Copy full login credentials"
                            >
                                <ClipboardCheck className="w-3 h-3" />
                                {copiedField === "both" ? "Copied" : "Copy Login"}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setModalOpen(true)}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Change or regenerate password"
                        >
                            <RefreshCw className="w-2.5 h-2.5" /> Reset
                        </button>
                    </>
                ) : (
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] italic text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-md">
                            Encrypted Hash (Pre-Vault)
                        </span>
                        <button
                            type="button"
                            onClick={() => setModalOpen(true)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-primary text-white hover:opacity-90 shadow-xs"
                        >
                            <KeyRound className="w-3 h-3" /> Set / Reveal
                        </button>
                    </div>
                )}

                {mustChange && (
                    <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                        Temp
                    </span>
                )}
            </div>

            {/* Password Reset Dialog */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 shadow-2xl space-y-4 text-xs">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <h4 className="text-base font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                                    <KeyRound className="w-4 h-4 text-primary" />
                                    Set / Reset Staff Password
                                </h4>
                                <p className="text-slate-500 mt-1">
                                    Update login credentials for <strong>{staffName}</strong> ({staffRoleLabel} •{" "}
                                    {campusName}). Once set, it remains visible to you in the Director console.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                            <div className="flex justify-between gap-2">
                                <span className="text-slate-500">Login Email:</span>
                                <span className="font-mono font-semibold truncate">{email}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                                <span className="text-slate-500">Campus:</span>
                                <span className="font-semibold">{campusName}</span>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-bold block">New Custom Password</label>
                            <input
                                type="text"
                                value={customPassword}
                                onChange={(e) => setCustomPassword(e.target.value)}
                                placeholder="Enter custom password (min 6 chars)"
                                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-sm"
                            />
                            <p className="text-[11px] text-slate-500">
                                Or click <strong>Auto-Generate Strong Password</strong> below to create a secure 10-character password immediately.
                            </p>
                        </div>

                        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={requireChange}
                                onChange={(e) => setRequireChange(e.target.checked)}
                                className="rounded border-slate-300"
                            />
                            Prompt user to change password on next login
                        </label>

                        <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => void handleSavePassword(true)}
                                disabled={saving}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                                {saving ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                    <KeyRound className="w-3.5 h-3.5" />
                                )}
                                Auto-Generate Strong Password
                            </button>
                            <button
                                type="button"
                                disabled={saving || customPassword.trim().length < 6}
                                onClick={() => void handleSavePassword(false)}
                                className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                Save Custom Password
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// ── 1. CAMPUS ADMINISTRATORS DIRECTORY ────────────────────────────────────────

export function DirectorAdminsDirectorySection({
    session,
    onToast,
    onRefreshBootstrap,
}: {
    session: PortalSessionState;
    onToast: (msg: string) => void;
    onRefreshBootstrap: () => Promise<void>;
}) {
    const [loading, setLoading] = useState(true);
    const [institutionName, setInstitutionName] = useState(
        session.school?.groupName || session.school?.schoolName || "Institution"
    );
    const [campuses, setCampuses] = useState<any[]>([]);
    const [admins, setAdmins] = useState<any[]>([]);
    const [selectedCampusId, setSelectedCampusId] = useState("ALL");
    const [approvalFilter, setApprovalFilter] = useState<"ALL" | "APPROVED" | "PENDING">("ALL");
    const [accessFilter, setAccessFilter] = useState<"ACTIVE" | "SUSPENDED" | "TERMINATED" | "ALL">("ACTIVE");
    const [search, setSearch] = useState("");
    const [selectedAdmin, setSelectedAdmin] = useState<any | null>(null);
    const [accessTarget, setAccessTarget] = useState<UniPortPersonnelAccessTarget | null>(null);
    const [approvingId, setApprovingId] = useState<string | null>(null);

    const directorScope = `director:${session.user.id}`;

    const loadDirectory = useCallback(async () => {
        if (admins.length === 0) setLoading(true);
        try {
            const res = await portalFetchWithVault<any>(
                directorScope,
                "admins_directory",
                PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "admins_directory" }),
                { token: session.token },
                (fresh) => {
                    setInstitutionName(
                        fresh?.institutionName ||
                        session.school?.groupName ||
                        session.school?.schoolName ||
                        "Institution"
                    );
                    setCampuses(fresh?.campuses || []);
                    setAdmins(fresh?.admins || []);
                }
            );
            setInstitutionName(
                res?.data?.institutionName || session.school?.groupName || session.school?.schoolName || "Institution"
            );
            setCampuses(res?.data?.campuses || []);
            setAdmins(res?.data?.admins || []);
        } catch (err: any) {
            if (admins.length === 0 && (typeof navigator === "undefined" || navigator.onLine !== false)) {
                onToast(err?.message || "Failed to load campus administrators.");
            }
        } finally {
            setLoading(false);
        }
    }, [admins.length, directorScope, session.token, session.school?.groupName, session.school?.schoolName, onToast]);

    useEffect(() => {
        void loadDirectory();
    }, [loadDirectory]);

    useEffect(() => {
        const unsubKey = subscribeVaultKey<any>(directorScope, "admins_directory", (entry) => {
            if (entry?.data) {
                setCampuses(entry.data.campuses || []);
                setAdmins(entry.data.admins || []);
            }
        });
        const unsubRec = subscribeVaultReconcile(() => {
            void loadDirectory();
        });
        return () => {
            unsubKey();
            unsubRec();
        };
    }, [directorScope, loadDirectory]);

    const kpis = useMemo(
        () => ({
            totalAdmins: admins.length,
            approvedAdmins: admins.filter((a) => a.isApproved).length,
            pendingAdmins: admins.filter((a) => !a.isApproved).length,
            totalCampuses: campuses.length,
        }),
        [admins, campuses]
    );

    const handlePasswordUpdated = (userId: string, newPassword: string, mustChange: boolean) => {
        setAdmins((prev) =>
            prev.map((a) =>
                a.userId === userId
                    ? { ...a, password: newPassword, isLegacyPassword: false, mustChangePassword: mustChange }
                    : a
            )
        );
        setSelectedAdmin((prev: any) =>
            prev && prev.userId === userId
                ? { ...prev, password: newPassword, isLegacyPassword: false, mustChangePassword: mustChange }
                : prev
        );
    };

    const handleQuickApprove = async (admin: any) => {
        setApprovingId(admin.id);
        const offlineNow = typeof navigator !== "undefined" && navigator.onLine === false;
        try {
            setAdmins((prev) =>
                prev.map((a) => (a.id === admin.id ? { ...a, isApproved: true } : a))
            );
            setSelectedAdmin((prev: any) =>
                prev && prev.id === admin.id ? { ...prev, isApproved: true } : prev
            );
            await mutateVaultSnapshot<any>(directorScope, "admins_directory", (prev) =>
                prev
                    ? {
                        ...prev,
                        admins: (prev.admins || []).map((a: any) =>
                            a.id === admin.id ? { ...a, isApproved: true } : a
                        ),
                    }
                    : prev
            );
            await mutateVaultSnapshot<any>(directorScope, "bootstrap", (prev) =>
                prev
                    ? {
                        ...prev,
                        admins: (prev.admins || []).map((a: any) =>
                            a.id === admin.id ? { ...a, isApproved: true } : a
                        ),
                    }
                    : prev
            );

            if (offlineNow) {
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    action: "DIRECTOR_ADMIN_DECISION",
                    label: `Approve admin ${admin.name}`,
                    payload: { action: "APPROVE_ADMIN", adminProfileId: admin.id },
                    token: session.token,
                    snapshotPatches: [
                        { scope: directorScope, key: "admins_directory" },
                        { scope: directorScope, key: "bootstrap" },
                    ],
                });
                onToast(`${admin.name} approved offline & queued for sync.`);
            } else {
                await portalFetch(ENDPOINTS.DIRECTOR_CAMPUSES(), {
                    method: "PATCH",
                    token: session.token,
                    body: JSON.stringify({ action: "APPROVE_ADMIN", adminProfileId: admin.id }),
                });
                onToast(`${admin.name} approved and activated.`);
                await onRefreshBootstrap();
            }
        } catch (err: any) {
            onToast(err?.message || "Failed to approve administrator.");
        } finally {
            setApprovingId(null);
        }
    };

    const filteredAdmins = useMemo(() => {
        const q = search.trim().toLowerCase();
        return admins.filter((a) => {
            const st = String(a.accessStatus || "ACTIVE").toUpperCase();
            if (accessFilter !== "ALL" && st !== accessFilter) return false;
            if (selectedCampusId !== "ALL" && a.campusId !== selectedCampusId) return false;
            if (approvalFilter === "APPROVED" && !a.isApproved) return false;
            if (approvalFilter === "PENDING" && a.isApproved) return false;
            if (q) {
                const hit =
                    a.name.toLowerCase().includes(q) ||
                    a.email.toLowerCase().includes(q) ||
                    a.roleTitle.toLowerCase().includes(q) ||
                    a.campusName.toLowerCase().includes(q);
                if (!hit) return false;
            }
            return true;
        });
    }, [admins, selectedCampusId, approvalFilter, accessFilter, search]);

    const groupedByCampus = useMemo(() => {
        const targetCampuses =
            selectedCampusId === "ALL" ? campuses : campuses.filter((c) => c.id === selectedCampusId);
        return targetCampuses
            .map((c) => ({
                campus: c,
                items: filteredAdmins.filter((a) => a.campusId === c.id),
            }))
            .filter((g) => g.items.length > 0);
    }, [campuses, filteredAdmins, selectedCampusId]);

    if (loading && admins.length === 0) {
        return <SectionSkeleton variant="directory" label="Loading Campus Administrators Directory" />;
    }

    if (admins.length === 0 && typeof navigator !== "undefined" && !navigator.onLine) {
        return (
            <OfflineColdNotice
                title="Campus Administrators Directory Not Cached Offline Yet"
                onRetry={() => void loadDirectory()}
                isOnline={false}
            />
        );
    }

    return (
        <div className="space-y-6 text-xs pb-12">
            {/* Header */}
            <DirectorSectionHero
                badge="Executive Credentials & Profiles"
                badgeIcon={<Shield className="w-3.5 h-3.5" />}
                title="Campus Administrators Directory"
                subtitle={`Complete profiles, official designations, login emails, and passwords for all administrators across ${institutionName}.`}
            />

            {/* KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                            Total Administrators
                        </p>
                        <p className="text-2xl font-black mt-1">{kpis.totalAdmins}</p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <Users className="w-5 h-5" />
                    </div>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                            Approved &amp; Active
                        </p>
                        <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                            {kpis.approvedAdmins}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                        <ShieldCheck className="w-5 h-5" />
                    </div>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                            Pending Approval
                        </p>
                        <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                            {kpis.pendingAdmins}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                        <ShieldAlert className="w-5 h-5" />
                    </div>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                            Campuses Covered
                        </p>
                        <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">
                            {kpis.totalCampuses}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
                        <Building2 className="w-5 h-5" />
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                    <button
                        type="button"
                        onClick={() => setSelectedCampusId("ALL")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${selectedCampusId === "ALL"
                            ? "bg-primary text-white shadow-xs"
                            : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300"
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
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${selectedCampusId === c.id
                                    ? "bg-primary text-white shadow-xs"
                                    : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                                    }`}
                            >
                                {c.campusName} ({count})
                            </button>
                        );
                    })}
                </div>

                <div className="flex flex-1 items-center gap-2 lg:justify-end flex-wrap">
                    <select
                        value={accessFilter}
                        onChange={(e) => setAccessFilter(e.target.value as any)}
                        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                    >
                        <option value="ACTIVE">Active Access Only</option>
                        <option value="SUSPENDED">Suspended Access</option>
                        <option value="TERMINATED">Terminated / Revoked</option>
                        <option value="ALL">All Access States</option>
                    </select>
                    <select
                        value={approvalFilter}
                        onChange={(e) => setApprovalFilter(e.target.value as any)}
                        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                    >
                        <option value="ALL">All Statuses</option>
                        <option value="APPROVED">Approved Only</option>
                        <option value="PENDING">Pending Approval</option>
                    </select>
                    <div className="relative flex-1 lg:max-w-xs">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search name, email, role..."
                            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                        />
                    </div>
                </div>
            </div>

            {/* Grouped by Campus */}
            {groupedByCampus.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-14 text-center space-y-2">
                    <Shield className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold">No matching administrators found</p>
                    <p className="text-slate-500">Adjust the campus or approval filter above.</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {groupedByCampus.map(({ campus, items }) => (
                        <div
                            key={campus.id}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] shadow-sm overflow-hidden"
                        >
                            <div className="bg-slate-50/70 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 py-3.5 px-5 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                        <Building2 className="w-4 h-4" />
                                    </div>
                                    <span className="font-bold text-sm">{campus.campusName}</span>
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${campus.status === "ACTIVE"
                                            ? "bg-emerald-500/10 text-emerald-600"
                                            : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                                            }`}
                                    >
                                        {campus.status}
                                    </span>
                                </div>
                                <span className="px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 font-bold text-xs">
                                    {items.length} Admin{items.length === 1 ? "" : "s"}
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            <th className="py-3 px-5">Administrator Profile</th>
                                            <th className="py-3 px-4">Approval &amp; Activity</th>
                                            <th className="py-3 px-4">Email &amp; Password</th>
                                            <th className="py-3 px-5 text-right">Profile</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {items.map((admin) => (
                                            <tr
                                                key={admin.userId}
                                                className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                                            >
                                                <td className="py-3.5 px-5">
                                                    <div className="flex items-start gap-3">
                                                        <div className="w-9 h-9 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">
                                                            {getInitials(admin.name)}
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <p className="font-bold text-sm text-slate-900 dark:text-slate-100">
                                                                    {admin.name}
                                                                </p>
                                                                <UniPortPersonnelAccessBadge
                                                                    accessStatus={admin.accessStatus}
                                                                    suspendedUntil={admin.suspendedUntil}
                                                                />
                                                            </div>
                                                            <span className="inline-block mt-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-semibold">
                                                                {admin.roleTitle}
                                                            </span>
                                                            <p className="text-[11px] text-slate-400 mt-1">
                                                                Appointed{" "}
                                                                {formatDateDdMmmYyyy(admin.createdAt)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <div className="space-y-1.5">
                                                        {admin.isApproved ? (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                                                <CheckCircle2 className="w-3 h-3" /> Approved
                                                            </span>
                                                        ) : (
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                                                    <ShieldAlert className="w-3 h-3" /> Pending
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    disabled={approvingId === admin.id}
                                                                    onClick={() => void handleQuickApprove(admin)}
                                                                    className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                                                                >
                                                                    {approvingId === admin.id ? "..." : "Approve Now"}
                                                                </button>
                                                            </div>
                                                        )}
                                                        <p className="text-[11px] text-slate-500">
                                                            {admin.examsCreatedCount} Exams · {admin.notesUploadedCount} Notes
                                                        </p>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <StaffCredentialCell
                                                        token={session.token}
                                                        userId={admin.userId}
                                                        staffName={admin.name}
                                                        staffRoleLabel={admin.roleTitle}
                                                        campusName={admin.campusName}
                                                        email={admin.email}
                                                        initialPassword={admin.password}
                                                        mustChangePassword={admin.mustChangePassword}
                                                        onToast={onToast}
                                                        onPasswordUpdated={handlePasswordUpdated}
                                                    />
                                                </td>
                                                <td className="py-3.5 px-5 text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        {admin.userId !== session.user.id && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setAccessTarget({
                                                                        userId: admin.userId,
                                                                        name: admin.name,
                                                                        email: admin.email,
                                                                        role: "ADMIN",
                                                                        accessStatus: admin.accessStatus || "ACTIVE",
                                                                        revokedReason: admin.revokedReason || null,
                                                                        suspendedUntil: admin.suspendedUntil || null,
                                                                    })
                                                                }
                                                                className="px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800/80 text-rose-600 dark:text-rose-300 text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1"
                                                            >
                                                                <ShieldAlert className="w-3.5 h-3.5" />
                                                                Access
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedAdmin(admin)}
                                                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                                                        >
                                                            Full Profile
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Full Profile Modal */}
            {selectedAdmin && (
                <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-5 shadow-2xl space-y-4 text-xs">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary font-black text-base flex items-center justify-center">
                                    {getInitials(selectedAdmin.name)}
                                </div>
                                <div>
                                    <h3 className="text-lg font-black text-slate-900 dark:text-slate-100">
                                        {selectedAdmin.name}
                                    </h3>
                                    <p className="text-slate-500">
                                        {selectedAdmin.roleTitle} • {selectedAdmin.campusName}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedAdmin(null)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                                <span className="text-slate-400 font-semibold block">Campus Branch</span>
                                <span className="font-bold mt-0.5 block">{selectedAdmin.campusName}</span>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                                <span className="text-slate-400 font-semibold block">Authorization</span>
                                <span className="font-bold mt-0.5 block">
                                    {selectedAdmin.isApproved ? "Approved Active" : "Awaiting Director Approval"}
                                </span>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 flex items-center gap-2">
                                <Calendar className="w-4 h-4 text-primary" />
                                <div>
                                    <span className="text-slate-400 font-semibold block">Appointed On</span>
                                    <span className="font-bold">
                                        {formatDateDdMmmYyyy(selectedAdmin.createdAt)}
                                    </span>
                                </div>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 flex items-center gap-2">
                                <Laptop className="w-4 h-4 text-indigo-500" />
                                <div>
                                    <span className="text-slate-400 font-semibold block">Portal Contributions</span>
                                    <span className="font-bold">
                                        {selectedAdmin.examsCreatedCount} Exams • {selectedAdmin.notesUploadedCount} Notes
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                            <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5 text-primary" /> Portal Login Credentials
                            </p>
                            <StaffCredentialCell
                                token={session.token}
                                userId={selectedAdmin.userId}
                                staffName={selectedAdmin.name}
                                staffRoleLabel={selectedAdmin.roleTitle}
                                campusName={selectedAdmin.campusName}
                                email={selectedAdmin.email}
                                initialPassword={selectedAdmin.password}
                                mustChangePassword={selectedAdmin.mustChangePassword}
                                onToast={onToast}
                                onPasswordUpdated={handlePasswordUpdated}
                            />
                        </div>
                    </div>
                </div>
            )}

            <InAppPersonnelAccessModal
                target={accessTarget}
                portalMode="DIRECTOR"
                token={session.token}
                onClose={() => setAccessTarget(null)}
                onCompleted={(res) => {
                    if (res.mode === "HARD_DELETE") {
                        setAdmins((prev) => prev.filter((a) => a.userId !== res.userId));
                    } else {
                        setAdmins((prev) =>
                            prev.map((a) =>
                                a.userId === res.userId ? { ...a, accessStatus: res.accessStatus } : a
                            )
                        );
                    }
                    void loadDirectory();
                    void onRefreshBootstrap?.();
                }}
                onToast={onToast}
            />
        </div>
    );
}

// ── 2. TEACHERS & CLASS TEACHERS DIRECTORY ────────────────────────────────────

export function DirectorTeachersDirectorySection({
    session,
    onToast,
    onRefreshBootstrap,
}: {
    session: PortalSessionState;
    onToast: (msg: string) => void;
    onRefreshBootstrap?: () => Promise<void> | void;
}) {
    const [loading, setLoading] = useState(true);
    const [institutionName, setInstitutionName] = useState(
        session.school?.groupName || session.school?.schoolName || "Institution"
    );
    const [campuses, setCampuses] = useState<any[]>([]);
    const [teachers, setTeachers] = useState<any[]>([]);
    const [selectedCampusId, setSelectedCampusId] = useState("ALL");
    const [accessFilter, setAccessFilter] = useState<"ACTIVE" | "SUSPENDED" | "TERMINATED" | "ALL">("ACTIVE");
    const [roleFilter, setRoleFilter] = useState<
        "ALL" | "CLASS_TEACHER" | "SUBJECT_TEACHER" | "BOTH" | "UNASSIGNED"
    >("ALL");
    const [search, setSearch] = useState("");
    const [selectedTeacher, setSelectedTeacher] = useState<any | null>(null);
    const [teacherAccessTarget, setTeacherAccessTarget] =
        useState<UniPortPersonnelAccessTarget | null>(null);

    const directorScope = `director:${session.user.id}`;

    const loadDirectory = useCallback(async () => {
        if (teachers.length === 0) setLoading(true);
        try {
            const res = await portalFetchWithVault<any>(
                directorScope,
                "teachers_directory",
                PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "teachers_directory" }),
                { token: session.token },
                (fresh) => {
                    setInstitutionName(
                        fresh?.institutionName ||
                        session.school?.groupName ||
                        session.school?.schoolName ||
                        "Institution"
                    );
                    setCampuses(fresh?.campuses || []);
                    setTeachers(fresh?.teachers || []);
                }
            );
            setInstitutionName(
                res?.data?.institutionName || session.school?.groupName || session.school?.schoolName || "Institution"
            );
            setCampuses(res?.data?.campuses || []);
            setTeachers(res?.data?.teachers || []);
        } catch (err: any) {
            if (teachers.length === 0 && (typeof navigator === "undefined" || navigator.onLine !== false)) {
                onToast(err?.message || "Failed to load faculty directory.");
            }
        } finally {
            setLoading(false);
        }
    }, [directorScope, session.token, session.school?.groupName, session.school?.schoolName, teachers.length, onToast]);

    useEffect(() => {
        void loadDirectory();
    }, [loadDirectory]);

    useEffect(() => {
        const unsubKey = subscribeVaultKey<any>(directorScope, "teachers_directory", (entry) => {
            if (entry?.data) {
                setCampuses(entry.data.campuses || []);
                setTeachers(entry.data.teachers || []);
            }
        });
        const unsubRec = subscribeVaultReconcile(() => {
            void loadDirectory();
        });
        return () => {
            unsubKey();
            unsubRec();
        };
    }, [directorScope, loadDirectory]);

    const kpis = useMemo(
        () => ({
            totalTeachers: teachers.length,
            classTeachersCount: teachers.filter((t) => t.isClassTeacher).length,
            subjectTeachersCount: teachers.filter((t) => t.isSubjectTeacher).length,
            unassignedCount: teachers.filter((t) => !t.isClassTeacher && !t.isSubjectTeacher).length,
        }),
        [teachers]
    );

    const handlePasswordUpdated = (userId: string, newPassword: string, mustChange: boolean) => {
        setTeachers((prev) =>
            prev.map((t) =>
                t.userId === userId
                    ? { ...t, password: newPassword, isLegacyPassword: false, mustChangePassword: mustChange }
                    : t
            )
        );
        setSelectedTeacher((prev: any) =>
            prev && prev.userId === userId
                ? { ...prev, password: newPassword, isLegacyPassword: false, mustChangePassword: mustChange }
                : prev
        );
    };

    const filteredTeachers = useMemo(() => {
        const q = search.trim().toLowerCase();
        return teachers.filter((t) => {
            const st = String(t.accessStatus || "ACTIVE").toUpperCase();
            if (accessFilter !== "ALL" && st !== accessFilter) return false;
            if (selectedCampusId !== "ALL" && t.campusId !== selectedCampusId) return false;
            if (roleFilter === "CLASS_TEACHER" && !t.isClassTeacher) return false;
            if (roleFilter === "SUBJECT_TEACHER" && !t.isSubjectTeacher) return false;
            if (roleFilter === "BOTH" && !(t.isClassTeacher && t.isSubjectTeacher)) return false;
            if (roleFilter === "UNASSIGNED" && (t.isClassTeacher || t.isSubjectTeacher)) return false;
            if (q) {
                const hitClass = (t.classRoles || []).some((r: any) =>
                    r.label.toLowerCase().includes(q)
                );
                const hitSub = (t.subjects || []).some((s: any) => s.label.toLowerCase().includes(q));
                const hitBasic =
                    t.name.toLowerCase().includes(q) ||
                    t.email.toLowerCase().includes(q) ||
                    (t.phone || "").toLowerCase().includes(q) ||
                    t.campusName.toLowerCase().includes(q);
                if (!hitClass && !hitSub && !hitBasic) return false;
            }
            return true;
        });
    }, [teachers, selectedCampusId, accessFilter, roleFilter, search]);

    const groupedByCampus = useMemo(() => {
        const targetCampuses =
            selectedCampusId === "ALL" ? campuses : campuses.filter((c) => c.id === selectedCampusId);
        return targetCampuses
            .map((c) => ({
                campus: c,
                items: filteredTeachers.filter((t) => t.campusId === c.id),
            }))
            .filter((g) => g.items.length > 0);
    }, [campuses, filteredTeachers, selectedCampusId]);

    if (loading && teachers.length === 0) {
        return <SectionSkeleton variant="directory" label="Loading Teachers & Class Teachers Directory" />;
    }

    if (teachers.length === 0 && typeof navigator !== "undefined" && !navigator.onLine) {
        return (
            <OfflineColdNotice
                title="Teachers Directory Not Cached Offline Yet"
                onRetry={() => void loadDirectory()}
                isOnline={false}
            />
        );
    }

    return (
        <div className="space-y-6 text-xs pb-12">
            {/* Header */}
            <DirectorSectionHero
                badge="Faculty & Form Masters Registry"
                badgeIcon={<GraduationCap className="w-3.5 h-3.5" />}
                title="Teachers & Class Teachers Directory"
                subtitle={`Full profiles, class teacher roles, subject assignments, login emails, and passwords across every campus of ${institutionName}.`}
            />

            {/* KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                            Total Faculty
                        </p>
                        <p className="text-2xl font-black mt-1">{kpis.totalTeachers}</p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <Users className="w-5 h-5" />
                    </div>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                            Class Teachers
                        </p>
                        <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
                            {kpis.classTeachersCount}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
                        <UserCheck className="w-5 h-5" />
                    </div>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                            Subject Teachers
                        </p>
                        <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                            {kpis.subjectTeachersCount}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                        <BookOpen className="w-5 h-5" />
                    </div>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm flex items-center justify-between">
                    <div>
                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                            Unassigned Staff
                        </p>
                        <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                            {kpis.unassignedCount}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                        <UserX className="w-5 h-5" />
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                    <button
                        type="button"
                        onClick={() => setSelectedCampusId("ALL")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${selectedCampusId === "ALL"
                            ? "bg-primary text-white shadow-xs"
                            : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                            }`}
                    >
                        All Campuses ({teachers.length})
                    </button>
                    {campuses.map((c) => {
                        const count = teachers.filter((t) => t.campusId === c.id).length;
                        return (
                            <button
                                key={c.id}
                                type="button"
                                onClick={() => setSelectedCampusId(c.id)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${selectedCampusId === c.id
                                    ? "bg-primary text-white shadow-xs"
                                    : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                                    }`}
                            >
                                {c.campusName} ({count})
                            </button>
                        );
                    })}
                </div>

                <div className="flex flex-1 items-center gap-2 lg:justify-end flex-wrap">
                    <select
                        value={accessFilter}
                        onChange={(e) => setAccessFilter(e.target.value as any)}
                        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                    >
                        <option value="ACTIVE">Active Faculty Only</option>
                        <option value="SUSPENDED">Suspended</option>
                        <option value="TERMINATED">Terminated</option>
                        <option value="ALL">All Statuses</option>
                    </select>
                    <select
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value as any)}
                        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                    >
                        <option value="ALL">All Faculty Roles</option>
                        <option value="CLASS_TEACHER">Class Teachers</option>
                        <option value="SUBJECT_TEACHER">Subject Teachers</option>
                        <option value="BOTH">Class + Subject Teachers</option>
                        <option value="UNASSIGNED">Unassigned Teachers</option>
                    </select>
                    <div className="relative flex-1 lg:max-w-xs">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search name, email, subject, class..."
                            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                        />
                    </div>
                </div>
            </div>

            {/* Grouped by Campus */}
            {groupedByCampus.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-14 text-center space-y-2">
                    <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold">No matching teachers found</p>
                    <p className="text-slate-500">Adjust the campus or role filter above.</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {groupedByCampus.map(({ campus, items }) => (
                        <div
                            key={campus.id}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] shadow-sm overflow-hidden"
                        >
                            <div className="bg-slate-50/70 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 py-3.5 px-5 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                        <Building2 className="w-4 h-4" />
                                    </div>
                                    <span className="font-bold text-sm">{campus.campusName}</span>
                                </div>
                                <span className="px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 font-bold text-xs">
                                    {items.length} Teacher{items.length === 1 ? "" : "s"}
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="bg-slate-50/50 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                            <th className="py-3 px-5">Educator Profile</th>
                                            <th className="py-3 px-4">Class &amp; Subject Roles</th>
                                            <th className="py-3 px-4">Email &amp; Password</th>
                                            <th className="py-3 px-4">Activity</th>
                                            <th className="py-3 px-5 text-right">Profile</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {items.map((teacher) => (
                                            <tr
                                                key={teacher.id}
                                                className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                                            >
                                                <td className="py-3.5 px-5">
                                                    <div className="flex items-start gap-3">
                                                        <div className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold flex items-center justify-center shrink-0">
                                                            {getInitials(teacher.name)}
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <p className="font-bold text-sm text-slate-900 dark:text-slate-100">
                                                                    {teacher.name}
                                                                </p>
                                                                <UniPortPersonnelAccessBadge
                                                                    accessStatus={teacher.accessStatus}
                                                                    suspendedUntil={teacher.suspendedUntil}
                                                                />
                                                                {teacher.gender && (
                                                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 text-[9px] font-semibold uppercase">
                                                                        {teacher.gender}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                                                                <Phone className="w-3 h-3" />{" "}
                                                                {teacher.phone || "No phone"}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4 max-w-[260px]">
                                                    <div className="space-y-1.5">
                                                        {(teacher.classRoles || []).length > 0 && (
                                                            <div className="flex flex-wrap gap-1">
                                                                {teacher.classRoles.map((cr: any) => (
                                                                    <span
                                                                        key={cr.id}
                                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                                                                    >
                                                                        <UserCheck className="w-2.5 h-2.5" /> Class:{" "}
                                                                        {cr.label}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                        {(teacher.subjects || []).length > 0 ? (
                                                            <UniPortSubjectAllocationsCell
                                                                teacherName={teacher.name}
                                                                teacherEmail={teacher.email}
                                                                assignments={teacher.subjects || []}
                                                                emptyLabel=""
                                                                compact
                                                            />
                                                        ) : (
                                                            teacher.classRoles.length === 0 && (
                                                                <span className="text-[11px] italic text-slate-400">
                                                                    No class or subject assigned
                                                                </span>
                                                            )
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <StaffCredentialCell
                                                        token={session.token}
                                                        userId={teacher.userId}
                                                        staffName={teacher.name}
                                                        staffRoleLabel={
                                                            teacher.isClassTeacher
                                                                ? "Class & Subject Teacher"
                                                                : "Subject Teacher"
                                                        }
                                                        campusName={teacher.campusName}
                                                        email={teacher.email}
                                                        initialPassword={teacher.password}
                                                        mustChangePassword={teacher.mustChangePassword}
                                                        onToast={onToast}
                                                        onPasswordUpdated={handlePasswordUpdated}
                                                    />
                                                </td>
                                                <td className="py-3.5 px-4 text-[11px] text-slate-500">
                                                    <p>{teacher.examsCreatedCount} Exams</p>
                                                    <p>{teacher.scoreSubmissionsCount} Scores</p>
                                                </td>
                                                <td className="py-3.5 px-5 text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setTeacherAccessTarget({
                                                                    userId: teacher.userId,
                                                                    name: teacher.name,
                                                                    email: teacher.email,
                                                                    role: "TEACHER",
                                                                    accessStatus: teacher.accessStatus || "ACTIVE",
                                                                    revokedReason: teacher.revokedReason || null,
                                                                    suspendedUntil: teacher.suspendedUntil || null,
                                                                })
                                                            }
                                                            className="px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800/80 text-rose-600 dark:text-rose-300 text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1"
                                                        >
                                                            <ShieldAlert className="w-3.5 h-3.5" />
                                                            Access
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedTeacher(teacher)}
                                                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                                                        >
                                                            Full Profile
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Full Profile Modal */}
            {selectedTeacher && (
                <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-slate-200 dark:border-slate-800 max-w-xl w-full max-h-[90vh] overflow-y-auto p-5 shadow-2xl space-y-4 text-xs">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-black text-base flex items-center justify-center">
                                    {getInitials(selectedTeacher.name)}
                                </div>
                                <div>
                                    <h3 className="text-lg font-black text-slate-900 dark:text-slate-100">
                                        {selectedTeacher.name}
                                    </h3>
                                    <p className="text-slate-500">
                                        {selectedTeacher.campusName} •{" "}
                                        {selectedTeacher.isClassTeacher ? "Class Teacher" : "Faculty Member"}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedTeacher(null)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                                <span className="text-slate-400 font-semibold block">Phone</span>
                                <span className="font-bold mt-0.5 block">
                                    {selectedTeacher.phone || "Not Provided"}
                                </span>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                                <span className="text-slate-400 font-semibold block">Gender</span>
                                <span className="font-bold mt-0.5 block">
                                    {selectedTeacher.gender || "Not Specified"}
                                </span>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 col-span-2 flex items-start gap-2">
                                <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                                <div>
                                    <span className="text-slate-400 font-semibold block">Address</span>
                                    <span className="font-medium">
                                        {selectedTeacher.address || "No address recorded"}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                            <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                Login Credentials
                            </p>
                            <StaffCredentialCell
                                token={session.token}
                                userId={selectedTeacher.userId}
                                staffName={selectedTeacher.name}
                                staffRoleLabel={
                                    selectedTeacher.isClassTeacher
                                        ? "Class & Subject Teacher"
                                        : "Subject Teacher"
                                }
                                campusName={selectedTeacher.campusName}
                                email={selectedTeacher.email}
                                initialPassword={selectedTeacher.password}
                                mustChangePassword={selectedTeacher.mustChangePassword}
                                onToast={onToast}
                                onPasswordUpdated={handlePasswordUpdated}
                            />
                        </div>

                        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                            <p className="text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                                Class Teacher Responsibilities ({(selectedTeacher.classRoles || []).length})
                            </p>
                            {(selectedTeacher.classRoles || []).length === 0 ? (
                                <p className="text-slate-400 italic">Not assigned as a Class Teacher.</p>
                            ) : (
                                <div className="flex flex-wrap gap-1.5">
                                    {selectedTeacher.classRoles.map((cr: any) => (
                                        <span
                                            key={cr.id}
                                            className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-bold"
                                        >
                                            {cr.label}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                            <p className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                Subject Teaching Assignments ({(selectedTeacher.subjects || []).length})
                            </p>
                            {(selectedTeacher.subjects || []).length === 0 ? (
                                <p className="text-slate-400 italic">No subjects assigned.</p>
                            ) : (
                                <UniPortSubjectAllocationsMatrix
                                    allocations={buildStructuredSubjectAllocations(
                                        selectedTeacher.subjects || []
                                    )}
                                />
                            )}
                        </div>

                        <div className="grid grid-cols-3 gap-3 text-center">
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                                <Laptop className="w-4 h-4 text-primary mx-auto mb-1" />
                                <span className="font-black text-base block">
                                    {selectedTeacher.examsCreatedCount}
                                </span>
                                <span className="text-[10px] text-slate-500 font-semibold uppercase">
                                    Exams Created
                                </span>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                                <BookOpen className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                                <span className="font-black text-base block">
                                    {selectedTeacher.scoreSubmissionsCount}
                                </span>
                                <span className="text-[10px] text-slate-500 font-semibold uppercase">
                                    Score Sheets
                                </span>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                                <Calendar className="w-4 h-4 text-amber-600 mx-auto mb-1" />
                                <span className="font-bold text-xs block mt-0.5">
                                    {formatDateDdMmmYyyy(selectedTeacher.createdAt)}
                                </span>
                                <span className="text-[10px] text-slate-500 font-semibold uppercase">
                                    Joined
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <InAppPersonnelAccessModal
                target={teacherAccessTarget}
                portalMode="DIRECTOR"
                token={session.token}
                onClose={() => setTeacherAccessTarget(null)}
                onCompleted={(res) => {
                    if (res.mode === "HARD_DELETE") {
                        setTeachers((prev) => prev.filter((t) => t.userId !== res.userId));
                    } else {
                        setTeachers((prev) =>
                            prev.map((t) =>
                                t.userId === res.userId ? { ...t, accessStatus: res.accessStatus } : t
                            )
                        );
                    }
                    void loadDirectory();
                    void onRefreshBootstrap?.();
                }}
                onToast={onToast}
            />
        </div>
    );
}

// ── 3. CO-ADMIN APPROVALS QUEUE ───────────────────────────────────────────────

export function DirectorApprovalsSection({
    session,
    admins,
    onRefreshBootstrap,
    onToast,
}: {
    session: PortalSessionState;
    admins: any[];
    onRefreshBootstrap: () => Promise<void>;
    onToast: (msg: string) => void;
}) {
    const [busyId, setBusyId] = useState<string | null>(null);
    const [confirmRejectAdmin, setConfirmRejectAdmin] = useState<any | null>(null);

    const pendingAdmins = useMemo(
        () => (admins || []).filter((a) => !a.isApproved),
        [admins]
    );

    const handleDecision = async (admin: any, action: "APPROVE_ADMIN" | "REJECT_ADMIN") => {
        setBusyId(admin.id);
        const directorScope = `director:${session.user.id}`;
        const offlineNow = typeof navigator !== "undefined" && navigator.onLine === false;
        try {
            await mutateVaultSnapshot<any>(directorScope, "bootstrap", (prev) => {
                if (!prev) return prev;
                const nextAdmins =
                    action === "APPROVE_ADMIN"
                        ? (prev.admins || []).map((a: any) =>
                            a.id === admin.id ? { ...a, isApproved: true } : a
                        )
                        : (prev.admins || []).filter((a: any) => a.id !== admin.id);
                return { ...prev, admins: nextAdmins };
            });

            if (offlineNow) {
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    action: "DIRECTOR_ADMIN_DECISION",
                    label: `${action === "APPROVE_ADMIN" ? "Approve" : "Reject"} ${admin.name}`,
                    payload: { action, adminProfileId: admin.id },
                    token: session.token,
                    snapshotPatches: [{ scope: directorScope, key: "bootstrap" }],
                });
                setConfirmRejectAdmin(null);
                onToast(
                    action === "APPROVE_ADMIN"
                        ? `${admin.name} approved offline & queued for sync.`
                        : `Rejected ${admin.name} offline & queued for sync.`
                );
            } else {
                await portalFetch(ENDPOINTS.DIRECTOR_CAMPUSES(), {
                    method: "PATCH",
                    token: session.token,
                    body: JSON.stringify({ action, adminProfileId: admin.id }),
                });
                setConfirmRejectAdmin(null);
                onToast(
                    action === "APPROVE_ADMIN"
                        ? `${admin.name} approved and activated.`
                        : `Rejected and deleted appointment for ${admin.name}.`
                );
                await onRefreshBootstrap();
            }
        } catch (err: any) {
            onToast(err?.message || "Unable to update co-admin request.");
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="space-y-6 text-xs pb-12">
            {/* Header */}
            <DirectorSectionHero
                badge="Executive Authorization"
                badgeIcon={<ShieldAlert className="w-3.5 h-3.5" />}
                title="Co-Admin Approvals"
                subtitle="Review administrator accounts created by campus administrators before granting them active login access."
                actions={
                    <div className="text-xs font-semibold px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-300">
                        Pending Verification:{" "}
                        <span className="font-black text-slate-900 dark:text-white">
                            {pendingAdmins.length}
                        </span>
                    </div>
                }
            />

            {/* Policy Notice */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <p className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-primary" /> Security &amp; Governance Policy
                </p>
                <p>
                    In a multi-campus institution, individual campus administrators can add auxiliary administrators (e.g. Vice Principals, Examination Officers, Bursars) for their specific campus. To preserve institutional integrity, each appointed account remains locked until you, as School Director, authorize it.
                </p>
            </div>

            {/* Queue Table */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="text-sm font-black">Pending Administrator Registrations</h3>
                    <p className="text-xs text-slate-500">
                        Click Approve to activate login credentials or Reject to remove the appointment.
                    </p>
                </div>

                {pendingAdmins.length === 0 ? (
                    <div className="py-16 text-center space-y-2">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
                            <CheckCircle2 className="w-6 h-6" />
                        </div>
                        <p className="text-sm font-bold">All Administrator Accounts Verified</p>
                        <p className="text-xs text-slate-500 max-w-sm mx-auto">
                            There are no pending co-admin authorization requests across any of your campuses.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="bg-slate-50/70 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    <th className="py-3 px-5">Administrator Name</th>
                                    <th className="py-3 px-4">Assigned Campus</th>
                                    <th className="py-3 px-4">Role Title</th>
                                    <th className="py-3 px-4">Requested Date</th>
                                    <th className="py-3 px-5 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {pendingAdmins.map((admin) => {
                                    const isBusy = busyId === admin.id;
                                    return (
                                        <tr key={admin.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                                            <td className="py-3.5 px-5">
                                                <p className="font-bold text-sm text-slate-900 dark:text-slate-100">
                                                    {admin.name}
                                                </p>
                                                <p className="text-slate-500 flex items-center gap-1 mt-0.5">
                                                    <Mail className="w-3 h-3" /> {admin.email}
                                                </p>
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <span className="inline-flex items-center gap-1.5 font-semibold">
                                                    <Building2 className="w-3.5 h-3.5 text-primary" />
                                                    {admin.campusName}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
                                                    {admin.roleTitle}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 text-slate-500">
                                                {admin.createdAt ? formatDateDdMmmYyyy(admin.createdAt) : "Recent"}
                                            </td>
                                            <td className="py-3.5 px-5 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => setConfirmRejectAdmin(admin)}
                                                        className="px-3 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 font-semibold inline-flex items-center gap-1"
                                                    >
                                                        <XCircle className="w-3.5 h-3.5" /> Reject
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() => void handleDecision(admin, "APPROVE_ADMIN")}
                                                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
                                                    >
                                                        {isBusy ? (
                                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                        ) : (
                                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                                        )}
                                                        Approve
                                                    </button>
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

            {/* Confirmation Modal for Rejecting & Deleting Co-Admin */}
            {confirmRejectAdmin && (
                <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 shadow-2xl space-y-4">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                                <XCircle className="w-5 h-5" />
                            </div>
                            <div>
                                <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                                    Reject &amp; Delete Co-Admin?
                                </h4>
                                <p className="text-slate-500 mt-1">
                                    Are you sure you want to reject and delete the co-admin appointment for{" "}
                                    <strong>{confirmRejectAdmin.name}</strong> ({confirmRejectAdmin.campusName})? This action permanently removes their login account and cannot be undone.
                                </p>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirmRejectAdmin(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={busyId === confirmRejectAdmin.id}
                                onClick={() => void handleDecision(confirmRejectAdmin, "REJECT_ADMIN")}
                                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1.5"
                            >
                                {busyId === confirmRejectAdmin.id && (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                )}
                                Reject &amp; Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
