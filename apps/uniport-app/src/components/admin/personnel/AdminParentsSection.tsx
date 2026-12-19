import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
    ArrowUpRight,
    Check,
    Copy,
    Link2,
    Loader2,
    Megaphone,
    RefreshCw,
    Search,
    Trash2,
    X,
} from "lucide-react";
import { PORTAL_ENDPOINTS } from "../../../lib/portalEndpoints";
import { portalFetchWithVault } from "../../../lib/portalApi";
import { subscribeVaultKey, subscribeVaultReconcile } from "../../../lib/portalQueryStore";
import type { PortalSessionState } from "../../../lib/auth";
import { formatStudentFullName, formatStudentListName } from "../../../lib/studentUtils";
import { formatDateDdMmmYyyy, getInitials } from "../../../lib/staffUtils";
import { OfflineColdNotice, SectionSkeleton } from "../../shared/SectionSkeleton";
import { AdminConfirmRemoveModal } from "./AdminTeacherBulkModal";

type ParentLinkFilter = "ALL" | "LINKED" | "UNLINKED";

interface AdminParentsSectionProps {
    session: PortalSessionState;
    data: any;
    campusId?: string;
    schoolDisplayName: string;
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onReloadBootstrap: () => void;
    onNavigateSection?: (tabId: string) => void;
    onToast: (msg: string) => void;
}

export function AdminParentsSection({
    session,
    data,
    campusId,
    schoolDisplayName,
    postAdmin,
    onReloadBootstrap,
    onNavigateSection,
    onToast,
}: AdminParentsSectionProps) {
    const [parentsData, setParentsData] = useState<{
        parents: any[];
        broadcastsCount?: number;
        registrationUrl: string;
        subdomain: string;
    } | null>(null);
    const [loading, setLoading] = useState(false);
    const [linkFilter, setLinkFilter] = useState<ParentLinkFilter>("ALL");
    const [searchQuery, setSearchQuery] = useState("");
    const [copiedLink, setCopiedLink] = useState(false);

    // Modals
    const [linkTargetParent, setLinkTargetParent] = useState<any | null>(null);
    const [linkAdmissionNumber, setLinkAdmissionNumber] = useState("");
    const [linking, setLinking] = useState(false);

    const [unlinkTarget, setUnlinkTarget] = useState<{
        studentId: string;
        studentName: string;
    } | null>(null);
    const [unlinking, setUnlinking] = useState(false);

    const [deleteTargetParent, setDeleteTargetParent] = useState<any | null>(null);
    const [deletingParent, setDeletingParent] = useState(false);

    const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;

    const loadParentsDirectory = useCallback(async () => {
        if (!parentsData) setLoading(true);
        try {
            const res = await portalFetchWithVault<any>(
                adminScope,
                "parents",
                PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: "parents", campusId }),
                { token: session.token, campusId },
                (fresh) => setParentsData(fresh)
            );
            setParentsData(res.data);
        } catch (err: any) {
            if (!parentsData && (typeof navigator === "undefined" || navigator.onLine !== false)) {
                onToast(err?.message || "Failed to load parents directory.");
            }
        } finally {
            setLoading(false);
        }
    }, [adminScope, campusId, onToast, parentsData, session.token]);

    useEffect(() => {
        void loadParentsDirectory();
    }, [loadParentsDirectory]);

    useEffect(() => {
        const unsubKey = subscribeVaultKey<any>(adminScope, "parents", (entry) => {
            if (entry?.data) setParentsData(entry.data);
        });
        const unsubRec = subscribeVaultReconcile(() => {
            void loadParentsDirectory();
        });
        return () => {
            unsubKey();
            unsubRec();
        };
    }, [adminScope, loadParentsDirectory]);

    const parents: any[] = parentsData?.parents || [];
    const broadcastsCount =
        parentsData?.broadcastsCount ?? data?.announcements?.length ?? 0;

    // 4 KPI Stats matching Web `parents-dashboard.tsx`
    const stats = useMemo(() => {
        const totalParents = parents.length;
        const linkedParents = parents.filter((p) => (p.students || []).length > 0).length;
        const linkedWards = parents.reduce((sum, p) => sum + (p.students?.length || 0), 0);
        const unlinkedParents = totalParents - linkedParents;
        return {
            totalParents,
            linkedParents,
            unlinkedParents,
            linkedWards,
        };
    }, [parents]);

    const filteredParents = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return parents.filter((p) => {
            const students: any[] = p.students || [];
            if (linkFilter === "LINKED" && students.length === 0) return false;
            if (linkFilter === "UNLINKED" && students.length > 0) return false;
            if (q) {
                const childrenText = students
                    .map(
                        (s) =>
                            `${s.firstName || ""} ${s.lastName || ""} ${s.admissionNumber || ""} ${
                                s.class?.name || ""
                            }`
                    )
                    .join(" ");
                const haystack = `${p.user?.name || ""} ${p.user?.email || ""} ${childrenText}`.toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            return true;
        });
    }, [linkFilter, parents, searchQuery]);

    const handleCopyOnboardingUrl = () => {
        if (!parentsData?.registrationUrl) return;
        void navigator.clipboard?.writeText(parentsData.registrationUrl);
        setCopiedLink(true);
        onToast("Parent registration link copied.");
        setTimeout(() => setCopiedLink(false), 2000);
    };

    const handleLinkStudent = async (e: FormEvent) => {
        e.preventDefault();
        if (!linkTargetParent || !linkAdmissionNumber.trim()) return;
        setLinking(true);
        try {
            await postAdmin({
                action: "LINK_STUDENT_TO_PARENT",
                parentProfileId: linkTargetParent.id,
                admissionNumber: linkAdmissionNumber.trim(),
            });
            setLinkTargetParent(null);
            setLinkAdmissionNumber("");
            onToast("Student linked to parent account.");
            void loadParentsDirectory();
            onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Failed to link student.");
        } finally {
            setLinking(false);
        }
    };

    const handleConfirmUnlink = async () => {
        if (!unlinkTarget) return;
        setUnlinking(true);
        try {
            await postAdmin({
                action: "UNLINK_STUDENT_FROM_PARENT",
                studentId: unlinkTarget.studentId,
            });
            setUnlinkTarget(null);
            onToast("Student unlinked from parent account.");
            void loadParentsDirectory();
            onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Failed to unlink student.");
        } finally {
            setUnlinking(false);
        }
    };

    const handleConfirmDeleteParent = async () => {
        if (!deleteTargetParent) return;
        setDeletingParent(true);
        try {
            await postAdmin({
                action: "DELETE_PARENT",
                parentProfileId: deleteTargetParent.id,
            });
            setDeleteTargetParent(null);
            onToast("Parent account permanently removed.");
            void loadParentsDirectory();
            onReloadBootstrap();
        } catch (err: any) {
            onToast(err?.message || "Failed to remove parent account.");
        } finally {
            setDeletingParent(false);
        }
    };

    const filterTabs: Array<{ key: ParentLinkFilter; label: string; count: number }> = [
        { key: "ALL", label: "All", count: stats.totalParents },
        { key: "LINKED", label: "Linked", count: stats.linkedParents },
        { key: "UNLINKED", label: "Unlinked", count: stats.unlinkedParents },
    ];

    return (
        <div className="space-y-6">
            {/* Hero Banner matching Web /admin/parents */}
            <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 dark:ring-offset-slate-950 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent">
                        School Guardians &amp; Family Links
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-slate-100">
                        Parent &amp; Guardian Directory
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                        Manage registered parent portal accounts, student-guardian links, and onboarding links for{" "}
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                            {schoolDisplayName}
                        </span>
                        .
                    </p>
                </div>

                {onNavigateSection && (
                    <button
                        type="button"
                        onClick={() => onNavigateSection("announcements")}
                        className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-2 shadow-sm hover:opacity-95 shrink-0 self-start lg:self-auto"
                    >
                        <Megaphone className="w-4 h-4" />
                        Announcements Hub
                        <ArrowUpRight className="w-4 h-4" />
                    </button>
                )}
            </div>

            {/* 4 Overview KPI Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent">
                        Registered Parents
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                        {stats.totalParents}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-1">
                        Verified guardians
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        Linked Wards
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-900 dark:text-emerald-200 mt-2 tabular-nums">
                        {stats.linkedWards}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-1">
                        Students linked to parents
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-amber-500 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        Unlinked Accounts
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-amber-800 dark:text-amber-200 mt-2 tabular-nums">
                        {stats.unlinkedParents}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-1">
                        Require ward connection
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-violet-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                        Published Notices
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-violet-900 dark:text-violet-200 mt-2 tabular-nums">
                        {broadcastsCount}
                    </p>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-1">
                        School broadcasts
                    </p>
                </div>
            </div>

            {/* Parent Self-Onboarding Portal Link Card (CopyLinkWidget parity) */}
            {parentsData?.registrationUrl && (
                <div className="rounded-2xl border border-primary/25 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
                    <div className="space-y-1 min-w-0">
                        <p className="text-sm font-black text-primary dark:text-primary-accent">
                            Parent Self-Onboarding Portal Link
                        </p>
                        <p className="text-slate-600 dark:text-slate-400">
                            Share this URL with guardians so they can create their Parent Portal account and connect their children&apos;s admission numbers.
                        </p>
                        <p className="font-mono text-[11px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-700 dark:text-slate-300 select-all truncate mt-1.5">
                            {parentsData.registrationUrl}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleCopyOnboardingUrl}
                        style={copiedLink ? { backgroundColor: "#059669" } : undefined}
                        className={`px-4 py-2.5 rounded-xl font-bold inline-flex items-center gap-1.5 shrink-0 shadow-xs transition-colors ${
                            copiedLink
                                ? "text-white"
                                : "bg-primary text-primary-foreground hover:opacity-95"
                        }`}
                    >
                        {copiedLink ? (
                            <>
                                <Check className="w-4 h-4" /> Copied to Clipboard
                            </>
                        ) : (
                            <>
                                <Copy className="w-4 h-4" /> Copy Registration Link
                            </>
                        )}
                    </button>
                </div>
            )}

            {/* Filters & Directory Table */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                Registered Parents Directory
                            </h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Showing {filteredParents.length} of {parents.length} parent account
                                {parents.length === 1 ? "" : "s"}
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                {filterTabs.map((tab) => {
                                    const active = linkFilter === tab.key;
                                    return (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={() => setLinkFilter(tab.key)}
                                            className={`px-3 py-1 rounded-lg font-bold transition ${
                                                active
                                                    ? "bg-primary text-primary-foreground shadow-sm"
                                                    : "text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800"
                                            }`}
                                        >
                                            {tab.label} ({tab.count})
                                        </button>
                                    );
                                })}
                            </div>

                            <button
                                type="button"
                                onClick={() => void loadParentsDirectory()}
                                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                                title="Refresh Parents Directory"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                            </button>
                        </div>
                    </div>

                    <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search parent, email, or student..."
                            className="w-full pl-9 pr-14 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery("")}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-500 hover:text-slate-800 inline-flex items-center gap-0.5"
                            >
                                <X className="w-3 h-3" /> Clear
                            </button>
                        )}
                    </div>
                </div>

                {loading && !parentsData ? (
                    <div className="p-4 sm:p-5">
                        <SectionSkeleton variant="directory" label="Loading Parents Directory" />
                    </div>
                ) : !parentsData && typeof navigator !== "undefined" && !navigator.onLine ? (
                    <OfflineColdNotice
                        title="Parents Directory Not Cached Offline Yet"
                        onRetry={() => void loadParentsDirectory()}
                        isOnline={false}
                    />
                ) : parents.length === 0 ? (
                    <div className="p-12 text-center space-y-2 text-xs">
                        <p className="text-base font-black text-slate-800 dark:text-slate-100">
                            No parent accounts registered yet
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                            Copy and share the Parent Self-Onboarding link above so guardians can create their accounts.
                        </p>
                    </div>
                ) : filteredParents.length === 0 ? (
                    <div className="p-12 text-center space-y-2 text-xs">
                        <p className="text-base font-black text-slate-800 dark:text-slate-100">
                            No parent accounts match your search
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                            Try adjusting your search keyword or link status filter.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                                <tr>
                                    <th className="p-3.5">Parent / Guardian</th>
                                    <th className="p-3.5">Linked Children (Wards)</th>
                                    <th className="p-3.5">Joined</th>
                                    <th className="p-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredParents.map((p) => {
                                    const guardianName = p.user?.name || "Unnamed Guardian";
                                    const students: any[] = p.students || [];

                                    return (
                                        <tr
                                            key={p.id}
                                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                                        >
                                            <td className="p-3.5">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent flex items-center justify-center font-black shrink-0">
                                                        {getInitials(guardianName, "PA")}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-bold text-slate-900 dark:text-slate-100 truncate">
                                                            {guardianName}
                                                        </p>
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                            {p.user?.email || "—"}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="p-3.5">
                                                {students.length === 0 ? (
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 font-bold text-[11px]">
                                                        No children linked
                                                    </span>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {students.map((st) => {
                                                            const shortName = formatStudentListName(
                                                                st.lastName,
                                                                st.firstName,
                                                                st.middleName
                                                            );
                                                            const fullName = formatStudentFullName(
                                                                st.lastName,
                                                                st.firstName,
                                                                st.middleName
                                                            );
                                                            const clsText = [
                                                                st.class?.name || "",
                                                                st.classArm?.name || "",
                                                            ]
                                                                .filter(Boolean)
                                                                .join(" ");

                                                            return (
                                                                <span
                                                                    key={st.id}
                                                                    title={fullName}
                                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50/80 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 text-[11px]"
                                                                >
                                                                    <span className="font-bold">
                                                                        {shortName}
                                                                    </span>
                                                                    <span className="px-1.5 py-0.5 rounded bg-violet-100 dark:bg-violet-950 text-violet-800 dark:text-violet-200 font-mono text-[10px] font-bold">
                                                                        {st.admissionNumber}
                                                                    </span>
                                                                    {clsText && (
                                                                        <span className="text-slate-600 dark:text-slate-300">
                                                                            · {clsText}
                                                                            {st.school?.campusName
                                                                                ? ` (${st.school.campusName})`
                                                                                : ""}
                                                                        </span>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setUnlinkTarget({
                                                                                studentId: st.id,
                                                                                studentName: fullName,
                                                                            })
                                                                        }
                                                                        className="ml-0.5 text-rose-600 hover:text-rose-800 font-bold inline-flex items-center gap-0.5 underline"
                                                                    >
                                                                        Unlink
                                                                    </button>
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </td>

                                            <td className="p-3.5 text-slate-600 dark:text-slate-300 whitespace-nowrap font-medium">
                                                {formatDateDdMmmYyyy(p.user?.createdAt)}
                                            </td>

                                            <td className="p-3.5 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setLinkTargetParent(p);
                                                            setLinkAdmissionNumber("");
                                                        }}
                                                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200 hover:border-primary/50 hover:text-primary dark:hover:text-primary-accent inline-flex items-center gap-1"
                                                    >
                                                        <Link2 className="w-3.5 h-3.5" /> Link Child
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTargetParent(p)}
                                                        className="px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold inline-flex items-center gap-1"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" /> Remove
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

            {/* Link Ward Modal matching Web */}
            {linkTargetParent && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <form
                        onSubmit={(e) => void handleLinkStudent(e)}
                        className="max-w-sm w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                                    Link Student to {linkTargetParent.user?.name || "Parent"}
                                </h4>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    Enter the student&apos;s school admission number to link them to this guardian.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setLinkTargetParent(null)}
                                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <label className="space-y-1.5 block">
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                                Admission Number *
                            </span>
                            <input
                                id="admissionNumber"
                                required
                                autoFocus
                                value={linkAdmissionNumber}
                                onChange={(e) => setLinkAdmissionNumber(e.target.value)}
                                placeholder="e.g. STD/2026/0014"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                            />
                        </label>

                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                disabled={linking}
                                onClick={() => setLinkTargetParent(null)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={linking}
                                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-1.5"
                            >
                                {linking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                Link Student
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Unlink Ward Confirmation Modal */}
            <AdminConfirmRemoveModal
                open={Boolean(unlinkTarget)}
                title="Unlink Student"
                description={
                    unlinkTarget
                        ? `Disconnect ${unlinkTarget.studentName} from this parent account? The student's own profile and grades will remain untouched.`
                        : ""
                }
                confirmLabel="Unlink Student"
                loading={unlinking}
                onCancel={() => setUnlinkTarget(null)}
                onConfirm={() => void handleConfirmUnlink()}
            />

            {/* Delete Parent Account Confirmation Modal */}
            <AdminConfirmRemoveModal
                open={Boolean(deleteTargetParent)}
                title="Remove Parent Account"
                description={
                    deleteTargetParent
                        ? `Permanently delete the parent portal account for ${
                              deleteTargetParent.user?.name || "this parent"
                          }? Connected students will be unlinked automatically.`
                        : ""
                }
                confirmLabel="Remove Account"
                loading={deletingParent}
                onCancel={() => setDeleteTargetParent(null)}
                onConfirm={() => void handleConfirmDeleteParent()}
            />
        </div>
    );
}

